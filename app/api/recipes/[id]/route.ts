import { must, notFound, withUser } from '@/lib/input/api';
import { toDraft } from '@/lib/core/rows';
import { parseId } from '@/lib/input/validate';

type Context = { params: Promise<{ id: string }> };

export async function GET(request: Request, { params }: Context) {
  return withUser(request, async ({ db }) => {
    const id = parseId((await params).id);
    const { data: recipe, error } = await db.from('recipes').select('*').eq('id', id).maybeSingle();
    if (error) throw new Error(error.message);
    if (!recipe) throw notFound();
    const items = must(await db.from('recipe_items').select('*').eq('recipe_id', id).order('position'));
    return { draft: toDraft(recipe, items) };
  });
}

export async function DELETE(request: Request, { params }: Context) {
  return withUser(request, async ({ db }) => {
    const rows = must(await db.from('recipes').delete().eq('id', parseId((await params).id)).select('id'));
    if (!rows.length) throw notFound();
    return { ok: true };
  });
}
