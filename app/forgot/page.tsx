import type { Metadata } from 'next';
import { sendReset } from '@/app/auth/actions';
import { AuthForm } from '@/components/AuthForm';
import { PageShell } from '@/components/PageShell';
import { getLang } from '@/lib/output/lang';

export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getLang()).t.auth.forgot });

export default async function ForgotPage() {
  const { t } = await getLang();
  return (
    <PageShell eyebrow={t.auth.eyebrow} title={t.auth.reset} narrow>
      <p className="hint">{t.auth.resetText}</p>
      <AuthForm action={sendReset} button={t.auth.sendLink} />
    </PageShell>
  );
}
