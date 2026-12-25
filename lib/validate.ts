import calc from './calc.js';
import { InputError } from './errors.ts';
import type { Draft, StockItem, Unit } from './types.ts';

// The server never trusts the browser: everything is checked again here
// before it reaches the database.
export { InputError };

const MAX_ITEMS = 60;
const MAX_NUMBER = 1e9;

const bad = (code: string, message: string, params?: Record<string, string | number>) => new InputError(code, message, params);

function record(value: unknown): Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) throw bad('data', 'Invalid data');
  return value as Record<string, unknown>;
}

function text(value: unknown, max: number, missing?: string): string {
  const s = typeof value === 'string' ? value.trim() : '';
  if (missing && !s) throw bad(missing, `Required: ${missing}`);
  if (s.length > max) throw bad('tooLong', `Too long (max ${max} characters)`, { max });
  return s;
}

function optionalNumber(value: unknown, code: string, params?: Record<string, string>): number | null {
  if (value === '' || value === null || value === undefined) return null;
  const n = typeof value === 'number' || typeof value === 'string' ? Number(value) : NaN;
  if (!Number.isFinite(n) || n < 0 || n > MAX_NUMBER) throw bad(code, `Must be a number 0 or more: ${code}`, params);
  return n;
}

function positive(value: unknown, code: string, params?: Record<string, string>): number {
  const n = optionalNumber(value, code, params);
  if (n === null || n === 0) throw bad(code, `Must be more than 0: ${code}`, params);
  return n;
}

function unit(value: unknown): Unit {
  if (!calc.UNITS.includes(value as Unit)) throw bad('unit', 'Unknown unit');
  return value as Unit;
}

export type RecipeRow = {
  name: string; bottles: number; bottle_ml: number; overage_pct: number; currency: string; selling_price: number | null;
  /** Missing until the second database update is installed. */
  energy_cost?: number; delivery_cost?: number; labor_cost?: number;
};
export type ItemRow = {
  name: string; amount: number | null; unit: Unit; pack_size: number | null; pack_unit: Unit; pack_price: number | null; estimated?: boolean;
};

export function parseRecipe(body: unknown): { recipe: RecipeRow; items: ItemRow[] } {
  const b = record(body);
  const bottles = positive(b.bottles, 'bottles');
  if (!Number.isInteger(bottles) || bottles > 1_000_000) throw bad('bottles', 'Bottles must be a whole number, 1 or more');
  const overage = optionalNumber(b.overage, 'extra') ?? 0;
  if (overage > 100) throw bad('extra', 'Extra % must be between 0 and 100');
  if (!Array.isArray(b.ingredients)) throw bad('data', 'Ingredients are missing');
  if (b.ingredients.length > MAX_ITEMS) throw bad('tooMany', `A recipe can have at most ${MAX_ITEMS} items`, { max: MAX_ITEMS });

  const items = b.ingredients.map((raw): ItemRow => {
    const i = record(raw);
    const name = text(i.name, 80);
    const packSize = optionalNumber(i.packSize, 'itemPackSize', { name });
    if (packSize === 0) throw bad('itemPackSize', `${name}: pack size must be more than 0`, { name });
    return {
      name,
      amount: optionalNumber(i.amount, 'itemAmount', { name }),
      unit: unit(i.unit),
      pack_size: packSize,
      pack_unit: unit(i.packUnit),
      pack_price: optionalNumber(i.packPrice, 'itemPrice', { name }),
      estimated: i.estimated === true,
    };
  }).filter((i) => i.name !== '');

  return {
    recipe: {
      name: text(b.name, 80, 'recipeName'),
      bottles,
      bottle_ml: positive(b.bottleMl, 'bottleSize'),
      overage_pct: overage,
      currency: text(b.currency, 6),
      selling_price: optionalNumber(b.sellingPrice, 'sellingPrice'),
      energy_cost: optionalNumber(b.energyCost, 'otherCosts') ?? 0,
      delivery_cost: optionalNumber(b.deliveryCost, 'otherCosts') ?? 0,
      labor_cost: optionalNumber(b.laborCost, 'otherCosts') ?? 0,
    },
    items,
  };
}

/** Runs the calculator on saved database rows. */
export function calculateRow(recipe: RecipeRow, items: ItemRow[], stock: StockItem[] = []) {
  const result = calc.calculateBatch({
    bottles: recipe.bottles, bottleMl: recipe.bottle_ml, overagePct: recipe.overage_pct, stock,
    otherCosts: (recipe.energy_cost ?? 0) + (recipe.delivery_cost ?? 0) + (recipe.labor_cost ?? 0),
    ingredients: items.map((i) => ({
      name: i.name, amount: i.amount, unit: i.unit,
      packSize: i.pack_size, packUnit: i.pack_unit, packPrice: i.pack_price,
    })),
  });
  const profit = calc.calculateProfit({
    costPerBottle: result.costPerBottleExact, sellingPrice: recipe.selling_price,
    bottles: result.bottles, spend: result.spend + result.otherCosts,
  });
  return { result, profit };
}

