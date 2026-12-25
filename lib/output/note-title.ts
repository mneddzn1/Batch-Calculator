import { money, percent } from './format.ts';
import { dictionaries, type Lang } from './i18n.ts';
import type { PriceAlert } from '../core/price-alerts.ts';
import type { Notification } from '../core/types.ts';

/** One line that says what a message or notification is about. */
export function noteTitle({ type, data }: Pick<Notification, 'type' | 'data'>, lang: Lang): string {
  const n = dictionaries[lang].notes;
  if (type === 'share') return n.share(String(data.from), String(data.recipe));
  if (type === 'sold') return n.sold(String(data.recipe));
  const a = data as PriceAlert;
  return (a.pct > 0 ? n.up : n.down)(a.item, percent(Math.abs(a.pct), lang));
}

export function soldText(data: Record<string, unknown>, lang: Lang): string {
  const n = dictionaries[lang].notes;
  const profit = Number(data.profit);
  return (profit < 0 ? n.soldLoss : n.soldProfit)(money(Math.abs(profit), String(data.currency), lang));
}
