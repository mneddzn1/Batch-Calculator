'use client';

import { useEffect, useState, type ReactNode, type RefObject } from 'react';
import Link from 'next/link';
import { logOut } from '@/app/auth/actions';
import { api } from '@/lib/client';
import { date } from '@/lib/format';
import { noteTitle } from '@/lib/note-title';
import type { Notification } from '@/lib/types';
import { useI18n } from './I18n';
import { wave } from './Pour';

export type Unread = { messages: number; notifications: number };
type Latest = { messages: Notification[]; notifications: Notification[] };
type Props = {
  dialog: RefObject<HTMLDialogElement | null>; open: boolean; onClose: () => void;
  signedIn: boolean; upgraded: boolean; unread: Unread; onLogOut: () => void; language: ReactNode;
};

const SECTIONS = ['inputs', 'items', 'results', 'contact'];

/** The full menu behind the three lines: the sections of the page, the inbox, and the account pages. */
export function Menu({ dialog, open, onClose, signedIn, upgraded, unread, onLogOut, language }: Props) {
  const { t, lang, errorText } = useI18n();
  const [latest, setLatest] = useState<Latest | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open || !signedIn || !upgraded) return;
    let active = true;
    setError('');
    api<Latest>('/api/notifications').then((r) => active && setLatest(r)).catch((e) => active && setError(errorText(e)));
    return () => { active = false; };
  }, [open, signedIn, upgraded, errorText]);

  const close = () => dialog.current?.close();
  const inbox = (kind: keyof Latest, title: string, all: string, login: string, empty: string) => (
    <details name="inbox">
      <summary>
        <span className="serif">{title}</span>
        {unread[kind] > 0 && <b className="count">{unread[kind] > 9 ? '9+' : unread[kind]}</b>}
      </summary>
      {!signedIn ? <p><Link href={`/login?next=/${kind}`} onClick={close}>{login}</Link></p>
        : !upgraded ? <p>{t.notUpgraded}</p>
        : error ? <p role="alert">{error}</p>
        : !latest ? <p role="status">{t.calc.working}</p> : (
          <>
            {latest[kind].length === 0 && <p>{empty}</p>}
            <ul>
              {latest[kind].map((note) => (
                <li key={note.id} className={note.read_at ? '' : 'unread'}>
                  <Link href={`/${kind}`} onClick={close}>
                    {kind === 'messages' && <strong dir="auto">{String(note.data.from)}</strong>}
                    <span>{noteTitle(note, lang)}</span>
                    {note.data.note ? <q dir="auto">{String(note.data.note)}</q> : null}
                    <small>{date(note.created_at, lang)}</small>
                  </Link>
                </li>
              ))}
            </ul>
            <p><Link href={`/${kind}`} className="all" onClick={close}>{all}</Link></p>
          </>
        )}
    </details>
  );

  return (
    <dialog ref={dialog} className="menu" id="menu" tabIndex={-1} aria-label={t.nav.menu} onClose={onClose}
      onClick={(e) => e.target === e.currentTarget && close()}>
      <div className="menu-in">
        <div className="menu-top">
          {language}
          <button type="button" className="menu-btn" aria-label={t.nav.close} onClick={close}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19" /></svg>
          </button>
        </div>
        <ol className="menu-sections">
          {SECTIONS.map((id, i) => (
            <li key={id}><Link href={`/#${id}`} onClick={close}><small dir="ltr">0{i + 1}</small><span className="serif">{t.menu.sections[i]}</span></Link></li>
          ))}
        </ol>
        <h2 className="menu-label">{t.menu.inbox}</h2>
        <div className="menu-inbox">
          {inbox('messages', t.nav.messages, t.menu.allMessages, t.menu.loginMessages, t.notes.msgEmpty)}
          {inbox('notifications', t.nav.notifications, t.menu.allNotes, t.menu.loginNotes, t.notes.empty)}
        </div>
        <h2 className="menu-label">{t.menu.you}</h2>
        <div className="menu-links">
          {signedIn ? (
            <>
              <Link href="/recipes" onClick={close}>{t.nav.recipes}</Link>
              {upgraded && <Link href="/stock" onClick={close}>{t.nav.stock}</Link>}
              <Link href="/prices" onClick={close}>{t.nav.prices}</Link>
              <Link href="/history" onClick={close}>{t.nav.history}</Link>
              <Link href="/account" onClick={close}>{t.nav.account}</Link>
              <form action={logOut} onSubmit={onLogOut}><button type="submit" className="link">{t.nav.logOut}</button></form>
            </>
          ) : (
            <>
              <Link href="/login" className="menu-go serif" onClick={close}>{t.nav.logIn}</Link>
              <Link href="/signup" className="menu-go serif" onClick={close}>{t.nav.signUp}</Link>
            </>
          )}
        </div>
        <div className="menu-pour" aria-hidden="true">
          <svg viewBox="0 0 2400 120" preserveAspectRatio="none"><path d={wave(34, 60)} /></svg>
          <svg viewBox="0 0 2400 120" preserveAspectRatio="none"><path d={wave(56, 60)} /></svg>
        </div>
      </div>
    </dialog>
  );
}
