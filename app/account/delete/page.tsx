import type { Metadata } from 'next';
import { DeleteAccount } from '@/components/DeleteAccount';
import { FastLink } from '@/components/FastLink';
import { PageShell } from '@/components/PageShell';
import { getLang } from '@/lib/output/lang';
import { requireUser } from '@/lib/input/require-user';

export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getLang()).t.account.del });

export default async function DeletePage() {
  const { user } = await requireUser('/account/delete', async () => null);
  const { t } = await getLang();
  const password = Boolean(user.app_metadata.providers?.includes('email'));
  return (
    <PageShell eyebrow={t.auth.eyebrow} title={t.account.delTitle} narrow>
      <p className="hint">{t.account.delGone}</p>
      <p className="hint">{t.account.delStays}</p>
      <p className="hint">{t.account.delForever} <a className="text-link" href="/account/export">{t.account.download}</a></p>
      <section className="setting">
        <p className="hint">{t.account.signedInAs(user.email ?? '')}</p>
        <DeleteAccount password={password} />
        {password && <p className="note"><FastLink className="text-link" href="/forgot">{t.auth.forgot}</FastLink></p>}
      </section>
    </PageShell>
  );
}
