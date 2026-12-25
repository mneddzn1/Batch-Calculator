'use client';

import { useEffect, useLayoutEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';
import { startLight } from '@/lib/output/motion/light';
import { startMoves } from '@/lib/output/motion/moves';

/** Starts the movement of both themes. Only decoration: without it every page simply stands there, finished. */
export function Motion() {
  const path = usePathname();
  const first = useRef(path);
  const light = useRef<ReturnType<typeof startLight> | null>(null);

  useEffect(() => {
    light.current = startLight();
    const stopMoves = startMoves();
    return () => { stopMoves(); light.current?.stop(); light.current = null; };
  }, []);
  // Before the new page is painted: it switches on quickly, not with the long opening.
  useLayoutEffect(() => {
    if (first.current === path) return;
    first.current = '';
    document.documentElement.dataset.quick = '';
    light.current?.arrive();
  }, [path]);

  return <div className="fx" aria-hidden="true"><i /></div>;
}
