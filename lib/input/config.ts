/** Database settings, or null. The calculator still works without them. */
export function supabaseConfig() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  return url && key ? { url, key } : null;
}

/**
 * The login cookie. httpOnly means no script on the page can read it, so even a
 * successful script attack could not steal someone's login.
 */
export const COOKIE_OPTIONS = {
  httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/',
} as const;
