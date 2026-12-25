import currencies from './currencies.json' with { type: 'json' };
import backup from './rates-backup.json' with { type: 'json' };
import type { Lang } from './lang-names.ts';
import type { Draft } from './types.ts';

/** How much of each currency one US dollar buys. */
export type Rates = { date: string; rates: Record<string, number> };

// Used when today's rates cannot be loaded, so the app never stops working.
export const BACKUP_RATES: Rates = backup;

// Names and decimals are stored here, not read from the device, because the
// server and each browser can spell them differently.
const INFO: Record<string, { name: string; ar: string; short?: string; decimals: number }> = currencies;
export const CURRENCIES = Object.keys(INFO);
export const currencyName = (code: string, lang: Lang = 'en') => (lang === 'ar' ? INFO[code]?.ar : INFO[code]?.name) ?? code;
/** What stands after an amount: "30 EGP" in English, "30 جنيه" in Arabic. */
export const currencyShort = (code: string, lang: Lang) => (lang === 'ar' && INFO[code]?.short) || code;

/** Decimal places people use for a currency: 0 for yen, 2 for dollars, 3 for Kuwaiti dinars. */
export const decimals = (code: string) => INFO[code.trim()]?.decimals ?? 2;

export const canConvert = (from: string, to: string, { rates }: Rates) => Boolean(rates[from] && rates[to]);

/** Converts one typed price. Blank or half-typed values are left as they are. */
export function convertPrice(value: string, from: string, to: string, rates: Rates): string {
  const n = Number(value);
  if (value.trim() === '' || !Number.isFinite(n) || from === to || !canConvert(from, to, rates)) return value;
  const exact = (n / rates.rates[from]) * rates.rates[to];
  // Very small prices get extra decimals, so a cheap item never turns into 0.
  let digits = decimals(to);
  while (exact > 0 && exact < 10 ** (1 - digits) && digits < 8) digits++;
  return String(Number(exact.toFixed(digits)));
}

/** The same recipe with every price in another currency. */
export function convertDraft(draft: Draft, to: string, rates: Rates): Draft {
  const convert = (v: string) => convertPrice(v, draft.currency.trim(), to, rates);
  return {
    ...draft,
    currency: to,
    sellingPrice: convert(draft.sellingPrice),
    energyCost: convert(draft.energyCost), deliveryCost: convert(draft.deliveryCost), laborCost: convert(draft.laborCost),
    ingredients: draft.ingredients.map((i) => ({ ...i, packPrice: convert(i.packPrice) })),
  };
}
