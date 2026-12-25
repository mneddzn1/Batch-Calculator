import type { Metadata } from 'next';
import { PageShell } from '@/components/PageShell';
import { getLang } from '@/lib/output/lang';
import { PRIVACY } from '@/lib/output/privacy';

export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getLang()).t.privacy });

/** Email addresses get their own <bdi>, so they do not mix up the order of the Arabic words around them. */
const withEmails = (text: string) => text.split(/([\w.]+@[\w.]+\w)/).map((part, i) => (i % 2 ? <bdi key={i} dir="ltr">{part}</bdi> : part));

export default async function PrivacyPage() {
  const { lang, t } = await getLang();
  const privacy = PRIVACY[lang];
  return (
    <PageShell eyebrow={t.privacy} title={privacy.title}>
      <div className="policy">
        <p className="eyebrow">{privacy.updated}</p>
        <p>{withEmails(privacy.intro)}</p>
        {privacy.parts.map((part) => (
          <section key={part.title} className="setting">
            <h2 className="serif">{part.title}</h2>
            {part.text.map((text) => <p key={text}>{withEmails(text)}</p>)}
          </section>
        ))}
      </div>
    </PageShell>
  );
}
