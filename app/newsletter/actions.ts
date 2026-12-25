'use server';

import { getLang } from '@/lib/output/lang';
import { allow } from '@/lib/input/rate-limit';
import { getSession } from '@/lib/input/supabase';

export type NewsletterState = { on: boolean; changed?: boolean; error?: string };

/**
 * Turns the newsletter on or off for the person who is logged in. The email always
 * comes from their account and never from the form, so nobody can sign up someone else.
 */
export async function setNewsletter(state: NewsletterState, form: FormData): Promise<NewsletterState> {
  const { t, lang } = await getLang();
  const { db, user } = await getSession();
  if (!db || !user) return { on: state.on, error: t.errors.login({}) };
  if (!allow(`newsletter:${user.id}`, 10, 600)) return { on: state.on, error: t.errors.slowDown({}) };
  const on = form.get('on') === '1';
  const { error } = await db.rpc('set_newsletter', { p_on: on, p_lang: lang });
  if (!error) return { on, changed: true };
  if (error.code === 'BT006') return { on: state.on, error: t.auth.unconfirmed };
  console.error('Newsletter change failed', error.code);
  return { on: state.on, error: t.contact.notReady };
}
