import calc from './calc.js';
import type { Draft, Unit } from './types.ts';

// The server never trusts the browser: everything is checked again here
// before it reaches the database.
export class InputError extends Error {}

const MAX_ITEMS = 60;
const MAX_NUMBER = 1e9;

function record(value: unknown): Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) throw new InputError('Invalid data');
  return value as Record<string, unknown>;
}

function text(value: unknown, label: string, max: number, required = true): string {
  const s = typeof value === 'string' ? value.trim() : '';
  if (required && !s) throw new InputError(`${label} is required`);
  if (s.length > max) throw new InputError(`${label} is too long (max ${max} characters)`);
  return s;
}

function optionalNumber(value: unknown, label: string): number | null {
  if (value === '' || value === null || value === undefined) return null;
  const n = typeof value === 'number' || typeof value === 'string' ? Number(value) : NaN;
  if (!Number.isFinite(n) || n < 0 || n > MAX_NUMBER) throw new InputError(`${label} must be a number 0 or more`);
  return n;
}

function positive(value: unknown, label: string): number {
  const n = optionalNumber(value, label);
  if (n === null || n === 0) throw new InputError(`${label} must be more than 0`);
  return n;
}

function unit(value: unknown): Unit {
  if (!calc.UNITS.includes(value as Unit)) throw new InputError('Unknown unit');
  return value as Unit;
}

export type RecipeRow = {
  name: string; bottles: number; bottle_ml: number; overage_pct: number; currency: string; selling_price: number | null;
};
export type ItemRow = {
  name: string; amount: number | null; unit: Unit; pack_size: number | null; pack_unit: Unit; pack_price: number | null;
};

export function parseRecipe(body: unknown): { recipe: RecipeRow; items: ItemRow[] } {
  const b = record(body);
  const bottles = positive(b.bottles, 'Bottles');
  if (!Number.isInteger(bottles) || bottles > 1_000_000) throw new InputError('Bottles must be a whole number, 1 or more');
  const overage = optionalNumber(b.overage, 'Extra %') ?? 0;
  if (overage > 100) throw new InputError('Extra % must be between 0 and 100');
  if (!Array.isArray(b.ingredients)) throw new InputError('Ingredients are missing');
  if (b.ingredients.length > MAX_ITEMS) throw new InputError(`A recipe can have at most ${MAX_ITEMS} items`);

  const items = b.ingredients.map((raw): ItemRow => {
    const i = record(raw);
    const name = text(i.name, 'Item name', 80, false);
    const label = name || 'Item';
    const packSize = optionalNumber(i.packSize, `${label}: pack size`);
    if (packSize === 0) throw new InputError(`${label}: pack size must be more than 0`);
    return {
      name,
      amount: optionalNumber(i.amount, `${label}: amount`),
      unit: unit(i.unit),
      pack_size: packSize,
      pack_unit: unit(i.packUnit),
      pack_price: optionalNumber(i.packPrice, `${label}: price`),
    };
  }).filter((i) => i.name !== '');

  return {
    recipe: {
      name: text(b.name, 'Recipe name', 80),
      bottles,
      bottle_ml: positive(b.bottleMl, 'Bottle size'),
      overage_pct: overage,
      currency: text(b.currency, 'Currency', 6, false),
      selling_price: optionalNumber(b.sellingPrice, 'Selling price'),
    },
    items,
  };
}

/** Works out the batch on the server, so saved history always matches the real math. */
export function parseBatch(body: unknown) {
  const { recipe, items } = parseRecipe(body);
  let result;
  try {
    result = calc.calculateBatch({
      bottles: recipe.bottles, bottleMl: recipe.bottle_ml, overagePct: recipe.overage_pct,
      ingredients: items.map((i) => ({
        name: i.name, amount: i.amount, unit: i.unit,
        packSize: i.pack_size, packUnit: i.pack_unit, packPrice: i.pack_price,
      })),
    });
  } catch (e) {
    throw new InputError(e instanceof Error ? e.message : 'Invalid batch');
  }
  if (result.rows.length === result.unpricedCount) {
    throw new InputError('Add at least one item with an amount and a pack price first');
  }
  const profit = calc.calculateProfit({
    costPerBottle: result.costPerBottleExact, sellingPrice: recipe.selling_price,
    bottles: result.bottles, spend: result.spend,
  });
  return {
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
  };
}

export function parsePrices(body: unknown) {
  const list = record(body).prices;
  if (!Array.isArray(list) || list.length === 0) throw new InputError('There are no prices to save');
  if (list.length > MAX_ITEMS) throw new InputError(`Save at most ${MAX_ITEMS} prices at once`);
  // The same item twice in one save would clash in the database, so the last one wins.
  const byName = new Map<string, {
    name: string; pack_size: number; pack_unit: Unit; pack_price: number; currency: string; updated_at: string;
  }>();
  for (const raw of list) {
    const p = record(raw);
    const name = text(p.name, 'Item name', 80);
    const price = optionalNumber(p.packPrice, `${name}: price`);
    if (price === null) throw new InputError(`${name}: price is required`);
    byName.set(name.toLowerCase(), {
      name, pack_size: positive(p.packSize, `${name}: pack size`), pack_unit: unit(p.packUnit),
      pack_price: price, currency: text(p.currency, 'Currency', 6, false), updated_at: new Date().toISOString(),
    });
  }
  return [...byName.values()];
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function parseId(value: unknown): string {
  if (typeof value !== 'string' || !UUID.test(value)) throw new InputError('Invalid id');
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

/** Turns saved database rows back into form values. */
export function toDraft(recipe: RecipeRow & { id: string }, items: ItemRow[]): Draft {
  const s = (n: number | null) => (n === null ? '' : String(n));
  return {
    recipeId: recipe.id, name: recipe.name, bottles: s(recipe.bottles), bottleMl: s(recipe.bottle_ml),
    overage: s(recipe.overage_pct), currency: recipe.currency, sellingPrice: s(recipe.selling_price),
    ingredients: items.map((i) => ({
      name: i.name, amount: s(i.amount), unit: i.unit,
      packSize: s(i.pack_size), packUnit: i.pack_unit, packPrice: s(i.pack_price),
    })),
  };
}