/** Works out the batch on the server, so saved history always matches the real math. */
export function parseBatch(body: unknown, stock: StockItem[] = []) {
  const { recipe, items } = parseRecipe(body);
  let numbers;
  try {
    numbers = calculateRow(recipe, items, record(body).useStock === true ? stock : []);
  } catch (e) {
    const { code, params, message } = e as InputError;
    throw bad(code ?? 'data', message, params);
  }
  const { result, profit } = numbers;
  if (result.rows.length === result.unpricedCount) {
    throw bad('noPriced', 'Add at least one item with an amount and a pack price first');
  }
  return {
    stockChanges: result.stockChanges,
    batch: {
      recipe_id: optionalId(record(body).recipeId),
      recipe_name: recipe.name,
      bottles: result.bottles,
      bottle_ml: result.bottleMl,
      currency: recipe.currency,
      spend: result.spend,
      cost_per_bottle: Math.round(result.costPerBottleExact * 1e4) / 1e4,
      selling_price: recipe.selling_price,
      batch_profit: profit?.batchProfit ?? null,
      margin_pct: profit?.marginPct ?? null,
      unpriced_count: result.unpricedCount,
      other_costs: result.otherCosts,
    },
  };
}

export type PriceRow = {
  name: string; pack_size: number; pack_unit: Unit; pack_price: number; currency: string; updated_at: string;
};

export function parsePrices(body: unknown): PriceRow[] {
  const list = record(body).prices;
  if (!Array.isArray(list) || list.length === 0) throw bad('noPrices', 'There are no prices to save');
  if (list.length > MAX_ITEMS) throw bad('tooMany', `Save at most ${MAX_ITEMS} prices at once`, { max: MAX_ITEMS });
  // The same item twice in one save would clash in the database, so the last one wins.
  const byName = new Map<string, PriceRow>();
  for (const raw of list) {
    const p = record(raw);
    const name = text(p.name, 80, 'itemName');
    const price = optionalNumber(p.packPrice, 'itemPrice', { name });
    if (price === null) throw bad('priceMissing', `${name}: price is required`, { name });
    byName.set(name.toLowerCase(), {
      name, pack_size: positive(p.packSize, 'itemPackSize', { name }), pack_unit: unit(p.packUnit),
      pack_price: price, currency: text(p.currency, 6), updated_at: new Date().toISOString(),
    });
  }
  return [...byName.values()];
}

/** Stock is kept in g, ml or pieces, whatever unit was typed. */
export function parseStock(body: unknown) {
  const b = record(body);
  const name = text(b.name, 80, 'itemName');
  const amount = optionalNumber(b.amount, 'amount');
  if (amount === null) throw bad('amount', 'Amount is required');
  const base = calc.toBase(amount, unit(b.unit));
  return { name, amount: base.amount, unit: base.unit, updated_at: new Date().toISOString() };
}

export function parseSold(body: unknown, made: number): number {
  const n = optionalNumber(record(body).sold, 'sold') ?? 0;
  if (!Number.isInteger(n) || n > made) throw bad('sold', 'Bottles sold must be a whole number, up to the bottles made');
  return n;
}

export function parseUsername(value: unknown): string {
  const s = typeof value === 'string' ? value.trim().toLowerCase() : '';
  if (!/^[a-z0-9_]{3,20}$/.test(s)) throw bad('username', 'Use 3 to 20 small letters, numbers or _');
  return s;
}

/** The short message that goes with a shared recipe. */
export const parseNote = (value: unknown): string => text(value, 280);

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function parseId(value: unknown): string {
  if (typeof value !== 'string' || !UUID.test(value)) throw bad('data', 'Invalid id');
  return value;
}

export function optionalId(value: unknown): string | null {
  return value === null || value === undefined || value === '' ? null : parseId(value);
}

/** Only allow redirects to pages inside this site. */
export function safePath(value: unknown, fallback = '/'): string {
  if (typeof value !== 'string' || !value.startsWith('/') || /^\/[/\\]/.test(value) || /[\x00-\x1f\\]/.test(value)) {
    return fallback;
  }
  return value;
}

/**
 * The page to open after an email link. The sign-up email can only pass on the whole address it was
 * given (`https://site/auth/confirm?next=/recipes`), so the page is taken out of it. Never leaves this site.
 */
export function linkPath(value: string | null): string {
  if (!value?.startsWith('https://')) return safePath(value);
  try { return safePath(new URL(value).searchParams.get('next')); } catch { return '/'; }
}

/** Turns saved database rows back into form values. */
export function toDraft(recipe: RecipeRow & { id: string | null }, items: ItemRow[]): Draft {
  const s = (n: number | null) => (n === null ? '' : String(n));
  const cost = (n: number | undefined) => (n ? String(n) : '');
  return {
    recipeId: recipe.id, name: recipe.name, bottles: s(recipe.bottles), bottleMl: s(recipe.bottle_ml),
    overage: s(recipe.overage_pct), currency: recipe.currency, sellingPrice: s(recipe.selling_price),
    energyCost: cost(recipe.energy_cost), deliveryCost: cost(recipe.delivery_cost), laborCost: cost(recipe.labor_cost),
    ingredients: items.map((i) => ({
      name: i.name, amount: s(i.amount), unit: i.unit,
      packSize: s(i.pack_size), packUnit: i.pack_unit, packPrice: s(i.pack_price),
      ...(i.estimated ? { estimated: true } : {}),
    })),
  };
}
