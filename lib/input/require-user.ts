import 'server-only';
import { redirect } from 'next/navigation';
import { visit } from './supabase';

type Load<T> = Parameters<typeof visit<T>>[0];
type Db = Parameters<Load<unknown>>[0];

/** For pages that need an account: loads their data, or sends visitors to log in and then back here. */
export async function requireUser<T>(path: string, load: Load<T>) {
  return (await visit(load)) ?? redirect(`/login?next=${encodeURIComponent(path)}`);
}

/** The user's own username, or null if they have not chosen one yet. */
export async function getUsername(db: Db, userId: string): Promise<string | null> {
  const { data } = await db.from('profiles').select('username').eq('user_id', userId);
  return data?.[0]?.username ?? null;
}
