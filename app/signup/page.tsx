import type { Metadata } from 'next';
import Link from 'next/link';
import { signUp } from '@/app/auth/actions';
import { AuthForm } from '@/components/AuthForm';
import { GoogleButton } from '@/components/GoogleButton';
import { PageShell } from '@/components/PageShell';

export const metadata: Metadata = { title: 'Sign up' };

export default function SignupPage() {
  return (
    <PageShell eyebrow="Account" title="Keep your" accent="recipes." narrow>
      <p className="hint">Save recipes, build your own price book and see what every batch earned, on any device.</p>
      <GoogleButton next="/" />
      <AuthForm action={signUp} button="Create account" password="new-password" next="/" />
      <p className="note">Already have an account? <Link className="text-link" href="/login">Log in</Link></p>
    </PageShell>
  );
}
