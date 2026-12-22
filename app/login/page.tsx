import type { Metadata } from 'next';
import Link from 'next/link';
import { logIn } from '@/app/auth/actions';
import { AuthForm } from '@/components/AuthForm';
import { GoogleButton } from '@/components/GoogleButton';
import { PageShell } from '@/components/PageShell';
import { safePath } from '@/lib/validate';

export const metadata: Metadata = { title: 'Log in' };

export default async function LoginPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  return (
    <PageShell eyebrow="Account" title="Welcome" accent="back." narrow>
      <GoogleButton next={safePath(params.next, '/recipes')} />
      <AuthForm action={logIn} button="Log in" password="current-password" next={safePath(params.next, '/recipes')}
        notice={params.link === 'expired' ? 'That link has expired or was already used. Log in, or ask for a new one.'
          : params.link === 'google' ? 'Google sign-in did not work. Please try again, or use your email.' : undefined} />
      <p className="note"><Link className="text-link" href="/forgot">Forgot your password?</Link></p>
      <p className="note">New here? <Link className="text-link" href="/signup">Create an account</Link></p>
    </PageShell>
  );
}
