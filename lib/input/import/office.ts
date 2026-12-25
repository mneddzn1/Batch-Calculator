import { strFromU8, unzipSync } from 'fflate';
import { InputError } from '../../core/errors.ts';

// Reads Excel and Word files without any outside parser. Both are zip files with
// XML inside. Every step has a limit, so a hostile file is refused, not obeyed.
const MAX_UNZIPPED = 15 * 1024 * 1024;
const MAX_PARTS = 40;
const MAX_ROW = 2000;
const MAX_COLUMN = 60;

type Token = { text: string } | { name: string; attrs: string; close: boolean; empty: boolean };

/** Walks through XML once, from start to end. It never expands entities from the file. */
function* tokens(xml: string): Generator<Token> {
  let at = 0;
  while (at < xml.length) {
    const open = xml.indexOf('<', at);
    if (open === -1) { yield { text: xml.slice(at) }; return; }
    if (open > at) yield { text: xml.slice(at, open) };
    const end = xml.indexOf('>', open);
    if (end === -1) return;
    const tag = xml.slice(open + 1, end);
    at = end + 1;
    if (tag[0] === '!' || tag[0] === '?') {
      // Normal Office files never declare a DOCTYPE. It is only useful for attacks.
      if (/^!(doctype|entity)/i.test(tag)) throw new InputError('fileBroken', 'Not a normal Office file');
      continue;
    }
    const close = tag[0] === '/';
    const name = tag.slice(close ? 1 : 0).match(/^[^\s/]{1,60}/)?.[0] ?? '';
    yield { name: name.slice(name.indexOf(':') + 1), attrs: tag.slice(name.length, 1000), close, empty: tag.endsWith('/') };
  }
}

const attribute = (attrs: string, name: string) => attrs.match(new RegExp(`(?:^|\\s)(?:\\w{1,20}:)?${name}\\s?=\\s?["']([^"']{0,200})`))?.[1];

const NAMED: Record<string, string> = { lt: '<', gt: '>', quot: '"', apos: "'", amp: '&' };
const decode = (s: string) => s.replace(/&(#x[0-9a-f]{1,6}|#\d{1,7}|lt|gt|quot|apos|amp);/gi, (all, code: string) => {
  if (code[0] !== '#') return NAMED[code.toLowerCase()] ?? all;
  const n = /^#x/i.test(code) ? parseInt(code.slice(2), 16) : Number(code.slice(1));
  return n > 0 && n <= 0x10ffff && !(n >= 0xd800 && n <= 0xdfff) ? String.fromCodePoint(n) : '';
});

/** Unpacks only the parts we read, and only if their total size is reasonable. */
function unpack(bytes: Uint8Array): Map<string, string> {
  let total = 0;
  let parts = 0;
  try {
    const files = unzipSync(bytes, {
      filter: (f) => {
        if (!/^(xl\/(sharedStrings|styles|worksheets\/[\w-]{1,40})|word\/document)\.xml$/i.test(f.name)) return false;
        // unzipSync never writes more than this size, so a file that lies about it only breaks itself.
        total += f.originalSize;
        if (total > MAX_UNZIPPED || ++parts > MAX_PARTS) throw new InputError('fileBig', 'This file is too big');
        return true;
      },
    });
    return new Map(Object.entries(files).map(([name, data]) => [name.toLowerCase(), strFromU8(data)]));
  } catch (e) {
    if (e instanceof InputError) throw e;
    throw new InputError('fileBroken', 'We could not open this file. It may be damaged.');
  }
}

/** "BC12" is column 54, row 12. */
function position(ref: string | undefined): [number, number] | null {
  const m = ref?.match(/^([A-Z]{1,3})(\d{1,7})$/);
  if (!m) return null;
  return [[...m[1]].reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0) - 1, Number(m[2]) - 1];
}

function readShared(xml: string): string[] {
  const list: string[] = [];
  let text = '';
  let inside = false;
  let phonetic = false;
  for (const t of tokens(xml)) {
    if ('text' in t) { if (inside && !phonetic) text += t.text; continue; }
    if (t.name === 'si') { if (t.close) list.push(decode(text)); text = ''; if (t.empty) list.push(''); }
    else if (t.name === 't') inside = !t.close && !t.empty;
    else if (t.name === 'rPh') phonetic = !t.close;
  }
  return list;
}

