import 'server-only';
import { redirect } from 'next/navigation';
import { getSession } from './supabase';

/** For pages that need an account: sends visitors to log in, then back here. */
export async function requireUser(path: string) {
  const { db, user } = await getSession();
  if (!db || !user) redirect(`/login?next=${encodeURIComponent(path)}`);
  return { db, user };
}
