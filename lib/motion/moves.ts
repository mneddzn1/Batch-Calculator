/**
 * Neutral movement for both themes, mostly on the inner pages.
 *
 * Arriving: a new page hands us a new `.stage`. Its fields and rows come in one after another, once.
 * Changing: when React adds, removes or rewrites something, we put the old state back for an instant,
 * measure it, return to the new state and let everything glide from the old place to the new one.
 * All of that happens before the browser paints, and React never notices.
 * Nothing here is needed to read the page: when an animation is missing, the finished look is simply there.
 */
const EASE = 'cubic-bezier(.2, .8, .2, 1)';
const GLIDE = 320; // rows closing up or making room
const ROW = 'li, tbody tr, .ing';
const SKIP = '.hero, .stats, .wordmark, h1, h2, select, datalist, .pour, .sh-ghost';
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const near = (r: DOMRect, room = 80) => r.bottom > -room && r.top < innerHeight + room;
const seen = (el: Element) => { const r = el.getBoundingClientRect(); return r.height > 0 && near(r, 0); };
const el = (n: Node | null): HTMLElement | null => (n instanceof HTMLElement ? n : n?.parentElement ?? null);
const number = (s: string | null) => Number((s ?? '').replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 1632)).replace(/٫/g, '.').replace(/[−–]/g, '-').replace(/[^\d.-]/g, '') || 0);

