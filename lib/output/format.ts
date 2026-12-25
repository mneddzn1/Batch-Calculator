import { currencyShort, decimals } from '../core/currency.ts';
import { dictionaries, type Lang } from './i18n.ts';

/** Keeps a number reading left to right inside an Arabic sentence. */
const ltr = (s: string, lang: Lang) => (lang === 'ar' ? `\u2066${s}\u2069` : s);

export function fmt(n: number, digits = 3) {
  return n.toLocaleString('en-US', { maximumFractionDigits: digits });
}

export function percent(n: number, lang: Lang) {
  return ltr(`${fmt(n, 1)}%`, lang);
}

export function money(n: number, currency: string, lang: Lang) {
  const c = currency.trim();
  const max = decimals(c);
  // 30 EGP, but 16.50 EGP and 0.103 KWD
  const text = n.toLocaleString('en-US', { minimumFractionDigits: Number.isInteger(n) ? 0 : max, maximumFractionDigits: max });
  return ltr(text, lang) + (c ? ` ${currencyShort(c, lang)}` : '');
}

/** An amount with its unit, in the size people would say: 3150 g is 3.15 kg, 0.0005 g is 0.5 mg. */
export function quantity(amount: number, unit: string, lang: Lang) {
  let [n, u] = [amount, unit];
  if (u === 'g' && n >= 1000) [n, u] = [n / 1000, 'kg'];
  else if (u === 'ml' && n >= 1000) [n, u] = [n / 1000, 'L'];
  else if (u === 'g' && n > 0 && n < 1) [n, u] = [n * 1000, 'mg'];
  // Very small vitamin amounts keep enough digits to not show as 0.
  const digits = n > 0 && n < 0.01 ? 6 : 3;
  return `${ltr(fmt(n, digits), lang)} ${dictionaries[lang].units[u] ?? u}`;
}

/** "3 × 1 kg". Arabic reads it right to left, so these numbers are not kept left to right. */
export function packs(count: number, size: number, unit: string, lang: Lang) {
  return `${fmt(count)} × ${fmt(size)} ${dictionaries[lang].units[unit] ?? unit}`;
}

const cairo = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'numeric', year: 'numeric', timeZone: 'Africa/Cairo' });
export function date(iso: string, lang: Lang) {
  const part = Object.fromEntries(cairo.formatToParts(new Date(iso)).map((p) => [p.type, p.value]));
  return `${part.day} ${dictionaries[lang].months[Number(part.month) - 1]} ${part.year}`;
}
