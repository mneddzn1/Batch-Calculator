'use client';

import { useEffect, useState, type ComponentProps } from 'react';
import Link, { useLinkStatus } from 'next/link';
import { useFormStatus } from 'react-dom';

/** Shows the thin yellow line under the menu bar while the next page is on its way, see "Loading line" in globals.css. */
function useLine(pending: boolean) {
  useEffect(() => {
    if (!pending) return;
    const root = document.documentElement;
    root.setAttribute('data-going', '');
    return () => root.removeAttribute('data-going');
  }, [pending]);
}
function Going() { useLine(useLinkStatus().pending); return null; }
/** The same line for a form, such as "Log out". Goes inside the form. */
export function FormGoing() { useLine(useFormStatus().pending); return null; }

type Props = ComponentProps<typeof Link> & { early?: boolean };

/**
 * A link that starts loading its page when the mouse, a finger or the keyboard reaches it,
 * so the page is usually ready by the time of the click. `early` starts it even before that.
 * `prefetch={false}` never loads early: opening messages marks them as read. A loaded page is kept for two minutes
 * (next.config.ts), so anything that saves data must call router.refresh() afterwards.
 */
export function FastLink({ children, early = false, prefetch, ...props }: Props) {
  const [wanted, setWanted] = useState(false);
  const want = () => setWanted(true);
  return (
    <Link prefetch={prefetch ?? (wanted || early)} onMouseEnter={want} onTouchStart={want} onFocus={want} {...props}>
      {children}<Going />
    </Link>
  );
}
