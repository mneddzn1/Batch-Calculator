'use server';

import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { getDb, getSession } from '@/lib/supabase';
import { safePath } from '@/lib/validate';

export type AuthState = { error?: string; message?: string; email?: string };

const NOT_READY: AuthState = { error: 'Accounts are not set up yet. The calculator works without one.' };
const field = (form: FormData, name: string) => String(form.get(name) ?? '');

async function siteUrl() {
  const h = await headers();
  return h.get('origin') ?? `https://${h.get('host')}`;
}

export async function logIn(_: AuthState, form: FormData): Promise<AuthState> {
  const db = await getDb();
  if (!db) return NOT_READY;
  const email = field(form, 'email').trim();
  const { error } = await db.auth.signInWithPassword({ email, password: field(form, 'password') });
  if (error) {
    if (error.code === 'email_not_confirmed') return { email, error: 'Please confirm your email first. Check your inbox.' };
    if (error.status === 429) return { email, error: 'Too many tries. Please wait a minute.' };
    return { email, error: 'Wrong email or password.' };
  }
  redirect(safePath(form.get('next')));
}

export async function signUp(_: AuthState, form: FormData): Promise<AuthState> {
  const db = await getDb();
  if (!db) return NOT_READY;
  const email = field(form, 'email').trim();
  const password = field(form, 'password');
  if (password.length < 8) return { email, error: 'Use a password with at least 8 characters.' };
  const next = safePath(form.get('next'));
  const { data, error } = await db.auth.signUp({
    email, password,
    options: { emailRedirectTo: `${await siteUrl()}/auth/confirm?next=${encodeURIComponent(next)}` },
  });
  if (error) {
    if (error.code === 'user_already_exists') return { email, error: 'This email already has an account. Log in instead.' };
    return { email, error: error.message };
  }
  if (!data.session) return { message: `Almost done. Open the link we sent to ${email} to confirm your account.` };
  redirect(next);
}

export async function googleSignIn(form: FormData) {
  const db = await getDb();
  const next = safePath(form.get('next'));
  const { data } = db
    ? await db.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo: `${await siteUrl()}/auth/confirm?next=${encodeURIComponent(next)}` },
      })
    : { data: { url: null } };
  redirect(data.url ?? '/login?link=google');
}

export async function sendReset(_: AuthState, form: FormData): Promise<AuthState> {
  const db = await getDb();
  if (!db) return NOT_READY;
  const email = field(form, 'email').trim();
  const { error } = await db.auth.resetPasswordForEmail(email, {
    redirectTo: `${await siteUrl()}/auth/confirm?next=/account/password`,
  });
  if (error) return { email, error: 'We could not send the email. Please try again in a few minutes.' };
  return { message: `If ${email} has an account, a reset link is on its way.` };
}

export async function changePassword(_: AuthState, form: FormData): Promise<AuthState> {
  const { db, user } = await getSession();
  if (!db || !user) return { error: 'Your link has expired. Ask for a new one.' };
  const password = field(form, 'password');
  if (password.length < 8) return { error: 'Use a password with at least 8 characters.' };
  const { error } = await db.auth.updateUser({ password });
  return error ? { error: error.message } : { message: 'Your password was changed.' };
}

export async function logOut() {
  const db = await getDb();
  await db?.auth.signOut({ scope: 'local' });
  redirect('/');
}
