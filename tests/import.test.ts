import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { zipSync, strToU8 } from 'fflate';
import calc from '../lib/core/calc.js';
import { BACKUP_RATES } from '../lib/core/currency.ts';
import { DEMOS, firstDemo, randomDemo } from '../lib/core/demo.ts';
import { InputError } from '../lib/core/errors.ts';
import { toCsv } from '../lib/output/export.ts';
import { dictionaries } from '../lib/output/i18n.ts';
import { lookUp } from '../lib/input/import/catalog.ts';
import { parseRecipeRows, toNumber } from '../lib/input/import/parse-recipe.ts';
import { fillPrices } from '../lib/input/import/prices.ts';
import { parseText, readFile } from '../lib/input/import/read-file.ts';
import type { Draft } from '../lib/core/types.ts';

const words = dictionaries.en.words;
const file = async (name: string) => parseRecipeRows(await readFile(readFileSync(new URL(`fixtures/${name}`, import.meta.url)), name), words, name);
const text = (s: string) => parseRecipeRows(parseText(s), words, 'recipe.txt');
const amounts = (d: Draft) => Object.fromEntries(d.ingredients.map((i) => [i.name, i.amount && `${i.amount} ${i.unit}`]));

test('Excel: finds the right sheet, the header, mg amounts and prices per kg', async () => {
  const { draft, notes } = (await file('energy.xlsx'))!;
  assert.equal(draft.name, 'Energy drink');
  assert.equal(draft.bottleMl, '250');
  assert.equal(draft.sellingPrice, '60');
  assert.equal(draft.currency, 'EGP');
  assert.deepEqual(amounts(draft), {
    Sugar: '27 g', Taurine: '1 g', Caffeine: '80 mg', Glucuronolactone: '600 mg', 'Citric acid': '1.8 g', 'Vitamin B12': '0.005 mg',
    'Filtered water': '232 ml', Bottle: '1 pcs', Lid: '1 pcs', Label: '1 pcs',
  });
  const sugar = draft.ingredients[0];
  assert.deepEqual([sugar.packSize, sugar.packUnit, sugar.packPrice], ['1', 'kg', '36']);
  assert.deepEqual(notes.map((n) => n.code), ['addedWater', 'addedPackaging']);
});

test('Word: an Arabic table with Arabic digits, for 20 bottles', async () => {
  const { draft } = (await file('karkade.docx'))!;
  assert.equal(draft.name, 'كركديه بالزنجبيل');
  assert.equal(draft.bottles, '20');
  assert.equal(draft.bottleMl, '330');
  assert.equal(draft.sellingPrice, '35');
  const a = amounts(draft);
  assert.deepEqual([a['كركديه'], a['سكر'], a['زنجبيل'], a['ماء']], ['9 g', '30 g', '2 g', '300 ml']);
});

test('Word: a bullet list, without reading the method', async () => {
  const { draft } = (await file('icedtea.docx'))!;
  assert.equal(draft.name, 'Iced tea');
  assert.deepEqual(amounts(draft), { 'black tea': '1.65 g', sugar: '24.75 g', lemons: '0.33 pcs', water: '305.25 ml', Bottle: '1 pcs', Lid: '1 pcs', Label: '1 pcs' });
});

test('PDF: amounts per 100 ml become amounts per bottle', async () => {
  const { draft } = (await file('sports.pdf'))!;
  const a = amounts(draft);
  assert.deepEqual([a.Sugar, a.Salt, a['Citric acid']], ['30 g', '600 mg', '1 g']);
  assert.equal(draft.sellingPrice, '28');
});

test('CSV with semicolons and decimal commas', async () => {
  const { draft } = (await file('european.csv'))!;
  assert.equal(amounts(draft).Sugar, '30.5 g');
  assert.equal(draft.ingredients[0].packPrice, '35.5');
  assert.equal(amounts(draft)['Syrup; red'], '10 ml');
});

test('a file that is not a recipe gives nothing', async () => {
  assert.equal(await file('letter.txt'), null);
  assert.equal(text(''), null);
});

test('numbers in every common way of writing them', () => {
  const cases: [string, number][] = [['1 1/2', 1.5], ['3/4', 0.75], ['1,000', 1000], ['1,234,567.5', 1234567.5], ['0,5', 0.5], ['2,25', 2.25], ['0,125', 0.125], ['.5', 0.5]];
  for (const [s, n] of cases) assert.equal(toNumber(s), n, s);
});

test('single lines are read correctly', () => {
  const one = (line: string) => amounts(text(`Per bottle\nBottle size: 500 ml\n${line}`)!.draft);
  assert.equal(one('- 1 1/2 tsp salt').salt, '9 g');
  assert.equal(one('2-3 g citric acid')['citric acid'], '3 g');
  assert.equal(one('Sugar (27 g)').Sugar, '27 g');
  assert.equal(one('Niacin 20mg (125% DV)').Niacin, '20 mg');
  assert.equal(one('Vitamin B12: 5 mcg')['Vitamin B12'], '0.005 mg');
  assert.equal(one('Citric acid 0.2%')['Citric acid'], '1 g');
  assert.equal(one('a pinch of salt').salt, '300 mg');
  assert.equal(one('Sugar 30 g @ 36 EGP/kg').Sugar, '30 g');
  assert.equal(one('سكر: ٣٠ جرام')['سكر'], '30 g');
  assert.equal(one('ملعقة كبيرة سكر')['سكر'], '12.75 g');
});

