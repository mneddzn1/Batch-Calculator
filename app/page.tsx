import { redirect } from 'next/navigation';
import { BatchSlider } from '@/components/BatchSlider';
import { Built } from '@/components/Built';
import { Contact } from '@/components/Contact';
import { Heading } from '@/components/Heading';
import { HeroDemo } from '@/components/HeroDemo';
import { FastLink } from '@/components/FastLink';
import { Ride } from '@/components/Ride';
import { ScrollEffects } from '@/components/ScrollEffects';
import { Wordmark } from '@/components/Wordmark';
import calc from '@/lib/calc.js';
import { firstDemo } from '@/lib/demo';
import { money, percent, quantity } from '@/lib/format';
import type { Dict, Lang } from '@/lib/i18n';
import { getLang } from '@/lib/lang';
import { isSubscribed, visit } from '@/lib/supabase';

/** Real numbers for the hero animation and the ride, from the same math and demo as the calculator. */
function example(lang: Lang, t: Dict) {
  const d = firstDemo(lang);
  const batch = calc.calculateBatch({
    bottles: Number(d.bottles), bottleMl: d.bottleMl, overagePct: Number(d.overage), ingredients: d.ingredients,
    otherCosts: Number(d.energyCost) + Number(d.deliveryCost) + Number(d.laborCost),
  });
  const profit = calc.calculateProfit({ ...batch, costPerBottle: batch.costPerBottleExact, sellingPrice: d.sellingPrice });
  const [lemon, sugar] = d.ingredients;
  const cash = (n: number) => money(n, d.currency, lang);
  const hero = {
    inputs: [
      { label: t.hero.lemon, value: quantity(Number(lemon.amount), lemon.unit, lang) },
      { label: t.hero.sugar, value: quantity(Number(sugar.amount), sugar.unit, lang) },
      { label: t.hero.price, value: cash(Number(d.sellingPrice)) },
    ],
    results: [
      { label: t.hero.cost, value: cash(batch.costPerBottleExact) },
      { label: t.hero.profit, value: cash(profit?.profitPerBottle ?? 0) },
      { label: t.hero.margin, value: percent(profit?.marginPct ?? 0, lang) },
    ],
  };
  return { hero, cost: hero.results[0].value, profit: hero.results[1].value };
}

export default async function Home({ searchParams }: { searchParams: Promise<{ recipe?: string | string[] }> }) {
  // Links to a recipe from before the calculator had its own page
  const { recipe } = await searchParams;
  if (typeof recipe === 'string') redirect(`/calculator?recipe=${encodeURIComponent(recipe)}`);
  const [visitor, { lang, t }] = await Promise.all([visit(async (db, _, ready) => (ready ? isSubscribed(db) : false)), getLang()]);
  const { hero, cost, profit } = example(lang, t);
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
                <FastLink href="/calculator" className="btn primary">{t.hero.start}</FastLink>
                <a href="#how" className="btn">{t.hero.see}</a>
              </div>
            </div>
            <HeroDemo {...hero} />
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
        <BatchSlider />
        <Ride signedIn={Boolean(visitor)} cost={cost} profit={profit} />
        <Built t={t} />
      </main>
      <Contact email={visitor?.user.email ?? null} subscribed={visitor?.data ?? false} />
      <ScrollEffects />
    </>
  );
}
