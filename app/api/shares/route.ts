import { must, withUser } from '@/lib/api';
import { parseId, parseUsername } from '@/lib/validate';

// Sends a copy of a saved recipe to another user.
export async function POST(request: Request) {
  return withUser(async ({ db }) => {
    const body = await request.json();
    const username = parseUsername(body?.username);
    const { error } = await db.rpc('share_recipe', { p_recipe: parseId(body?.recipeId), p_username: username });
    must({ data: true, error });
    return { username };
  });
}
