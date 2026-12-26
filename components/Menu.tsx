'use client';

import { useEffect, type CSSProperties, type ReactNode, type RefObject } from 'react';
import { usePathname } from 'next/navigation';
import { logOut } from '@/app/auth/actions';
import { FastLink, FormGoing } from './FastLink';
import { useI18n } from './I18n';
import type { PageLink } from './pages';

type Props = { dialog: RefObject<HTMLDialogElement | null>; open: boolean; onClose: () => void; items: PageLink[]; early: boolean; signedIn: boolean; onLogOut: () => void; language: ReactNode };

/**
 * The menu behind the three lines: every page by its name. Two coloured sheets slide in, then the page itself,
 * and the names roll up one after another. The top line does not move with them: its three lines turn into
 * the cross, and its word rolls from "Menu" to "Close" and back. The motion is in shell.css.
 */
export function Menu({ dialog, open, onClose, items, early, signedIn, onLogOut, language }: Props) {
  const { t } = useI18n();
  const path = usePathname();
  const close = () => dialog.current?.close();
  // The wheel moves the menu if it is longer than the screen, never the page behind it
  useEffect(() => {
    if (!open) return;
    const hold = (e: WheelEvent) => {
      const list = (e.target as Element).closest?.('.menu-scroll');
      if (!e.ctrlKey && !(list && list.scrollHeight > list.clientHeight)) e.preventDefault();
    };
    document.addEventListener('wheel', hold, { passive: false });
    return () => document.removeEventListener('wheel', hold);
  }, [open]);
  return (
    <dialog ref={dialog} className="menu" id="menu" tabIndex={-1} aria-label={t.nav.menu} onClose={onClose}
      onClick={(e) => e.target === e.currentTarget && close()}>
      <i className="menu-sheet" aria-hidden="true" /><i className="menu-sheet" aria-hidden="true" />
      <div className="menu-in"><div className="menu-scroll">
        <ol className="menu-pages">
          {items.map((p, i) => (
            <li key={p.id} style={{ '--n': i } as CSSProperties}>
              <FastLink href={p.href} early={early} prefetch={p.count ? false : undefined} onClick={close} aria-current={path === p.href ? 'page' : undefined}>
                <small dir="ltr" aria-hidden="true">{String(i + 1).padStart(2, '0')}</small>
                <span className="menu-name"><span className="serif">{p.label}</span></span>
                {p.count > 0 && <b className="count">{p.count > 9 ? '9+' : p.count}</b>}
              </FastLink>
            </li>
          ))}
        </ol>
        <div className="menu-end">
          <FastLink href="/#contact" onClick={close}>{t.menu.contact}</FastLink>
          <FastLink href="/privacy" onClick={close}>{t.privacy}</FastLink>
          <FastLink href="/terms" onClick={close}>{t.terms}</FastLink>
          {signedIn && <form action={logOut} onSubmit={() => { onLogOut(); close(); }}><button type="submit" className="link">{t.nav.logOut}</button><FormGoing /></form>}
        </div>
      </div></div>
      <div className="menu-top">
        {language}
        <button type="button" className="menu-btn menu-close" aria-label={t.nav.close} onClick={close}>
          <span className="menu-word" aria-hidden="true"><span>{[t.nav.menu, '...', t.nav.close, '...', t.nav.menu].map((w, i) => <i key={i}>{w}</i>)}</span></span>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 7h18" /><path d="M3 12h18" /><path d="M3 17h18" /></svg>
        </button>
      </div>
    </dialog>
  );
}
