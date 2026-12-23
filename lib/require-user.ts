import 'server-only';
import { redirect } from 'next/navigation';
import { getSession, isUpgraded } from './supabase';

/** For pages that need an account: sends visitors to log in, then back here. */
export async function requireUser(path: string) {
  const { db, user } = await getSession();
  if (!db || !user) redirect(`/login?next=${encodeURIComponent(path)}`);
  return { db, user, upgraded: await isUpgraded(db) };
}

type Db = Awaited<ReturnType<typeof requireUser>>['db'];

/** The user's own username, or null if they have not chosen one yet. */
export async function getUsername(db: Db, userId: string): Promise<string | null> {
  const { data } = await db.from('profiles').select('username').eq('user_id', userId);
  return data?.[0]?.username ?? null;
}
