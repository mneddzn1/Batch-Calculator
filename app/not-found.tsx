import { FastLink } from '@/components/FastLink';
import { PageShell } from '@/components/PageShell';
import { getLang } from '@/lib/output/lang';

export default async function NotFound() {
  const { t } = await getLang();
  return (
    <PageShell eyebrow="404" title={t.lost.title} narrow>
      <p className="hint">{t.lost.text}</p>
      <div className="actions"><FastLink href="/" className="btn primary">{t.contact.back}</FastLink></div>
    </PageShell>
  );
}
