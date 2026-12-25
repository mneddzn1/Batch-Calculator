import test from 'node:test';
import assert from 'node:assert/strict';
import calc from '../lib/core/calc.js';
import { BACKUP_RATES } from '../lib/core/currency.ts';
import { firstDemo, translateDemo } from '../lib/core/demo.ts';
import { toCsv } from '../lib/output/export.ts';
import { money, percent, quantity } from '../lib/output/format.ts';
import { dictionaries, errorText } from '../lib/output/i18n.ts';
import { findPriceAlerts } from '../lib/core/price-alerts.ts';
import { calculateRow } from '../lib/core/rows.ts';
import { InputError, parseBatch, parseRecipe, parseSold, parseStock, parseUsername } from '../lib/input/validate.ts';

const sugar = { name: 'Sugar', amount: 30, unit: 'g', packSize: 1, packUnit: 'kg', packPrice: 35 };

test('stock is used before anything is bought, and the leftovers add up', () => {
  const plain = calc.calculateBatch({ bottles: 100, ingredients: [sugar] });
  assert.equal(plain.rows[0].packs!.count, 3);
  assert.deepEqual(plain.stockChanges, []); // exactly 3 kg, nothing left

  const some = calc.calculateBatch({ bottles: 100, ingredients: [sugar], stock: [{ name: ' sugar ', unit: 'g', amount: 850 }] });
  assert.deepEqual(some.rows[0].fromStock, { amount: 850, unit: 'g' });
  assert.equal(some.rows[0].packs!.count, 3); // still needs 2150 g
  assert.equal(some.rows[0].packs!.leftover.amount, 850);
  assert.deepEqual(some.stockChanges, []); // used 850, 850 left again
  assert.equal(some.costPerBottleExact, plain.costPerBottleExact); // stock is not free, it was paid for before

  const enough = calc.calculateBatch({ bottles: 100, ingredients: [sugar], stock: [{ name: 'Sugar', unit: 'g', amount: 5000 }] });
  assert.equal(enough.rows[0].packs!.count, 0);
  assert.equal(enough.spend, 0);
  assert.deepEqual(enough.stockChanges, [{ name: 'Sugar', unit: 'g', delta: -3000 }]);
});

test('two rows with the same name share one stock and one pack', () => {
  const r = calc.calculateBatch({ bottles: 10, ingredients: [sugar, { ...sugar, amount: 20 }] });
  assert.equal(r.rows[0].packs!.count, 1); // 300 g from a 1 kg bag
  assert.equal(r.rows[1].packs!.count, 0); // 200 g from the same bag
  assert.equal(r.spend, 35);
  assert.deepEqual(r.stockChanges, [{ name: 'Sugar', unit: 'g', delta: 500 }]);
});

test('stock of another kind is never mixed in', () => {
  const r = calc.calculateBatch({ bottles: 10, ingredients: [sugar], stock: [{ name: 'Sugar', unit: 'pcs', amount: 99 }] });
  assert.equal(r.rows[0].fromStock.amount, 0);
});

test('other costs are shared by all bottles', () => {
  const r = calc.calculateBatch({ bottles: 100, ingredients: [sugar], otherCosts: '250' });
  assert.equal(r.costPerBottleExact, 1.05 + 2.5);
  assert.equal(r.spend, 105); // the shop trip itself does not change
  assert.throws(() => calc.calculateBatch({ bottles: 1, ingredients: [], otherCosts: -1 }), /Other costs/);
});

test('the suggested price always reaches the margin asked for', () => {
  assert.equal(calc.suggestPrice(13.34, 50), 27);
  assert.equal(calc.suggestPrice(0.27, 50), 0.54);
  assert.equal(calc.suggestPrice(1.234, 40), 2.1);
  assert.equal(calc.suggestPrice(5200, 50, 0), 10500);
  assert.equal(calc.suggestPrice(0, 50), null);
  assert.equal(calc.suggestPrice(10, 96), null);
  for (let c = 0.01; c < 5e5; c *= 1.37) for (const m of [0, 10, 33, 50, 80, 95]) {
    const price = calc.suggestPrice(c, m, 3)!;
    const real = ((price - c) / price) * 100;
    assert.ok(real >= m - 1e-6, `${c} at ${m}%: ${price}`);
    if (c > 1) assert.ok(price <= (c / (1 - m / 100)) * 1.11, `${c} at ${m}%: ${price} is too high`);
  }
});

test('tiny vitamin amounts are not lost', () => {
  const r = calc.calculateBatch({ bottles: 100, ingredients: [{ name: 'B12', amount: 0.0025, unit: 'mg' }] });
  assert.equal(r.rows[0].exact.amount, 0.00025);
  assert.equal(quantity(0.00025, 'g', 'en'), '0.25 mg');
  assert.equal(quantity(3150, 'g', 'en'), '3.15 kg');
});

test('a batch is worked out with the real stock, only when asked', () => {
  const stock = [{ id: 'x', name: 'Sugar', unit: 'g' as const, amount: 99999 }];
  const change = (b: object) => parseBatch({ ...firstDemo(), ...b }, stock).stockChanges.find((c) => c.name === 'Sugar')!.delta;
  assert.equal(change({ useStock: true }), -3150);
  assert.equal(change({}), 850);
});

