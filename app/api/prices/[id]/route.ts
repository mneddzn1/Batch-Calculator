import { must, notFound, withUser } from '@/lib/input/api';
import { parseId } from '@/lib/input/validate';

export async function DELETE(_: Request, { params }: { params: Promise<{ id: string }> }) {
  return withUser(async ({ db }) => {
    const rows = must(await db.from('ingredient_prices').delete().eq('id', parseId((await params).id)).select('id'));
    if (!rows.length) throw notFound();
    return { ok: true };
  });
}
