import type { Metadata } from 'next';
import Link from 'next/link';
import { saveUsername } from '@/app/auth/actions';
import { AuthForm } from '@/components/AuthForm';
import { PageShell } from '@/components/PageShell';
import { getLang } from '@/lib/lang';
import { getUsername, requireUser } from '@/lib/require-user';

export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getLang()).t.nav.account });

export default async function AccountPage() {
  const { db, user, upgraded } = await requireUser('/account');
  const { t } = await getLang();
  const username = upgraded ? await getUsername(db, user.id) : null;
  return (
    <PageShell eyebrow={t.auth.eyebrow} title={t.account.title} narrow>
      <p className="hint">{t.account.signedInAs(user.email ?? '')}</p>
      {upgraded && (
        <>
          <p className="hint">{username ? t.account.text : t.account.need}</p>
          <AuthForm action={saveUsername} button={t.account.save} email={false} username={username ?? ''} stay />
        </>
      )}
      <p className="note"><Link className="text-link" href="/account/password">{t.account.password}</Link></p>
    </PageShell>
  );
}
