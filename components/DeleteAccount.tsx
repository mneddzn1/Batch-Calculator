'use client';

import { useActionState, useEffect } from 'react';
import { deleteAccount } from '@/app/account/actions';
import { useI18n } from './I18n';

/** Asks for the password, or for the email of people who only use Google, and then deletes the account. */
export function DeleteAccount({ password }: { password: boolean }) {
  const { t } = useI18n();
  const [state, submit, pending] = useActionState(deleteAccount, {});
  const bad = state.error ? { 'aria-invalid': true, 'aria-describedby': 'delete-error' } : {};
  return (
    <form action={submit} className="auth-form">
      <div>
        <label htmlFor="confirm">{password ? t.account.delPassword : t.account.delEmail}</label>
        {password
          ? <input id="confirm" name="password" type="password" dir="ltr" autoComplete="current-password" required {...bad} />
          : <input id="confirm" name="email" type="email" dir="ltr" autoComplete="off" required defaultValue={state.email} {...bad} />}
      </div>
      <button type="submit" className="danger" disabled={pending}>{pending ? t.auth.wait : t.account.delButton}</button>
      <p className="error" id="delete-error" role="alert">{state.error}</p>
    </form>
  );
}

/** Once the account is gone, also clears the list in this browser, as logging out does. */
export function ForgetList() {
  useEffect(() => {
    try { localStorage.removeItem('batch-calculator-v2'); } catch { /* nothing stored */ }
  }, []);
  return null;
}
