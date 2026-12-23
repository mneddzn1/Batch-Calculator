'use client';

import { useActionState, useEffect, useState, type ReactNode } from 'react';
import { sendAgain, type MailKind } from '@/app/auth/actions';
import { useI18n } from './I18n';

const WAIT = 60; // Supabase sends at most one email a minute to the same address

/** "Send it again", for when the confirmation or reset email did not arrive. */
export function Resend({ kind, email, justSent, children }: { kind: MailKind; email: string; justSent: boolean; children?: ReactNode }) {
  const { t } = useI18n();
  const [state, submit, pending] = useActionState(sendAgain, {});
  const [until, setUntil] = useState(() => (justSent ? Date.now() + WAIT * 1000 : 0));
  const [now, setNow] = useState(() => Date.now());
  // Goes by the clock, so it stays right when someone leaves for their mail app and comes back.
  const left = Math.max(0, Math.ceil((until - now) / 1000));

  useEffect(() => { if (state.sentAt) { setUntil(Date.now() + WAIT * 1000); setNow(Date.now()); } }, [state.sentAt]);
  useEffect(() => {
    if (until <= Date.now()) return;
    const timer = setInterval(() => { setNow(Date.now()); if (Date.now() >= until) clearInterval(timer); }, 500);
    return () => clearInterval(timer);
  }, [until]);

  return (
    <form action={submit} className="resend">
      <input type="hidden" name="kind" value={kind} />
      <input type="hidden" name="email" value={email} />
      <div className="actions">
        <button type="submit" disabled={pending || left > 0}>
          {pending ? t.auth.wait : left > 0 ? t.auth.againIn(left) : t.auth.again}
        </button>
        {children}
      </div>
      <p className="note" role="status">{state.sentAt && !pending ? t.auth.sentAgain : ''}</p>
      <p className="error" role="alert">{pending ? '' : state.error}</p>
    </form>
  );
}
