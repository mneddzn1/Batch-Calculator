import Link from 'next/link';
import { PageShell } from '@/components/PageShell';
import { getLang } from '@/lib/lang';

export default async function NotFound() {
  const { t } = await getLang();
  return (
    <PageShell eyebrow="404" title={t.lost.title} narrow>
      <p className="hint">{t.lost.text}</p>
      <div className="actions"><Link href="/" className="btn primary">{t.contact.back}</Link></div>
    </PageShell>
  );
}
