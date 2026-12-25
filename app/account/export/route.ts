import { redirect } from 'next/navigation';
import { allow } from '@/lib/input/rate-limit';
import { getSession } from '@/lib/input/supabase';

const PAGE = 500; // the database never gives more than 1000 rows at once

/** Everything the signed-in person has saved, as one file. Row level security keeps other people's data out. */
export async function GET() {
  const { db, user } = await getSession();
  if (!db || !user) redirect('/login?next=/account');
  if (!allow(`export:${user.id}`, 10, 3600)) redirect('/account?export=slow');

  /** All of my rows in a table, however many there are. */
  async function mine(table: string, columns = '*', owner = 'user_id', order = 'id') {
    const rows: unknown[] = [];
    for (;;) {
      const { data, error } = await db!.from(table).select(columns).eq(owner, user!.id).order(order).range(rows.length, rows.length + PAGE - 1);
      if (error) throw new Error(`Export of ${table} failed: ${error.code} ${error.message}`);
      rows.push(...data);
      if (data.length < PAGE) return rows;
    }
  }

  const file = await Promise.all([
    mine('profiles', 'username, created_at', 'user_id', 'user_id'), mine('recipes', '*, recipe_items(*)'), mine('ingredient_prices'),
    mine('stock_items'), mine('batches'), mine('notifications'),
    mine('recipe_shares', 'id, sender_username, recipe_name, payload, saved_recipe_id, created_at', 'recipient_id'),
    mine('user_blocks', 'username, created_at'), mine('newsletter_subscribers', 'user_id', 'user_id', 'user_id'),
  ]).then(([profile, recipes, prices, stock, batches, notifications, received, blocked, newsletter]) => JSON.stringify({
    exported_at: new Date().toISOString(),
    account: { email: user.email, created_at: user.created_at, login: user.app_metadata.providers, details: user.user_metadata },
    profile: profile[0] ?? null, recipes, ingredient_prices: prices, stock, batches, notifications,
    recipes_shared_with_me: received, blocked_people: blocked, newsletter: newsletter.length > 0,
  }, null, 2)).catch((e) => { console.error(e); return null; });
  if (!file) redirect('/account?export=failed');

  return new Response(file, {
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Content-Disposition': 'attachment; filename="batch-data.json"',
      'Cache-Control': 'no-store',
    },
  });
}
