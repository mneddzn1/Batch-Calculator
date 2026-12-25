import 'server-only';
import { createClient, type User } from '@supabase/supabase-js';
import { provedByEmail } from '../core/email-proof';
import { supabaseConfig } from './config';
import type { getDb } from './supabase';

/** Tries the password in a login of its own, so the cookies of this visit never change. */
export async function checkPassword(email: string, password: string, userId: string): Promise<'ok' | 'wrong' | 'failed'> {
  const { url, key } = supabaseConfig()!;
  const once = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } });
  const { data, error } = await once.auth.signInWithPassword({ email, password });
  if (error) return error.code === 'invalid_credentials' ? 'wrong' : 'failed';
  await once.auth.signOut({ scope: 'local' });
  return data.user.id === userId ? 'ok' : 'wrong';
}

type Db = NonNullable<Awaited<ReturnType<typeof getDb>>>;

/**
 * What must someone show before they may choose a new password? Being logged in is not enough: this may be
 * a computer that somebody left unlocked. So it is their old password, or, for people who only use Google
 * and have none, a link in their email. Null when such a link just brought them here.
 */
export async function proofNeeded(db: Db, user: User): Promise<'password' | 'link' | null> {
  if (provedByEmail((await db.auth.getClaims()).data?.claims.amr)) return null;
  return user.app_metadata.providers?.includes('email') ? 'password' : 'link';
}
