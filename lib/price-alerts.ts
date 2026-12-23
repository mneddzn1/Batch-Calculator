import calc from './calc.js';
import { canConvert, convertPrice, type Rates } from './currency.ts';
import type { Price } from './types.ts';
import { calculateRow, type ItemRow, type PriceRow, type RecipeRow } from './validate.ts';

type SavedPrice = Omit<Price, 'id'>;
export type SavedRecipe = RecipeRow & { id: string; items: ItemRow[] };
export type PriceAlert = {
  item: string; pct: number; unit: string; from: number; to: number; currency: string;
  pack: { size: number; unit: string; price: number };
  recipes: { id: string; name: string; currency: string; marginBefore: number | null; marginAfter: number | null; costBefore: number; costAfter: number }[];
};

const key = (name: string) => name.trim().toLowerCase();
/** The unit people compare prices in, and how many base units it holds. */
const COMPARE: Record<string, [string, number]> = { g: ['kg', 1000], ml: ['L', 1000], pcs: ['pcs', 1] };

const perUnit = (p: SavedPrice | PriceRow) => {
  const base = calc.toBase(Number(p.pack_size), p.pack_unit);
  const [unit, size] = COMPARE[base.unit];
  return { unit, price: (Number(p.pack_price) / base.amount) * size };
};

/** The new pack price for one recipe item, in that recipe's currency. Null if it does not fit. */
export function newItemPrice(item: ItemRow, pack: PriceAlert['pack'], from: string, recipeCurrency: string, rates: Rates) {
  if (calc.toBase(1, item.unit).unit !== calc.toBase(1, pack.unit).unit) return null;
  if (from !== recipeCurrency && !canConvert(from, recipeCurrency, rates)) return null;
  return { pack_size: pack.size, pack_unit: pack.unit as ItemRow['pack_unit'], pack_price: Number(convertPrice(String(pack.price), from, recipeCurrency, rates)) };
}

/** Compares newly saved prices with the old ones, and shows what each change does to the saved recipes. */
export function findPriceAlerts(before: SavedPrice[], after: PriceRow[], recipes: SavedRecipe[], rates: Rates): PriceAlert[] {
  const old = new Map(before.map((p) => [key(p.name), p]));
  const alerts: PriceAlert[] = [];
  for (const now of after) {
    const was = old.get(key(now.name));
    if (!was) continue;
    const a = perUnit(was);
    const b = perUnit(now);
    if (a.unit !== b.unit) continue;
    const from = was.currency === now.currency ? a.price
      : canConvert(was.currency, now.currency, rates) ? (a.price / rates.rates[was.currency]) * rates.rates[now.currency] : NaN;
    const pct = ((b.price - from) / from) * 100;
    // Ignore tiny moves, such as rounding after a currency change.
    if (!Number.isFinite(pct) || Math.abs(pct) < 0.5) continue;

    const pack = { size: now.pack_size, unit: now.pack_unit, price: now.pack_price };
    const touched: PriceAlert['recipes'] = [];
    for (const r of recipes) {
      let changed = false;
      const items = r.items.map((i) => {
        const next = key(i.name) === key(now.name) ? newItemPrice(i, pack, now.currency, r.currency, rates) : null;
        if (!next) return i;
        changed = true;
        return { ...i, ...next };
      });
      if (!changed) continue;
      try {
        const x = calculateRow(r, r.items);
        const y = calculateRow(r, items);
        if (Math.abs(x.result.costPerBottleExact - y.result.costPerBottleExact) < 1e-9) continue;
        touched.push({
          id: r.id, name: r.name, currency: r.currency,
          marginBefore: x.profit?.marginPct ?? null, marginAfter: y.profit?.marginPct ?? null,
          costBefore: x.result.costPerBottleExact, costAfter: y.result.costPerBottleExact,
        });
      } catch { /* a half-finished recipe has no numbers to compare */ }
    }
    alerts.push({ item: now.name, pct: Math.round(pct * 10) / 10, unit: b.unit, from, to: b.price, currency: now.currency, pack, recipes: touched.slice(0, 10) });
  }
  return alerts;
}
