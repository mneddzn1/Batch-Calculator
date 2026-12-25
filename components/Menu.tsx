'use client';

import type { CSSProperties, ReactNode, RefObject } from 'react';
import { usePathname } from 'next/navigation';
import { logOut } from '@/app/auth/actions';
import { FastLink, FormGoing } from './FastLink';
import { useI18n } from './I18n';
import type { PageLink } from './pages';

type Props = { dialog: RefObject<HTMLDialogElement | null>; onClose: () => void; items: PageLink[]; early: boolean; signedIn: boolean; onLogOut: () => void; language: ReactNode };

/**
 * The menu behind the three lines: every page by its name. Two coloured sheets slide in first,
 * then the page itself, then the names rise one after another. The motion is in shell.css.
 */
export function Menu({ dialog, onClose, items, early, signedIn, onLogOut, language }: Props) {
  const { t } = useI18n();
  const path = usePathname();
  const close = () => dialog.current?.close();
  return (
    <dialog ref={dialog} className="menu" id="menu" tabIndex={-1} aria-label={t.nav.menu} onClose={onClose}
      onClick={(e) => e.target === e.currentTarget && close()}>
      <i className="menu-sheet" aria-hidden="true" /><i className="menu-sheet" aria-hidden="true" />
      <div className="menu-in">
        <div className="menu-top">
          {language}
          <button type="button" className="menu-btn menu-close" onClick={close}>
            {t.nav.close}<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19" /></svg>
          </button>
        </div>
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
          {signedIn && <form action={logOut} onSubmit={() => { onLogOut(); close(); }}><button type="submit" className="link">{t.nav.logOut}</button><FormGoing /></form>}
        </div>
      </div>
    </dialog>
  );
}
