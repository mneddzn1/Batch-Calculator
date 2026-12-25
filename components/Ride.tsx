'use client';

import { useEffect, useRef, type CSSProperties } from 'react';
import { startRide } from '@/lib/output/motion/ride';
import { startRidePhone } from '@/lib/output/motion/ride-phone';
import { FastLink } from './FastLink';
import { useI18n } from './I18n';
import { icon, type IconName } from './pages';

const PERKS: IconName[] = ['recipes', 'stock', 'history', 'prices', 'messages', 'notifications'];

/** The shapes that sit inside the sentence, like punctuation. */
const SHAPES: Record<string, React.ReactNode> = {
  bottle: <div className="tk-disc"><svg viewBox="0 0 24 24"><path d="M10 2.500h4v3.200c0 1.800 2.500 2.300 2.500 5V19a2.500 2.500 0 0 1-2.500 2.500h-4A2.500 2.500 0 0 1 7.500 19v-8.300c0-2.700 2.500-3.200 2.500-5ZM7.500 13.500h9" /></svg></div>,
  way: <div className="tk-way" />,
  lemon: <svg className="tk-lemon" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" /><path d="M12 12V4.500M12 12l6.500-3.700M12 12l6.500 3.700M12 12v7.500M12 12l-6.500 3.700M12 12 5.500 8.300" /></svg>,
  box: <div className="tk-card"><svg viewBox="0 0 24 24"><path d={icon('stock')} /></svg></div>,
  bars: <div className="tk-bars"><i /><i /><i /></div>,
  tag: <div className="tk-ring"><svg viewBox="0 0 24 24"><path d={icon('prices')} /></svg></div>,
};

/**
 * Landing page, part 2: what BATCH does, in one very long sentence. You scroll down and it runs
 * sideways like a ticker tape. Its letters stand up from the floor as they come in (whole words
 * in Arabic, where letters connect), and a thin line with a small light at its head runs along.
 * On a phone every row is one huge word and you scroll down, with the same line behind the words:
 * a "|" in the text is where a phone starts a new row. Without motion, or on a very low screen,
 * it is a normal text. See ride.ts and ride-phone.ts in lib/output/motion.
 */
export function Ride({ signedIn }: { signedIn: boolean }) {
  const { t, lang } = useI18n();
  const l = t.landing;
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!ref.current) return;
    const stops = [startRide(ref.current), startRidePhone(ref.current)]; // each one only works on its own kind of screen
    return () => stops.forEach((stop) => stop());
  }, []);
  const letters = (word: string) => (lang === 'ar' ? [word] : [...word]).map((ch, i, all) => (
    <span key={i} className="tk-char" style={{ '--i': i, '--len': Math.max(1, all.length - 1) } as CSSProperties}>{ch}</span>
  ));
  const title = signedIn ? l.openTitle : l.unlockTitle;

  return (
    <section className="ride sec" id="how" ref={ref} aria-label={l.howEyebrow}>
      <div className="ride-pin">
        <div className="ride-line" aria-hidden="true"><svg><path /></svg><i className="ride-head" /></div>
        <div className="ride-track">
          <h2 className="sr">{l.ride.filter(([kind]) => kind !== 'shape').map(([, text]) => text.replaceAll('|', '')).join(' ')}</h2>
          <div className="ticker" aria-hidden="true">
            {l.ride.map(([kind, text], i) => (kind === 'shape' ? <div key={i} className={`tk-shape is-${text}`}>{SHAPES[text]}</div> : (
              <span key={i} className={`tk tk-${kind}`}>
                {text.split('|').map((row, r) => (
                  <span key={r} className="tk-row" style={{ '--n': row.trim().length } as CSSProperties}>
                    {row.trim().split(' ').map((word, j) => <span key={j} className="tk-word">{kind === 'small' ? word : letters(word)}</span>)}
                  </span>
                ))}
              </span>
            )))}
          </div>
          <div className="unlock" id="unlock">
            <h3 className="serif">{title[0]}<span className="accent-italic">{title[1]}</span></h3>
            <p>{signedIn ? l.openText : l.unlockText}</p>
            <ul className="perks">
              {PERKS.map((p, i) => (
                <li key={p} style={{ '--n': i } as CSSProperties}>
                  <svg viewBox="0 0 24 24" aria-hidden="true"><path d={icon(p)} /></svg>
                  <span><b>{l.perks[i][0]}</b><small>{l.perks[i][1]}</small></span>
                </li>
              ))}
            </ul>
            <div className="actions">
              {signedIn ? <FastLink href="/calculator" className="btn solid">{t.hero.start}</FastLink> : (
                <>
                  <FastLink href="/signup" className="btn solid">{l.create}</FastLink>
                  <FastLink href="/login" className="btn">{t.nav.logIn}</FastLink>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
