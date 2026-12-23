/**
 * Moves the keyboard to the next sensible place after something was removed, so
 * people who do not use a mouse are never thrown back to the top of the page.
 */
export function focusFirst(...targets: (Element | null | undefined)[]) {
  const el = targets.find((t): t is HTMLElement => t instanceof HTMLElement && t.getClientRects().length > 0);
  if (!el) return;
  if (!el.matches('a[href], button, input, select, textarea, [tabindex]')) el.tabIndex = -1;
  el.focus({ preventScroll: el.getBoundingClientRect().top > 0 && el.getBoundingClientRect().bottom < window.innerHeight });
}

/** For `ref`: moves the keyboard to something once, when it first appears. */
export const focusOnShow = (el: HTMLElement | null) => { el?.focus(); };
