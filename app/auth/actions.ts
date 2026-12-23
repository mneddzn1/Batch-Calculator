'use server';

import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { errorText } from '@/lib/i18n';
import { getLang } from '@/lib/lang';
import { getDb, getSession, isUpgraded } from '@/lib/supabase';
import { parseUsername, safePath } from '@/lib/validate';

export type AuthState = { error?: string; message?: string; email?: string; username?: string };

const field = (form: FormData, name: string) => String(form.get(name) ?? '');

async function siteUrl() {
  const h = await headers();
  return h.get('origin') ?? `https://${h.get('host')}`;
}

export async function logIn(_: AuthState, form: FormData): Promise<AuthState> {
  const { t } = await getLang();
  const db = await getDb();
  if (!db) return { error: t.auth.notReady };
  const email = field(form, 'email').trim();
  const { error } = await db.auth.signInWithPassword({ email, password: field(form, 'password') });
  if (error) {
    if (error.code === 'email_not_confirmed') return { email, error: t.auth.unconfirmed };
    if (error.status === 429) return { email, error: t.auth.tooMany };
    return { email, error: t.auth.wrong };
  }
  redirect(safePath(form.get('next')));
}

export async function signUp(_: AuthState, form: FormData): Promise<AuthState> {
  const { t } = await getLang();
  const db = await getDb();
  if (!db) return { error: t.auth.notReady };
  const email = field(form, 'email').trim();
  const password = field(form, 'password');
  let username = field(form, 'username').trim();
  if (await isUpgraded(db)) {
    try { username = parseUsername(username); } catch (e) { return { email, username, error: errorText(t, e) }; }
    const { data: taken } = await db.rpc('username_taken', { p_username: username });
    if (taken) return { email, username, error: errorText(t, { code: 'usernameTaken' }) };
  }
  if (password.length < 8) return { email, username, error: t.auth.short };
  const next = safePath(form.get('next'));
  const { data, error } = await db.auth.signUp({
    email, password,
    options: { data: username ? { username } : undefined, emailRedirectTo: `${await siteUrl()}/auth/confirm?next=${encodeURIComponent(next)}` },
  });
  if (error) {
    if (error.code === 'user_already_exists') return { email, username, error: t.auth.exists };
    if (error.status === 429) return { email, username, error: t.auth.tooMany };
    console.warn('Sign-up failed', error.code);
    return { email, username, error: t.auth.failed };
  }
  if (!data.session) return { message: t.auth.confirm(email) };
  redirect(next);
}

export async function saveUsername(_: AuthState, form: FormData): Promise<AuthState> {
  const { t } = await getLang();
  const { db, user } = await getSession();
  if (!db || !user) return { error: errorText(t, { code: 'login' }) };
  const typed = field(form, 'username').trim();
  try {
    const username = parseUsername(typed);
    const { error } = await db.from('profiles').upsert({ user_id: user.id, username }, { onConflict: 'user_id' }).select('username');
    if (error) return { username: typed, error: errorText(t, { code: error.code === '23505' ? 'usernameTaken' : 'generic' }) };
    return { username, message: t.account.saved };
  } catch (e) {
    return { username: typed, error: errorText(t, e) };
  }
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
  const { t } = await getLang();
  const db = await getDb();
  if (!db) return { error: t.auth.notReady };
  const email = field(form, 'email').trim();
  const { error } = await db.auth.resetPasswordForEmail(email, {
    redirectTo: `${await siteUrl()}/auth/confirm?next=/account/password`,
  });
  if (error) return { email, error: t.auth.resetFailed };
  return { message: t.auth.resetSent(email) };
}

export async function changePassword(_: AuthState, form: FormData): Promise<AuthState> {
  const { t } = await getLang();
  const { db, user } = await getSession();
  if (!db || !user) return { error: t.auth.linkExpired };
  const password = field(form, 'password');
  if (password.length < 8) return { error: t.auth.short };
  const { error } = await db.auth.updateUser({ password });
  return error ? { error: t.auth.changeFailed } : { message: t.auth.changed };
}

export async function logOut() {
  const db = await getDb();
  await db?.auth.signOut({ scope: 'local' });
  redirect('/');
}
