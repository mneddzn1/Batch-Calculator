import 'server-only';
import { headers } from 'next/headers';

// Slows down anyone who tries something too often, such as guessing passwords.
// Counts live in memory, so each server counts for itself. Supabase has its own
// login limits. A rate limit rule in the Vercel firewall can cover the whole site.
const counts = new Map<string, { n: number; until: number }>();

/** Counts one try. Returns false when there were too many in the time window. */
export function allow(key: string, limit: number, seconds: number): boolean {
  const now = Date.now();
  if (counts.size > 20_000) for (const [k, c] of counts) if (c.until < now) counts.delete(k);
  if (counts.size > 50_000) counts.clear();
  const c = counts.get(key);
  if (!c || c.until < now) { counts.set(key, { n: 1, until: now + seconds * 1000 }); return true; }
  return ++c.n <= limit;
}

/** The visitor's address. Vercel sets this header itself, so a visitor cannot fake it. */
export async function visitorIp(): Promise<string> {
  const h = await headers();
  return h.get('x-vercel-forwarded-for')?.split(',')[0].trim() || h.get('x-real-ip') || 'local';
}
