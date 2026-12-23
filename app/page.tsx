import { Calculator } from '@/components/Calculator';
import { Contact } from '@/components/Contact';
import { Heading } from '@/components/Heading';
import { HeroDemo } from '@/components/HeroDemo';
import { ScrollEffects } from '@/components/ScrollEffects';
import { Wordmark } from '@/components/Wordmark';
import calc from '@/lib/calc.js';
import { firstDemo } from '@/lib/demo';
import { money, percent, quantity } from '@/lib/format';
import type { Dict, Lang } from '@/lib/i18n';
import { getLang } from '@/lib/lang';
import { getRates } from '@/lib/rates';
import { isSubscribed, visit } from '@/lib/supabase';
import type { StockItem } from '@/lib/types';

/** Real numbers for the hero animation, from the same math and demo as the calculator. */
function heroExample(lang: Lang, t: Dict) {
  const d = firstDemo(lang);
  const batch = calc.calculateBatch({
    bottles: Number(d.bottles), bottleMl: d.bottleMl, overagePct: Number(d.overage), ingredients: d.ingredients,
    otherCosts: Number(d.energyCost) + Number(d.deliveryCost) + Number(d.laborCost),
  });
  const profit = calc.calculateProfit({ ...batch, costPerBottle: batch.costPerBottleExact, sellingPrice: d.sellingPrice });
  const [lemon, sugar] = d.ingredients;
  return {
    inputs: [
      { label: t.hero.lemon, value: quantity(Number(lemon.amount), lemon.unit, lang) },
      { label: t.hero.sugar, value: quantity(Number(sugar.amount), sugar.unit, lang) },
      { label: t.hero.price, value: money(Number(d.sellingPrice), d.currency, lang) },
    ],
    results: [
      { label: t.hero.cost, value: money(batch.costPerBottleExact, d.currency, lang) },
      { label: t.hero.profit, value: money(profit?.profitPerBottle ?? 0, d.currency, lang) },
      { label: t.hero.margin, value: percent(profit?.marginPct ?? 0, lang) },
    ],
  };
}

export default async function Home() {
  const [visitor, rates, { lang, t }] = await Promise.all([
    visit(async (db, _, ready): Promise<[StockItem[], boolean]> => (ready
      ? Promise.all([db.from('stock_items').select('id, name, amount, unit').gt('amount', 0).then((r) => r.data ?? []), isSubscribed(db)])
      : [[], false])),
    getRates(), getLang(),
  ]);
  const [stock, subscribed] = visitor?.data ?? [[], false];
  return (
    <>
      <main id="main" tabIndex={-1}>
        <header className="hero" id="top">
          <div className="hero-body">
            <div className="hero-copy">
              <span className="mono eyebrow">{t.hero.eyebrow}</span>
              <Heading as="h1" parts={t.hero.title} />
              <p>{t.hero.text}</p>
              <div className="actions">
                <a href="#inputs" className="btn primary">{t.hero.start}</a>
                <a href="#results" className="btn">{t.hero.see}</a>
              </div>
            </div>
            <HeroDemo {...heroExample(lang, t)} />
          </div>
          <div className="specs-bar">
            <div className="group">
              <div className="mono"><small>{t.hero.format}</small>{t.hero.anySize}</div>
              <div className="mono"><small>{t.hero.units}</small><span className="unit-list">{t.hero.unitList}</span></div>
            </div>
            <div className="mono eyebrow">{t.hero.rounds}</div>
          </div>
          <Wordmark />
        </header>
        <Calculator signedIn={Boolean(visitor)} rates={rates} stock={stock} />
      </main>
      <Contact email={visitor?.user.email ?? null} subscribed={subscribed} />
      <ScrollEffects />
    </>
  );
}
