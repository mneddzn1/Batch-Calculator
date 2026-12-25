/**
 * The same sentence on a phone. Nothing is held in place and nothing runs sideways: every row is
 * one huge word that fills the screen, and you scroll it like any other text. The letters stand up
 * as they come in, like on a computer, and the same thin line waves down behind the words, goes
 * behind the small texts, and ends at the last box. The other half of ride.ts.
 */
import { placeAt, sampleCurves, type Curve } from './curve';

const PHONE = '(max-width: 720px), (max-device-width: 600px) and (min-width: 960px)'; // same as in landing.css
const CALM = '(prefers-reduced-motion: reduce)';
const FULL = 0.93, TALLEST = 0.38; // a row is this wide, and its letters never get bigger than this. Parts of the width.
const IN = 0.94, UP = 0.62, LATER = 0.12; // a letter starts to stand up here and stands here, in parts of the height. The end of a row comes later.
const HEAD = 0.48; // the light is this far down the screen
const SWING = 0.16, WAVE = 0.76; // how far the line swings to each side, and how long half a wave is. Parts of the width.
const POINTS = 1200;

export function startRidePhone(section: HTMLElement) {
  const $ = <T extends Element = HTMLElement>(q: string) => section.querySelector<T>(q)!;
  const pin = $('.ride-pin'), last = $('.unlock'), head = $('.ride-head'), path = $<SVGPathElement>('.ride-line path');
  const rows = [...section.querySelectorAll<HTMLElement>('.tk:not(.tk-small) .tk-row')], notes = [...section.querySelectorAll<HTMLElement>('.tk-small')];
  const chars = rows.flatMap((row, i) => [...row.querySelectorAll<HTMLElement>('.tk-char')].map((el) => ({ el, row: i, at: 0, later: 0, was: -1 })));
  const phone = matchMedia(PHONE), calm = matchMedia(CALM);
  let scale = 1, high = 1, end = 1, across = new Float32Array(2), stops: { el: HTMLElement; from: number; on: boolean }[] = [];
  let now = -1, raf = 0, time = 0, near = false, was = 0;
  const moves = () => phone.matches && !calm.matches;

  /** Every row gets the letter size that fills the screen. First all the reading, then all the writing. */
  function fit() {
    if (!phone.matches) { for (const row of rows) row.style.fontSize = ''; return; }
    const room = pin.getBoundingClientRect().width, unit = room / scale;
    const sizes = rows.map((row) => Math.min(unit * TALLEST, (parseFloat(getComputedStyle(row).fontSize) * room * FULL) / (row.getBoundingClientRect().width || room)));
    rows.forEach((row, i) => { row.style.fontSize = `${sizes[i].toFixed(1)}px`; });
  }

  function measure() {
    now = -1;
    for (const c of chars) { c.el.style.transform = c.el.style.opacity = ''; c.was = -1; }
    scale = pin.getBoundingClientRect().width / pin.offsetWidth || 1; // not 1 in the "Desktop site" mode of a phone
    fit();
    section.toggleAttribute('data-fall', moves());
    if (!moves()) return;
    const box = pin.getBoundingClientRect(), rtl = getComputedStyle(section).direction === 'rtl', width = box.width / scale;
    high = innerHeight / scale;
    const tops = rows.map((row) => (row.getBoundingClientRect().top - box.top) / scale);
    for (const c of chars) {
      const r = c.el.getBoundingClientRect();
      c.at = tops[c.row]; c.later = Math.max(0, (rtl ? box.right - r.right : r.left - box.left) / box.width) * LATER;
    }
    end = (last.getBoundingClientRect().top - box.top) / scale;
    const marks = notes.filter((el) => el.offsetWidth).map((el) => { const r = el.getBoundingClientRect(); return { el, from: (r.top - box.top) / scale, to: (r.bottom - box.top) / scale }; });
    stops = marks.map(({ el, from }) => ({ el, from, on: el.classList.contains('on') }));
    // The way: soft waves down the middle, and straight through every small text
    const curves: Curve[] = [], middle = width / 2;
    let y = 0, x = middle, left = false;
    const to = (ny: number, nx: number) => { if (ny > y) curves.push({ along: y, across: x, length: ny - y, shift: nx - x }); y = ny; x = nx; };
    const waves = (goal: number) => {
      const n = Math.max(1, Math.round((goal - y) / (width * WAVE))), start = y;
      for (let i = 1; i < n; i++) { to(start + ((goal - start) * i) / n, middle + width * (left ? -SWING : SWING)); left = !left; }
      to(goal, middle);
    };
    for (const m of marks) { waves(m.from); to(m.to, middle); }
    waves(end);
    across = sampleCurves(curves, end, POINTS);
  }
  const scrolled = () => -pin.getBoundingClientRect().top / scale; // how much of the section is above the screen

  function drawLine(front: number) {
    const tip = Math.min(end, Math.max(0, front)), x = placeAt(across, end, tip).toFixed(1);
    // Only the part that is on the screen is drawn
    let d = '';
    for (let at = Math.max(0, front - high * (HEAD + 0.1)); at < tip; at += 8) d += `${d ? 'L' : 'M'}${placeAt(across, end, at).toFixed(1)} ${at.toFixed(1)}`;
    path.setAttribute('d', d ? `${d}L${x} ${tip.toFixed(1)}` : '');
    head.style.transform = `translate3d(${x}px, ${tip.toFixed(1)}px, 0)`;
    for (const s of stops) if ((s.from <= tip) !== s.on) { s.on = !s.on; s.el.classList.toggle('on', s.on); }
    last.classList.toggle('on', front >= end);
  }
  function drawLetters(moved: number) {
    for (const c of chars) {
      const u = Math.min(1, Math.max(0, (IN - c.later - (c.at - moved) / high) / (IN - UP))), up = 1 - (1 - u) * (1 - u);
      if (up === c.was) continue;
      c.was = up;
      // Waiting letters are only invisible, not moved: the phone has less to keep ready
      c.el.style.transform = up === 1 || up === 0 ? '' : `translateY(${((1 - up) * 90).toFixed(1)}%) rotateX(${(-85 * (1 - up)).toFixed(1)}deg)`;
      c.el.style.opacity = up === 1 ? '' : up.toFixed(3);
    }
  }
  function step(t: number) {
    const moved = scrolled(), to = moved + high * HEAD, k = now < 0 ? 1 : 1 - Math.exp(-Math.min(t - time, 50) / 110); time = t;
    now = now < 0 || Math.abs(to - now) < 0.4 ? to : now + (to - now) * k;
    drawLetters(moved); drawLine(now);
    raf = near && now !== to ? requestAnimationFrame(step) : 0;
  }
  const go = () => { if (!raf && near && moves()) { time = performance.now(); raf = requestAnimationFrame(step); } };
  const again = () => {
    if (!pin.clientWidth) return; // the visitor already left this page
    measure();
    if (moves()) { const moved = scrolled(); drawLetters(moved); drawLine(moved + high * HEAD); }
    go();
  };
  const watch = new IntersectionObserver((list) => { near = list[list.length - 1].isIntersecting; go(); }, { rootMargin: '30%' });
  // Only a new width counts: the height changes all the time, when the address bar hides
  const size = new ResizeObserver(() => { if (pin.clientWidth !== was) { was = pin.clientWidth; again(); } });
  watch.observe(section); size.observe(pin);
  document.fonts?.ready.then(again);
  window.addEventListener('scroll', go, { passive: true });
  phone.addEventListener('change', again); calm.addEventListener('change', again);
  return () => {
    cancelAnimationFrame(raf); watch.disconnect(); size.disconnect();
    window.removeEventListener('scroll', go); phone.removeEventListener('change', again); calm.removeEventListener('change', again);
  };
}
