import { must, readJson, withUser } from '@/lib/input/api';
import { findPriceAlerts, type SavedRecipe } from '@/lib/core/price-alerts';
import { getRates } from '@/lib/input/rates';
import { isUpgraded } from '@/lib/input/supabase';
import type { Price } from '@/lib/core/types';
import { parsePrices } from '@/lib/input/validate';

export async function GET(request: Request) {
  return withUser(request, async ({ db }) => ({
    prices: must(await db.from('ingredient_prices')
      .select('id, name, pack_size, pack_unit, pack_price, currency').order('name')),
  }));
}

// Adds prices. An item that is already in the price book gets its price updated,
// and the user is told which saved recipes the change affects.
export async function POST(request: Request) {
  return withUser(request, async ({ db, userId }) => {
    const rows = parsePrices(await readJson(request));
    const before: Price[] = must(await db.from('ingredient_prices').select('id, name, pack_size, pack_unit, pack_price, currency'));
    const saved = must(await db.from('ingredient_prices')
      .upsert(rows.map((p) => ({ ...p, user_id: userId })), { onConflict: 'user_id,name_key' }).select('id'));

    let alerts = 0;
    if (await isUpgraded(db)) {
      try {
        const recipes = must(await db.from('recipes').select('*').order('updated_at', { ascending: false }).limit(200));
        const ids = recipes.map((r) => r.id);
        const items = ids.length ? must(await db.from('recipe_items').select('*').in('recipe_id', ids).order('position')) : [];
        const full = recipes.map((r) => ({ ...r, items: items.filter((i) => i.recipe_id === r.id) })) as SavedRecipe[];
        const found = findPriceAlerts(before, rows, full, await getRates());
        if (found.length) must(await db.from('notifications').insert(found.map((data) => ({ type: 'price', data }))).select('id'));
        alerts = found.length;
      } catch (e) {
        console.error('Price alert failed', e); // the prices themselves are saved
      }
    }
    return { saved: saved.length, alerts };
  });
}
