import 'server-only';
import { headers } from 'next/headers';
import { RollingLimit } from '../core/rolling-limit';

// Slows down anyone who tries something too often, such as guessing passwords.
// Counts live in memory, so each server counts for itself. Supabase has its own
// login limits. A rate limit rule in the Vercel firewall can cover the whole site.
const counts = new RollingLimit();

/** Counts one try. Returns false when there were too many in the time window. */
export const allow = (key: string, limit: number, seconds: number) => counts.allow(key, limit, seconds * 1000);

/** The visitor's address. Vercel always overwrites this header, so a visitor cannot fake it. */
export async function visitorIp(): Promise<string> {
  const h = await headers();
  return h.get('x-forwarded-for')?.split(',')[0].trim() || h.get('x-real-ip') || 'local';
}
