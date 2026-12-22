import { Calculator } from '@/components/Calculator';
import { Wordmark } from '@/components/Wordmark';
import { getSession } from '@/lib/supabase';

export default async function Home() {
  const { user } = await getSession();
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
      <Calculator signedIn={Boolean(user)} />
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
