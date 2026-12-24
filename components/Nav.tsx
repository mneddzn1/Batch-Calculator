'use client';

import { useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import { logOut } from '@/app/auth/actions';
import { LANG_COOKIE } from '@/lib/i18n';
import { FastLink } from './FastLink';
import { useI18n } from './I18n';
import { Menu, type Unread } from './Menu';
import { ThemeButton } from './ThemeButton';

type Props = { signedIn: boolean; upgraded: boolean; unread: Unread };

const ICONS = {
  messages: 'M3.500 6h17v12h-17ZM4 6.500l8 6.500 8-6.500',
  notifications: 'M5 17h14l-2-3V10a5 5 0 0 0-10 0v4l-2 3Zm5 2.500a2 2 0 0 0 4 0',
};

export function Nav({ signedIn, upgraded, unread: initialUnread }: Props) {
  const { t, lang } = useI18n();
  const path = usePathname();
  const menu = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const [unread, setUnread] = useState(initialUnread);
  const { messages, notifications } = initialUnread;
  useEffect(() => setUnread({ messages, notifications }), [messages, notifications]);
  useEffect(() => {
    const read = (e: Event) => setUnread((u) => ({ ...u, [(e as CustomEvent).detail]: 0 }));
    window.addEventListener('inbox-read', read);
    return () => window.removeEventListener('inbox-read', read);
  }, []);

  /** On a shared computer, the next person must not see this account's recipe. */
  function forgetList() {
    try { localStorage.removeItem('batch-calculator-v2'); } catch { /* nothing stored */ }
  }
  function switchLanguage() {
    document.cookie = `${LANG_COOKIE}=${lang === 'ar' ? 'en' : 'ar'}; path=/; max-age=31536000; samesite=lax; secure`;
    window.location.reload();
  }
  const link = (href: string, text: string) => (
    <FastLink href={href} className="mono" aria-current={path === href ? 'page' : undefined}>{text}</FastLink>
  );
  const language = <button type="button" className="link mono lang" lang={lang === 'ar' ? 'en' : 'ar'} onClick={switchLanguage}>
    <span className="long">{t.nav.otherLang}</span><span className="short" aria-hidden="true">{t.nav.otherLangShort}</span>
  </button>;
  const icon = (kind: keyof Unread, label: string) => (
    <FastLink href={`/${kind}`} prefetch={false} className="bell" aria-label={label}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d={ICONS[kind]} /></svg>
      {unread[kind] > 0 && <span className="badge">{unread[kind] > 9 ? '9+' : unread[kind]}</span>}
    </FastLink>
  );

  return (
    <>
      <nav aria-label={t.nav.label}>
        <FastLink href="/" className="logo serif" dir="ltr">BATCH<span>.</span></FastLink>
        <div className="nav-side">
          <div className="links">
            {link('/#inputs', t.nav.calculator)}
            {signedIn ? (
              <>
                {link('/recipes', t.nav.recipes)}
                {upgraded && link('/stock', t.nav.stock)}
                {link('/prices', t.nav.prices)}
                {link('/history', t.nav.history)}
                {link('/account', t.nav.account)}
                <form action={logOut} onSubmit={forgetList}><button type="submit" className="link mono">{t.nav.logOut}</button></form>
              </>
            ) : link('/login', t.nav.logIn)}
          </div>
          {!signedIn && <FastLink href="/signup" className="btn primary nav-btn">{t.nav.signUp}</FastLink>}
          <ThemeButton />
          {language}
          {signedIn && upgraded && (
            <>
              {icon('messages', unread.messages ? t.nav.unreadMessages(unread.messages) : t.nav.messages)}
              {icon('notifications', unread.notifications ? t.nav.unread(unread.notifications) : t.nav.notifications)}
            </>
          )}
          <button type="button" className="menu-btn" id="menu-btn" aria-haspopup="dialog" aria-expanded={open} aria-controls="menu"
            aria-label={t.nav.menu} onClick={() => { menu.current?.showModal(); menu.current?.focus(); setOpen(true); }}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 7h18M3 12h18M3 17h18" /></svg>
          </button>
        </div>
      </nav>
      <Menu dialog={menu} open={open} onClose={() => setOpen(false)} signedIn={signedIn} upgraded={upgraded} unread={unread}
        onLogOut={forgetList} language={language} />
    </>
  );
}
