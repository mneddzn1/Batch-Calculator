'use client';

import { useMemo, useState, type CSSProperties } from 'react';
import calc from '@/lib/core/calc.js';
import { firstDemo } from '@/lib/core/demo';
import { Heading } from './Heading';
import { useI18n } from './I18n';
import { Pour } from './Pour';

const MIN = 10, MAX = 300, STEP = 5, SHELF = 12;

/** Landing page, part 1: one slider that shows why BATCH exists. Same math and same demo recipe as the calculator. */
export function BatchSlider() {
  const { t, lang, money, quantity, packs } = useI18n();
  const l = t.landing, c = t.calc;
  const [bottles, setBottles] = useState(100);
  const demo = useMemo(() => firstDemo(lang), [lang]);
  const { result, profit } = useMemo(() => {
    const r = calc.calculateBatch({ bottles, bottleMl: demo.bottleMl, overagePct: Number(demo.overage), ingredients: demo.ingredients,
      otherCosts: Number(demo.energyCost) + Number(demo.deliveryCost) + Number(demo.laborCost) });
    return { result: r, profit: calc.calculateProfit({ ...r, costPerBottle: r.costPerBottleExact, spend: r.spend + r.otherCosts, sellingPrice: demo.sellingPrice }) };
  }, [bottles, demo]);
  const part = (bottles - MIN) / (MAX - MIN);
  // Lemon juice, bottles and lids tell the story: a liquid, a small pack and a big pack.
  const rows = [result.rows[0], result.rows[4], result.rows[5]];

  return (
    <section className="section sec alt try" id="try">
      <Pour />
      <div className="wrap">
        <span className="mono eyebrow">{l.tryEyebrow}</span>
        <Heading parts={l.tryTitle} />
        <p className="lead">{l.tryText}</p>
        <div className="try-grid">
          <div className="try-side">
            <output className="serif try-count" htmlFor="try-range">{c.bottlesN(bottles)}</output>
            <div className="shelf" aria-hidden="true">
              {Array.from({ length: SHELF }, (_, i) => (
                <svg key={i} viewBox="0 0 30 72" style={{ '--fill-to': Math.min(1, Math.max(0, (bottles / MAX) * SHELF - i)) } as CSSProperties}>
                  <clipPath id={`b${i}`}><path d="M10 9h10v10c0 5 7 6 7 14v32a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V33c0-8 7-9 7-14Z" /></clipPath>
                  <g clipPath={`url(#b${i})`}><rect className="shelf-drink" x="0" y="22" width="30" height="50" /></g>
                  <path className="shelf-glass" d="M10 9h10v10c0 5 7 6 7 14v32a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V33c0-8 7-9 7-14Z" />
                  <path className="shelf-cap" d="M9 2h12v7H9Z" />
                </svg>
              ))}
            </div>
            <input id="try-range" className="range" type="range" min={MIN} max={MAX} step={STEP} value={bottles} aria-label={c.bottles}
              style={{ '--p': `${part * 100}%` } as CSSProperties} onChange={(e) => setBottles(Number(e.target.value))} />
            <p className="note">{l.tryExample(demo.name)}</p>
          </div>
          <div className="try-list">
            {rows.map((r) => (
              <div key={r.name} className="try-row">
                <b className="serif">{r.name}</b>
                <span>{c.need} {quantity(r.exact.amount, r.exact.unit)}</span>
                {r.packs && <><strong>{c.buy} {packs(r.packs.count, r.packs.size.amount, r.packs.size.unit)}</strong>
                  <span className="left">{r.packs.leftover.amount > 0 ? c.left(quantity(r.packs.leftover.amount, r.packs.leftover.unit)) : l.exact}</span></>}
              </div>
            ))}
            <dl className="try-money">
              <div><dt>{c.spend}</dt><dd className="serif">{money(result.spend, demo.currency)}</dd></div>
              <div><dt>{c.costPerBottle}</dt><dd className="serif">{money(result.costPerBottleExact, demo.currency)}</dd></div>
              <div className={(profit?.batchProfit ?? 0) < 0 ? 'bad' : 'good'}><dt>{c.batchProfit}</dt><dd className="serif">{money(profit?.batchProfit ?? 0, demo.currency)}</dd></div>
            </dl>
          </div>
        </div>
      </div>
    </section>
  );
}
