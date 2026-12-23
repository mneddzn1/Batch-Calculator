'use client';

import { useActionState } from 'react';
import Link from 'next/link';
import { setNewsletter } from '@/app/newsletter/actions';
import { useI18n } from './I18n';

/** Newsletter on or off. Visitors are asked to sign up first, so every subscriber has a confirmed email. */
export function Newsletter({ email, subscribed }: { email: string | null; subscribed: boolean }) {
  const { t } = useI18n();
  const c = t.contact;
  const [state, submit, pending] = useActionState(setNewsletter, { on: subscribed });
  if (!email) {
    const back = encodeURIComponent('/#contact');
    return (
      <div className="news">
        <p>{c.guest}</p>
        <div className="actions">
          <Link href={`/signup?next=${back}`} className="btn news-btn">{t.nav.signUp}</Link>
          <span>{t.auth.have} <Link href={`/login?next=${back}`} className="news-link">{t.auth.logIn}</Link></span>
        </div>
      </div>
    );
  }
  return (
    <form action={submit} className="news">
      <p role="status">{state.on ? c.on : c.off} <bdi dir="ltr">{email}</bdi></p>
      <input type="hidden" name="on" value={state.on ? '0' : '1'} />
      <button type="submit" className={state.on ? 'news-off' : 'news-btn'} aria-disabled={pending}
        onClick={(e) => pending && e.preventDefault()}>{pending ? c.wait : state.on ? c.leave : c.join}</button>
      <p className="error" role="alert">{pending ? '' : state.error}</p>
    </form>
  );
}
