import type { Metadata } from 'next';
import { signUp } from '@/app/auth/actions';
import { AuthForm } from '@/components/AuthForm';
import { FastLink } from '@/components/FastLink';
import { GoogleButton } from '@/components/GoogleButton';
import { PageShell } from '@/components/PageShell';
import { getLang } from '@/lib/output/lang';
import { getDb, isUpgraded } from '@/lib/input/supabase';
import { safePath } from '@/lib/input/validate';

export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getLang()).t.nav.signUp });

export default async function SignupPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const next = safePath((await searchParams).next);
  const { t } = await getLang();
  const upgraded = await isUpgraded(await getDb());
  return (
    <PageShell eyebrow={t.auth.eyebrow} title={t.auth.keep} narrow>
      <p className="hint">{t.auth.signupText}</p>
      <p className="note agree">
        {t.auth.agree[0]}<FastLink className="text-link" href="/terms">{t.terms}</FastLink>
        {t.auth.agree[1]}<FastLink className="text-link" href="/privacy">{t.privacy}</FastLink>{t.auth.agree[2]}
      </p>
      <GoogleButton next={upgraded && next === '/' ? '/account' : next} />
      <AuthForm action={signUp} button={t.auth.create} password="new-password" next={next} username={upgraded ? '' : undefined} />
      <p className="note">{t.auth.have} <FastLink className="text-link" href={next === '/' ? '/login' : `/login?next=${encodeURIComponent(next)}`}>{t.auth.logIn}</FastLink></p>
    </PageShell>
  );
}
