import { must, readJson, withUser } from '@/lib/input/api';
import { isUpgraded } from '@/lib/input/supabase';
import type { StockItem } from '@/lib/core/types';
import { parseBatch } from '@/lib/input/validate';

export async function POST(request: Request) {
  return withUser(request, async ({ db }) => {
    const body = await readJson(request);
    const upgraded = await isUpgraded(db);
    // The stock comes from the database, not from the browser, so it is always the latest.
    const stock: StockItem[] = upgraded ? must(await db.from('stock_items').select('id, name, amount, unit')) : [];
    const { batch, stockChanges } = parseBatch(body, stock);
    // The recipe may have been deleted since it was opened. Keep the batch anyway.
    if (batch.recipe_id) {
      const found = must(await db.from('recipes').select('id').eq('id', batch.recipe_id));
      if (!found.length) batch.recipe_id = null;
    }
    if (upgraded) must(await db.rpc('log_batch', { p_batch: batch, p_stock: stockChanges }));
    else {
      const { other_costs: _, ...old } = batch;
      must(await db.from('batches').insert(old).select('id'));
    }
    return { stock: upgraded && stockChanges.length > 0 };
  });
}
