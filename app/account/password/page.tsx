import type { Metadata } from 'next';
import { changePassword } from '@/app/auth/actions';
import { AuthForm } from '@/components/AuthForm';
import { PageShell } from '@/components/PageShell';
import { requireUser } from '@/lib/require-user';

export const metadata: Metadata = { title: 'New password' };

export default async function PasswordPage() {
  await requireUser('/account/password');
  return (
    <PageShell eyebrow="Account" title="Choose a new" accent="password." narrow>
      <AuthForm action={changePassword} button="Change password" email={false} password="new-password" />
    </PageShell>
  );
}
