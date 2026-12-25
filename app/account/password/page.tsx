import type { Metadata } from 'next';
import { changePassword } from '@/app/auth/actions';
import { AuthForm } from '@/components/AuthForm';
import { PageShell } from '@/components/PageShell';
import { getLang } from '@/lib/output/lang';
import { requireUser } from '@/lib/input/require-user';

export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getLang()).t.auth.change });

export default async function PasswordPage() {
  await requireUser('/account/password', async () => null);
  const { t } = await getLang();
  return (
    <PageShell eyebrow={t.auth.eyebrow} title={t.auth.choose} narrow>
      <AuthForm action={changePassword} button={t.auth.change} email={false} password="new-password" />
    </PageShell>
  );
}
