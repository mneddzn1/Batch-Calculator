// Run with:  node --test
// Uses Node's built-in test runner, so there is nothing to install.
 
const test = require('node:test');
const assert = require('node:assert/strict');
const calc = require('./calc.js');
 
test('toBase converts mg and kg to grams, L to ml', () => {
  assert.deepEqual(calc.toBase(150, 'mg'), { amount: 0.15, unit: 'g' });
  assert.deepEqual(calc.toBase(2, 'kg'), { amount: 2000, unit: 'g' });
  assert.deepEqual(calc.toBase(1.5, 'L'), { amount: 1500, unit: 'ml' });
  assert.deepEqual(calc.toBase(20, 'ml'), { amount: 20, unit: 'ml' });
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
 
test('batchTotal adds overage for waste', () => {
  assert.equal(calc.batchTotal(10, 100, 5), 1050);
  assert.equal(calc.batchTotal(10, 100, 0), 1000);
});
 
test('batchTotal rejects bad bottle counts and overage', () => {
  assert.throws(() => calc.batchTotal(1, 0), /whole number/);
  assert.throws(() => calc.batchTotal(1, 2.5), /whole number/);
  assert.throws(() => calc.batchTotal(1, 10, -5), /Overage/);
  assert.throws(() => calc.batchTotal(1, 10, 150), /Overage/);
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
 
test('purchaseRound shows big amounts in kg and L', () => {
  assert.deepEqual(calc.purchaseRound(1234, 'g'), { amount: 1.3, unit: 'kg' });
  assert.deepEqual(calc.purchaseRound(1000, 'g'), { amount: 1, unit: 'kg' });
  assert.deepEqual(calc.purchaseRound(2050, 'ml'), { amount: 2.1, unit: 'L' });
  assert.deepEqual(calc.purchaseRound(0, 'g'), { amount: 0, unit: 'g' });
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
});
 
test('calculateBatch accepts amounts typed as text (from form inputs)', () => {
  const result = calc.calculateBatch({
    bottles: 10,
    ingredients: [{ name: 'X', amount: '1.5', unit: 'g' }]
  });
  assert.deepEqual(result.rows[0].exact, { amount: 15, unit: 'g' });
});
 
