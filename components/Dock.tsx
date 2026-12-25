'use client';

import { useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';
import { FastLink } from './FastLink';
import { useI18n } from './I18n';
import type { PageLink } from './pages';

const GROW = 0.5; // the icon under the mouse gets this much bigger
const REACH = 120; // how far the mouse is felt, in pixels

/**
 * The row of round icons: at the top on a computer, at the bottom on a phone. Icons near
 * the mouse grow and push the others aside. Only transforms move, so the page never has
 * to be laid out again. On a phone the names are always there, because nothing can hover.
 */
export function Dock({ items }: { items: PageLink[] }) {
  const { t } = useI18n();
  const path = usePathname();
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    const dock = ref.current;
    if (!dock || !matchMedia('(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)').matches) return;
    let icons: { el: HTMLElement; at: number; size: number; now: number }[] = [];
    let mouse: number | null = null, raf = 0, last = 0;
    const back = dock.querySelector<HTMLElement>('.dock-back')!;
    const measure = () => {
      const left = dock.getBoundingClientRect().left;
      icons = [...dock.querySelectorAll<HTMLElement>('a')].filter((el) => el.offsetWidth).map((el) => {
        el.style.transform = '';
        const r = el.getBoundingClientRect();
        return { el, at: r.left - left + r.width / 2, size: r.width, now: 0 };
      }).sort((a, b) => a.at - b.at);
    };
    const step = (time: number) => {
      const k = 1 - Math.exp(-Math.min(time - last, 50) / 65); last = time;
      let moving = false;
      for (const i of icons) {
        const near = mouse === null ? 0 : Math.max(0, 1 - Math.abs(mouse - i.at) / REACH);
        const want = GROW * near * near * (3 - 2 * near);
        i.now += (want - i.now) * k;
        if (Math.abs(want - i.now) > 0.002) moving = true; else i.now = want;
      }
      const total = icons.reduce((sum, i) => sum + i.size * i.now, 0);
      let before = -total / 2;
      for (const i of icons) {
        const extra = i.size * i.now;
        i.el.style.transform = i.now || total ? `translateX(${(before + extra / 2).toFixed(2)}px) scale(${(1 + i.now).toFixed(3)})` : '';
        before += extra;
      }
      back.style.transform = total ? `scaleX(${(1 + total / back.offsetWidth).toFixed(4)})` : '';
      raf = moving ? requestAnimationFrame(step) : 0;
    };
    const go = () => { if (!raf) { last = performance.now(); raf = requestAnimationFrame(step); } };
    const enter = () => { if (icons.every((i) => !i.now)) measure(); };
    const move = (e: PointerEvent) => { if (e.pointerType !== 'mouse') return; mouse = e.clientX - dock.getBoundingClientRect().left; go(); };
    const leave = () => { mouse = null; go(); };
    dock.addEventListener('pointerenter', enter);
    dock.addEventListener('pointermove', move);
    dock.addEventListener('pointerleave', leave);
    return () => {
      cancelAnimationFrame(raf);
      dock.removeEventListener('pointerenter', enter);
      dock.removeEventListener('pointermove', move);
      dock.removeEventListener('pointerleave', leave);
      icons.forEach((i) => { i.el.style.transform = ''; });
      back.style.transform = '';
    };
  }, [items.length]);

  return (
    <nav ref={ref} className="dock" aria-label={t.nav.pages}>
      <span className="dock-back" aria-hidden="true" />
      {items.map((p) => (
        <FastLink key={p.id} href={p.href} prefetch={p.count ? false : undefined} className={p.phone ? '' : 'pc'} data-page={p.id}
          aria-label={p.says} aria-current={path === p.href ? 'page' : undefined}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d={p.icon} /></svg>
          <span className="dock-name" aria-hidden="true">{p.label}</span>
          {p.count > 0 && <span className="badge" aria-hidden="true">{p.count > 9 ? '9+' : p.count}</span>}
        </FastLink>
      ))}
    </nav>
  );
}
