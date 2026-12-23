import type { CSSProperties } from 'react';

/** A value whose digits roll up into place as you scroll to it. Letters stay whole, because Arabic letters connect. */
export function Roll({ value }: { value: string }) {
  let n = 0;
  return (
    <b className="roll" style={{ '--len': value.replace(/[\u2066\u2069]/g, '').length } as CSSProperties}>
      {value.split(/([\u2066]?[\d.,%-]*\d[\d.,%]*[\u2069]?)/).map((part, i) => (/\d/.test(part)
        ? <span key={i} dir="ltr" className="run">{[...part.replace(/[\u2066\u2069]/g, '')].map((d, j) => <i key={j} style={{ '--n': n++ } as CSSProperties}><i>{d}</i></i>)}</span>
        : part))}
    </b>
  );
}
