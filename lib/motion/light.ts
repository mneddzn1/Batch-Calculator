/**
 * The light, in both themes. The looks and the timing are in app/motion.css. This file only says when:
 * it keeps lamps that are off the screen waiting, lights them when you get there, and moves the lamp
 * that follows the mouse a little late. Without it, everything is simply lit.
 */

const LAMPS = ['.hero .wordmark', '#demo', '#add', '#copy', '.contact .news-btn', '.page > .wrap .solid', '.page > .wrap > .actions .primary', '.page .good'].join(',');
// When one of these gets a new value, it switches on again.
const PRICES = '.stat.hi:nth-child(even):not(.loss) > b, .page .stat.hi:not(.loss) > b, .page .good';

export function startLight() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return { arrive: () => {}, stop: () => {} };
  const root = document.documentElement;
  const undo: (() => void)[] = [];
  const on = (target: EventTarget, name: string, fn: (e: any) => void) => { target.addEventListener(name, fn, { passive: true }); undo.push(() => target.removeEventListener(name, fn)); };

  /* ---- hold what is off the screen, switch it on when it is reached ---- */
  const release = new IntersectionObserver((list) => {
    for (const e of list) if (e.isIntersecting) { e.target.removeAttribute('data-hold'); release.unobserve(e.target); }
  }, { threshold: 0.4 });
  const farewell = new IntersectionObserver((list) => {
    for (const e of list) if (e.isIntersecting) { e.target.setAttribute('data-lit', ''); farewell.unobserve(e.target); }
  }, { threshold: 0.8 });
  // A drawing nobody can see does not move: the hero example alone kept a phone busy all the way down the page.
  const away = new IntersectionObserver((list) => {
    for (const e of list) e.target.toggleAttribute('data-away', !e.isIntersecting);
  }, { rootMargin: '120px' });
  const changed = new Map<Element, { at: number; timer?: ReturnType<typeof setTimeout> }>();
  function relight(el: Element) {
    if (el.isConnected && el.matches(PRICES)) el.animate([
      { opacity: 0.35, easing: 'steps(1, end)' }, { opacity: 0.8, offset: 0.3, easing: 'steps(1, end)' },
      { opacity: 0.45, offset: 0.48, easing: 'steps(1, end)' }, { opacity: 0.85, offset: 0.64 }, { opacity: 1 },
    ], 340);
  }
  const values = new MutationObserver((list) => {
    const hit = new Set<Element>();
    for (const m of list) { const el = (m.target instanceof Element ? m.target : m.target.parentElement)?.closest(PRICES); if (el) hit.add(el); }
    const now = performance.now();
    for (const el of hit) {
      // The first change shows at once. While someone keeps typing it waits for the end, so it never flickers along.
      const last = changed.get(el); clearTimeout(last?.timer);
      if (!last || now - last.at > 600) { relight(el); changed.set(el, { at: now }); }
      else changed.set(el, { at: now, timer: setTimeout(() => relight(el), 220) });
    }
  });
  function setup() {
    release.disconnect(); farewell.disconnect(); values.disconnect(); away.disconnect();
    changed.forEach((c) => clearTimeout(c.timer)); changed.clear(); // nothing of the old page is kept
    const stage = document.querySelector('.stage');
    if (!stage) return;
    const h = window.innerHeight;
    stage.querySelectorAll(LAMPS).forEach((el) => {
      const r = el.getBoundingClientRect();
      if (r.top + r.height * 0.4 < h && r.bottom > 0) return;
      el.setAttribute('data-hold', '');
      el.getAnimations({ subtree: true }).forEach((a) => { if ((a as CSSAnimation).animationName?.startsWith('on-')) a.currentTime = 0; });
      release.observe(el);
    });
    stage.querySelectorAll('.hero-demo, .hero .wordmark').forEach((el) => away.observe(el));
    const last = stage.querySelector('.contact .wordmark'); if (last) farewell.observe(last);
    values.observe(stage, { subtree: true, childList: true, characterData: true });
  }
  undo.push(() => {
    release.disconnect(); farewell.disconnect(); values.disconnect(); away.disconnect(); changed.forEach((c) => clearTimeout(c.timer)); changed.clear();
    document.querySelectorAll('[data-hold], [data-lit], [data-away]').forEach((e) => { for (const n of ['data-hold', 'data-lit', 'data-away']) e.removeAttribute(n); });
  });

  /* ---- the full opening plays once per visit, every page after that switches on quickly ---- */
  const calm = setTimeout(() => { root.dataset.quick = ''; }, 2700);
  undo.push(() => clearTimeout(calm));
  setup();
  // A page the browser kept in its memory must not come back dimmed
  on(window, 'pageshow', (e: PageTransitionEvent) => { if (e.persisted) root.removeAttribute('data-going'); });

  /* ---- a lamp that follows the mouse. Only for a real mouse, only transform, asleep when still ---- */
  const lamps = document.querySelectorAll<HTMLElement>('.fx > i'); // the second one is for the light theme's dark footer
  if (lamps.length && matchMedia('(hover: hover) and (pointer: fine)').matches) {
    let x = 0, y = 0, tx = 0, ty = 0, raf = 0, last = 0;
    const step = (now: number) => {
      const k = 1 - Math.exp(-Math.min(now - last, 50) / 90); last = now;
      x += (tx - x) * k; y += (ty - y) * k;
      for (const l of lamps) l.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
      raf = Math.abs(tx - x) + Math.abs(ty - y) > 0.4 ? requestAnimationFrame(step) : 0;
    };
    on(window, 'pointermove', (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      tx = e.clientX; ty = e.clientY;
      if (!lamps[0].hasAttribute('data-on')) { x = tx; y = ty; lamps.forEach((l) => l.setAttribute('data-on', '')); }
      if (!raf) { last = performance.now(); raf = requestAnimationFrame(step); }
    });
    on(root, 'mouseleave', () => lamps.forEach((l) => l.removeAttribute('data-on')));
    undo.push(() => { cancelAnimationFrame(raf); lamps.forEach((l) => { l.removeAttribute('data-on'); l.style.transform = ''; }); });
  }
  return { arrive: setup, stop: () => undo.forEach((f) => f()) };
}
