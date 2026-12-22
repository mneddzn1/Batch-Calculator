import { must, NotFound, withUser } from '@/lib/api';
import { parseId, toDraft } from '@/lib/validate';

type Context = { params: Promise<{ id: string }> };

export async function GET(_: Request, { params }: Context) {
  return withUser(async ({ db }) => {
    const id = parseId((await params).id);
    const { data: recipe, error } = await db.from('recipes').select('*').eq('id', id).maybeSingle();
    if (error) throw new Error(error.message);
    if (!recipe) throw new NotFound('Recipe not found');
    const items = must(await db.from('recipe_items').select('*').eq('recipe_id', id).order('position'));
    return { draft: toDraft(recipe, items) };
  });
}

export async function DELETE(_: Request, { params }: Context) {
  return withUser(async ({ db }) => {
    const rows = must(await db.from('recipes').delete().eq('id', parseId((await params).id)).select('id'));
    if (!rows.length) throw new NotFound('Recipe not found');
    return { ok: true };
  });
}
