import { googleSignIn } from '@/app/auth/actions';
import { supabaseConfig } from '@/lib/config';
import { getLang } from '@/lib/lang';

/** Is Google sign-in switched on in Supabase? The button appears by itself once it is. */
async function googleIsOn() {
  const config = supabaseConfig();
  if (!config) return false;
  try {
    const res = await fetch(`${config.url}/auth/v1/settings`, {
      headers: { apikey: config.key }, next: { revalidate: 60 }, signal: AbortSignal.timeout(3000),
    });
    return res.ok && (await res.json()).external?.google === true;
  } catch {
    return false;
  }
}

export async function GoogleButton({ next }: { next: string }) {
  if (!(await googleIsOn())) return null;
  const { t } = await getLang();
  return (
    <>
      <form action={googleSignIn}>
        <input type="hidden" name="next" value={next} />
        <button type="submit" className="google-btn">{t.auth.google}</button>
      </form>
      <p className="or">{t.auth.or}</p>
    </>
  );
}
