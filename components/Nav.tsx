'use client';

import { useEffect, useRef, useState } from 'react';
import { LANG_COOKIE } from '@/lib/i18n';
import { Dock } from './Dock';
import { FastLink } from './FastLink';
import { useI18n } from './I18n';
import { Menu } from './Menu';
import { pages, type Unread } from './pages';
import { ThemeButton } from './ThemeButton';

type Props = { signedIn: boolean; upgraded: boolean; unread: Unread };

export function Nav({ signedIn, upgraded, unread: initialUnread }: Props) {
  const { t, lang } = useI18n();
  const menu = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  // Pages start loading when the mouse comes near the dock or the menu opens. A finger gives no such sign, so there they load once the page is quiet.
  const [early, setEarly] = useState(false);
  useEffect(() => {
    if (!matchMedia('(hover: none)').matches) return;
    const timer = setTimeout(() => setEarly(true), 1500);
    return () => clearTimeout(timer);
  }, []);
  const [unread, setUnread] = useState(initialUnread);
  const { messages, notifications } = initialUnread;
  useEffect(() => setUnread({ messages, notifications }), [messages, notifications]);
  useEffect(() => {
    const read = (e: Event) => setUnread((u) => ({ ...u, [(e as CustomEvent).detail]: 0 }));
    window.addEventListener('inbox-read', read);
    return () => window.removeEventListener('inbox-read', read);
  }, []);
  const items = pages(t, signedIn, upgraded, unread);
  const bell = items.find((p) => p.id === 'notifications');

  /** On a shared computer, the next person must not see this account's recipe. */
  function forgetList() {
    try { localStorage.removeItem('batch-calculator-v2'); } catch { /* nothing stored */ }
  }
  function switchLanguage() {
    document.cookie = `${LANG_COOKIE}=${lang === 'ar' ? 'en' : 'ar'}; path=/; max-age=31536000; samesite=lax; secure`;
    window.location.reload();
  }
  const language = <button type="button" className="link mono lang" lang={lang === 'ar' ? 'en' : 'ar'} onClick={switchLanguage}>
    <span className="long">{t.nav.otherLang}</span><span className="short" aria-hidden="true">{t.nav.otherLangShort}</span>
  </button>;

  return (
    <>
      <nav className="bar" aria-label={t.nav.label}>
        <FastLink href="/" className="logo serif" dir="ltr">BATCH<span>.</span></FastLink>
        <div className="nav-side">
          {!signedIn && <FastLink href="/signup" className="btn primary nav-btn">{t.nav.signUp}</FastLink>}
          <ThemeButton />
          {language}
          {/* Only on phones, where the dock has no room for it */}
          {bell && <FastLink href={bell.href} prefetch={false} className="bell" aria-label={bell.says}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d={bell.icon} /></svg>
            {bell.count > 0 && <span className="badge">{bell.count > 9 ? '9+' : bell.count}</span>}
          </FastLink>}
          <button type="button" className="menu-btn" id="menu-btn" aria-haspopup="dialog" aria-expanded={open} aria-controls="menu"
            aria-label={t.nav.menu} onClick={() => { menu.current?.showModal(); menu.current?.focus(); setOpen(true); setEarly(true); }}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 7h18M3 12h18M3 17h18" /></svg>
          </button>
        </div>
      </nav>
      <Dock items={items} early={early} onNear={() => setEarly(true)} />
      <Menu dialog={menu} early={early} onClose={() => setOpen(false)} items={items} signedIn={signedIn} onLogOut={forgetList} language={language} />
    </>
  );
}
