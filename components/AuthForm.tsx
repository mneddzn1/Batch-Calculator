'use client';

import { useActionState } from 'react';
import type { AuthState } from '@/app/auth/actions';

type Props = {
  action: (state: AuthState, form: FormData) => Promise<AuthState>;
  button: string; next?: string; email?: boolean; password?: 'current-password' | 'new-password'; notice?: string;
};

export function AuthForm({ action, button, next, email = true, password, notice }: Props) {
  const [state, submit, pending] = useActionState(action, {});
  if (state.message) return <p className="hint" role="status">{state.message}</p>;
  return (
    <form action={submit} className="auth-form">
      {next && <input type="hidden" name="next" value={next} />}
      {email && (
        <div>
          <label htmlFor="email">Email</label>
          <input id="email" name="email" type="email" autoComplete="email" required defaultValue={state.email} />
        </div>
      )}
      {password && (
        <div>
          <label htmlFor="password">{password === 'new-password' ? 'Password (8 characters or more)' : 'Password'}</label>
          <input id="password" name="password" type="password" autoComplete={password} required
            minLength={password === 'new-password' ? 8 : undefined} />
        </div>
      )}
      <button type="submit" className="solid" disabled={pending}>{pending ? 'Please wait...' : button}</button>
      <p className="error" role="alert">{state.error ?? notice}</p>
    </form>
  );
}
