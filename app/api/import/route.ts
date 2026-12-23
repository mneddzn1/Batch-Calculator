import { answer } from '@/lib/api';
import { CURRENCIES } from '@/lib/currency';
import { InputError } from '@/lib/errors';
import { toLang } from '@/lib/i18n';
import { importRecipe } from '@/lib/import';
import { aiReady, askAi } from '@/lib/import/ai';
import { MAX_FILE_BYTES } from '@/lib/import/read-file';
import { getRates } from '@/lib/rates';
import { getSession, isUpgraded } from '@/lib/supabase';
import type { Price } from '@/lib/types';

export const maxDuration = 60;

// Reads an uploaded recipe file. Works for everyone. Signed-in users also get
// their own prices filled in, and help from AI when it is switched on.
export async function POST(request: Request) {
  return answer(async () => {
    if (Number(request.headers.get('content-length') ?? 0) > MAX_FILE_BYTES + 100_000) throw new InputError('fileBig', 'This file is too big');
    const form = await request.formData().catch(() => { throw new InputError('data', 'Invalid upload'); });
    const file = form.get('file');
    if (!(file instanceof File)) throw new InputError('fileEmpty', 'No file was sent');
    if (file.size > MAX_FILE_BYTES) throw new InputError('fileBig', 'This file is too big');
    const currency = String(form.get('currency') ?? '').trim();

    const { db, user } = await getSession();
    const signedIn = Boolean(db && user);
    const book = signedIn ? ((await db!.from('ingredient_prices').select('*')).data ?? []) as Price[] : [];
    return importRecipe({
      bytes: new Uint8Array(await file.arrayBuffer()), fileName: file.name.slice(0, 120),
      currency: CURRENCIES.includes(currency) ? currency : 'EGP', lang: toLang(form.get('lang')), rates: await getRates(), book,
      ai: async (text) => {
        // Every AI call costs money, so it needs an account and has a daily limit.
        if (!signedIn || !(await aiReady()) || !(await isUpgraded(db))) return null;
        const { data: allowed } = await db!.rpc('use_ai_import');
        return allowed === true ? askAi(text) : null;
      },
    });
  });
}