test('a batch in liters is scaled down, and says so when it had to guess', () => {
  const known = text('Cola\nBatch size: 100 L\nSugar 10.5 kg\nWater 92 L')!;
  assert.equal(amounts(known.draft).Sugar, '34.65 g');
  assert.ok(!known.notes.some((n) => n.code.startsWith('assumed')));
  assert.ok(text('2 liters milk\n200 g sugar')!.notes.some((n) => n.code === 'assumedBatch'));
  assert.ok(text('40 ml lemon juice\n30 g sugar')!.notes.some((n) => n.code === 'assumedOne'));
});

test('a list with missing amounts keeps the names and says what is missing', () => {
  const { draft, notes } = text('Ingredients: Water, Sucrose, Taurine (0.4%), Flavours, Caffeine (0.03%)')!;
  assert.equal(amounts(draft).Taurine, '1.32 g');
  assert.equal(amounts(draft).Sucrose, '');
  assert.deepEqual(notes.find((n) => n.code === 'noAmount'), { code: 'noAmount', count: 2 });
});

test('names find the right price', () => {
  const price = (n: string) => lookUp(n)?.price;
  assert.equal(price('Natural orange flavor'), 220);
  assert.equal(price('Pineapple'), 90);
  assert.equal(price('Glass bottle'), 288);
  assert.equal(price('Coconut water'), 140);
  assert.equal(price('Sodium citrate'), 150);
  assert.equal(price('ملح ليمون'), 85);
  assert.equal(price('لبن'), 45);
  assert.equal(price('Selling price'), undefined);
  assert.equal(price('Unobtainium'), undefined);
  // Every demo item is known, and our estimate is close to the demo's own price.
  for (const d of DEMOS) for (const i of d.items) for (const name of Object.values(i.names)) {
    const known = lookUp(name);
    assert.ok(known, name);
    const per = (size: number, unit: string, p: number) => p / calc.toBase(size, unit).amount;
    const ratio = per(known.packSize, known.packUnit, known.price) / per(Number(i.item.packSize), i.item.packUnit, Number(i.item.packPrice));
    assert.ok(ratio > 0.6 && ratio < 1.7, `${name}: ${ratio}`);
  }
});

test('prices: the file wins, then the price book, then a marked estimate', () => {
  const { draft } = text('Per bottle\nSugar 30 g @ 40 EGP/kg\nSalt 1 g\nTaurine 1 g\nUnobtainium 5 g')!;
  const book = [{ id: '1', name: 'salt', pack_size: 500, pack_unit: 'g' as const, pack_price: 1, currency: 'USD' }];
  const { items, missing } = fillPrices(draft.ingredients, book, 'EGP', BACKUP_RATES);
  const by = Object.fromEntries(items.map((i) => [i.name, i]));
  assert.equal(by.Sugar.packPrice, '40');
  assert.ok(!by.Sugar.estimated && !by.Salt.estimated && by.Taurine.estimated);
  assert.ok(Number(by.Salt.packPrice) > 40);
  assert.equal(by.Unobtainium.packPrice, '');
  assert.equal(missing, 1);
});

test('a downloaded recipe can be uploaded again without any change', async () => {
  const drafts = [firstDemo('en'), firstDemo('ar'), ...DEMOS.map((d, n) => randomDemo('', n % 2 ? 'ar' : 'en', () => (n + 0.5) / DEMOS.length))];
  drafts.push({ ...firstDemo(), currency: 'USD', name: 'Lemon, "mint" & co', ingredients: firstDemo().ingredients.map((i, n) => (n ? i : { ...i, estimated: true })) });
  for (const d of drafts) {
    const rows = await readFile(new TextEncoder().encode('\ufeff' + toCsv(d)), 'x.csv');
    assert.deepEqual(parseRecipeRows(rows, words)!.draft, d, d.name);
  }
});

test('bad files give a clear reason', async () => {
  const code = async (bytes: Uint8Array, name: string) => {
    try { await readFile(bytes, name); return 'ok'; } catch (e) { return e instanceof InputError ? e.code : String(e); }
  };
  assert.equal(await code(new Uint8Array(), 'a.txt'), 'fileEmpty');
  assert.equal(await code(new Uint8Array(3 * 1024 * 1024 + 1), 'a.txt'), 'fileBig');
  assert.equal(await code(new Uint8Array([0xd0, 0xcf, 0x11, 0xe0]), 'a.xls'), 'fileOld');
  assert.equal(await code(new Uint8Array([0x89, 0x50, 0x4e, 0x47]), 'a.png'), 'fileType');
  assert.equal(await code(new Uint8Array([0x50, 0x4b, 3, 4, 9, 9]), 'a.xlsx'), 'fileBroken');
  assert.equal(await code(strToU8('%PDF-1.7 nonsense'), 'a.pdf'), 'fileBroken');
  assert.equal(await code(zipSync({ 'a.txt': strToU8('hi') }), 'a.zip'), 'fileType');
  assert.equal(await code(zipSync({ 'xl/worksheets/sheet1.xml': new Uint8Array(50 * 1024 * 1024) }), 'bomb.xlsx'), 'fileBig');
});
