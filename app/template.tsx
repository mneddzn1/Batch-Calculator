import type { ReactNode } from 'react';

/** A new page gets a new box, so its opening can play and the old page can dim. See motion.css. */
export default function Template({ children }: { children: ReactNode }) {
  return <div className="stage">{children}</div>;
}
