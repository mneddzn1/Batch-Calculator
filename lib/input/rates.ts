import 'server-only';
import { BACKUP_RATES, CURRENCIES, type Rates } from '../core/currency';

// Free daily rates (public domain): https://github.com/fawazahmed0/exchange-api
const SOURCES = [
  'https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/usd.min.json',
  'https://latest.currency-api.pages.dev/v1/currencies/usd.min.json',
];

/** Today's exchange rates. Kept for 6 hours, so pages stay fast. */
export async function getRates(): Promise<Rates> {
  for (const url of SOURCES) {
    try {
      const res = await fetch(url, { next: { revalidate: 6 * 60 * 60 }, signal: AbortSignal.timeout(3000) });
      if (!res.ok) continue;
      const data = await res.json();
      const rates: Record<string, number> = {};
      for (const code of CURRENCIES) {
        const rate = data.usd?.[code.toLowerCase()];
        rates[code] = typeof rate === 'number' && rate > 0 ? rate : BACKUP_RATES.rates[code];
      }
      if (typeof data.date === 'string' && data.usd?.eur > 0) return { date: data.date, rates };
    } catch {
      // Try the next source, then the backup.
    }
  }
  return BACKUP_RATES;
}
