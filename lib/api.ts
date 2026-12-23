import 'server-only';
import { NextResponse } from 'next/server';
import { InputError } from './errors';
import { getSession } from './supabase';

type Session = Awaited<ReturnType<typeof getSession>>;
type SignedIn = { db: NonNullable<Session['db']>; userId: string };

const fail = (status: number, code: string, error: string, params?: object) =>
  NextResponse.json({ error, code, params }, { status, headers: { 'Cache-Control': 'no-store' } });

/** Turns every failure into a clear answer with a code the page can translate. */
export async function answer(action: () => Promise<unknown>) {
  try {
    return NextResponse.json(await action(), { headers: { 'Cache-Control': 'no-store' } });
  } catch (e) {
    if (e instanceof InputError) {
      const status = { login: 401, notReady: 503, notFound: 404 }[e.code] ?? 400;
      return fail(status, e.code, e.message, e.params);
    }
    if (e instanceof SyntaxError) return fail(400, 'data', 'Invalid data');
    console.error(e);
    return fail(500, 'generic', 'Something went wrong. Please try again.');
  }
}

/** Runs an API action for a signed-in user only. */
export async function withUser(action: (s: SignedIn) => Promise<unknown>) {
  return answer(async () => {
    const { db, user } = await getSession();
    if (!db) throw new InputError('notReady', 'Accounts are not set up yet');
    if (!user) throw new InputError('login', 'Please log in first');
    return action({ db, userId: user.id });
  });
}

export const notFound = () => new InputError('notFound', 'Not found');

// Error codes our database functions use for things the user can fix.
const DB_CODES: Record<string, string> = {
  P0002: 'notFound', BT001: 'needUsername', BT002: 'noUser', BT003: 'self', BT004: 'shareLimit',
};

/** Returns the data, or throws if the database reported an error. */
export function must<T>(result: { data: T; error: { message: string; code?: string } | null }): NonNullable<T> {
  if (result.error) {
    const code = DB_CODES[result.error.code ?? ''];
    if (code) throw new InputError(code, result.error.message);
    throw new Error(`Database error ${result.error.code ?? ''}: ${result.error.message}`);
  }
  return result.data as NonNullable<T>;
}
