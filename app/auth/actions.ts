'use server';

import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';
import type { AuthError } from '@supabase/supabase-js';
import { provedByEmail } from '@/lib/core/email-proof';
import { checkPassword, proofNeeded } from '@/lib/input/check-password';
import { TRIP_COOKIE, TRIP_OPTIONS, googleAddress, newTrip, packTrip } from '@/lib/input/google';
import { errorText } from '@/lib/output/i18n';
import { getLang } from '@/lib/output/lang';
import { allow, visitorIp } from '@/lib/input/rate-limit';
import { getDb, getSession, isUpgraded } from '@/lib/input/supabase';
import { parseUsername, safePath } from '@/lib/input/validate';

export type MailKind = 'signup' | 'reset';
/** Which box an error is about, so screen readers can say it. */
export type Field = 'username' | 'password' | 'login' | 'current';
/** `mail` says which email was sent, or is needed, so the form can offer to send it again. */
export type AuthState = { error?: string; message?: string; email?: string; username?: string; mail?: MailKind; field?: Field };

const field = (form: FormData, name: string) => String(form.get(name) ?? '');

/**
 * Our own address, for links in emails. On Vercel it comes from Vercel, never from
 * the request, so nobody can make us email a link to a fake site.
 */
async function siteUrl() {
  const { VERCEL_ENV, VERCEL_PROJECT_PRODUCTION_URL, VERCEL_URL } = process.env;
  const own = VERCEL_ENV === 'production' ? VERCEL_PROJECT_PRODUCTION_URL : VERCEL_URL;
  if (own) return `https://${own}`;
  const h = await headers();
  return h.get('origin') ?? `https://${h.get('host')}`;
}

/** Where a reset email leads. The email template looks for this exact address to know which language to write in. */
const resetUrl = async (lang: string) => `${await siteUrl()}/auth/confirm?next=/account/password${lang === 'ar' ? '&lang=ar' : ''}`;

/** Stops password guessing and email floods: per visitor, and per email address. */
async function tooFast(action: string, email: string, perIp: number, perEmail: number, seconds: number) {
  const byIp = allow(`${action}:ip:${await visitorIp()}`, perIp, seconds);
  const byEmail = allow(`${action}:email:${email.toLowerCase()}`, perEmail, seconds);
  return !byIp || !byEmail;
}

/**
 * Waits for the work, but never answers sooner than `ms`. Sending a real email takes longer
 * than skipping one, so a quick answer would give away that an address has no account.
 */
async function steady<T>(ms: number, work: Promise<T>): Promise<T> {
  const [result] = await Promise.all([work, new Promise((done) => setTimeout(done, ms))]);
  return result;
}
const LOGIN_MS = 1000;
const MAIL_MS = 3000;

export async function logIn(_: AuthState, form: FormData): Promise<AuthState> {
  const { t } = await getLang();
  const db = await getDb();
  if (!db) return { error: t.auth.notReady };
  const email = field(form, 'email').trim().slice(0, 254);
  if (await tooFast('login', email, 30, 10, 600)) return { email, error: t.auth.tooMany };
  const started = Date.now();
  const { error } = await db.auth.signInWithPassword({ email, password: field(form, 'password').slice(0, 72) });
  if (error) {
    await steady(LOGIN_MS - (Date.now() - started), Promise.resolve());
    if (error.code === 'email_not_confirmed') return { email, error: t.auth.unconfirmed, mail: 'signup' };
    if (error.status === 429) return { email, error: t.auth.tooMany };
    return { email, error: t.auth.wrong, field: 'login' };
  }
  redirect(safePath(form.get('next')));
}

export async function signUp(_: AuthState, form: FormData): Promise<AuthState> {
  const { t, lang } = await getLang();
  const db = await getDb();
  if (!db) return { error: t.auth.notReady };
  const email = field(form, 'email').trim().slice(0, 254);
  const password = field(form, 'password').slice(0, 72); // bcrypt reads no more than this
  let username = field(form, 'username').trim().slice(0, 40);
  if (await tooFast('signup', email, 20, 10, 3600)) return { email, username, error: t.auth.tooMany };
  if (await isUpgraded(db)) {
    try { username = parseUsername(username); } catch (e) { return { email, username, error: errorText(t, e), field: 'username' }; }
    const { data: taken } = await db.rpc('username_taken', { p_username: username });
    if (taken) return { email, username, error: errorText(t, { code: 'usernameTaken' }), field: 'username' };
  }
  if (password.length < 8) return { email, username, error: t.auth.short, field: 'password' };
  const next = safePath(form.get('next'));
  const { data, error } = await steady(MAIL_MS, db.auth.signUp({
    email, password,
    // `arabic` is only there for the email template, see supabase/templates
    options: { data: { ...(username && { username }), ...(lang === 'ar' && { arabic: true }) }, emailRedirectTo: `${await siteUrl()}/auth/confirm?next=${encodeURIComponent(next)}` },
  }));
  if (error) {
    // This address got its link less than a minute ago. Someone with an account never gets this error, so it must look the same.
    if (/for security purposes/i.test(error.message)) return { message: t.auth.confirm(email), email, mail: 'signup' };
    // Does not say whether the email has an account, so nobody can use this to look people up.
    if (error.status === 429) return { email, username, error: t.auth.tooMany };
    console.warn('Sign-up failed', error.code);
    return { email, username, error: t.auth.failed };
  }
  if (!data.session) return { message: t.auth.confirm(email), email, mail: 'signup' };
  redirect(next);
}

