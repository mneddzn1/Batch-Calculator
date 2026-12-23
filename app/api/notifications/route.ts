import { must, withUser } from '@/lib/api';

// Marks everything as read. Called when the notifications page is opened.
export async function PATCH() {
  return withUser(async ({ db }) => {
    const rows = must(await db.from('notifications').update({ read_at: new Date().toISOString() }).is('read_at', null).select('id'));
    return { read: rows.length };
  });
}