export function startMoves() {
  const root = document.documentElement;
  const app = document.body;
  if (!app || calm()) return () => {};

  const live = new Set<Animation>(); // everything running, to stop it at the end
  const gliding = new Map<Element, { a: Animation; y: number }>();
  const counting = new WeakMap<Element, Animation>();
  const ghosts = new Set<Element>();
  const mine = new WeakSet<Node>();
  let waiting: Animation[] = []; let timers: number[] = [];
  let stage: Element | null = app.querySelector('.stage');
  let opened = -1e9; let shook = 0;
  let taken: { index: number; copy: HTMLElement } | null = null;

  function play(target: Element, frames: Keyframe[], duration: number, more: KeyframeAnimationOptions = {}) {
    const a = target.animate(frames, { duration, easing: EASE, fill: 'backwards', ...more });
    live.add(a); a.onfinish = a.oncancel = () => live.delete(a);
    return a;
  }
  const later = (f: () => void, ms: number) => { timers.push(window.setTimeout(f, ms)); };

  // ---------- Small moves ----------
  const say = (e: Element) => play(e, [{ opacity: 0, transform: 'translateY(-6px)' }, {}], 220);
  const appear = (e: Element, delay = 0) => play(e, [{ opacity: 0, transform: 'translateY(8px)' }, {}], 240, { delay });
  const tick = (e: Element) => play(e, [{ opacity: .25, transform: 'translateY(6px)' }, {}], 260);
  /** A new value rolls down from the line above it. The lines, the first and last pixel of the cell, are never covered. */
  const down = (h: string) => `polygon(-8px 0, calc(100% + 8px) 0, calc(100% + 8px) ${h}, -8px ${h}, -8px calc(100% - 1px), calc(100% + 8px) calc(100% - 1px), calc(100% + 8px) 100%, -8px 100%)`;
  const roll = (cell: Element, delay = 0) => play(cell, [{ clipPath: down('1px') }, { clipPath: down('calc(100% - 1px)') }], 280, { delay });
  function shake(e: Element | null | undefined) {
    if (!e || performance.now() - shook < 300) return; shook = performance.now();
    play(e, [0, -6, 5, -3, 0].map((x) => ({ transform: `translateX(${x}px)` })), 260, { easing: 'ease-out' });
  }
  /** A soft light over a row that was just saved */
  function mark(row: Element, delay = 0) {
    const c = 'color-mix(in srgb, var(--ink) 11%, transparent)', none = 'color-mix(in srgb, var(--ink) 0%, transparent)';
    const at = (x: string) => (row.matches('li') ? `inset 0 0 0 400px ${x}, -10px 0 0 ${x}, 10px 0 0 ${x}` : `inset 0 0 0 400px ${x}`);
    play(row, [{ boxShadow: at(c) }, { boxShadow: at(c), offset: .3 }, { boxShadow: at(none) }], 1000, { delay, easing: 'ease-out' });
  }

  // ---------- A page arrives ----------
  const rowsSeen = new IntersectionObserver((reports) => {
    let n = 0;
    for (const r of reports) if (r.isIntersecting) {
      rowsSeen.unobserve(r.target); const a = held.get(r.target); held.delete(r.target);
      if (a) { a.effect!.updateTiming({ delay: Math.min(n++, 7) * 40 }); a.play(); }
    }
  }, { rootMargin: '0px 0px -6% 0px' });
  const held = new Map<Element, Animation>();

  function arrive() {
    const wrap = stage?.querySelector('main.page > .wrap'); if (!wrap) return;
    const dir = root.dir === 'rtl' ? -1 : 1;
    const top = scrollY, fold = top + innerHeight;
    const open = (e: Element): Element[] => (
      e.matches('form:not(.sold, .share, .news, .resend), .row, .stats, .cards, .blocked, table, tbody') ? [...e.children].flatMap(open) : [e]);
    let blocks = 0, rows = 0, first = -1;
    for (const e of [...wrap.children].filter((x) => !x.matches('.eyebrow, h1')).flatMap(open)) {
      const r = e.getBoundingClientRect(); const y = r.top + scrollY;
      if (!r.height || y + r.height < top) continue;
      if (!e.matches(ROW)) {
        if (y < fold) waiting.push(play(e, [{ opacity: 0, transform: 'translateY(14px)' }, {}], 360, { delay: Math.min(blocks++ + rows, 9) * 40 }));
      } else if (y < fold) {
        // The row is uncovered from its start, which draws its line, and its words settle into it.
        if (first < 0) first = Math.min(blocks, 4) * 40;
        const delay = first + Math.min(rows++, 7) * 40;
        const from = dir > 0 ? 'inset(-1px 100% -1px -20px)' : 'inset(-1px -20px -1px 100%)';
        waiting.push(play(e, [{ clipPath: from }, { clipPath: 'inset(-1px -20px)' }], 380, { delay }));
        for (const c of e.children) waiting.push(play(c, [{ opacity: 0, transform: 'translateY(12px)' }, {}], 340, { delay: delay + 40 }));
      } else if (held.size < 60) {
        // Further down, a row only waits a little lower. It stays readable whatever happens.
        const a = play(e, [{ transform: 'translateY(16px)' }, {}], 380); a.pause(); held.set(e, a); 
      }
    }
    waiting.forEach((a) => a.pause());
    later(go, 60);
  }
  function go() {
    waiting.forEach((a) => a.playState === 'paused' && a.play()); waiting = [];
    held.forEach((_, e) => rowsSeen.observe(e));
  }

  // ---------- Copies of things that left ----------
  function copyOf(e: Element) {
    const c = e.cloneNode(true) as HTMLElement;
    const a = e.querySelectorAll<HTMLInputElement>('input, select, textarea'), b = c.querySelectorAll<HTMLInputElement>('input, select, textarea');
    a.forEach((x, i) => { if (x.type === 'checkbox') b[i].checked = x.checked; else if (x.type !== 'file') b[i].value = x.value; });
    for (const x of [c, ...c.querySelectorAll('*')]) for (const k of ['id', 'name', 'for', 'autofocus', 'role', 'list']) x.removeAttribute(k);
    mine.add(c); return c;
  }
  /** Shows a copy where the original was. It keeps the same parents around it, without their boxes, so it looks the same. */
  function ghost(copy: HTMLElement, parent: HTMLElement, box: DOMRect, widths: number[], shift: number, row: boolean) {
    const host = parent.closest('.wrap') ?? stage; if (!host) return;
    const g = document.createElement('div'); mine.add(g); g.className = 'sh-ghost'; g.setAttribute('aria-hidden', 'true'); g.inert = true;
    let inner: HTMLElement = copy;
    for (let p: HTMLElement | null = parent; p && p !== host; p = p.parentElement) {
      const s = p.cloneNode(false) as HTMLElement; s.removeAttribute('id'); s.removeAttribute('role'); s.style.cssText = 'display:contents'; s.append(inner); inner = s;
    }
    if (widths.length) [...copy.children].forEach((c, i) => { (c as HTMLElement).style.cssText += `;box-sizing:border-box;width:${widths[i]}px`; });
    copy.style.margin = '0'; g.style.cssText = `top:0;left:0;width:${box.width}px;height:${box.height}px`; g.append(inner); host.append(g);
    const now = g.getBoundingClientRect();
    g.style.top = `${box.top - shift - now.top}px`; g.style.left = `${box.left - now.left}px`;
    ghosts.add(g);
    const end = () => { g.remove(); ghosts.delete(g); };
    // The row below arrives exactly as fast as this one is covered, so words never cross.
    if (row) play(g, [{ clipPath: 'inset(0 -20px 0 -20px)' }, { clipPath: 'inset(0 -20px 100% -20px)' }], GLIDE, { fill: 'both' }).finished.then(end, end);
    const fade = play(g, [{ opacity: 1 }, { opacity: 0 }], row ? 220 : 90, { fill: 'both', easing: 'ease-out' });
    if (!row) fade.finished.then(end, end);
  }

  // ---------- Something on the page changed ----------
  function change(records: MutationRecord[]) {
    const own = records.filter((r) => r.type !== 'attributes' && stage!.contains(r.target) && !el(r.target)?.closest(SKIP) && !el(r.target)?.closest('.mini-bar'));
    let list = own.filter((r) => ![...r.addedNodes, ...r.removedNodes].some((n) => mine.has(n)));
    if (!list.length) return;
    // Ingredient rows have no names of their own: React always drops the last one and moves the words up.
    const box = stage!.querySelector('#ingredients');
    const cut = taken && list.find((r) => r.target === box && r.removedNodes.length === 1) ? taken : null; taken = null;
    if (cut) list = list.filter((r) => !box!.contains(r.target) || (r.target === box && r.removedNodes.length));
    if (!list.some((r) => { const p = el(r.target)!; return p.isConnected && near(p.getBoundingClientRect()); })) return;

    const added = new Set<HTMLElement>(), words = new Map<Text, string>(), rewritten = new Map<HTMLElement, string>();
    for (const r of list) {
      if (r.type === 'characterData') { const t = r.target as Text; if (!words.has(t)) { words.set(t, r.oldValue ?? ''); rewritten.set(t.parentElement!, r.oldValue ?? ''); } }
      for (const n of r.addedNodes) if (n.isConnected && ![...r.removedNodes].includes(n)) {
        if (n instanceof HTMLElement) added.add(n); else if (n instanceof Text && !words.has(n)) { words.set(n, ''); rewritten.set(n.parentElement!, ''); }
      }
    }
    for (const a of added) for (let p = a.parentElement; p; p = p.parentElement) if (added.has(p)) { added.delete(a); break; }

    // What may move: everything that comes after a change, at every level up to the page.
    const movers = new Set<HTMLElement>(); const levels = new Set<Element>();
    const follow = (x: Element | null) => { for (; x; x = x.nextElementSibling) if (x instanceof HTMLElement && !added.has(x) && !x.matches('.mini-bar, .sh-ghost, datalist, .pour')) movers.add(x); };
    for (const r of list) {
      let p = el(r.target)!; if (!p.isConnected || [...added].some((a) => a.contains(p))) continue;
      if (r.type === 'childList' && !levels.has(p) && !p.matches('td')) { if (cut && p === box) follow(p.children[cut.index] ?? null); else follow(p.firstElementChild); }
      for (; p !== stage && p.parentElement && !levels.has(p); p = p.parentElement) { levels.add(p); follow(p.nextElementSibling); }
    }
    const moving = [...movers];

    // 1. Back to how it was
    const still = box && list.some((r) => box.contains(r.target)) ? box : null; still?.setAttribute('data-still', '');
    const styles = [...added].map((a) => { const s = a.getAttribute('style'); a.style.setProperty('position', 'absolute', 'important'); return [a, s] as const; });
    const texts = [...words].map(([t, old]) => { const now = t.data; t.data = old; return [t, now] as const; });
    const left: { copy: HTMLElement; parent: HTMLElement; row: boolean; box?: DOMRect; widths: number[] }[] = []; const back: Node[] = []; const stand = new Map<Node, Node>();
    for (const r of [...list].reverse()) {
      const p = r.target as HTMLElement; if (r.type !== 'childList' || !p.isConnected) continue;
      let next: Node | null = cut && p === box ? box.children[cut.index] ?? null : r.nextSibling && (stand.get(r.nextSibling) ?? r.nextSibling);
      if (next && next.parentNode !== p) next = null;
      for (const n of [...r.removedNodes].reverse()) {
        if (n.isConnected) continue;
        const c = n instanceof HTMLElement ? (cut && p === box ? cut.copy : copyOf(n)) : n.cloneNode();
        mine.add(c); stand.set(n, c); p.insertBefore(c, next); next = c; back.push(c);
        if (c instanceof HTMLElement) left.push({ copy: c, parent: p, row: c.matches(ROW), widths: [] });
      }
    }
    const y0 = scrollY; const before = moving.map((m) => m.getBoundingClientRect());
    for (const g of left) { g.box = g.copy.getBoundingClientRect(); if (g.copy.matches('tr') && getComputedStyle(g.copy).display === 'table-row') g.widths = [...g.copy.children].map((c) => c.getBoundingClientRect().width); }
    const buttons = [...rewritten.keys()].filter((e) => e.matches('.del')).map((e) => [e, e.offsetWidth] as const);

    // 2. Forward again
    const page = stage!.querySelector('main.page'); const was = page && gliding.get(page) ? new DOMMatrix(getComputedStyle(page).transform).m42 : 0;
    back.forEach((c) => c.parentNode?.removeChild(c));
    styles.forEach(([a, s]) => (s === null ? a.removeAttribute('style') : a.setAttribute('style', s)));
    texts.forEach(([t, now]) => { t.data = now; });
    // The button keeps its width while it asks, so the columns of a table stay where they are.
    for (const [b, w] of buttons) if (b.matches('.danger, [aria-disabled=true]')) b.style.minWidth = `${w}px`; else { b.style.removeProperty('min-width'); if (!b.getAttribute('style')) b.removeAttribute('style'); }
    for (const m of page ? [page, ...moving] : moving) gliding.get(m)?.a.cancel();
    const after = moving.map((m) => m.getBoundingClientRect());
    still?.removeAttribute('data-still');

    // 3. Glide. When the page got shorter than the scroll position, the whole page glides too.
    const shift = page ? was + scrollY - y0 : 0; const moved = new Map<Element, number>(); const moves: [Element, number, number][] = [];
    const carried = (p: Element | null | undefined) => { let sum = 0; for (; p && p !== stage; p = p.parentElement) sum += moved.get(p) ?? 0; return sum; };
    const glide = (m: Element, x: number, y: number) => {
      // The totals bar of a phone is fixed to the screen from inside a section. A transform on that section would tear it loose, so that one uses top.
      const bar = m.querySelector('.mini-bar'), fixed = bar && getComputedStyle(bar).display !== 'none';
      const a = play(m, fixed ? [{ top: `${y}px` }, { top: '0px' }] : [{ transform: `translate(${x}px, ${y}px)` }, { transform: 'translate(0, 0)' }], GLIDE, { composite: 'add' });
      gliding.set(m, { a, y }); const done = () => { live.delete(a); if (gliding.get(m)?.a === a) gliding.delete(m); }; a.onfinish = a.oncancel = done;
    };
    const order = moving.map((m, i) => i).sort((a, b) => (moving[a].compareDocumentPosition(moving[b]) & 4 ? -1 : 1));
    for (const i of order) {
      const m = moving[i], a = before[i], b = after[i]; if (!b.height && !b.width) continue;
      const up = (page ? shift : 0) + carried(m.parentElement);
      const y = a.top - b.top - up, x = Math.abs(a.width - b.width) < 1 && !m.matches('section') ? a.left - b.left : 0;
      if ((Math.abs(y) < .5 && Math.abs(x) < .5) || Math.abs(y) > 1200 || (!near(a) && !near(b))) continue;
      moved.set(m, y); moves.push([m, x, y]);
    }
    for (const g of left) {
      const b = g.box!; if (!b.height || !near(b) || g.parent.closest('td') || !g.copy.textContent?.trim()) continue;
      ghost(g.copy, g.parent, b, g.widths, (page ? shift : 0) + carried(g.parent.closest('.wrap')), g.row);
    }
    if (page && Math.abs(shift) > .5) glide(page, 0, shift);
    moves.forEach(([m, x, y]) => glide(m, x, y));

    // 4. New things
    const fresh = [...added].filter((a) => a.isConnected && seen(a)); const many = fresh.filter((a) => a.matches(ROW)).length > 3; let n = 0; const cells = new Set<Element>();
    for (const a of fresh) {
      const cell = a.closest('.shopping td');
      if (cell) { if (cell.matches(':first-child')) appear(a); else cells.add(cell); }
      else if (a.matches(ROW) && many) appear(a, Math.min(n++, 7) * 40);
      else if (a.matches(ROW)) {
        play(a, [{ clipPath: 'inset(0 -20px 100% -20px)' }, { clipPath: 'inset(0 -20px 0 -20px)' }], GLIDE);
        for (const c of a.children) play(c, [{ opacity: 0 }, {}], 260, { delay: 60 });
        if (!a.matches('.ing')) mark(a, 160);
      } else if (a.matches('.share.open')) {
        play(a, [{ clipPath: 'inset(-4px -4px 100% -4px)' }, { clipPath: 'inset(-4px -4px -4px -4px)' }], GLIDE);
        [...a.children].forEach((c, i) => play(c, [{ opacity: 0, transform: 'translateY(-8px)' }, {}], 240, { delay: 30 + i * 25 }));
      } else if (a.matches('.error, .note, [role=status], .demo-note > div, .demo-note p')) {
        say(a); if (a.matches('.error')) shake(a.closest('form.share, form.sold')?.querySelector('input'));
      } else if (!a.closest('td')) appear(a, Math.min(n++, 7) * 40);
    }
    const rows = new Set<Element>();
    for (const [e, old] of rewritten) {
      if (!e.isConnected || !seen(e)) continue; const cell = e.closest('.shopping td'), row = e.closest('.page tbody tr, .page .cards li');
      if (e.matches('.del')) { if (e.matches('.danger')) play(e, [{ transform: 'scale(.94)' }, { transform: 'scale(1.05)', offset: .55 }, {}], 190, { easing: 'ease-out' }); }
      else if (cell) { if (!cell.matches(':first-child')) cells.add(cell); }
      else if (e.matches('.error, .note, [role=status], .demo-note p')) say(e);
      else if (e.matches('.suggest b')) tick(e);
      else if (row && !e.closest('button, form, .actions, .new') && old) rows.add(row);
    }
    for (const r of list) { const c = el(r.target)?.closest('.shopping td:not(:first-child)'); if (c?.isConnected && seen(c)) cells.add(c); }
    const lines = [...new Set([...cells].map((c) => c.parentElement!))].filter((l) => !added.has(l)).sort((a, b) => (a.compareDocumentPosition(b) & 4 ? -1 : 1));
    for (const c of cells) if (lines.includes(c.parentElement!)) roll(c, Math.min(lines.indexOf(c.parentElement!), 7) * 25);
    rows.forEach((r) => !added.has(r as HTMLElement) && mark(r));
  }

  function watch(records: MutationRecord[]) {
    if (calm()) return;
    const now = app!.querySelector('.stage');
    if (now !== stage) {
      stage = now; opened = performance.now(); taken = null; rowsSeen.disconnect(); held.clear(); waiting = []; gliding.clear(); timers.forEach(clearTimeout); timers = [];
      // Rows of the old page that were still waiting never end by themselves
      [...live].forEach((a) => { if (!(a.effect as KeyframeEffect | null)?.target?.isConnected) a.cancel(); });
      arrive();
      return;
    }
    if (!stage) return;
    for (const r of records) {
      const t = r.target as HTMLElement;
      if (r.type === 'attributes') {
        // The answer is back (the button works again) and a field was refused
        if (r.attributeName === 'disabled' && t.matches('.auth-form [type=submit]:not([disabled])')) shake(t.closest('form')!.querySelector('[aria-invalid=true]'));
        if (r.attributeName === 'aria-expanded' && t.matches('.ing-summary[aria-expanded=true]') && !taken && !records.some((x) => x.type === 'childList' && el(x.target)?.closest('#ingredients')))
          t.nextElementSibling?.firstElementChild && [...t.nextElementSibling.firstElementChild.children].forEach((c, i) => play(c, [{ opacity: 0, transform: 'translateY(12px)' }, {}], 280, { delay: 30 + i * 22 }));
      } else if (r.type === 'childList' && t.matches?.('nav .bell')) {
        const gone = [...r.removedNodes].find((n) => n instanceof HTMLElement && n.matches('.badge') && !mine.has(n)) as HTMLElement | undefined;
        if (!gone || t.querySelector('.badge')) continue;
        const c = copyOf(gone); c.setAttribute('aria-hidden', 'true'); c.dataset.ghost = ''; t.append(c); ghosts.add(c); const end = () => { c.remove(); ghosts.delete(c); };
        // Not before the new page can be seen
        play(c, [{ transform: 'none', opacity: 1 }, { transform: 'scale(1.18)', opacity: 1, offset: .35 }, { transform: 'scale(.2)', opacity: 0 }], 280, { fill: 'both', easing: 'ease-in-out', delay: Math.max(0, opened + 600 - performance.now()) }).finished.then(end, end);
      } else if (r.type === 'characterData') {
        // The totals bar on a phone: the number climbs in when it went up and drops in when it went down.
        const s = el(t)?.closest('.mini-bar.show > span'); const small = s?.querySelector('small'); if (!s || !small || small.contains(t)) continue;
        const y = number((t as unknown as Text).data) >= number(r.oldValue) ? 9 : -9;
        for (const [e, d] of [[s, y], [small, -y]] as const) { counting.get(e)?.cancel(); counting.set(e, play(e, [{ transform: `translateY(${d}px)` }, {}], 240)); }
      }
    }
    change(records);
    observer.takeRecords(); // our own footprints
  }

  const observer = new MutationObserver((r) => { try { watch(r); } catch (e) { console.error('motion', e); } });
  observer.observe(app, { childList: true, subtree: true, characterData: true, characterDataOldValue: true, attributes: true, attributeFilter: ['disabled', 'aria-expanded'] });
  const click = (e: Event) => {
    const row = (e.target as Element).closest?.('.ing .remove-cell button')?.closest('.ing'); if (!row) return;
    taken = { index: [...row.parentElement!.querySelectorAll(':scope > .ing')].indexOf(row), copy: copyOf(row) }; setTimeout(() => { taken = null; }, 120);
  };
  const invalid = (e: Event) => { if (!calm()) shake(e.target as Element); };
  const print = () => { go(); live.forEach((a) => { try { a.finish(); } catch { /* fine */ } }); };
  addEventListener('click', click, true); addEventListener('invalid', invalid, true); addEventListener('beforeprint', print);

  return () => {
    observer.disconnect(); rowsSeen.disconnect(); timers.forEach(clearTimeout);
    removeEventListener('click', click, true); removeEventListener('invalid', invalid, true); removeEventListener('beforeprint', print);
    [...live].forEach((a) => a.cancel()); [...ghosts].forEach((g) => g.remove());
  };
}
