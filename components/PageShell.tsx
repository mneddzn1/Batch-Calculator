import type { ReactNode } from 'react';
import { Heading } from './Heading';

export function PageShell({ eyebrow, title, narrow, children }: {
  eyebrow: string; title: string[]; narrow?: boolean; children: ReactNode;
}) {
  return (
    <main className="section page" id="main" tabIndex={-1}>
      <div className={narrow ? 'wrap narrow' : 'wrap'}>
        <span className="mono eyebrow">{eyebrow}</span>
        <Heading as="h1" parts={title} className="page-title" />
        {children}
      </div>
    </main>
  );
}
