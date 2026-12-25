import { must, readJson, withUser } from '@/lib/input/api';
import { optionalId, parseRecipe } from '@/lib/input/validate';

export async function GET(request: Request) {
  return withUser(request, async ({ db }) => ({
    recipes: must(await db.from('recipes')
      .select('id, name, bottles, bottle_ml, currency, selling_price, updated_at')
      .order('updated_at', { ascending: false })),
  }));
}

// Creates a recipe, or updates it when the body has a recipeId.
export async function POST(request: Request) {
  return withUser(request, async ({ db }) => {
    const body = await readJson(request) as { recipeId?: unknown };
    const { recipe, items } = parseRecipe(body);
    const id = must(await db.rpc('save_recipe', { p_id: optionalId(body.recipeId), p_recipe: recipe, p_items: items }));
    return { id };
  });
}
