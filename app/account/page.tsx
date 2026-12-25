import type { Metadata } from 'next';
import { saveUsername } from '@/app/auth/actions';
import { AuthForm } from '@/components/AuthForm';
import { BlockedList } from '@/components/BlockButtons';
import { FastLink } from '@/components/FastLink';
import { Newsletter } from '@/components/Newsletter';
import { PageShell } from '@/components/PageShell';
import { getLang } from '@/lib/output/lang';
import { getUsername, requireUser } from '@/lib/input/require-user';
import { isSubscribed } from '@/lib/input/supabase';

export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getLang()).t.nav.account });

export default async function AccountPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { user, upgraded, data } = await requireUser('/account', async (db, userId, ready): Promise<[string | null, boolean, { id: string; username: string }[]]> => (ready ? Promise.all([
    getUsername(db, userId), isSubscribed(db),
    db.from('user_blocks').select('id, username').order('created_at').then((r) => r.data ?? []),
  ]) : [null, false, []]));
  const { t } = await getLang();
  const problem = (await searchParams).export;
  const [username, subscribed, blocked] = data;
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
      <p className="note"><FastLink className="text-link" href="/account/password">{t.account.password}</FastLink></p>
      {/* A plain link, because FastLink would fetch the file before anyone asks for it. */}
      <p className="note"><a className="text-link" href="/account/export">{t.account.download}</a></p>
      {problem && <p className="error" role="alert">{problem === 'slow' ? t.account.exportWait : t.account.exportFailed}</p>}
      <p className="note"><FastLink className="text-link" href="/account/delete">{t.account.del}</FastLink></p>
    </PageShell>
  );
}
