import type { Dict } from '@/lib/output/i18n';
import { Heading } from './Heading';
import { Pour } from './Pour';

const CODE = 'https://github.com/mneddzn1/Batch-Calculator';

/** Landing page, part 3: what is behind BATCH, for people who want to know how it was made. */
export function Built({ t }: { t: Dict }) {
  const l = t.landing;
  return (
    <section className="section sec alt" id="built">
      <Pour />
      <div className="wrap">
        <span className="mono eyebrow">{l.builtEyebrow}</span>
        <Heading parts={l.builtTitle} />
        <ul className="built">
          {l.built.map(([title, text]) => <li key={title}><h3 className="serif">{title}</h3><p>{text}</p></li>)}
        </ul>
        <p className="built-by">{l.madeBy} <a href={CODE} className="text-link" target="_blank" rel="noreferrer">{l.code}</a></p>
      </div>
    </section>
  );
}