export async function saveUsername(_: AuthState, form: FormData): Promise<AuthState> {
  const { t } = await getLang();
  const { db, user } = await getSession();
  if (!db || !user) return { error: errorText(t, { code: 'login' }) };
  const typed = field(form, 'username').trim().slice(0, 40);
  if (!allow(`username:${user.id}`, 10, 3600)) return { username: typed, error: errorText(t, { code: 'slowDown' }) };
  try {
    const username = parseUsername(typed);
    const { error } = await db.from('profiles').upsert({ user_id: user.id, username }, { onConflict: 'user_id' }).select('username');
    if (error) return { username: typed, error: errorText(t, { code: error.code === '23505' ? 'usernameTaken' : 'generic' }), field: 'username' };
    return { username, message: t.account.saved };
  } catch (e) {
    return { username: typed, error: errorText(t, e), field: 'username' };
  }
}

export async function googleSignIn(form: FormData) {
  if (!allow(`google:${await visitorIp()}`, 20, 600)) redirect('/login?link=slow');
  const clientId = process.env.GOOGLE_CLIENT_ID;
  if (clientId) {
    const trip = newTrip(form.get('next'));
    (await cookies()).set(TRIP_COOKIE, packTrip(trip), TRIP_OPTIONS);
    redirect(googleAddress(clientId, await siteUrl(), trip)); // comes back to app/auth/google/route.ts
  }
  // Without our own client ID, Supabase does it, and Google shows Supabase's address.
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
  const { t, lang } = await getLang();
  const db = await getDb();
  if (!db) return { error: t.auth.notReady };
  const email = field(form, 'email').trim().slice(0, 254);
  if (await tooFast('reset', email, 10, 5, 3600)) return { email, error: t.auth.tooMany };
  const { error } = await steady(MAIL_MS, db.auth.resetPasswordForEmail(email, {
    redirectTo: await resetUrl(lang),
  }));
  // Only an address with an account can fail here, so the visitor must not see the difference.
  if (error) console.warn('Reset email not sent', error.code);
  return { message: t.auth.resetSent(email), email, mail: 'reset' };
}

export type ResendState = { sentAt?: number; error?: string };

/**
 * Sends the confirmation or reset email once more. The answer is the same whether or
 * not the address has an account, so nobody can use it to look people up.
 */
export async function sendAgain(_: ResendState, form: FormData): Promise<ResendState> {
  const { t, lang } = await getLang();
  const db = await getDb();
  if (!db) return { error: t.auth.notReady };
  const email = field(form, 'email').trim().slice(0, 254);
  if (await tooFast('again', email, 10, 5, 3600)) return { error: t.auth.mailLimit };
  const site = await siteUrl();
  const { error } = await steady<{ error: AuthError | null }>(MAIL_MS, field(form, 'kind') === 'reset'
    ? db.auth.resetPasswordForEmail(email, { redirectTo: await resetUrl(lang) })
    : db.auth.resend({ type: 'signup', email, options: { emailRedirectTo: `${site}/auth/confirm?next=/` } }));
  if (error) console.warn('Email not sent again', error.code);
  return { sentAt: Date.now() };
}

export async function changePassword(_: AuthState, form: FormData): Promise<AuthState> {
  const { t } = await getLang();
  const { db, user } = await getSession();
  if (!db || !user) return { error: t.auth.linkExpired };
  const password = field(form, 'password').slice(0, 72);
  if (password.length < 8) return { error: t.auth.short, field: 'password' };
  if (!allow(`password:${user.id}`, 5, 3600)) return { error: t.auth.changeWait };
  const current = field(form, 'current').slice(0, 72);
  const proof = await proofNeeded(db, user);
  if (proof === 'link') return { error: t.auth.googleLink };
  if (proof === 'password') {
    const answer = await checkPassword(user.email ?? '', current, user.id);
    if (answer !== 'ok') return answer === 'wrong' ? { error: t.auth.wrongCurrent, field: 'current' } : { error: t.auth.changeFailed };
  }
  // Supabase checks it once more, when "Require current password when updating" is on there.
  const { error } = await db.auth.updateUser({ password, ...(current && { current_password: current }) });
  if (error) return { error: t.auth.changeFailed };
  // Anyone else who was logged in to this account is logged out.
  await db.auth.signOut({ scope: 'others' });
  return { message: t.auth.changed };
}

export async function logOut() {
  const db = await getDb();
  await db?.auth.signOut({ scope: 'local' });
  redirect('/');
}
