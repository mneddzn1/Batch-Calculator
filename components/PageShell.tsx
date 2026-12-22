import type { ReactNode } from 'react';

export function PageShell({ eyebrow, title, accent, narrow, children }: {
  eyebrow: string; title: string; accent: string; narrow?: boolean; children: ReactNode;
}) {
  return (
    <main className="section page">
      <div className={narrow ? 'wrap narrow' : 'wrap'}>
        <span className="mono eyebrow">{eyebrow}</span>
        <h1 className="serif page-title">{title} <span className="accent-italic">{accent}</span></h1>
        {children}
      </div>
    </main>
  );
}
