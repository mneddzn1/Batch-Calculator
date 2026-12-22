import type { Metadata } from 'next';
import { DeleteButton } from '@/components/DeleteButton';
import { PageShell } from '@/components/PageShell';
import { must } from '@/lib/api';
import { date, fmt, money } from '@/lib/format';
import { requireUser } from '@/lib/require-user';
import type { Batch } from '@/lib/types';

export const metadata: Metadata = { title: 'History' };

export default async function HistoryPage() {
  const { db } = await requireUser('/history');
  const batches: Batch[] = must(await db.from('batches').select('*').order('made_at', { ascending: false }).limit(200));

  // Different currencies cannot be added together, so each one gets its own total.
  const totals = new Map<string, { bottles: number; spend: number; profit: number }>();
  for (const b of batches) {
    const t = totals.get(b.currency) ?? { bottles: 0, spend: 0, profit: 0 };
    totals.set(b.currency, { bottles: t.bottles + b.bottles, spend: t.spend + b.spend, profit: t.profit + (b.batch_profit ?? 0) });
  }
  return (
    <PageShell eyebrow="Batch history" title="What every batch" accent="earned.">
      {batches.length === 0 && <p className="hint">Nothing here yet. In the calculator, press &quot;Log this batch&quot; when you make one.</p>}
      {[...totals].map(([currency, t]) => (
        <div className="stats three" key={currency}>
          <div className="stat"><span>Bottles made</span><b>{fmt(t.bottles)}</b></div>
          <div className="stat"><span>Spent</span><b>{money(t.spend, currency)}</b></div>
          <div className="stat hi"><span>Profit if all sold</span><b>{money(t.profit, currency)}</b></div>
        </div>
      ))}
      <ul className="cards">
        {batches.map((b) => (
          <li key={b.id}>
            <div className="card-main">
              <b className="serif">{b.recipe_name}</b>
              <small>{date(b.made_at)} · {fmt(b.bottles)} × {fmt(b.bottle_ml)} ml · {money(b.cost_per_bottle, b.currency)} per bottle</small>
              <small>
                {b.batch_profit === null ? 'No selling price' : `${b.batch_profit < 0 ? 'Loss' : 'Profit'} ${money(Math.abs(b.batch_profit), b.currency)}`}
                {b.margin_pct !== null && ` · ${fmt(b.margin_pct, 1)}% margin`}
                {b.unpriced_count > 0 && ` · ${b.unpriced_count} item(s) had no price`}
              </small>
            </div>
            <DeleteButton path={`/api/batches/${b.id}`} label={`${b.recipe_name}, ${date(b.made_at)}`} />
          </li>
        ))}
      </ul>
    </PageShell>
  );
}
