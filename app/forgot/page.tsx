import type { Metadata } from 'next';
import { sendReset } from '@/app/auth/actions';
import { AuthForm } from '@/components/AuthForm';
import { PageShell } from '@/components/PageShell';

export const metadata: Metadata = { title: 'Reset password' };

export default function ForgotPage() {
  return (
    <PageShell eyebrow="Account" title="Reset your" accent="password." narrow>
      <p className="hint">Type your email and we will send you a link to choose a new password.</p>
      <AuthForm action={sendReset} button="Send reset link" />
    </PageShell>
  );
}