test('a price change shows what it does to each recipe', () => {
  const { recipe, items } = parseRecipe({ ...firstDemo(), energyCost: '', deliveryCost: '', laborCost: '' });
  const saved = [{ ...recipe, id: '1', items }, { ...recipe, id: '2', name: 'No sugar', items: items.filter((i) => i.name !== 'Sugar') }];
  const old = { name: 'sugar', pack_size: 1, pack_unit: 'kg' as const, pack_price: 35, currency: 'EGP' };
  const now = { ...old, name: 'Sugar', pack_size: 500, pack_unit: 'g' as const, pack_price: 21, updated_at: '' };
  const [a, ...more] = findPriceAlerts([old], [now], saved, BACKUP_RATES);
  assert.equal(more.length, 0);
  assert.equal(a.pct, 20);
  assert.equal(a.from, 35);
  assert.equal(a.to, 42);
  assert.deepEqual(a.recipes.map((r) => r.name), ['Lemon mint']);
  assert.ok(a.recipes[0].marginAfter! < a.recipes[0].marginBefore!);
  const again = calculateRow(recipe, items.map((i) => (i.name === 'Sugar' ? { ...i, pack_price: 42 } : i)));
  assert.equal(a.recipes[0].marginAfter, again.profit!.marginPct);
  // The same price in another pack or currency is not news.
  assert.deepEqual(findPriceAlerts([old], [{ ...now, pack_price: 17.5 }], saved, BACKUP_RATES), []);
  const usd = { ...old, currency: 'USD', pack_price: 35 / BACKUP_RATES.rates.EGP, updated_at: '' };
  assert.deepEqual(findPriceAlerts([old], [usd], saved, BACKUP_RATES), []);
  assert.deepEqual(findPriceAlerts([], [now], saved, BACKUP_RATES), []);
});

test('usernames, stock and sold bottles are checked', () => {
  assert.equal(parseUsername(' Mostafa_7 '), 'mostafa_7');
  for (const u of ['ab', 'has space', 'عربي', 'x'.repeat(21), null]) assert.throws(() => parseUsername(u), InputError);
  assert.deepEqual({ ...parseStock({ name: 'Sugar', amount: '2.5', unit: 'kg' }), updated_at: '' }, { name: 'Sugar', amount: 2500, unit: 'g', updated_at: '' });
  assert.throws(() => parseStock({ name: 'Sugar', amount: '', unit: 'kg' }), InputError);
  assert.equal(parseSold({ sold: '40' }, 100), 40);
  for (const n of [101, 1.5, -1, 'x']) assert.throws(() => parseSold({ sold: n }, 100), InputError);
});

test('a downloaded recipe cannot run formulas in Excel', () => {
  const csv = toCsv({ ...firstDemo(), name: '=HYPERLINK("http://evil")' });
  assert.ok(csv.includes('"\'=HYPERLINK(""http://evil"")"'));
});

test('English and Arabic have exactly the same texts', () => {
  const shape = (v: unknown): unknown => (Array.isArray(v) ? v.length : typeof v === 'object' && v ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, shape(x)])) : typeof v);
  assert.deepEqual(shape(dictionaries.ar), shape(dictionaries.en));
  const words = (v: unknown): string[] => (typeof v === 'string' ? [v] : typeof v === 'function' ? [String(v)] : v && typeof v === 'object' ? Object.values(v).flatMap(words) : []);
  for (const d of Object.values(dictionaries)) for (const w of words(d)) assert.ok(!/[\u2013\u2014]/.test(w), w);
});

test('every error code has a message', () => {
  const t = dictionaries.ar;
  assert.match(errorText(t, { code: 'itemPackUnit', params: { name: 'سكر', packUnit: 'L', unit: 'g' } }), /لتر.*جم/);
  assert.equal(errorText(t, { code: 'constructor' }), t.errors.generic({}));
  assert.equal(errorText(t, new Error('x')), t.errors.generic({}));
});

test('Arabic counts and numbers read correctly', () => {
  const { bottlesN } = dictionaries.ar.calc;
  assert.deepEqual([1, 2, 3, 10, 11, 100, 103].map(bottlesN), ['زجاجة واحدة', 'زجاجتان', '3 زجاجات', '10 زجاجات', '11 زجاجة', '100 زجاجة', '103 زجاجات']);
  assert.equal(money(16.5, 'EGP', 'ar'), '\u206616.50\u2069 جنيه');
  assert.equal(money(16.5, 'EGP', 'en'), '16.50 EGP');
  assert.equal(percent(55.55, 'en'), '55.6%');
  const d = firstDemo('en');
  assert.deepEqual(translateDemo(d, 'ar'), firstDemo('ar'));
  assert.deepEqual(translateDemo(firstDemo('ar'), 'en'), d);
});

test('pieces are always whole', () => {
  const r = calc.calculateBatch({ bottles: 150, overagePct: 5, ingredients: [{ name: 'Lid', amount: 1, unit: 'pcs', packSize: 100, packUnit: 'pcs', packPrice: 60 }] });
  assert.equal(r.rows[0].exact.amount, 158); // not 157.5
  assert.equal(r.rows[0].packs!.leftover.amount, 42);
});
