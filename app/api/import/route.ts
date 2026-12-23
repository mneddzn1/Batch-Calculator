import { readJson, withUser } from '@/lib/api';
import { aiReady, askAi } from '@/lib/import/ai';
import { isUpgraded } from '@/lib/supabase';

export const maxDuration = 30;

// Asks the AI to help with a recipe. Files are opened in the visitor's browser,
// so only plain text ever arrives here. Needs an account, and has a daily limit,
// because every call costs money.
export async function POST(request: Request) {
  return withUser(async ({ db }) => {
    const { text } = await readJson(request) as { text?: unknown };
    if (typeof text !== 'string' || !text.trim() || !(await aiReady()) || !(await isUpgraded(db))) return { recipe: null };
    const { data: allowed } = await db.rpc('use_ai_import');
    return { recipe: allowed === true ? await askAi(text) : null };
  }, { limit: 10 });
}
