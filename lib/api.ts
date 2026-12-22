import 'server-only';
import { NextResponse } from 'next/server';
import { getSession } from './supabase';
import { InputError } from './validate';

type Session = Awaited<ReturnType<typeof getSession>>;
type SignedIn = { db: NonNullable<Session['db']>; userId: string };

export class NotFound extends Error {}

/** Runs an API action for a signed-in user and turns every failure into a clear answer. */
export async function withUser(action: (s: SignedIn) => Promise<unknown>) {
  try {
    const { db, user } = await getSession();
    if (!db) return NextResponse.json({ error: 'Accounts are not set up yet' }, { status: 503 });
    if (!user) return NextResponse.json({ error: 'Please log in first' }, { status: 401 });
    return NextResponse.json(await action({ db, userId: user.id }), { headers: { 'Cache-Control': 'no-store' } });
  } catch (e) {
    if (e instanceof InputError || e instanceof SyntaxError) {
      return NextResponse.json({ error: e instanceof InputError ? e.message : 'Invalid data' }, { status: 400 });
    }
    if (e instanceof NotFound) return NextResponse.json({ error: e.message || 'Not found' }, { status: 404 });
    console.error(e);
    return NextResponse.json({ error: 'Something went wrong. Please try again.' }, { status: 500 });
  }
}

/** Returns the data, or throws if the database reported an error. */
export function must<T>(result: { data: T; error: { message: string; code?: string } | null }): NonNullable<T> {
  if (result.error) {
    if (result.error.code === 'P0002') throw new NotFound('Recipe not found');
    throw new Error(`Database error ${result.error.code ?? ''}: ${result.error.message}`);
  }
  return result.data as NonNullable<T>;
}
