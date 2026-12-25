// Run with:  node --test
// Uses Node's built-in test runner, so there is nothing to install.
 
const test = require('node:test');
const assert = require('node:assert/strict');
const calc = require('../lib/core/calc.js');
 
test('toBase converts mg and kg to grams, L to ml, keeps pieces', () => {
  assert.deepEqual(calc.toBase(150, 'mg'), { amount: 0.15, unit: 'g' });
  assert.deepEqual(calc.toBase(2, 'kg'), { amount: 2000, unit: 'g' });
  assert.deepEqual(calc.toBase(1.5, 'L'), { amount: 1500, unit: 'ml' });
  assert.deepEqual(calc.toBase(1, 'pcs'), { amount: 1, unit: 'pcs' });
});
 
test('toBase rejects unknown units and bad amounts', () => {
  assert.throws(() => calc.toBase(1, 'cups'), /Unknown unit/);
  assert.throws(() => calc.toBase(-1, 'g'));
  assert.throws(() => calc.toBase(NaN, 'g'));
});
 
test('batchTotal multiplies per-bottle amount by bottles', () => {
  assert.equal(calc.batchTotal(2, 100), 200);
  assert.equal(calc.batchTotal(0.1, 3), 0.3); // no 0.30000000000000004
});
 
test('batchTotal adds extra % for waste', () => {
  assert.equal(calc.batchTotal(10, 100, 5), 1050);
  assert.equal(calc.batchTotal(10, 100, 0), 1000);
});
 
test('batchTotal rejects bad bottle counts and extra %', () => {
  assert.throws(() => calc.batchTotal(1, 0), /whole number/);
  assert.throws(() => calc.batchTotal(1, 2.5), /whole number/);
  assert.throws(() => calc.batchTotal(1, 10, -5), /Extra/);
  assert.throws(() => calc.batchTotal(1, 10, 150), /Extra/);
});
 
test('purchaseRound always rounds UP to a shopping step', () => {
  assert.deepEqual(calc.purchaseRound(0.15, 'g'), { amount: 0.2, unit: 'g' });
  assert.deepEqual(calc.purchaseRound(7.2, 'g'), { amount: 8, unit: 'g' });
  assert.deepEqual(calc.purchaseRound(41, 'g'), { amount: 45, unit: 'g' });
  assert.deepEqual(calc.purchaseRound(301, 'g'), { amount: 350, unit: 'g' });
});
 
test('purchaseRound keeps exact multiples as they are', () => {
  assert.deepEqual(calc.purchaseRound(50, 'g'), { amount: 50, unit: 'g' });
  assert.deepEqual(calc.purchaseRound(10, 'g'), { amount: 10, unit: 'g' });
  assert.deepEqual(calc.purchaseRound(0.3, 'g'), { amount: 0.3, unit: 'g' });
});
 
test('purchaseRound shows big amounts in kg and L, pieces as whole numbers', () => {
  assert.deepEqual(calc.purchaseRound(1234, 'g'), { amount: 1.3, unit: 'kg' });
  assert.deepEqual(calc.purchaseRound(1000, 'g'), { amount: 1, unit: 'kg' });
  assert.deepEqual(calc.purchaseRound(2050, 'ml'), { amount: 2.1, unit: 'L' });
  assert.deepEqual(calc.purchaseRound(0, 'g'), { amount: 0, unit: 'g' });
  assert.deepEqual(calc.purchaseRound(102.5, 'pcs'), { amount: 103, unit: 'pcs' });
  assert.deepEqual(calc.purchaseRound(100, 'pcs'), { amount: 100, unit: 'pcs' });
});
 
test('packsNeeded rounds up to whole packs and reports leftover', () => {
  assert.deepEqual(calc.packsNeeded(630, 250), { count: 3, leftover: 120 });
  assert.deepEqual(calc.packsNeeded(500, 250), { count: 2, leftover: 0 });
  assert.deepEqual(calc.packsNeeded(0, 250), { count: 0, leftover: 0 });
  assert.throws(() => calc.packsNeeded(10, 0), /Pack size/);
});
 
test('calculateBatch builds one row per filled ingredient', () => {
  const result = calc.calculateBatch({
    bottles: 100,
    overagePct: 0,
    ingredients: [
      { name: 'Ingredient A', amount: 3, unit: 'g' },
      { name: 'Ingredient B', amount: 120, unit: 'mg' },
      { name: 'Flavor', amount: 2, unit: 'ml' },
      { name: 'Left blank', amount: '', unit: 'g' },
      { name: '', amount: 5, unit: 'g' }
    ]
  });
  assert.equal(result.totalLiquidL, 50);
  assert.equal(result.rows.length, 3);
  assert.deepEqual(result.rows[0].exact, { amount: 300, unit: 'g' });
  assert.deepEqual(result.rows[0].buy, { amount: 300, unit: 'g' });
  assert.deepEqual(result.rows[1].exact, { amount: 12, unit: 'g' });
  assert.deepEqual(result.rows[1].buy, { amount: 15, unit: 'g' });
  assert.deepEqual(result.rows[2].buy, { amount: 200, unit: 'ml' });
  assert.equal(result.unpricedCount, 3);
});
 
