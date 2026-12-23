'use server';

import { getLang } from '@/lib/lang';
import { allow, visitorIp } from '@/lib/rate-limit';
import { getDb } from '@/lib/supabase';
import { parseEmail } from '@/lib/validate';

export type NewsletterState = { error?: string; done?: boolean; email?: string };

/**
 * Adds an email to the newsletter list. The answer is the same for a new email and
 * one that was already there, so nobody can use it to find out who subscribed.
 */
export async function subscribe(_: NewsletterState, form: FormData): Promise<NewsletterState> {
  const { t, lang } = await getLang();
  const typed = String(form.get('email') ?? '').slice(0, 254);
  // People never see this box. Robots fill in everything, so they get a "yes" and nothing is saved.
  if (form.get('website')) return { done: true };
  let email: string;
  try { email = parseEmail(typed); } catch { return { email: typed, error: t.contact.invalid }; }
  if (!allow(`newsletter:${await visitorIp()}`, 5, 600)) return { email: typed, error: t.errors.slowDown({}) };
  const db = await getDb();
  if (!db) return { email: typed, error: t.contact.notReady };
  const { error } = await db.rpc('subscribe_newsletter', { p_email: email, p_lang: lang });
  if (!error) return { done: true };
  if (error.code === 'BT007') return { email: typed, error: t.errors.slowDown({}) };
  if (error.code === 'BT006') return { email: typed, error: t.contact.invalid };
  console.error('Newsletter sign-up failed', error.code);
  return { email: typed, error: t.contact.notReady };
}
