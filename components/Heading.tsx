import type { ReactNode } from 'react';

/** A title where the second part is in the accent style. */
export function Heading({ as: Tag = 'h2', parts, className = '' }: { as?: 'h1' | 'h2'; parts: string[]; className?: string }) {
  const [a, b, c]: ReactNode[] = parts;
  return <Tag className={`serif ${className}`.trim()}>{a}<span className="accent-italic">{b}</span>{c}</Tag>;
}
