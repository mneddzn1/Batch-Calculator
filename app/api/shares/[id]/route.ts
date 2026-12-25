import { must, notFound, withUser } from '@/lib/input/api';
import { toDraft } from '@/lib/core/rows';
import { parseId } from '@/lib/input/validate';

type Context = { params: Promise<{ id: string }> };

// The shared recipe itself, for downloading it as a file.
export async function GET(request: Request, { params }: Context) {
  return withUser(request, async ({ db }) => {
    const [share] = must(await db.from('recipe_shares').select('payload').eq('id', parseId((await params).id)));
    if (!share) throw notFound();
    return { draft: toDraft({ ...share.payload.recipe, id: null }, share.payload.items) };
  });
}

// Puts the shared recipe into my own recipes.
export async function POST(request: Request, { params }: Context) {
  return withUser(request, async ({ db }) => ({
    id: must(await db.rpc('save_shared_recipe', { p_share: parseId((await params).id) })),
  }));
}
