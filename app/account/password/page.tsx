import type { Metadata } from 'next';
import { changePassword } from '@/app/auth/actions';
import { AuthForm } from '@/components/AuthForm';
import { PageShell } from '@/components/PageShell';
import { FastLink } from '@/components/FastLink';
import { proofNeeded } from '@/lib/input/check-password';
import { getLang } from '@/lib/output/lang';
import { requireUser } from '@/lib/input/require-user';

export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getLang()).t.auth.change });

export default async function PasswordPage() {
  const { db, user } = await requireUser('/account/password', async () => null);
  const proof = await proofNeeded(db, user);
  const { t } = await getLang();
  return (
    <PageShell eyebrow={t.auth.eyebrow} title={t.auth.choose} narrow>
      {proof === 'link' ? (
        <>
          <p className="hint">{t.auth.googleLink}</p>
          <p className="note"><FastLink className="text-link" href="/forgot">{t.auth.sendLink}</FastLink></p>
        </>
      ) : <AuthForm action={changePassword} button={t.auth.change} email={false} password="new-password" current={proof === 'password'} />}
    </PageShell>
  );
}
