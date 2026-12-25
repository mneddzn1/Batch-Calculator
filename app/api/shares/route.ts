import { must, readJson, withUser } from '@/lib/input/api';
import { parseId, parseNote, parseUsername } from '@/lib/input/validate';

// Sends a copy of a saved recipe to another user.
export async function POST(request: Request) {
  return withUser(request, async ({ db }) => {
    const body = await readJson(request) as { username?: unknown; recipeId?: unknown; note?: unknown };
    const username = parseUsername(body.username);
    const note = parseNote(body.note);
    const { error } = await db.rpc('share_recipe', { p_recipe: parseId(body.recipeId), p_username: username, ...(note && { p_note: note }) });
    must({ data: true, error });
    return { username };
  });
}
