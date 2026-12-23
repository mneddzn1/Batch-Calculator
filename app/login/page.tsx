import type { Metadata } from 'next';
import { logIn } from '@/app/auth/actions';
import { AuthForm } from '@/components/AuthForm';
import { FastLink } from '@/components/FastLink';
import { GoogleButton } from '@/components/GoogleButton';
import { PageShell } from '@/components/PageShell';
import { getLang } from '@/lib/lang';
import { safePath } from '@/lib/validate';

export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getLang()).t.auth.logIn });

export default async function LoginPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const { t } = await getLang();
  const next = safePath(params.next, '/recipes');
  return (
    <PageShell eyebrow={t.auth.eyebrow} title={t.auth.welcome} narrow>
      <GoogleButton next={next} />
      <AuthForm action={logIn} button={t.auth.logIn} password="current-password" next={next}
        notice={params.link === 'expired' ? t.auth.expired : params.link === 'google' ? t.auth.googleFailed : params.link === 'slow' ? t.auth.tooMany : undefined} />
      <p className="note"><FastLink className="text-link" href="/forgot">{t.auth.forgot}</FastLink></p>
      <p className="note">{t.auth.newHere} <FastLink className="text-link" href="/signup">{t.auth.createOne}</FastLink></p>
    </PageShell>
  );
}
