import type { Metadata } from 'next';
import Link from 'next/link';
import { saveUsername } from '@/app/auth/actions';
import { AuthForm } from '@/components/AuthForm';
import { BlockedList } from '@/components/BlockButtons';
import { Newsletter } from '@/components/Newsletter';
import { PageShell } from '@/components/PageShell';
import { getLang } from '@/lib/lang';
import { getUsername, requireUser } from '@/lib/require-user';
import { isSubscribed } from '@/lib/supabase';

export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getLang()).t.nav.account });

export default async function AccountPage() {
  const { db, user, upgraded } = await requireUser('/account');
  const { t } = await getLang();
  const [username, subscribed, blocked] = upgraded ? await Promise.all([
    getUsername(db, user.id), isSubscribed(db),
    db.from('user_blocks').select('id, username').order('created_at').then((r) => r.data ?? []),
  ]) : [null, false, []];
  return (
    <PageShell eyebrow={t.auth.eyebrow} title={t.account.title} narrow>
      <p className="hint">{t.account.signedInAs(user.email ?? '')}</p>
      {upgraded && (
        <>
          <p className="hint">{username ? t.account.text : t.account.need}</p>
          <AuthForm action={saveUsername} button={t.account.save} email={false} username={username ?? ''} stay />
        </>
      )}
      {upgraded && user.email && (
        <section className="setting">
          <h2>{t.contact.news}</h2>
          <Newsletter email={user.email} subscribed={subscribed} />
        </section>
      )}
      {blocked.length > 0 && (
        <section className="setting">
          <h2>{t.block.title}</h2>
          <BlockedList people={blocked} />
        </section>
      )}
      <p className="note"><Link className="text-link" href="/account/password">{t.account.password}</Link></p>
    </PageShell>
  );
}
