import { must, notFound, readJson, withUser } from '@/lib/input/api';
import { isUpgraded } from '@/lib/input/supabase';
import { parseId, parseSold } from '@/lib/input/validate';

type Context = { params: Promise<{ id: string }> };

// Saves how many bottles of this batch were really sold.
export async function PATCH(request: Request, { params }: Context) {
  return withUser(request, async ({ db }) => {
    const id = parseId((await params).id);
    const [batch] = must(await db.from('batches').select('*').eq('id', id));
    if (!batch) throw notFound();
    const sold = parseSold(await readJson(request), batch.bottles);
    must(await db.from('batches').update({ bottles_sold: sold }).eq('id', id).select('id'));
    if (sold === batch.bottles && batch.bottles_sold < sold && batch.selling_price !== null) {
      const profit = sold * batch.selling_price - batch.cost_per_bottle * batch.bottles;
      must(await db.from('notifications').insert({
        type: 'sold', data: { recipe: batch.recipe_name, profit: Math.round(profit * 100) / 100, currency: batch.currency },
      }).select('id'));
    }
    return { ok: true };
  });
}

export async function DELETE(request: Request, { params }: Context) {
  return withUser(request, async ({ db }) => {
    const id = parseId((await params).id);
    const done = (await isUpgraded(db))
      ? (await db.rpc('delete_batch', { p_id: id }).then(({ data, error }) => { if (error) throw new Error(error.message); return data === true; }))
      : must(await db.from('batches').delete().eq('id', id).select('id')).length > 0;
    if (!done) throw notFound();
    return { ok: true };
  });
}
