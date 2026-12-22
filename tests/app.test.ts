import test from 'node:test';
import assert from 'node:assert/strict';
import calc from '../lib/calc.js';
import { DEMOS, firstDemo, randomDemo } from '../lib/demo.ts';
import { InputError, parseBatch, parseId, parsePrices, parseRecipe, safePath, toDraft } from '../lib/validate.ts';
import type { Draft } from '../lib/types.ts';

const run = (d: Draft) => {
  const batch = calc.calculateBatch({
    bottles: Number(d.bottles), bottleMl: d.bottleMl, overagePct: Number(d.overage), ingredients: d.ingredients,
  });
  return { batch, profit: calc.calculateProfit({ ...batch, sellingPrice: d.sellingPrice })! };
};

test('calculateProfit works out profit, margin and break-even', () => {
  assert.deepEqual(calc.calculateProfit({ costPerBottle: 12, sellingPrice: '30', bottles: 100, spend: 1500 }), {
    sellingPrice: 30, profitPerBottle: 18, marginPct: 60, revenue: 3000, batchProfit: 1800, breakEvenBottles: 50,
  });
  assert.equal(calc.calculateProfit({ costPerBottle: 12, sellingPrice: '', bottles: 1, spend: 1 }), null);
  const loss = calc.calculateProfit({ costPerBottle: 12, sellingPrice: 10, bottles: 10, spend: 100 })!;
  assert.equal(loss.batchProfit, -20);
  assert.equal(loss.marginPct, -20);
  assert.equal(calc.calculateProfit({ costPerBottle: 5, sellingPrice: 0, bottles: 1, spend: 5 })!.marginPct, null);
  assert.throws(() => calc.calculateProfit({ costPerBottle: 5, sellingPrice: -1, bottles: 1, spend: 5 }), /Selling price/);
});

test('every demo gives sensible, fully priced numbers', () => {
  let seed = 1;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const seen = new Set<string>();
  const drafts = [firstDemo(), ...Array.from({ length: 300 }, () => randomDemo('', rand))];
  for (const d of drafts) {
    const { batch, profit } = run(d);
    seen.add(d.name);
    assert.equal(batch.unpricedCount, 0, d.name);
    assert.ok(profit.marginPct! >= 40 && profit.marginPct! <= 70, `${d.name}: margin ${profit.marginPct}`);
    assert.ok(profit.breakEvenBottles! < batch.bottles, `${d.name}: must earn back the shop trip`);
    const liquid = d.ingredients.reduce((n, i) => n + (i.unit === 'ml' ? Number(i.amount) : 0), 0);
    assert.ok(liquid > Number(d.bottleMl) * 0.85 && liquid < Number(d.bottleMl) * 1.2, `${d.name}: ${liquid} ml`);
  }
  assert.equal(seen.size, DEMOS.length);
});

test('randomDemo never repeats the drink on screen', () => {
  for (const d of DEMOS) for (let i = 0; i < 50; i++) assert.notEqual(randomDemo(d.name).name, d.name);
});

test('a recipe survives being saved and loaded', () => {
  const d = firstDemo();
  const { recipe, items } = parseRecipe(d);
  assert.deepEqual(toDraft({ ...recipe, id: 'x' }, items), { ...d, recipeId: 'x' });
});

test('the server rejects bad recipes', () => {
  const bad = (change: object) => assert.throws(() => parseRecipe({ ...firstDemo(), ...change }), InputError);
  bad({ name: ' ' });
  bad({ name: 'x'.repeat(81) });
  bad({ bottles: 0 });
  bad({ bottles: 1.5 });
  bad({ bottleMl: '' });
  bad({ overage: 101 });
  bad({ sellingPrice: -1 });
  bad({ ingredients: 'no' });
  bad({ ingredients: Array(61).fill(firstDemo().ingredients[0]) });
  bad({ ingredients: [{ ...firstDemo().ingredients[0], unit: 'stone' }] });
  bad({ ingredients: [{ ...firstDemo().ingredients[0], packSize: 0 }] });
  assert.throws(() => parseRecipe(null), InputError);
});

test('batch numbers come from the server, not the browser', () => {
  const b = parseBatch({ ...firstDemo(), batch_profit: 999999, spend: 1 });
  const { batch, profit } = run(firstDemo());
  assert.equal(b.spend, batch.spend);
  assert.equal(b.batch_profit, profit.batchProfit);
  assert.throws(() => parseBatch({ ...firstDemo(), ingredients: [] }), InputError);
});

test('prices are checked, and duplicates keep the last one', () => {
  const p = { name: 'Sugar', packSize: '1', packUnit: 'kg', packPrice: '35', currency: 'EGP' };
  const out = parsePrices({ prices: [p, { ...p, name: ' sugar ', packPrice: '36' }] });
  assert.equal(out.length, 1);
  assert.equal(out[0].pack_price, 36);
  assert.throws(() => parsePrices({ prices: [{ ...p, packPrice: '' }] }), InputError);
  assert.throws(() => parsePrices({ prices: [] }), InputError);
});

test('ids and redirects are safe', () => {
  assert.throws(() => parseId("1' or 1=1"), InputError);
  assert.equal(safePath('/recipes'), '/recipes');
  for (const p of ['//evil.com', '/\\evil.com', 'https://evil.com', '', null]) assert.equal(safePath(p), '/');
});
