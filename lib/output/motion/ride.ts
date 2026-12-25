/**
 * The sideways ride on the landing page. The section is tall, its content is held in place
 * (position: sticky) and runs sideways as you scroll. Three things move:
 * the whole sentence, its letters (they stand up from the floor as they come in), and a line
 * that waves along under the words, goes behind each small text on one side and comes out on
 * the other. Everything is counted from the side where reading starts, so Arabic is the same
 * ride in the mirror. Same condition as "The ride" in landing.css. Phones have ride-phone.ts.
 */
const CAN_RIDE = '(prefers-reduced-motion: no-preference) and (min-height: 500px) and (min-width: 721px) and (min-device-width: 601px)';
const SPEED = 0.72; // how much you scroll for one pixel sideways
const POINTS = 2400;
const HOLD = 0.96; // the ride is over a little before the section ends, so the last box stands still
const IN = 0.97, UP = 0.36; // a letter starts to stand up here and stands here, in parts of the screen

export function startRide(section: HTMLElement) {
  const $ = <T extends Element = HTMLElement>(q: string) => section.querySelector<T>(q)!;
  const pin = $('.ride-pin'), track = $('.ride-track'), head = $('.ride-head'), last = $('.unlock');
  const path = $<SVGPathElement>('.ride-line path');
  const stops = [...section.querySelectorAll<HTMLElement>('.tk-small'), last], ways = [...section.querySelectorAll<HTMLElement>('.tk-way')];
  const chars = [...section.querySelectorAll<HTMLElement>('.tk-char')].map((el) => ({ el, at: 0, was: -1 }));
  const can = matchMedia(CAN_RIDE);
  let view = 0, width = 0, end = 0, rtl = false, ys = new Float32Array(0), now = -1, raf = 0, time = 0, near = false, from: number[] = [];

  function measure() {
    now = -1;
    if (!can.matches) {
      section.removeAttribute('data-ride'); section.style.height = track.style.transform = '';
      for (const c of chars) { c.el.style.transform = c.el.style.opacity = ''; c.was = -1; }
      return;
    }
    section.dataset.ride = '';
    for (const c of chars) { c.el.style.transform = ''; c.was = -1; }
    rtl = getComputedStyle(section).direction === 'rtl';
    const box = track.getBoundingClientRect(), scale = box.width / track.offsetWidth || 1, height = pin.clientHeight;
    view = pin.clientWidth; width = track.offsetWidth;
    section.style.height = `${pin.offsetHeight + ((width - view) * SPEED) / HOLD}px`;
    const place = (el: HTMLElement) => {
      const r = el.getBoundingClientRect(), at = (rtl ? box.right - r.right : r.left - box.left) / scale;
      return { from: at, to: at + r.width / scale, y: (r.top - box.top + r.height / 2) / scale };
    };
    for (const c of chars) c.at = place(c.el).from;
    const boxes = stops.map(place); from = boxes.map((b) => b.from);
    end = from[from.length - 1] + 2;
    // The way: waves under the big words, through the middle of the open gap, and to every small text
    let x = 0, y = height * 0.84, up = false;
    const curves: { x: number; y: number; w: number; h: number }[] = [];
    const to = (nx: number, ny: number) => { if (nx > x) curves.push({ x, y, w: nx - x, h: ny - y }); x = nx; y = ny; };
    const waves = (goal: number) => {
      const n = Math.max(1, Math.round((goal - x) / (height * 0.62))), start = x;
      for (let i = 1; i < n; i++) { to(start + ((goal - start) * i) / n, height * (up ? 0.76 : 0.9)); up = !up; }
    };
    const marks = [...boxes.map((b) => ({ ...b, text: true })), ...ways.map((el) => ({ ...place(el), text: false }))].sort((a, b) => a.from - b.from);
    marks.forEach((m, i) => {
      if (m.text) { waves(m.from); to(m.from, m.y); if (i < marks.length - 1) to(m.to, m.y); return; }
      waves(m.from - height * 0.1); // the open gap: up through the middle, one wave, and down again
      const w = m.to - m.from; to(m.from + w * 0.3, height * 0.4); to(m.from + w * 0.7, height * 0.58); to(m.to + height * 0.1, height * 0.86); up = true;
    });
    // How high the line is at every step along the way. Each curve leaves and arrives level, with its two handles halfway:
    // across = w(1.5t(1 - t) + t^3), up = h(3t^2 - 2t^3). Asking the browser instead (getPointAtLength) froze the page for seconds.
    ys = new Float32Array(POINTS + 1);
    for (let i = 0, j = 0; i <= POINTS; i++) {
      const want = (end * i) / POINTS;
      while (j < curves.length - 1 && curves[j].x + curves[j].w < want) j++;
      const c = curves[j], part = Math.min(1, Math.max(0, (want - c.x) / c.w));
      let low = 0, high = 1;
      for (let n = 0; n < 14; n++) { const t = (low + high) / 2; if (1.5 * t * (1 - t) + t * t * t < part) low = t; else high = t; }
      const t = (low + high) / 2;
      ys[i] = c.y + c.h * t * t * (3 - 2 * t);
    }
  }
  const wanted = () => {
    const s = section.getBoundingClientRect(), p = pin.getBoundingClientRect();
    return Math.min(1, Math.max(0, -s.top / ((s.height - p.height) * HOLD)));
  };
  function draw(p: number) {
    const moved = p * (width - view), x = view * 0.42 + p * (end - view * 0.42);
    track.style.transform = `translate3d(${rtl ? moved : -moved}px, 0, 0)`;
    // Only the part of the line that is on the screen is drawn. The whole way would be too big a picture for a phone.
    const high = (at: number) => { const f = Math.min(1, Math.max(0, at / end)) * POINTS, i = Math.min(POINTS - 1, Math.floor(f)); return ys[i] + (ys[i + 1] - ys[i]) * (f - i); };
    let d = '';
    for (let at = Math.max(0, moved - 12); at < x; at += 7) d += `${d ? 'L' : 'M'}${(at - moved).toFixed(1)} ${high(at).toFixed(1)}`;
    const tip = high(x).toFixed(1);
    path.setAttribute('d', d ? `${d}L${(x - moved).toFixed(1)} ${tip}` : '');
    head.style.transform = `translate3d(${(x - moved).toFixed(1)}px, ${tip}px, 0)`;
    for (const c of chars) {
      const u = Math.min(1, Math.max(0, (IN - (c.at - moved) / view) / (IN - UP))), up = 1 - (1 - u) * (1 - u);
      if (up === c.was) continue;
      c.was = up;
      c.el.style.transform = up === 1 ? '' : `translateY(${((1 - up) * 100).toFixed(1)}%) rotateX(${(-90 * (1 - up)).toFixed(1)}deg)`;
      c.el.style.opacity = up === 1 ? '' : up.toFixed(3);
    }
    stops.forEach((el, n) => el.classList.toggle('on', x >= from[n] - 4));
  }
  function step(t: number) {
    const to = wanted(), k = now < 0 ? 1 : 1 - Math.exp(-Math.min(t - time, 50) / 130); time = t;
    if (now < 0) now = to;
    now += (to - now) * k;
    if (Math.abs(to - now) < 0.00008) now = to;
    draw(now);
    raf = near && now !== to ? requestAnimationFrame(step) : 0;
  }
  const go = () => { if (!raf && near && can.matches) { time = performance.now(); raf = requestAnimationFrame(step); } };
  const again = () => { if (!pin.clientWidth) return; /* the visitor already left this page */ measure(); if (can.matches) draw(wanted()); go(); };
  const watch = new IntersectionObserver((list) => { near = list[list.length - 1].isIntersecting; section.toggleAttribute('data-near', near); go(); }, { rootMargin: '30%' });
  // Only a new width counts: on a phone the height changes all the time, when the address bar hides
  let was = 0;
  const size = new ResizeObserver(() => { if (pin.clientWidth !== was) { was = pin.clientWidth; again(); } });
  // Tab reaches a link that is still off to the side: ride there
  const focus = (e: FocusEvent) => {
    if (!can.matches || !last.contains(e.target as Node) || wanted() > 0.97) return;
    const s = section.getBoundingClientRect();
    window.scrollTo({ top: window.scrollY + s.top + (s.height - pin.getBoundingClientRect().height) * HOLD + 2, behavior: 'instant' });
  };
  watch.observe(section); size.observe(pin);
  document.fonts?.ready.then(again);
  window.addEventListener('scroll', go, { passive: true });
  can.addEventListener('change', again);
  section.addEventListener('focusin', focus);
  return () => {
    cancelAnimationFrame(raf); watch.disconnect(); size.disconnect();
    window.removeEventListener('scroll', go); can.removeEventListener('change', again); section.removeEventListener('focusin', focus);
  };
}
