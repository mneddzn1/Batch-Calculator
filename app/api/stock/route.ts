import { must, readJson, withUser } from '@/lib/input/api';
import { parseStock } from '@/lib/input/validate';

// Sets how much of an item is in stock. Saving the same item again corrects it.
export async function POST(request: Request) {
  return withUser(request, async ({ db, userId }) => {
    const row = parseStock(await readJson(request));
    must(await db.from('stock_items').upsert({ ...row, user_id: userId }, { onConflict: 'user_id,name_key,unit' }).select('id'));
    return { ok: true };
  });
}
