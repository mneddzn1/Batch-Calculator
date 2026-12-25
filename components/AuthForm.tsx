'use client';

import { useActionState, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import type { AuthState, Field } from '@/app/auth/actions';
import { focusOnShow } from '@/lib/output/focus';
import { FastLink } from './FastLink';
import { useI18n } from './I18n';
import { Resend } from './Resend';

type Props = {
  action: (state: AuthState, form: FormData) => Promise<AuthState>;
  button: string; next?: string; email?: boolean; password?: 'current-password' | 'new-password'; notice?: string;
  /** Also ask for the password they have now. */
  current?: boolean;
  /** Show the username box, with this value in it. */
  username?: string;
  /** Keep the form on screen after it worked. */
  stay?: boolean;
};

export function AuthForm(props: Props) {
  // "Use another email" starts over with an empty form.
  const [round, setRound] = useState(0);
  return <Form key={round} {...props} again={round > 0} startOver={() => setRound(round + 1)} />;
}

function Form({ action, button, next, email = true, password, current, notice, username, stay, again, startOver }: Props & { again: boolean; startOver: () => void }) {
  const { t } = useI18n();
  const [state, submit, pending] = useActionState(action, {});
  const router = useRouter();
  // Something was saved: forget the pages that were loaded before it.
  useEffect(() => { if (stay && state.message) router.refresh(); }, [stay, state, router]);
  const bad = (field: Field) => (state.field === field ? { 'aria-invalid': true, 'aria-describedby': 'auth-error' } : {});
  if (state.message && !stay) {
    return (
      <>
        <p className="hint" role="status" tabIndex={-1} ref={focusOnShow}>{state.message}</p>
        {state.mail && state.email && (
          <>
            <Resend kind={state.mail} email={state.email} justSent>
              {state.mail === 'reset' && <button type="button" onClick={startOver}>{t.auth.otherEmail}</button>}
            </Resend>
            <p className="note">{state.mail === 'signup' ? t.auth.noMailSignup : t.auth.noMail}
              {state.mail === 'signup' && <> <FastLink className="text-link" href="/forgot">{t.auth.forgot}</FastLink></>}</p>
          </>
        )}
      </>
    );
  }
  return (
    <>
    <form action={submit} className="auth-form">
      {next && <input type="hidden" name="next" value={next} />}
      {username !== undefined && (
        <div>
          <label htmlFor="username">{t.auth.username}</label>
          <input id="username" name="username" dir="ltr" autoComplete="username" autoCapitalize="none" spellCheck={false} required
            minLength={3} maxLength={20} defaultValue={state.username ?? username} aria-invalid={state.field === 'username' || undefined}
            aria-describedby={state.field === 'username' ? 'username-hint auth-error' : 'username-hint'} />
          <small id="username-hint" className="field-hint">{t.auth.usernameHint}</small>
        </div>
      )}
      {email && (
        <div>
          <label htmlFor="email">{t.auth.email}</label>
          <input id="email" name="email" type="email" dir="ltr" autoComplete="email" required autoFocus={again} defaultValue={state.email} {...bad('login')} />
        </div>
      )}
      {current && (
        <div>
          <label htmlFor="current">{t.auth.currentPassword}</label>
          <input id="current" name="current" type="password" dir="ltr" autoComplete="current-password" required {...bad('current')} />
        </div>
      )}
      {password && (
        <div>
          <label htmlFor="password">{current ? t.auth.nextPassword : password === 'new-password' ? t.auth.newPassword : t.auth.password}</label>
          <input id="password" name="password" type="password" dir="ltr" autoComplete={password} required
            minLength={password === 'new-password' ? 8 : undefined} {...bad(password === 'new-password' ? 'password' : 'login')} />
        </div>
      )}
      <button type="submit" className="solid" disabled={pending}>{pending ? t.auth.wait : button}</button>
      {state.message && <p className="note" role="status">{state.message}</p>}
      <p className="error" id="auth-error" role="alert">{state.error ?? notice}</p>
    </form>
    {current && <p className="note"><FastLink className="text-link" href="/forgot">{t.auth.forgot}</FastLink></p>}
    {state.mail && state.error && state.email && !pending && <Resend key={state.email} kind={state.mail} email={state.email} justSent={false} />}
    </>
  );
}
