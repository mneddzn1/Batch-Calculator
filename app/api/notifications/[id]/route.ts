import { must, notFound, withUser } from '@/lib/input/api';
import { newItemPrice, type PriceAlert } from '@/lib/core/price-alerts';
import { getRates } from '@/lib/input/rates';
import type { ItemRow } from '@/lib/core/rows';
import { parseId } from '@/lib/input/validate';

type Context = { params: Promise<{ id: string }> };

// Uses the new price from a price notification in the recipes it lists.
export async function POST(request: Request, { params }: Context) {
  return withUser(request, async ({ db }) => {
    const [note] = must(await db.from('notifications').select('type, data').eq('id', parseId((await params).id)));
    if (!note || note.type !== 'price') throw notFound();
    const alert = note.data as PriceAlert;
    const ids = alert.recipes.map((r) => parseId(r.id));
    if (!ids.length) return { updated: 0 };
    const recipes = must(await db.from('recipes').select('id, currency').in('id', ids));
    const items = must(await db.from('recipe_items').select('*').in('recipe_id', ids)) as (ItemRow & { id: string; recipe_id: string })[];
    const rates = await getRates();
    let updated = 0;
    for (const recipe of recipes) {
      let changed = false;
      for (const item of items.filter((i) => i.recipe_id === recipe.id && i.name.trim().toLowerCase() === alert.item.trim().toLowerCase())) {
        const next = newItemPrice(item, alert.pack, alert.currency, recipe.currency, rates);
        if (!next) continue;
        must(await db.from('recipe_items').update({ ...next, estimated: false }).eq('id', item.id).select('id'));
        changed = true;
      }
      if (changed) updated++;
    }
    return { updated };
  });
}

export async function DELETE(request: Request, { params }: Context) {
  return withUser(request, async ({ db }) => {
    const rows = must(await db.from('notifications').delete().eq('id', parseId((await params).id)).select('id'));
    if (!rows.length) throw notFound();
    return { ok: true };
  });
}
