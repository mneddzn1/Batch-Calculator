import 'server-only';
import { cookies } from 'next/headers';
import { createServerClient } from '@supabase/ssr';
import { COOKIE_OPTIONS, supabaseConfig } from './config';

/** A database client that acts as the signed-in user, or null if no database is set up. */
export async function getDb() {
  // Reading cookies first makes every page render per visitor, never from a shared cache.
  const store = await cookies();
  const config = supabaseConfig();
  if (!config) return null;
  return createServerClient(config.url, config.key, {
    cookieOptions: COOKIE_OPTIONS,
    cookies: {
      getAll: () => store.getAll(),
      setAll: (list) => {
        try {
          for (const { name, value, options } of list) store.set(name, value, { ...options, ...COOKIE_OPTIONS });
        } catch {
          // Pages cannot set cookies. proxy.ts refreshes the session instead.
        }
      },
    },
  });
}

/** The database client plus the current user. The user is checked with the auth server. */
export async function getSession() {
  const db = await getDb();
  if (!db) return { db: null, user: null };
  const { data } = await db.auth.getUser();
  return { db, user: data.user };
}

let upgraded = false;

/**
 * Is the second database update installed (stock, usernames, sharing, notifications)?
 * Until it is, those parts stay hidden and everything else works as before.
 */
export async function isUpgraded(db: Awaited<ReturnType<typeof getDb>>): Promise<boolean> {
  if (upgraded || !db) return upgraded;
  const { error } = await db.rpc('username_taken', { p_username: 'x' });
  return (upgraded = !error);
}

/** Does the signed-in user get the newsletter? The database only ever shows people their own answer. */
export async function isSubscribed(db: NonNullable<Awaited<ReturnType<typeof getDb>>>): Promise<boolean> {
  return Boolean((await db.from('newsletter_subscribers').select('user_id').limit(1)).data?.length);
}
