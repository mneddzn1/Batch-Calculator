'use server';

import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { createClient } from '@supabase/supabase-js';
import { COOKIE_OPTIONS, supabaseConfig } from '@/lib/input/config';
import { getLang } from '@/lib/output/lang';
import { allow, visitorIp } from '@/lib/input/rate-limit';
import { getSession } from '@/lib/input/supabase';

export type DeleteState = { error?: string; email?: string };

/** Tries the password in a login of its own, so the cookies of this visit never change. */
async function checkPassword(email: string, password: string, userId: string): Promise<'ok' | 'wrong' | 'failed'> {
  const { url, key } = supabaseConfig()!;
  const once = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } });
  const { data, error } = await once.auth.signInWithPassword({ email, password });
  if (error) return error.code === 'invalid_credentials' ? 'wrong' : 'failed';
  await once.auth.signOut({ scope: 'local' });
  return data.user.id === userId ? 'ok' : 'wrong';
}

/** Deletes the account of the person who asks, after they prove once more that it is theirs. */
export async function deleteAccount(_: DeleteState, form: FormData): Promise<DeleteState> {
  const { t } = await getLang();
  const { db, user } = await getSession();
  if (!db || !user) redirect('/login?next=/account/delete');
  const byUser = allow(`delete:user:${user.id}`, 5, 3600);
  const byIp = allow(`delete:ip:${await visitorIp()}`, 20, 3600); // more, because many people can share one address
  if (!byUser || !byIp) return { error: t.account.delWait };

  // People who only use Google have no password here, so they type their email instead.
  if (user.app_metadata.providers?.includes('email')) {
    const password = String(form.get('password') ?? '').slice(0, 72);
    const answer = await checkPassword(user.email ?? '', password, user.id);
    if (answer !== 'ok') return { error: answer === 'wrong' ? t.account.delWrongPassword : t.account.delFailed };
  } else {
    const email = String(form.get('email') ?? '').trim().slice(0, 254);
    if (!email || email.toLowerCase() !== user.email?.toLowerCase()) return { email, error: t.account.delWrongEmail };
  }

  const { error } = await db.rpc('delete_my_account');
  if (error) {
    console.error('Account not deleted', error.code);
    return { error: t.account.delFailed };
  }
  // The account is gone, so there is nothing left to log out of. Only the login cookies remain.
  const store = await cookies();
  for (const { name } of store.getAll()) if (name.startsWith('sb-')) store.delete(name);
  // Lets the next page say it worked. A link alone cannot make that page appear.
  store.set('deleted', '1', { ...COOKIE_OPTIONS, maxAge: 60 });
  redirect('/login?account=deleted');
}
