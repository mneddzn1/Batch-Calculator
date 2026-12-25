import type { Metadata } from 'next';
import { DeleteButton } from '@/components/DeleteButton';
import { FastLink } from '@/components/FastLink';
import { PageShell } from '@/components/PageShell';
import { SoldForm } from '@/components/SoldForm';
import { must } from '@/lib/input/api';
import { date, fmt, money, packs, percent } from '@/lib/output/format';
import { getLang } from '@/lib/output/lang';
import { requireUser } from '@/lib/input/require-user';
import type { Batch } from '@/lib/core/types';

export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getLang()).t.nav.history });

/** What a batch has really earned so far: money from sold bottles minus what making all of them cost. */
function realProfit(b: Batch) {
  if (b.selling_price === null) return null;
  const earned = (b.bottles_sold ?? 0) * b.selling_price;
  return { earned, profit: earned - b.cost_per_bottle * b.bottles };
}

export default async function HistoryPage() {
  const { upgraded, data } = await requireUser('/history', async (db) => db.from('batches').select('*').order('made_at', { ascending: false }).limit(200));
  const { t, lang } = await getLang();
  const h = t.history;
  const batches: Batch[] = must(data);

  // Different currencies cannot be added together, so each one gets its own total.
  const totals = new Map<string, { made: number; sold: number; spend: number; ifAll: number; real: number }>();
  for (const b of batches) {
    const sum = totals.get(b.currency) ?? { made: 0, sold: 0, spend: 0, ifAll: 0, real: 0 };
    totals.set(b.currency, {
      made: sum.made + b.bottles, sold: sum.sold + (b.bottles_sold ?? 0), spend: sum.spend + b.spend,
      ifAll: sum.ifAll + (b.batch_profit ?? 0), real: sum.real + (realProfit(b)?.profit ?? 0),
    });
  }
  const cents = (n: number) => Math.round(n * 100) / 100;
  return (
    <PageShell eyebrow={h.eyebrow} title={h.title}>
      {batches.length === 0 && <>
        <p className="hint">{h.empty}</p>
        <div className="actions"><FastLink href="/calculator" className="btn primary">{t.recipes.open}</FastLink></div>
      </>}
      {[...totals].map(([currency, s]) => (
        <div className={`stats ${upgraded ? '' : 'three'}`} key={currency}>
          <div className="stat"><span>{h.made}</span><b>{fmt(s.made)}</b></div>
          {upgraded && <div className="stat"><span>{h.sold}</span><b>{fmt(s.sold)}</b></div>}
          {!upgraded && <div className="stat"><span>{h.spent}</span><b>{money(cents(s.spend), currency, lang)}</b></div>}
          <div className={`stat ${upgraded ? '' : 'hi'}`}><span>{h.ifAll}</span><b>{money(cents(s.ifAll), currency, lang)}</b></div>
          {upgraded && <div className={`stat hi${s.real < 0 ? ' loss' : ''}`}><span>{h.real}</span><b>{money(cents(s.real), currency, lang)}</b></div>}
        </div>
      ))}
      <ul className="cards">
        {batches.map((b) => {
          const real = realProfit(b);
          return (
            <li key={b.id}>
              <div className="card-main">
                <b className="serif">{b.recipe_name}</b>
                <small>{date(b.made_at, lang)} · {packs(b.bottles, b.bottle_ml, 'ml', lang)} · {h.perBottle(money(b.cost_per_bottle, b.currency, lang))}</small>
                <small>
                  {b.batch_profit === null ? h.noPrice : `${b.batch_profit < 0 ? h.loss : h.profit}: ${money(Math.abs(b.batch_profit), b.currency, lang)}`}
                  {b.margin_pct !== null && ` · ${h.margin(percent(b.margin_pct, lang))}`}
                  {b.unpriced_count > 0 && ` · ${h.unpriced(b.unpriced_count)}`}
                </small>
                {upgraded && real && (
                  <small className={real.profit >= 0 ? 'good' : 'wait'}>
                    {!b.bottles_sold ? h.notSold : `${h.earned(money(cents(real.earned), b.currency, lang))} · ${real.profit >= 0
                      ? h.realProfit(money(cents(real.profit), b.currency, lang)) : h.toGo(money(cents(-real.profit), b.currency, lang))}`}
                  </small>
                )}
              </div>
              {upgraded && b.selling_price !== null && <SoldForm id={b.id} sold={b.bottles_sold ?? 0} made={b.bottles} />}
              <DeleteButton path={`/api/batches/${b.id}`} label={`${b.recipe_name}, ${date(b.made_at, lang)}`} />
            </li>
          );
        })}
      </ul>
      {upgraded && batches.length > 0 && <p className="note">{h.deleteNote}</p>}
    </PageShell>
  );
}
