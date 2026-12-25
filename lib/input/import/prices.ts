import calc from '../../core/calc.js';
import { canConvert, convertPrice, type Rates } from '../../core/currency.ts';
import type { Item, Price } from '../../core/types.ts';
import { lookUp } from './catalog.ts';

const base = (unit: string) => calc.toBase(1, unit).unit;

/**
 * Fills in missing prices. A price from the file always stays. Then the user's own
 * price book is used, and last our rough estimates, which are marked as estimated.
 */
export function fillPrices(items: Item[], book: Price[], currency: string, rates: Rates) {
  const own = new Map(book.map((p) => [p.name.trim().toLowerCase(), p]));
  let missing = 0;
  const filled = items.map((item): Item => {
    if (item.packPrice && item.packSize) return item;
    const mine = own.get(item.name.trim().toLowerCase());
    if (mine && base(mine.pack_unit) === base(item.unit) && (mine.currency === currency || canConvert(mine.currency, currency, rates))) {
      return {
        ...item, packSize: String(mine.pack_size), packUnit: mine.pack_unit,
        packPrice: convertPrice(String(mine.pack_price), mine.currency, currency, rates), estimated: false,
      };
    }
    const known = lookUp(item.name);
    if (known && canConvert('EGP', currency, rates)) {
      const estimate = (size: number, unit: Item['packUnit'], price: number) => ({
        ...item, packSize: String(size), packUnit: unit,
        packPrice: convertPrice(String(price), 'EGP', currency, rates), estimated: true,
      });
      if (base(known.packUnit) === base(item.unit)) return estimate(known.packSize, known.packUnit, known.price);
      if (item.unit === 'pcs' && known.piece) return estimate(1, 'pcs', known.piece);
    }
    missing++;
    return { ...item, packSize: '', packPrice: '' };
  });
  return { items: filled, missing };
}
