import test from 'node:test';
import assert from 'node:assert/strict';
import calc from '../lib/core/calc.js';
import { DEMOS, firstDemo, randomDemo } from '../lib/core/demo.ts';
import { BACKUP_RATES, CURRENCIES, convertDraft, convertPrice, decimals } from '../lib/core/currency.ts';
import { InputError, parseBatch, parseId, parsePrices, parseRecipe, safePath } from '../lib/input/validate.ts';
import { toDraft } from '../lib/core/rows.ts';
import type { Draft } from '../lib/core/types.ts';

const run = (d: Draft) => {
  const batch = calc.calculateBatch({
    bottles: Number(d.bottles), bottleMl: d.bottleMl, overagePct: Number(d.overage), ingredients: d.ingredients,
    otherCosts: Number(d.energyCost) + Number(d.deliveryCost) + Number(d.laborCost),
  });
  return { batch, profit: calc.calculateProfit({ ...batch, costPerBottle: batch.costPerBottleExact, sellingPrice: d.sellingPrice })! };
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
  const drafts = [firstDemo(), ...Array.from({ length: 300 }, () => randomDemo('', 'en', rand))];
  for (const d of drafts) {
    const { batch, profit } = run(d);
    seen.add(d.name);
    assert.equal(batch.unpricedCount, 0, d.name);
    assert.ok(profit.marginPct! >= 38 && profit.marginPct! <= 70, `${d.name}: margin ${profit.marginPct}`);
    assert.ok(profit.breakEvenBottles! < batch.bottles, `${d.name}: must earn back the shop trip`);
    const liquid = d.ingredients.reduce((n, i) => n + (i.unit === 'ml' ? Number(i.amount) : 0), 0);
    assert.ok(liquid > Number(d.bottleMl) * 0.85 && liquid < Number(d.bottleMl) * 1.2, `${d.name}: ${liquid} ml`);
  }
  assert.equal(seen.size, DEMOS.length);
});

test('randomDemo never repeats the drink on screen', () => {
  for (const d of DEMOS) for (let i = 0; i < 50; i++) assert.notEqual(randomDemo(d.names.ar).name, d.names.en);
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
  const b = parseBatch({ ...firstDemo(), batch_profit: 999999, spend: 1 }).batch;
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

test('every demo works in every currency, with the same margin', () => {
  for (const demo of [firstDemo(), ...DEMOS.map((d) => randomDemo('', 'en', () => (DEMOS.indexOf(d) + 0.5) / DEMOS.length))]) {
    const margin = run(demo).profit.marginPct!;
    for (const code of CURRENCIES) {
      const { batch, profit } = run(convertDraft(demo, code, BACKUP_RATES));
      assert.equal(batch.unpricedCount, 0, code);
      assert.ok(Math.abs(profit.marginPct! - margin) < 2.5, `${demo.name} in ${code}: ${profit.marginPct} vs ${margin}`);
    }
  }
});

test('currency conversion is correct and safe', () => {
  const rates = { date: 'x', rates: { USD: 1, EGP: 50, KWD: 0.3, JPY: 150 } };
  assert.equal(convertPrice('100', 'EGP', 'USD', rates), '2');
  assert.equal(convertPrice('100', 'EGP', 'JPY', rates), '300');
  assert.equal(convertPrice('100', 'EGP', 'KWD', rates), '0.6');
  assert.equal(convertPrice('', 'EGP', 'USD', rates), '');
  assert.equal(convertPrice('5', 'EGP', 'EGP', rates), '5');
  assert.equal(convertPrice('5', 'LE', 'USD', rates), '5');
  assert.notEqual(convertPrice('0.1', 'EGP', 'USD', rates), '0');
  assert.equal(decimals('KWD'), 3);
  assert.equal(decimals('JPY'), 0);
  assert.equal(decimals('LE'), 2);
});
