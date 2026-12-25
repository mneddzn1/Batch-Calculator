'use client';

import { useEffect } from 'react';
import { THEME_COLOR, THEME_COOKIE, type Theme } from '@/lib/core/theme-names';
import { useI18n } from './I18n';

let wanted: Theme | undefined; // chosen, but not painted yet

/** The browser's own bar on a phone gets the colour of the theme on the screen. */
function paintBar() {
  const meta = document.querySelector('meta[name="theme-color"]');
  const color = THEME_COLOR[document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light'];
  if (meta && meta.getAttribute('content') !== color) meta.setAttribute('content', color);
}

/** Paints the page in the other colours and remembers the choice. Both names are in the page, CSS shows the one that fits. */
function switchTheme() {
  const root = document.documentElement;
  const theme: Theme = (wanted ?? root.dataset.theme) === 'dark' ? 'light' : 'dark';
  wanted = theme;
  try { document.cookie = `${THEME_COOKIE}=${theme}; path=/; max-age=31536000; samesite=lax; secure`; } catch { /* cookies are blocked: the choice lasts until the page is closed */ }
  const paint = () => {
    root.dataset.quick = '';
    root.dataset.off = '';
    root.dataset.theme = theme;
    wanted = undefined;
    paintBar();
    void root.offsetWidth; // the sign is off for one look, so it switches on again
    delete root.dataset.off;
  };
  if (!document.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches) paint();
  else {
    const fade = document.startViewTransition(paint);
    fade.ready.catch(() => {}); // a second click ends the first fade
    // During the fade the browser gives every click to the page itself. Pass it on to the button or link under it.
    const pass = (e: MouseEvent) => {
      if (e.target !== root) return;
      fade.skipTransition();
      document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>('a, button')?.click();
    };
    addEventListener('click', pass);
    fade.finished.finally(() => removeEventListener('click', pass));
  }
}

export function ThemeButton() {
  const { t } = useI18n();
  // A page that was loaded early, before the press, brings the old bar colour with it
  useEffect(() => {
    const watch = new MutationObserver(paintBar);
    watch.observe(document.head, { childList: true, subtree: true, attributes: true, attributeFilter: ['content'] });
    return () => watch.disconnect();
  }, []);
  return (
    <button type="button" className="mode" onClick={switchTheme}>
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path className="to-dark" d="M20 14.500A8.500 8.500 0 0 1 9.500 4a8.500 8.500 0 1 0 10.500 10.500Z" />
        <path className="to-light" d="M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8ZM12 2.500v2M12 19.500v2M2.500 12h2M19.500 12h2M5.300 5.300l1.400 1.400M17.300 17.300l1.400 1.400M5.300 18.700l1.400-1.400M17.300 6.700l1.400-1.400" />
      </svg>
      <span className="to-dark">{t.nav.dark}</span><span className="to-light">{t.nav.light}</span>
    </button>
  );
}
