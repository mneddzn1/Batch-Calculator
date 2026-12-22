import { must, withUser } from '@/lib/api';
import { parsePrices } from '@/lib/validate';

export async function GET() {
  return withUser(async ({ db }) => ({
    prices: must(await db.from('ingredient_prices')
      .select('id, name, pack_size, pack_unit, pack_price, currency').order('name')),
  }));
}

// Adds prices. An item that is already in the price book gets its price updated.
export async function POST(request: Request) {
  return withUser(async ({ db, userId }) => {
    const rows = parsePrices(await request.json()).map((p) => ({ ...p, user_id: userId }));
    const saved = must(await db.from('ingredient_prices')
      .upsert(rows, { onConflict: 'user_id,name_key' }).select('id'));
    return { saved: saved.length };
  });
}
