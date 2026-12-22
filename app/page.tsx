import { Calculator } from '@/components/Calculator';
import { HeroDemo } from '@/components/HeroDemo';
import { Wordmark } from '@/components/Wordmark';
import calc from '@/lib/calc.js';
import { firstDemo } from '@/lib/demo';
import { fmt, money } from '@/lib/format';
import { getRates } from '@/lib/rates';
import { getSession } from '@/lib/supabase';

/** Real numbers for the hero animation, from the same math and demo as the calculator. */
function heroExample() {
  const d = firstDemo();
  const batch = calc.calculateBatch({
    bottles: Number(d.bottles), bottleMl: d.bottleMl, overagePct: Number(d.overage), ingredients: d.ingredients,
  });
  const profit = calc.calculateProfit({ ...batch, costPerBottle: batch.costPerBottleExact, sellingPrice: d.sellingPrice });
  const [lemon, sugar] = d.ingredients;
  return {
    inputs: [
      { label: 'Lemon', value: `${lemon.amount} ${lemon.unit}` },
      { label: 'Sugar', value: `${sugar.amount} ${sugar.unit}` },
      { label: 'Price', value: `${d.sellingPrice} ${d.currency}` },
    ],
    results: [
      { label: 'Cost', value: money(batch.costPerBottleExact, d.currency) },
      { label: 'Profit', value: money(profit?.profitPerBottle ?? 0, d.currency) },
      { label: 'Margin', value: `${fmt(profit?.marginPct ?? 0, 1)}%` },
    ],
  };
}

export default async function Home() {
  const [{ user }, rates] = await Promise.all([getSession(), getRates()]);
  return (
    <>
      <header className="hero" id="top">
        <div className="hero-body">
          <div className="hero-copy">
            <span className="mono eyebrow">For small-batch drink makers</span>
            <h1 className="serif">Precisely calculate what <span className="accent-italic">makes your blend</span> profitable.</h1>
            <p className="mono">Type what goes into one bottle, how the shop sells it, and your selling price. Get exactly what to buy, what each bottle really costs, and what you earn.</p>
            <div className="actions">
              <a href="#inputs" className="btn primary">Start batching</a>
              <a href="#results" className="btn">See profit</a>
            </div>
          </div>
          <HeroDemo {...heroExample()} />
        </div>
        <div className="specs-bar">
          <div className="group">
            <div className="mono"><small>Format</small>Any bottle size</div>
            <div className="mono"><small>Units</small>mg · g · kg · ml · L · pcs</div>
          </div>
          <div className="mono eyebrow">Rounds up · never short</div>
        </div>
        <Wordmark />
      </header>
      <Calculator signedIn={Boolean(user)} rates={rates} />
      <footer>
        <div className="top">
          <div>
            <h2 className="serif">Build your <span className="accent-italic">next batch.</span></h2>
            <p className="mono eyebrow">Made for small-scale drink production.</p>
          </div>
          <a href="#inputs" className="btn primary">Back to calculator</a>
        </div>
        <div className="rule" />
        <Wordmark faint />
      </footer>
    </>
  );
}
