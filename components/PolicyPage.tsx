import type { Policy } from '@/lib/output/privacy';
import { PageShell } from './PageShell';

/** Email addresses get their own <bdi>, so they do not mix up the order of the Arabic words around them. */
const withEmails = (text: string) => text.split(/([\w.]+@[\w.]+\w)/).map((part, i) => (i % 2 ? <bdi key={i} dir="ltr">{part}</bdi> : part));

/** The look of the privacy policy and the terms of use. */
export function PolicyPage({ name, policy }: { name: string; policy: Policy }) {
  return (
    <PageShell eyebrow={name} title={policy.title}>
      <div className="policy">
        <p className="eyebrow">{policy.updated}</p>
        <p>{withEmails(policy.intro)}</p>
        {policy.parts.map((part) => (
          <section key={part.title} className="setting">
            <h2 className="serif">{part.title}</h2>
            {part.text.map((text) => <p key={text}>{withEmails(text)}</p>)}
          </section>
        ))}
      </div>
    </PageShell>
  );
}
