// calc.js - the math behind the batch calculator.
// Works in the browser (window.BatchCalc) and in Node (require('./calc.js')).
// mounts always come from the user.

(function (root) {
  'use strict';

  var BOTTLE_ML = 500;

  // How each unit converts to its "base" unit (grams for weight, ml for volume).
  var UNITS = {
    mg: { base: 'g', factor: 0.001 },
    g: { base: 'g', factor: 1 },
    kg: { base: 'g', factor: 1000 },
    ml: { base: 'ml', factor: 1 },
    L: { base: 'ml', factor: 1000 }
  };

  function isNonNegativeNumber(x) {
    return typeof x === 'number' && isFinite(x) && x >= 0;
  }

  // Remove floating point noise like 0.30000000000000004.
  function clean(x) {
    return Math.round(x * 1e6) / 1e6;
  }

  // Convert an amount to its base unit (g or ml).
  function toBase(amount, unit) {
    var u = UNITS[unit];
    if (!u) throw new Error('Unknown unit: ' + unit);
    if (!isNonNegativeNumber(amount)) throw new Error('Amount must be a number 0 or more');
    return { amount: clean(amount * u.factor), unit: u.base };
  }

  // Total for a whole batch: per-bottle amount x bottles, plus an optional
  // extra percentage for spills and waste (overage).
  function batchTotal(perBottle, bottles, overagePct) {
    if (!isNonNegativeNumber(perBottle)) throw new Error('Per-bottle amount must be a number 0 or more');
    if (!Number.isInteger(bottles) || bottles < 1) throw new Error('Bottles must be a whole number, 1 or more');
    var pct = overagePct === undefined ? 0 : overagePct;
    if (!isNonNegativeNumber(pct) || pct > 100) throw new Error('Overage must be between 0 and 100');
    return clean(perBottle * bottles * (1 + pct / 100));
  }

  // Pick a shopping-friendly step for a base amount (g or ml).
  // Small amounts get fine steps, big amounts get round ones.
  function purchaseStep(baseAmount) {
    if (baseAmount <= 1) return 0.1;
    if (baseAmount <= 10) return 1;
    if (baseAmount <= 100) return 5;
    if (baseAmount <= 1000) return 50;
    return 100;
  }

  // Round UP (never down: you can't buy too little) to the step,
  // then show big amounts as kg / L.
  function purchaseRound(baseAmount, baseUnit) {
    if (!isNonNegativeNumber(baseAmount)) throw new Error('Amount must be a number 0 or more');
    if (baseUnit !== 'g' && baseUnit !== 'ml') throw new Error('Base unit must be g or ml');
    if (baseAmount === 0) return { amount: 0, unit: baseUnit };
    var step = purchaseStep(baseAmount);
    // Subtract a tiny epsilon so exact multiples (like 50) are not pushed up.
    var rounded = clean(Math.ceil(clean(baseAmount / step) - 1e-9) * step);
    if (rounded >= 1000) {
      return { amount: clean(rounded / 1000), unit: baseUnit === 'g' ? 'kg' : 'L' };
    }
    return { amount: rounded, unit: baseUnit };
  }

  // Main entry: takes the form data, returns one row per ingredient.
  // input = { bottles, overagePct, ingredients: [{ name, amount, unit }] }
  // Ingredients with an empty name or empty amount are skipped.
  function calculateBatch(input) {
    var bottles = input.bottles;
    var overagePct = input.overagePct || 0;
    var rows = [];
    (input.ingredients || []).forEach(function (ing) {
      var name = String(ing.name || '').trim();
      if (!name || ing.amount === '' || ing.amount === null || ing.amount === undefined) return;
      var amount = Number(ing.amount);
      var base = toBase(amount, ing.unit);
      var exact = batchTotal(base.amount, bottles, overagePct);
      rows.push({
        name: name,
        perBottle: { amount: amount, unit: ing.unit },
        exact: { amount: exact, unit: base.unit },
        buy: purchaseRound(exact, base.unit)
      });
    });
    return {
      bottles: bottles,
      totalLiquidL: clean((bottles * BOTTLE_ML) / 1000),
      rows: rows
    };
  }

  var api = {
    BOTTLE_ML: BOTTLE_ML,
    UNITS: Object.keys(UNITS),
    toBase: toBase,
    batchTotal: batchTotal,
    purchaseStep: purchaseStep,
    purchaseRound: purchaseRound,
    calculateBatch: calculateBatch
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    root.BatchCalc = api;
  }
})(typeof window !== 'undefined' ? window : this);
