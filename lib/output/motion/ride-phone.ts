/**
 * The same sentence on a phone. Nothing is held in place and nothing runs sideways: it is a big
 * text that you scroll like any other. Its words light up in reading order, and the thin line
 * runs down beside them until it reaches the last box. The other half of ride.ts.
 */
const PHONE = '(prefers-reduced-motion: no-preference) and (max-width: 720px), (prefers-reduced-motion: no-preference) and (max-device-width: 600px)';
const FRONT = 0.72; // the light is this far down the screen
const SWING = 5, WAVE = 46; // how far the line swings to each side, and how long a wave is, in pixels

export function startRidePhone(section: HTMLElement) {
  const $ = <T extends Element = HTMLElement>(q: string) => section.querySelector<T>(q)!;
  const pin = $('.ride-pin'), text = $('.ticker'), last = $('.unlock'), head = $('.ride-head');
  const svg = $<SVGElement>('.ride-line svg'), path = $<SVGPathElement>('.ride-line path');
  const words = [...text.querySelectorAll<HTMLElement>('.tk-word, .tk-shape')].map((el) => ({ el, at: 0, on: false }));
  const can = matchMedia(PHONE);
  let scale = 1, top = 0, end = 0, now = -1, raf = 0, time = 0, near = false, was = 0;

  /** How far the line is from the edge, at this height. It ends on the edge of the last box. */
  const side = (y: number) => (SWING + SWING * Math.sin((y - top) / WAVE)) * Math.min(1, (end - y) / 60);

  function measure() {
    section.toggleAttribute('data-fall', can.matches);
    now = -1;
    if (!can.matches) { svg.style.clipPath = ''; for (const w of words) { w.on = false; w.el.classList.remove('on'); } return; }
    const rtl = getComputedStyle(section).direction === 'rtl', edge = pin.getBoundingClientRect(), from = edge.top;
    scale = edge.width / pin.offsetWidth || 1; // not 1 in the "Desktop site" mode of a phone
    const box = text.getBoundingClientRect(), row = parseFloat(getComputedStyle(text).lineHeight) || 56;
    for (const w of words) {
      const r = w.el.getBoundingClientRect(), along = (rtl ? box.right - r.right : r.left - box.left) / box.width;
      w.at = (r.top - from + r.height / 2) / scale + (along - 0.5) * row * 0.9; // later in a row means later
    }
    top = (box.top - from) / scale; end = (last.getBoundingClientRect().top - from) / scale;
    let d = '';
    for (let y = top; y < end; y += 6) d += `${d ? 'L' : 'M'}${side(y).toFixed(1)} ${y.toFixed(0)}`;
    path.setAttribute('d', `${d}L0 ${end}`);
  }
  const wanted = () => (innerHeight * FRONT - pin.getBoundingClientRect().top) / scale;
  function draw(front: number) {
    const y = Math.min(end, Math.max(top, front));
    svg.style.clipPath = `inset(0 -20px calc(100% - ${y.toFixed(1)}px))`;
    head.style.transform = `translate3d(${side(y).toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
    for (const w of words) if ((w.at <= front) !== w.on) { w.on = !w.on; w.el.classList.toggle('on', w.on); }
    last.classList.toggle('on', front >= end);
  }
  function step(t: number) {
    const to = wanted(), k = now < 0 ? 1 : 1 - Math.exp(-Math.min(t - time, 50) / 90); time = t;
    now = now < 0 || Math.abs(to - now) < 0.4 ? to : now + (to - now) * k;
    draw(now);
    raf = near && now !== to ? requestAnimationFrame(step) : 0;
  }
  const go = () => { if (!raf && near && can.matches) { time = performance.now(); raf = requestAnimationFrame(step); } };
  const again = () => { if (!pin.clientWidth) return; measure(); if (can.matches) draw(wanted()); go(); };
  const watch = new IntersectionObserver((list) => { near = list[list.length - 1].isIntersecting; go(); }, { rootMargin: '30%' });
  // Only a new width counts: the height changes all the time, when the address bar hides
  const size = new ResizeObserver(() => { if (pin.clientWidth !== was) { was = pin.clientWidth; again(); } });
  watch.observe(section); size.observe(pin);
  document.fonts?.ready.then(again);
  window.addEventListener('scroll', go, { passive: true });
  can.addEventListener('change', again);
  return () => {
    cancelAnimationFrame(raf); watch.disconnect(); size.disconnect();
    window.removeEventListener('scroll', go); can.removeEventListener('change', again);
  };
}
