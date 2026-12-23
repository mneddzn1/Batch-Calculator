import { must, notFound, withUser } from '@/lib/api';
import { parseId } from '@/lib/validate';

// Lets someone send me recipes again.
export async function DELETE(_: Request, { params }: { params: Promise<{ id: string }> }) {
  return withUser(async ({ db }) => {
    const rows = must(await db.from('user_blocks').delete().eq('id', parseId((await params).id)).select('id'));
    if (!rows.length) throw notFound();
    return { ok: true };
  });
}
