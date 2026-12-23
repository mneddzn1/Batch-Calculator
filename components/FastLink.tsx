'use client';

import { useEffect, useState, type ComponentProps } from 'react';
import Link, { useLinkStatus } from 'next/link';

/** Shows the thin yellow line under the menu bar while the next page is on its way, see "Loading line" in globals.css. */
function Going() {
  const { pending } = useLinkStatus();
  useEffect(() => {
    if (!pending) return;
    const root = document.documentElement;
    root.setAttribute('data-going', '');
    return () => root.removeAttribute('data-going');
  }, [pending]);
  return null;
}

/**
 * A link that starts loading its page when the mouse, a finger or the keyboard reaches it,
 * so the page is usually ready by the time of the click. A loaded page is kept for 30 seconds
 * (next.config.ts), so anything that saves data must call router.refresh() afterwards.
 */
export function FastLink({ children, ...props }: ComponentProps<typeof Link>) {
  const [wanted, setWanted] = useState(false);
  const want = () => setWanted(true);
  return (
    <Link prefetch={wanted} onMouseEnter={want} onTouchStart={want} onFocus={want} {...props}>
      {children}<Going />
    </Link>
  );
}
