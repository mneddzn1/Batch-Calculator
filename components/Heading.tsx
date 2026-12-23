'use client';

import { useEffect, useRef, type CSSProperties } from 'react';

/**
 * A title where the second part is in the accent style. Its words rise into place one
 * after another, see "Titles" in globals.css. The browser plays that by itself when the
 * title appears, so a title is never stuck hidden while the scripts load. The code here
 * only hides a title that has left the screen, and plays it again when it comes back.
 */
export function Heading({ as: Tag = 'h2', parts, className = '' }: { as?: 'h1' | 'h2'; parts: string[]; className?: string }) {
  const ref = useRef<HTMLHeadingElement>(null);
  const text = parts.join('');

  useEffect(() => {
    const title = ref.current;
    if (!title) return;
    let timer: ReturnType<typeof setTimeout>;
    const play = () => title.removeAttribute('data-wait');
    // A busy browser can hand over several reports at once. Only the last one is still true.
    const screen = new IntersectionObserver((reports) => {
      const e = reports[reports.length - 1];
      clearTimeout(timer);
      if (!e.isIntersecting) title.setAttribute('data-wait', '');
      // Someone who stops with the title low on the screen still gets to read it.
      else if (e.intersectionRatio >= 0.5) timer = setTimeout(play, 600);
    }, { threshold: [0, 0.5] });
    // The usual start: half of the title is well inside the screen, clear of the menu bar.
    const inside = new IntersectionObserver((reports) => { if (reports.some((e) => e.isIntersecting && e.intersectionRatio >= 0.5)) play(); },
      { rootMargin: '-10% 0px -20% 0px', threshold: 0.5 });
    screen.observe(title);
    inside.observe(title);
    return () => { clearTimeout(timer); screen.disconnect(); inside.disconnect(); };
  }, [text]);

  // Whole words only, because Arabic letters connect. The spaces stay normal text between them.
  let n = 0;
  const words = (part = '') => part.split(/( +)/).map((word, i) => (
    word.trim()
      ? <span key={i} className="word" aria-hidden="true" style={{ '--w': n++ } as CSSProperties}><span>{word}</span></span>
      : word
  ));
  const [a, b, c] = parts;
  // Screen readers get the label, one sentence. The key makes a changed title play from the start.
  return (
    <Tag key={text} ref={ref} className={`serif ${className}`.trim()} aria-label={text}>
      {words(a)}<span className="accent-italic">{words(b)}</span>{words(c)}
    </Tag>
  );
}
