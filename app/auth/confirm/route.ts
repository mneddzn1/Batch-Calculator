import { redirect } from 'next/navigation';
import type { EmailOtpType } from '@supabase/supabase-js';
import { getDb } from '@/lib/supabase';
import { safePath } from '@/lib/validate';

// Email links land here (confirm account, reset password).
export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const db = await getDb();
  const code = params.get('code');
  const tokenHash = params.get('token_hash');
  let ok = false;
  if (db && code) ok = !(await db.auth.exchangeCodeForSession(code)).error;
  else if (db && tokenHash) {
    const type = (params.get('type') ?? 'email') as EmailOtpType;
    ok = !(await db.auth.verifyOtp({ type, token_hash: tokenHash })).error;
  }
  redirect(ok ? safePath(params.get('next')) : '/login?link=expired');
}
