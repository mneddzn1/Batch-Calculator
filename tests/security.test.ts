import test from 'node:test';
import assert from 'node:assert/strict';
import { strToU8, zipSync } from 'fflate';
import { InputError } from '../lib/core/errors.ts';
import { dictionaries } from '../lib/output/i18n.ts';
import { parseRecipeRows } from '../lib/input/import/parse-recipe.ts';
import { limit, parseText, readFile } from '../lib/input/import/read-file.ts';
import { parseBatch, parseId, parseNote, parsePrices, parseRecipe, parseUsername, safePath } from '../lib/input/validate.ts';
import { RollingLimit } from '../lib/core/rolling-limit.ts';
import { firstDemo } from '../lib/core/demo.ts';

// Files and text made to break the site. Each must be refused or read quickly.
const words = dictionaries.en.words;
const attack = async (bytes: Uint8Array, name: string) => {
  const start = Date.now();
  let result: string;
  try {
    const rows = await readFile(bytes, name);
    parseRecipeRows(rows, words, name);
    result = `read ${rows.length}`;
  } catch (e) {
    result = e instanceof InputError ? e.code : `CRASH ${e}`;
  }
  return { result, ms: Date.now() - start };
};
const word = (text: string, head = '') => strToU8(`${head}<w:document><w:body><w:p><w:r><w:t>${text}</w:t></w:r></w:p></w:body></w:document>`);
const sheet = (xml: string) => zipSync({ 'xl/worksheets/sheet1.xml': strToU8(`<worksheet><sheetData>${xml}</sheetData></worksheet>`) });

test('a zip bomb is refused before it is unpacked', async () => {
  const { result, ms } = await attack(zipSync({ 'word/document.xml': new Uint8Array(200 * 1024 * 1024) }), 'a.docx');
  assert.equal(result, 'fileBig');
  assert.ok(ms < 500, `${ms} ms`);
});

test('a zip bomb that lies about its size never fills the memory', async () => {
  const size = 200 * 1024 * 1024;
  const zip = zipSync({ 'word/document.xml': new Uint8Array(size).fill(65) });
  const view = new DataView(zip.buffer, zip.byteOffset);
  for (let i = 0; i < zip.length - 4; i++) if (view.getUint32(i, true) === size) view.setUint32(i, 1000, true);
  const before = process.memoryUsage().rss;
  const { result, ms } = await attack(zip, 'a.docx');
  assert.ok(!result.startsWith('CRASH'), result);
  assert.ok(process.memoryUsage().rss - before < 100 * 1024 * 1024);
  assert.ok(ms < 5000, `${ms} ms`);
});

test('an XML entity bomb is refused', async () => {
  const head = '<?xml version="1.0"?><!DOCTYPE x [<!ENTITY a "aaaaaaaaaa"><!ENTITY b "&a;&a;&a;&a;&a;">]>';
  assert.equal((await attack(zipSync({ 'word/document.xml': word('&b;', head) }), 'a.docx')).result, 'fileBroken');
});

test('a cell at the far end of a sheet does not build a giant table', async () => {
  const { result, ms } = await attack(sheet('<row r="1048576"><c r="XFD1048576"><v>1</v></c></row><row r="1"><c r="A1" t="str"><v>x</v></c></row>'), 'a.xlsx');
  assert.equal(result, 'read 1');
  assert.ok(ms < 200, `${ms} ms`);
});

test('broken and endless XML is read once and never hangs', async () => {
  for (const xml of ['<row '.repeat(400_000), '<c r="A1">'.repeat(300_000), '<'.repeat(2_000_000), '<v>'.repeat(500_000), 'r="A1" '.repeat(300_000), `<c ${' '.repeat(2_000_000)}`]) {
    const { result, ms } = await attack(sheet(xml), 'a.xlsx');
    assert.ok(!result.startsWith('CRASH') && ms < 1500, `${xml.slice(0, 8)}: ${result}, ${ms} ms`);
  }
});

