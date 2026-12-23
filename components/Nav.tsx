'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { logOut } from '@/app/auth/actions';
import { LANG_COOKIE } from '@/lib/i18n';
import { useI18n } from './I18n';

type Props = { signedIn: boolean; upgraded: boolean; unread: number };

export function Nav({ signedIn, upgraded, unread: initialUnread }: Props) {
  const { t, lang } = useI18n();
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const [unread, setUnread] = useState(initialUnread);
  useEffect(() => setOpen(false), [path]);
  useEffect(() => setUnread(initialUnread), [initialUnread]);
  useEffect(() => {
    const read = () => setUnread(0);
    window.addEventListener('notifications-read', read);
    return () => window.removeEventListener('notifications-read', read);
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
    <Link href={href} className="mono" aria-current={path === href ? 'page' : undefined} onClick={() => setOpen(false)}>{text}</Link>
  );

  return (
    <nav aria-label={t.nav.label} onKeyDown={(e) => e.key === 'Escape' && setOpen(false)}>
      <Link href="/" className="logo serif" dir="ltr">BATCH<span>.</span></Link>
      <div className="nav-side">
        <div id="nav-links" className={`links${open ? ' open' : ''}`}>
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
        {!signedIn && <Link href="/signup" className="btn primary nav-btn">{t.nav.signUp}</Link>}
        <button type="button" className="link mono lang" lang={lang === 'ar' ? 'en' : 'ar'} onClick={switchLanguage}>{t.nav.otherLang}</button>
        {signedIn && upgraded && (
          <Link href="/notifications" className="bell" aria-label={unread ? t.nav.unread(unread) : t.nav.notifications}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 17h14l-2-3V10a5 5 0 0 0-10 0v4l-2 3Zm5 2.5a2 2 0 0 0 4 0" /></svg>
            {unread > 0 && <span className="badge">{unread > 9 ? '9+' : unread}</span>}
          </Link>
        )}
        <button type="button" className="menu-btn" aria-expanded={open} aria-controls="nav-links"
          aria-label={open ? t.nav.close : t.nav.menu} onClick={() => setOpen(!open)}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d={open ? 'M5 5l14 14M19 5L5 19' : 'M3 7h18M3 12h18M3 17h18'} /></svg>
        </button>
      </div>
    </nav>
  );
}