/** Which cell styles show a percent or a date. Excel stores 11% as 0.11 and dates as numbers. */
function readStyles(xml: string): ('percent' | 'date' | '')[] {
  const custom = new Map<string, string>();
  const styles: ('percent' | 'date' | '')[] = [];
  let inCells = false;
  for (const t of tokens(xml)) {
    if ('text' in t) continue;
    if (t.name === 'numFmt') custom.set(attribute(t.attrs, 'numFmtId') ?? '', attribute(t.attrs, 'formatCode') ?? '');
    else if (t.name === 'cellXfs') inCells = !t.close;
    else if (t.name === 'xf' && inCells && !t.close) {
      const id = attribute(t.attrs, 'numFmtId') ?? '0';
      const n = Number(id);
      const code = (custom.get(id) ?? '').replace(/&quot;[^&]*&quot;|\[[^\]]*\]|\\./g, '');
      styles.push(n === 9 || n === 10 || code.includes('%') ? 'percent' : (n >= 14 && n <= 22) || (n >= 45 && n <= 47) || /[yd]|m{3}|h.?h?:/i.test(code) ? 'date' : '');
    }
  }
  return styles;
}

function readSheet(xml: string, shared: string[], styles: ReturnType<typeof readStyles>): string[][] {
  const rows: string[][] = [];
  let row = -1;
  let column = -1;
  let type = '';
  let style = '';
  let value = '';
  let inside = false;
  for (const t of tokens(xml)) {
    if ('text' in t) { if (inside) value += t.text; continue; }
    if (t.name === 'row' && !t.close) {
      const n = Number(attribute(t.attrs, 'r'));
      row = Number.isInteger(n) && n > 0 ? n - 1 : row + 1;
      column = -1;
    } else if (t.name === 'c' && !t.close) {
      const at = position(attribute(t.attrs, 'r'));
      if (at) [column, row] = at; else column++;
      type = attribute(t.attrs, 't') ?? '';
      style = styles[Number(attribute(t.attrs, 's') ?? -1)] ?? '';
      value = '';
    } else if (t.name === 'v' || t.name === 't') inside = !t.close && !t.empty;
    else if (t.name === 'c' && t.close && value !== '' && row >= 0 && row < MAX_ROW && column >= 0 && column < MAX_COLUMN) {
      // Far-away cells are skipped, so a sheet can never make us build a huge table.
      let text = type === 's' ? shared[Number(value)] ?? '' : decode(value);
      const n = Number(text);
      if (!type || type === 'n') {
        if (style === 'date') text = '';
        else if (Number.isFinite(n)) text = String(Number((style === 'percent' ? n * 100 : n).toPrecision(12))) + (style === 'percent' ? '%' : '');
      } else if (type === 'e' || type === 'b') text = '';
      while (rows.length <= row) rows.push([]);
      while (rows[row].length < column) rows[row].push('');
      rows[row][column] = text;
    }
  }
  return rows;
}

function readDocument(xml: string): string[][] {
  const rows: string[][] = [];
  let cells: string[] | null = null;
  let text = '';
  let inside = false;
  for (const t of tokens(xml)) {
    if ('text' in t) { if (inside) text += decode(t.text); continue; }
    if (t.name === 't') inside = !t.close && !t.empty;
    else if (t.name === 'tab') text += '\t';
    else if (t.name === 'br' || t.name === 'cr') text += '\n';
    else if (t.name === 'tr') { if (t.close) { if (cells) rows.push(cells); cells = null; } else cells = []; text = ''; }
    else if (t.name === 'tc' && t.close) { cells?.push(text.trim()); text = ''; }
    else if (t.name === 'p' && t.close) {
      if (cells) text += ' ';
      else { for (const line of text.split('\n')) rows.push([line]); text = ''; }
    }
    if (rows.length > MAX_ROW) break;
  }
  return rows;
}

/** Reads an .xlsx or .docx file. Word lines come back as one cell each. */
export function readOffice(bytes: Uint8Array): { kind: 'excel' | 'word'; rows: string[][] } {
  const parts = unpack(bytes);
  const word = parts.get('word/document.xml');
  if (word) return { kind: 'word', rows: readDocument(word) };
  const sheets = [...parts].filter(([name]) => name.startsWith('xl/worksheets/'));
  if (!sheets.length) throw new InputError('fileType', 'Use an Excel, Word, PDF, CSV or text file');
  const shared = readShared(parts.get('xl/sharedstrings.xml') ?? '');
  const styles = readStyles(parts.get('xl/styles.xml') ?? '');
  // Use the sheet with the most filled cells: the first one is sometimes a cover.
  const filled = (r: string[][]) => r.reduce((n, cells) => n + cells.filter(Boolean).length, 0);
  const rows = sheets.map(([, xml]) => readSheet(xml, shared, styles)).sort((a, b) => filled(b) - filled(a))[0];
  return { kind: 'excel', rows };
}
