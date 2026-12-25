import { InputError } from '../../core/errors.ts';
import { readOffice } from './office.ts';

// Runs in the visitor's own browser. Our server never opens an uploaded file,
// so a harmful file cannot harm the site or anyone else.
export const MAX_FILE_BYTES = 3 * 1024 * 1024;
const MAX_ROWS = 600;
const MAX_CELLS = 40;
const MAX_CELL = 300;

/** Splits CSV text, including "quoted, cells". Finds the separator by itself. */
export function parseCsv(text: string): string[][] {
  const first = text.slice(0, 5000).split(/\r?\n/).slice(0, 10).join('\n');
  const separator = ['\t', ';', ','].map((s) => ({ s, n: first.split(s).length })).sort((a, b) => b.n - a.n)[0].s;
  const rows: string[][] = [[]];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < text.length && rows.length <= MAX_ROWS; i++) {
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
  return text.split(/\r?\n/, MAX_ROWS * 3)
    .map((l) => l.slice(0, 1000))
    .filter((l) => !/^[\s|:\-+=_]*$/.test(l))
    .map((l) => {
      const cells = l.includes('|') ? l.trim().replace(/^\||\|$/g, '').split('|') : l.split(/\t| {3,}/);
      return cells.map((c) => c.replace(/\*\*|__/g, '').trim());
    });
}

/** Cuts anything longer than a real recipe could need. */
export const limit = (rows: string[][]) => rows
  .filter((r) => r.some((c) => c && c.trim())).slice(0, MAX_ROWS)
  .map((r) => r.slice(0, MAX_CELLS).map((c) => String(c ?? '').slice(0, MAX_CELL)));

function decodeText(bytes: Uint8Array): string {
  if (bytes[0] === 0xff && bytes[1] === 0xfe) return new TextDecoder('utf-16le').decode(bytes);
  if (bytes[0] === 0xfe && bytes[1] === 0xff) return new TextDecoder('utf-16be').decode(bytes);
  try { return new TextDecoder('utf-8', { fatal: true }).decode(bytes); }
  catch { return new TextDecoder('windows-1256').decode(bytes); } // older Arabic Windows files
}

async function readPdf(bytes: Uint8Array): Promise<string> {
  const { getDocumentProxy } = await import('unpdf');
  const pdf = await getDocumentProxy(bytes.slice());
  let text = '';
  try {
    for (let n = 1; n <= Math.min(pdf.numPages, 10) && text.length < 100_000; n++) {
      const { items } = await (await pdf.getPage(n)).getTextContent();
      for (const item of items) if ('str' in item) text += item.str + (item.hasEOL ? '\n' : '');
      text += '\n';
    }
  } finally {
    await pdf.loadingTask.destroy();
  }
  return text;
}

/** Opens a recipe file and returns its rows. Looks at the file itself, not only its name. */
export async function readFile(bytes: Uint8Array, name: string): Promise<string[][]> {
  if (!bytes.length) throw new InputError('fileEmpty', 'This file is empty');
  if (bytes.length > MAX_FILE_BYTES) throw new InputError('fileBig', 'This file is too big');
  const extension = name.toLowerCase().split('.').pop() ?? '';
  const starts = (...b: number[]) => b.every((v, i) => bytes[i] === v);
  if (starts(0xd0, 0xcf, 0x11)) throw new InputError('fileOld', 'This is an old Office file. Save it as .xlsx or .docx and try again.');
  try {
    if (starts(0x25, 0x50, 0x44, 0x46)) return limit(parseText(await readPdf(bytes)));
    if (starts(0x50, 0x4b)) {
      const { kind, rows } = readOffice(bytes);
      return limit(kind === 'excel' ? rows : rows.flatMap((r) => (r.length === 1 ? parseText(r[0]) : [r])));
    }
  } catch (e) {
    if (e instanceof InputError) throw e;
    throw new InputError('fileBroken', 'We could not open this file. It may be damaged or locked with a password.');
  }
  if (!['csv', 'tsv', 'txt', 'md', 'text', ''].includes(extension)) throw new InputError('fileType', 'Use an Excel, Word, PDF, CSV or text file');
  const text = decodeText(bytes).replace(/^\ufeff/, '');
  if (text.includes('\u0000')) throw new InputError('fileType', 'Use an Excel, Word, PDF, CSV or text file');
  return limit(extension === 'csv' || extension === 'tsv' ? parseCsv(text) : parseText(text));
}
