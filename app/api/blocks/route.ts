import { must, readJson, withUser } from '@/lib/api';
import { parseId } from '@/lib/validate';

// Blocks whoever sent me this recipe. The database looks up the sender itself.
export async function POST(request: Request) {
  return withUser(async ({ db }) => {
    const { shareId } = await readJson(request) as { shareId?: unknown };
    const { error } = await db.rpc('block_sender', { p_share: parseId(shareId) });
    must({ data: true, error });
    return { ok: true };
  }, { limit: 30 });
}