test('calculateBatch accepts amounts typed as text (from form inputs)', () => {
  const result = calc.calculateBatch({
    bottles: 10,
    ingredients: [{ name: 'X', amount: '1.5', unit: 'g', packSize: '', packPrice: '' }]
  });
  assert.deepEqual(result.rows[0].exact, { amount: 15, unit: 'g' });
  assert.equal(result.rows[0].packs, null);
});
 
test('calculateBatch works out packs, money spent and cost per bottle', () => {
  const result = calc.calculateBatch({
    bottles: 100,
    overagePct: 5,
    ingredients: [
      // 6 g x 100 x 1.05 = 630 g, sold in 250 g bags at 200 each -> 3 bags = 600
      { name: 'Powder', amount: '6', unit: 'g', packSize: '250', packUnit: 'g', packPrice: '200' },
      // 105 lids, sold in boxes of 50 at 75 -> 3 boxes = 225
      { name: 'Lid', amount: '1', unit: 'pcs', packSize: '50', packUnit: 'pcs', packPrice: '75' },
      // pack size in kg while the amount per bottle is in mg: 50 mg x 105 = 5.25 g, 1 kg tub at 900
      { name: 'Salt mix', amount: '50', unit: 'mg', packSize: '1', packUnit: 'kg', packPrice: '900' }
    ]
  });
  const [powder, lid, salt] = result.rows;
  assert.equal(powder.packs.count, 3);
  assert.deepEqual(powder.packs.leftover, { amount: 120, unit: 'g' });
  assert.equal(powder.cost, 600);
  assert.equal(powder.usedCost, 504); // 630/250 x 200
  assert.equal(lid.packs.count, 3);
  assert.equal(lid.cost, 225);
  assert.equal(lid.usedCost, 157.5); // 105/50 x 75
  assert.equal(salt.packs.count, 1);
  assert.equal(salt.cost, 900);
  assert.equal(salt.usedCost, 4.73); // 5.25/1000 x 900 = 4.725
  assert.equal(result.spend, 1725);
  // (504 + 157.5 + 4.725) / 100 = 6.66225
  assert.equal(result.costPerBottle, 6.66);
  assert.equal(result.unpricedCount, 0);
});
 
test('calculateBatch gives packs without price, and rejects mismatched pack units', () => {
  const ok = calc.calculateBatch({
    bottles: 10,
    ingredients: [{ name: 'Flavor', amount: '2', unit: 'ml', packSize: '1', packUnit: 'L', packPrice: '' }]
  });
  assert.equal(ok.rows[0].packs.count, 1);
  assert.equal(ok.rows[0].cost, null);
  assert.equal(ok.unpricedCount, 1);
 
  assert.throws(() => calc.calculateBatch({
    bottles: 10,
    ingredients: [{ name: 'Flavor', amount: '2', unit: 'ml', packSize: '1', packUnit: 'kg' }]
  }), /does not match/);
  assert.throws(() => calc.calculateBatch({
    bottles: 10,
    ingredients: [{ name: 'Flavor', amount: 'abc', unit: 'ml' }]
  }), /Flavor: amount/);
});
 
test('calculateBatch uses the bottle size for total liquid (default 500 ml)', () => {
  const ing = [{ name: 'X', amount: '1', unit: 'g' }];
  assert.equal(calc.calculateBatch({ bottles: 100, ingredients: ing }).totalLiquidL, 50);
  const r = calc.calculateBatch({ bottles: 100, bottleMl: '330', ingredients: ing });
  assert.equal(r.bottleMl, 330);
  assert.equal(r.totalLiquidL, 33);
  assert.equal(calc.calculateBatch({ bottles: 24, bottleMl: 250, ingredients: ing }).totalLiquidL, 6);
  // amounts are per bottle, so bottle size does not change ingredient totals
  assert.deepEqual(r.rows[0].exact, { amount: 100, unit: 'g' });
});
 
test('calculateBatch rejects a bottle size of 0 or less', () => {
  const ing = [{ name: 'X', amount: '1', unit: 'g' }];
  assert.throws(() => calc.calculateBatch({ bottles: 10, bottleMl: 0, ingredients: ing }), /Bottle size/);
  assert.throws(() => calc.calculateBatch({ bottles: 10, bottleMl: -330, ingredients: ing }), /Bottle size/);
});
 
