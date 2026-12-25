import { must, withUser } from '@/lib/input/api';
import { InputError } from '@/lib/core/errors';
import type { Notification } from '@/lib/core/types';

// Messages are recipes from friends. Notifications are news about your own prices and sales.
const KINDS: Record<string, string[]> = { messages: ['share'], notifications: ['price', 'sold'] };
const LATEST = 4;

// The latest few of each, for the menu.
export async function GET(request: Request) {
  return withUser(request, async ({ db }) => {
    const latest = async (kind: string): Promise<Notification[]> => must(await db.from('notifications')
      .select('id, type, data, share_id, read_at, created_at').in('type', KINDS[kind]).order('created_at', { ascending: false }).limit(LATEST));
    const [messages, notifications] = await Promise.all([latest('messages'), latest('notifications')]);
    return { messages, notifications };
  });
}

// Marks one kind as read. Called when its page is opened.
export async function PATCH(request: Request) {
  return withUser(request, async ({ db }) => {
    const kind = new URL(request.url).searchParams.get('kind') ?? '';
    if (!Object.hasOwn(KINDS, kind)) throw new InputError('data', 'Unknown kind');
    const rows = must(await db.from('notifications').update({ read_at: new Date().toISOString() })
      .in('type', KINDS[kind]).is('read_at', null).select('id'));
    return { read: rows.length };
  });
}
