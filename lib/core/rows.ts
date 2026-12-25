// Recipes, items and prices the way the database keeps them, and the math on them.
import calc from './calc.js';
import type { Draft, StockItem, Unit } from './types.ts';

export type RecipeRow = {
  name: string; bottles: number; bottle_ml: number; overage_pct: number; currency: string; selling_price: number | null;
  /** Missing until the second database update is installed. */
  energy_cost?: number; delivery_cost?: number; labor_cost?: number;
};

export type ItemRow = {
  name: string; amount: number | null; unit: Unit; pack_size: number | null; pack_unit: Unit; pack_price: number | null; estimated?: boolean;
};

export type PriceRow = {
  name: string; pack_size: number; pack_unit: Unit; pack_price: number; currency: string; updated_at: string;
};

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
