'use client';

import { useEffect } from 'react';

/**
 * Most scroll animations are plain CSS that follows the scroll position. This marks
 * a section once you reach it, for the parts that should play one time and finish
 * by themselves, such as the rolling numbers. Without it, everything is simply visible.
 */
export function ScrollEffects() {
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const root = document.documentElement;
    root.dataset.motion = CSS.supports('animation-timeline: view()') ? 'full' : 'simple';
    const watch = new IntersectionObserver((entries) => {
      for (const e of entries) if (e.isIntersecting) { e.target.setAttribute('data-seen', ''); watch.unobserve(e.target); }
    }, { rootMargin: '0px 0px -45% 0px' });
    document.querySelectorAll('.sec').forEach((s) => watch.observe(s));
    return () => { watch.disconnect(); delete root.dataset.motion; };
  }, []);
  return null;
}
