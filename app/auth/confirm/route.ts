import { redirect } from 'next/navigation';
import type { EmailOtpType } from '@supabase/supabase-js';
import { allow, visitorIp } from '@/lib/input/rate-limit';
import { getDb } from '@/lib/input/supabase';
import { linkPath } from '@/lib/input/validate';

// Email links land here (confirm account, reset password).
export async function GET(request: Request) {
  if (!allow(`confirm:${await visitorIp()}`, 20, 600)) redirect('/login?link=slow');
  const params = new URL(request.url).searchParams;
  const db = await getDb();
  const code = params.get('code');
  const tokenHash = params.get('token_hash');
  // Google sends people back with an error when they press Cancel.
  if (params.get('error') && !code) redirect(params.get('error') === 'access_denied' && !params.get('error_code') ? '/login?link=google' : '/login?link=expired');
  let ok = false;
  if (db && code) ok = !(await db.auth.exchangeCodeForSession(code)).error;
  else if (db && tokenHash) {
    const type = (params.get('type') ?? 'email') as EmailOtpType;
    ok = !(await db.auth.verifyOtp({ type, token_hash: tokenHash })).error;
  }
  redirect(ok ? linkPath(params.get('next')) : '/login?link=expired');
}
