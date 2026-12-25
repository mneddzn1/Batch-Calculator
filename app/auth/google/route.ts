import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { COOKIE_OPTIONS } from '@/lib/input/config';
import { TRIP_COOKIE, TRIP_OPTIONS, readForm, readTrip, sameState, staleLoginCookies } from '@/lib/input/google';
import { allow, visitorIp } from '@/lib/input/rate-limit';
import { getDb } from '@/lib/input/supabase';

/**
 * 303 makes the browser open the next page with a GET. redirect() would answer 307 here, and the
 * browser would post Google's token again. Next.js adds the cookies we set to this answer.
 */
const go = (path: string) => new Response(null, { status: 303, headers: { Location: path, 'Cache-Control': 'no-store' } });

// Google sends people back here with a form, after googleSignIn in app/auth/actions.ts.
export async function POST(request: Request) {
  const store = await cookies();
  const trip = readTrip(store.get(TRIP_COOKIE)?.value);
  store.set(TRIP_COOKIE, '', { ...TRIP_OPTIONS, maxAge: 0 }); // good for one try only
  if (!allow(`google-back:${await visitorIp()}`, 20, 600)) return go('/login?link=slow');

  const form = await readForm(request);
  // Google sends people back with an error when they press Cancel.
  if (form?.get('error') === 'access_denied') return go('/login?link=google');
  const token = form?.get('id_token');
  // The state proves that this visitor pressed our button, so nobody can log you in to their account.
  if (!trip || !token || !sameState(trip, form!.get('state'))) return go('/login?link=google');

  const db = await getDb();
  if (!db) return go('/login?link=google');
  // Supabase checks Google's signature, that the token is for our client ID, its age and the nonce.
  const { error } = await db.auth.signInWithIdToken({ provider: 'google', token, nonce: trip.nonce });
  if (error) {
    console.warn('Google sign-in failed', error.status, error.code); // never the token
    return go('/login?link=google');
  }
  const set = store.getAll().filter((c) => c.value).map((c) => c.name);
  for (const name of staleLoginCookies(set)) store.set(name, '', { ...COOKIE_OPTIONS, maxAge: 0 });
  return go(trip.next);
}

/** Someone opened the address by hand. */
export function GET() {
  redirect('/login');
}