test('no line of text can make the reader slow', () => {
  const parts = ['1', '1,1', '1 ', '1/', '1.', ',', ' ', '-', '(', ')', 'a ', 'per ', 'g ', '%', '½', 'EGP ', '1 g ', 'kg=', 'ملعقة ', '@1', '1-', 'for 1 ', 'bottle ', 'price 1 ', 'makes 1 '];
  let worst = { ms: 0, line: '' };
  for (const a of parts) for (const b of parts) for (const end of ['', 'x', '!', ' g']) {
    const line = (a + b).repeat(400).slice(0, 1000) + end;
    const start = performance.now();
    for (const rows of [parseText(line), [[line, line, line]], [['Item', 'Amount', 'Price'], [line, line, line]]]) parseRecipeRows(rows, words);
    const ms = performance.now() - start;
    if (ms > worst.ms) worst = { ms, line: a + b };
  }
  assert.ok(worst.ms < 60, `"${worst.line}" took ${worst.ms} ms`);
});

test('the size of any table is cut to what a recipe needs', () => {
  const rows = limit(Array.from({ length: 5000 }, () => Array(500).fill('x'.repeat(5000))));
  assert.deepEqual([rows.length, rows[0].length, rows[0][0].length], [600, 40, 300]);
});

test('attack text is only ever treated as text, or refused', () => {
  const evil = ["'; DROP TABLE recipes; --", "' OR '1'='1", '<script>alert(1)</script>', '{{7*7}}', '../../etc/passwd'];
  for (const s of evil) {
    assert.equal(parseRecipe({ ...firstDemo(), name: s }).recipe.name, s); // kept as plain text
    assert.throws(() => parseId(s), InputError);
    assert.throws(() => parseUsername(s), InputError);
    assert.throws(() => parseRecipe({ ...firstDemo(), bottles: s }), InputError);
    assert.throws(() => parsePrices({ prices: [{ name: 'x', packSize: s, packUnit: 'g', packPrice: 1 }] }), InputError);
    assert.throws(() => parseBatch({ ...firstDemo(), recipeId: s }), InputError);
    assert.ok(safePath(s) === '/');
  }
  for (const n of [Infinity, NaN, -1, 1e308, '1e999', [], {}, true]) assert.throws(() => parseRecipe({ ...firstDemo(), sellingPrice: n }), InputError, String(n));
  // Extra fields, such as another user's id, never get through.
  const { recipe } = parseRecipe({ ...firstDemo(), user_id: 'someone', id: 'x', __proto__: { admin: true } });
  assert.deepEqual(Object.keys(recipe).sort(), ['bottle_ml', 'bottles', 'currency', 'delivery_cost', 'energy_cost', 'labor_cost', 'name', 'overage_pct', 'selling_price']);
});

test('a message with a recipe has a limit', () => {
  assert.equal(parseNote('  hi  '), 'hi');
  assert.equal(parseNote(undefined), '');
  assert.throws(() => parseNote('x'.repeat(281)), InputError);
});

test('nobody can double a limit by timing it', () => {
  const l = new RollingLimit();
  const burst = (n: number, at: number) => Array.from({ length: n }, () => l.allow('a', 10, 60_000, at)).filter(Boolean).length;
  assert.equal(burst(50, 1_000), 10);
  assert.ok(burst(50, 60_900) === 0);
  assert.ok(burst(50, 61_100) <= 1); // just after the first minute
  assert.ok(burst(50, 91_000) <= 5); // half a minute later, half is free again
  assert.equal(burst(50, 400_000), 10); // much later, everything is
  assert.ok(l.allow('b', 10, 60_000, 1_000)); // other people are not affected
});

test('a username cannot look like another one', () => {
  for (const s of ['\u0430dmin', '\uff21dmin', '\u1d00dmin', 'adm\u0131n', 'admin\u200b', 'ad\u202emin', 'admi\u0144', 'a'.repeat(52)]) {
    assert.throws(() => parseUsername(s), InputError, JSON.stringify(s));
  }
  // The Kelvin sign turns into a plain k, so it is the same name and not a second one.
  assert.equal(parseUsername('\u212Aarim'), 'karim');
});

test('special object names in the data change nothing', () => {
  const item = (name: string) => `{"name":"${name}","amount":1,"unit":"g","packSize":3,"packUnit":"g","packPrice":1,"__proto__":{"admin":1}}`;
  const body = JSON.parse(`{"name":"x","bottles":1,"bottleMl":1,"currency":"EGP","__proto__":{"admin":1},"constructor":{"prototype":{"admin":1}},"ingredients":[${item('__proto__')},${item('constructor')}]}`);
  const { stockChanges } = parseBatch(body);
  assert.equal(({} as Record<string, unknown>).admin, undefined);
  assert.deepEqual(stockChanges.map((c) => c.name), ['__proto__', 'constructor']);
});
