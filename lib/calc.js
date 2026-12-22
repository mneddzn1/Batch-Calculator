// calc.js - the math behind the batch calculator.
// Works in the browser (window.BatchCalc) and in Node (require('./calc.js')).
 
(function (root) {
  'use strict';
 
  var DEFAULT_BOTTLE_ML = 500;
 
  // How each unit converts to its "base" unit:
  // grams for weight, ml for volume, pieces (pcs) for countable items like lids.
  var UNITS = {
    mg: { base: 'g', factor: 0.001 },
    g: { base: 'g', factor: 1 },
    kg: { base: 'g', factor: 1000 },
    ml: { base: 'ml', factor: 1 },
    L: { base: 'ml', factor: 1000 },
    pcs: { base: 'pcs', factor: 1 }
  };
 
  function isNonNegativeNumber(x) {
    return typeof x === 'number' && isFinite(x) && x >= 0;
  }
 
  function isBlank(x) {
    return x === '' || x === null || x === undefined;
  }
 
  // Remove floating point noise like 0.30000000000000004.
  function clean(x) {
    return Math.round(x * 1e6) / 1e6;
  }
 
  function money(x) {
    return Math.round(x * 100) / 100;
  }
 
  // Round up, but don't push exact values up because of float noise.
  function ceilClean(x) {
    return Math.ceil(clean(x) - 1e-9) || 0; // "|| 0" turns -0 into 0
  }
 
  // Convert an amount to its base unit (g, ml or pcs).
  function toBase(amount, unit) {
    var u = UNITS[unit];
    if (!u) throw new Error('Unknown unit: ' + unit);
    if (!isNonNegativeNumber(amount)) throw new Error('Amount must be a number 0 or more');
    return { amount: clean(amount * u.factor), unit: u.base };
  }
 
  // Total for a whole batch: per-bottle amount x bottles, plus an optional
  // extra percentage for spills, waste and breakage (overage).
  function batchTotal(perBottle, bottles, overagePct) {
    if (!isNonNegativeNumber(perBottle)) throw new Error('Per-bottle amount must be a number 0 or more');
    if (!Number.isInteger(bottles) || bottles < 1) throw new Error('Bottles must be a whole number, 1 or more');
    var pct = overagePct === undefined ? 0 : overagePct;
    if (!isNonNegativeNumber(pct) || pct > 100) throw new Error('Extra % must be between 0 and 100');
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
 
  // Round UP (never down: you can't buy too little) to a sensible step,
  // then show big amounts as kg / L. Pieces always round up to a whole number.
  function purchaseRound(baseAmount, baseUnit) {
    if (!isNonNegativeNumber(baseAmount)) throw new Error('Amount must be a number 0 or more');
    if (baseUnit === 'pcs') return { amount: ceilClean(baseAmount), unit: 'pcs' };
    if (baseUnit !== 'g' && baseUnit !== 'ml') throw new Error('Base unit must be g, ml or pcs');
    if (baseAmount === 0) return { amount: 0, unit: baseUnit };
    var step = purchaseStep(baseAmount);
    var rounded = clean(ceilClean(baseAmount / step) * step);
    if (rounded >= 1000) {
      return { amount: clean(rounded / 1000), unit: baseUnit === 'g' ? 'kg' : 'L' };
    }
    return { amount: rounded, unit: baseUnit };
  }
 
  // How many packs to buy when the shop sells it in fixed sizes
  // (e.g. a 250 g bag). Also returns what is left over after the batch.
  function packsNeeded(needBase, packBase) {
    if (!isNonNegativeNumber(needBase)) throw new Error('Amount must be a number 0 or more');
    if (!isNonNegativeNumber(packBase) || packBase === 0) throw new Error('Pack size must be more than 0');
    var count = ceilClean(needBase / packBase);
    return { count: count, leftover: clean(count * packBase - needBase) };
  }
 
  // Main entry: takes the form data, returns one row per ingredient plus totals.
  // input = {
  //   bottles, bottleMl (optional, default 500), overagePct,
  //   ingredients: [{ name, amount, unit, packSize, packUnit, packPrice }]
  // }
  // packSize / packUnit / packPrice are optional.
  // Rows with an empty name or empty amount are skipped.
  function calculateBatch(input) {
    var bottles = input.bottles;
    var bottleMl = isBlank(input.bottleMl) ? DEFAULT_BOTTLE_ML : Number(input.bottleMl);
    if (!isNonNegativeNumber(bottleMl) || bottleMl === 0) throw new Error('Bottle size must be more than 0 ml');
    var overagePct = input.overagePct || 0;
    var rows = [];
    var spend = 0;
    var usedCost = 0;
    var unpriced = 0;
 
    (input.ingredients || []).forEach(function (ing) {
      var name = String(ing.name || '').trim();
      if (!name || isBlank(ing.amount)) return;
      var amount = Number(ing.amount);
      if (!isNonNegativeNumber(amount)) throw new Error(name + ': amount must be a number 0 or more');
      var base = toBase(amount, ing.unit);
      var exact = batchTotal(base.amount, bottles, overagePct);
      var row = {
        name: name,
        perBottle: { amount: amount, unit: ing.unit },
        exact: { amount: exact, unit: base.unit },
        buy: purchaseRound(exact, base.unit),
        packs: null,
        cost: null,
        usedCost: null
      };
 
      if (!isBlank(ing.packSize)) {
        var packSize = Number(ing.packSize);
        if (!isNonNegativeNumber(packSize) || packSize === 0) throw new Error(name + ': pack size must be more than 0');
        var packUnit = ing.packUnit || ing.unit;
        var packBase = toBase(packSize, packUnit);
        if (packBase.unit !== base.unit) {
          throw new Error(name + ': pack unit (' + packUnit + ') does not match the ingredient unit (' + ing.unit + ')');
        }
        var p = packsNeeded(exact, packBase.amount);
        row.packs = {
          count: p.count,
          size: { amount: packSize, unit: packUnit },
          leftover: { amount: p.leftover, unit: base.unit }
        };
        if (!isBlank(ing.packPrice)) {
          var price = Number(ing.packPrice);
          if (!isNonNegativeNumber(price)) throw new Error(name + ': price must be a number 0 or more');
          row.cost = money(p.count * price);
          row.usedCost = money((exact / packBase.amount) * price);
          spend += row.cost;
          usedCost += (exact / packBase.amount) * price;
        }
      }
      if (row.cost === null) unpriced++;
      rows.push(row);
    });
 
    return {
      bottles: bottles,
      bottleMl: bottleMl,
      totalLiquidL: clean((bottles * bottleMl) / 1000),
      rows: rows,
      // Money you pay at the shop today (whole packs).
      spend: money(spend),
      // What the ingredients you actually use cost, per bottle. Use this for pricing.
      costPerBottle: money(usedCost / bottles),
      // The same, not rounded. Profit uses this, so small currencies stay exact.
      costPerBottleExact: usedCost / bottles,
      unpricedCount: unpriced
    };
  }
 
  // Profit from a selling price. Returns null when no price was entered.
  // Margin is the share of the selling price that is profit.
  function calculateProfit(input) {
    if (isBlank(input.sellingPrice)) return null;
    var price = Number(input.sellingPrice);
    if (!isNonNegativeNumber(price)) throw new Error('Selling price must be a number 0 or more');
    var perBottle = price - input.costPerBottle;
    return {
      sellingPrice: price,
      profitPerBottle: clean(perBottle),
      marginPct: price > 0 ? Math.round((perBottle / price) * 1000) / 10 : null,
      revenue: money(price * input.bottles),
      batchProfit: money(perBottle * input.bottles),
      // Bottles to sell to get back the money spent at the shop.
      breakEvenBottles: price > 0 ? ceilClean(input.spend / price) : null
    };
  }
 
  var api = {
    DEFAULT_BOTTLE_ML: DEFAULT_BOTTLE_ML,
    UNITS: Object.keys(UNITS),
    toBase: toBase,
    batchTotal: batchTotal,
    purchaseStep: purchaseStep,
    purchaseRound: purchaseRound,
    packsNeeded: packsNeeded,
    calculateBatch: calculateBatch,
    calculateProfit: calculateProfit
  };
 
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    root.BatchCalc = api;
  }
})(typeof window !== 'undefined' ? window : this);
 
