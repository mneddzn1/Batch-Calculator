import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { safePath } from './validate.ts';

// "Continue with Google" without a middleman. We send people to Google ourselves, so Google
// shows our own address, and Google sends back a signed ID token that Supabase checks.
// There is no client secret anywhere in this app.

/** What we remember between leaving for Google and coming back. */
export type Trip = { state: string; nonce: string; next: string };

/** The address Google sends people back to. It must be on the list in Google Cloud, letter by letter. */
export const GOOGLE_RETURN = '/auth/google';

/**
 * SameSite=None, because Google comes back with a POST from its own site and browsers leave every
 * other kind of cookie out of that. The cookie is only sent to this one address, for 10 minutes.
 * The __Secure- name makes browsers refuse it, and its deletion, unless `secure` is set.
 */
export const TRIP_COOKIE = '__Secure-batch-google';
export const TRIP_OPTIONS = { httpOnly: true, secure: true, sameSite: 'none', path: GOOGLE_RETURN, maxAge: 600 } as const;

const MAX_NEXT = 2000; // browsers drop a cookie above 4096 characters
const MAX_FORM = 16_000; // an ID token has about 1,200
const SECRET = /^[\w-]{43}$/; // 32 random bytes in base64url
const secret = () => randomBytes(32).toString('base64url');

export function newTrip(next: unknown): Trip {
  const path = safePath(next);
  return { state: secret(), nonce: secret(), next: encodeURIComponent(path).length > MAX_NEXT ? '/' : path };
}

/** Google only sees a hash of the nonce. Supabase gets the real one, hashes it and compares. */
export function googleAddress(clientId: string, site: string, { state, nonce }: Trip): string {
  return `https://accounts.google.com/o/oauth2/v2/auth?${new URLSearchParams({
    client_id: clientId,
    redirect_uri: `${site}${GOOGLE_RETURN}`,
    response_type: 'id_token',
    response_mode: 'form_post',
    scope: 'openid email profile',
    state,
    nonce: createHash('sha256').update(nonce).digest('hex'),
    prompt: 'select_account',
  })}`;
}

export const packTrip = ({ state, nonce, next }: Trip) => `${state}.${nonce}.${next}`;

/** Reads the cookie. Returns null for anything we did not write. */
export function readTrip(value: string | undefined): Trip | null {
  const [state = '', nonce = '', ...next] = (value ?? '').split('.');
  return SECRET.test(state) && SECRET.test(nonce) ? { state, nonce, next: safePath(next.join('.')) } : null;
}

/** Did this answer start in this browser? Takes equally long for every wrong guess. */
export function sameState(trip: Trip, state: string | null): boolean {
  return SECRET.test(state ?? '') && timingSafeEqual(Buffer.from(trip.state), Buffer.from(state!));
}

/** Reads the form Google posts, but never more than a real answer needs. Null if it is anything else. */
export async function readForm(request: Request): Promise<URLSearchParams | null> {
  const type = request.headers.get('content-type')?.split(';')[0].trim().toLowerCase();
  if (type !== 'application/x-www-form-urlencoded' || !request.body) return null;
  const reader = request.body.getReader();
  const parts: Uint8Array[] = [];
  let size = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) return new URLSearchParams(Buffer.concat(parts).toString('utf8'));
      size += value.length;
      if (size > MAX_FORM) { await reader.cancel(); return null; }
      parts.push(value);
    }
  } catch {
    return null; // the connection broke
  }
}

/**
 * The browser does not show us its old login cookies on a POST from Google. A long login is split
 * into numbered cookies, so a leftover piece of an older login could mix with the new one.
 * Takes the login cookies we just set, and returns the names that must go.
 */
export function staleLoginCookies(names: string[]): string[] {
  const base = names.map((name) => /^(sb-.+-auth-token)(?:\.\d)?$/.exec(name)?.[1]).find(Boolean);
  return base ? [base, ...[0, 1, 2, 3, 4].map((i) => `${base}.${i}`)].filter((name) => !names.includes(name)) : [];
}
