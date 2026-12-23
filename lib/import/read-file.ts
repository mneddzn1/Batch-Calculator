import { strFromU8, unzipSync } from 'fflate';
import { InputError } from '../errors.ts';

export const MAX_FILE_BYTES = 3 * 1024 * 1024;
const MAX_UNZIPPED = 40 * 1024 * 1024;
const MAX_ROWS = 2000;

const decodeXml = (s: string) => s
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&nbsp;/g, ' ')
  .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Math.min(Number(n), 0x10ffff))).replace(/&amp;/g, '&');

/** Office files are zip files. This refuses ones that would unpack to a huge size. */
function checkZip(bytes: Uint8Array) {
  let total = 0;
  try {
    unzipSync(bytes, { filter: (f) => { total += f.originalSize; return false; } });
  } catch {
    throw new InputError('fileBroken', 'We could not open this file. It may be damaged.');
  }
  if (total > MAX_UNZIPPED) throw new InputError('fileBig', 'This file is too big');
}

/** Splits CSV text, including "quoted, cells". Finds the separator by itself. */
export function parseCsv(text: string): string[][] {
  const first = text.split(/\r?\n/).slice(0, 10).join('\n');
  const separator = ['\t', ';', ','].map((s) => ({ s, n: first.split(s).length })).sort((a, b) => b.n - a.n)[0].s;
  const rows: string[][] = [[]];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; } else if (c === '"') quoted = false; else cell += c;
    } else if (c === '"' && !cell) quoted = true;
    else if (c === separator) { rows[rows.length - 1].push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      rows[rows.length - 1].push(cell); cell = ''; rows.push([]);
    } else cell += c;
  }
  rows[rows.length - 1].push(cell);
  return rows;
}

/** Plain text: tabs and | make cells, anything else is one line. */
export function parseText(text: string): string[][] {
  return text.split(/\r?\n/)
    .filter((l) => !/^[\s|:\-+=_]*$/.test(l))
    .map((l) => {
      const cells = l.includes('|') ? l.replace(/^\s*\||\|\s*$/g, '').split('|') : l.split(/\t| {3,}/);
      return cells.map((c) => c.replace(/\*\*|__/g, '').trim());
    });
}

/** Word becomes HTML first, so tables keep their columns. */
export function htmlToRows(html: string): string[][] {
  const text = (s: string) => decodeXml(s.replace(/<br\s*\/?>/g, '\n').replace(/<[^>]+>/g, '')).trim();
  const rows: string[][] = [];
  for (const [block, tag] of html.matchAll(/<(tr|p|li|h[1-6])\b[^>]*>[\s\S]*?<\/\1>/g)) {
    if (tag === 'tr') rows.push([...block.matchAll(/<t[dh]\b[^>]*>([\s\S]*?)<\/t[dh]>/g)].map((m) => text(m[1])));
    else for (const line of text(block).split('\n')) rows.push(...parseText(line));
  }
  return rows;
}

function decodeText(bytes: Uint8Array): string {
  if (bytes[0] === 0xff && bytes[1] === 0xfe) return new TextDecoder('utf-16le').decode(bytes);
  if (bytes[0] === 0xfe && bytes[1] === 0xff) return new TextDecoder('utf-16be').decode(bytes);
  try { return new TextDecoder('utf-8', { fatal: true }).decode(bytes); }
  catch { return new TextDecoder('windows-1256').decode(bytes); } // older Arabic Windows files
}

/** Opens a recipe file and returns its rows. Looks at the file itself, not only its name. */
export async function readFile(bytes: Uint8Array, name: string): Promise<string[][]> {
  if (!bytes.length) throw new InputError('fileEmpty', 'This file is empty');
  if (bytes.length > MAX_FILE_BYTES) throw new InputError('fileBig', 'This file is too big');
  const extension = name.toLowerCase().split('.').pop() ?? '';
  const isZip = bytes[0] === 0x50 && bytes[1] === 0x4b;
  const isPdf = strFromU8(bytes.slice(0, 5)) === '%PDF-';
  const isOldOffice = bytes[0] === 0xd0 && bytes[1] === 0xcf;
  if (isOldOffice) throw new InputError('fileOld', 'This is an old Office file. Save it as .xlsx or .docx and try again.');

  let rows: string[][];
  try {
    if (isPdf) {
      const { extractText, getDocumentProxy } = await import('unpdf');
      const { text } = await extractText(await getDocumentProxy(bytes.slice()), { mergePages: true });
      rows = parseText(text);
    } else if (isZip) {
      checkZip(bytes);
      const names = Object.keys(unzipSync(bytes, { filter: (f) => f.name === '[Content_Types].xml' || /^(xl|word)\/(workbook|document)\.xml$/.test(f.name) }));
      if (names.includes('xl/workbook.xml')) {
        const { default: readExcel } = await import('read-excel-file/node');
        const sheets = await readExcel(Buffer.from(bytes));
        // Use the sheet with the most filled cells: the first one is sometimes a cover.
        const score = (r: unknown[][]) => r.flat().filter((c) => c !== null && c !== '').length;
        const best = sheets.map((s) => s.data as unknown[][]).sort((a, b) => score(b) - score(a))[0] ?? [];
        rows = best.map((r) => r.map((c) => (c === null || c === undefined ? '' : c instanceof Date ? '' : typeof c === 'number' ? String(Number(c.toPrecision(12))) : String(c))));
      } else if (names.includes('word/document.xml')) {
        const { default: mammoth } = await import('mammoth');
        rows = htmlToRows((await mammoth.convertToHtml({ buffer: Buffer.from(bytes) })).value);
      } else throw new InputError('fileType', 'Use an Excel, Word, PDF, CSV or text file');
    } else if (['csv', 'tsv', 'txt', 'md', 'text', ''].includes(extension)) {
      const text = decodeText(bytes).replace(/^\ufeff/, '');
      if (text.includes('\u0000')) throw new InputError('fileType', 'Use an Excel, Word, PDF, CSV or text file');
      rows = extension === 'csv' || extension === 'tsv' ? parseCsv(text) : parseText(text);
    } else throw new InputError('fileType', 'Use an Excel, Word, PDF, CSV or text file');
  } catch (e) {
    if (e instanceof InputError) throw e;
    throw new InputError('fileBroken', 'We could not open this file. It may be damaged or locked with a password.');
  }
  return rows.slice(0, MAX_ROWS);
}
