import { must, withUser } from '@/lib/api';
import { parseBatch } from '@/lib/validate';

export async function GET() {
  return withUser(async ({ db }) => ({
    batches: must(await db.from('batches').select('*').order('made_at', { ascending: false }).limit(200)),
  }));
}

export async function POST(request: Request) {
  return withUser(async ({ db }) => {
    const batch = parseBatch(await request.json());
    // The recipe may have been deleted since it was opened. Keep the batch anyway.
    if (batch.recipe_id) {
      const found = must(await db.from('recipes').select('id').eq('id', batch.recipe_id));
      if (!found.length) batch.recipe_id = null;
    }
    must(await db.from('batches').insert(batch).select('id'));
    return { ok: true };
  });
}
