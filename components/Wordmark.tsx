'use client';

import { useEffect, useRef } from 'react';

const LETTERS = ['B', 'A', 'T', 'C', 'H'];

/** The giant BATCH lettering. In the hero, the letters spread apart as you scroll. */
export function Wordmark({ faint = false }: { faint?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (faint || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let ticking = false;
    const onScroll = () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        ticking = false;
        if (window.scrollY >= 1000) return;
        const p = Math.min(window.scrollY / 1400, 1);
        ref.current?.querySelectorAll('span').forEach((letter, i) => {
          letter.style.transform = `translate(${(i - 2) * 150 * p}px, ${48 + p * 100}px)`;
        });
      });
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [faint]);

  return (
    <div ref={ref} className={`wordmark serif${faint ? ' faint' : ''}`} aria-hidden="true">
      {LETTERS.map((l) => <span key={l}>{l}</span>)}
    </div>
  );
}
