import { must, NotFound, withUser } from '@/lib/api';
import { parseId } from '@/lib/validate';

export async function DELETE(_: Request, { params }: { params: Promise<{ id: string }> }) {
  return withUser(async ({ db }) => {
    const rows = must(await db.from('ingredient_prices').delete().eq('id', parseId((await params).id)).select('id'));
    if (!rows.length) throw new NotFound('Price not found');
    return { ok: true };
  });
}
