import 'server-only';
import { cookies } from 'next/headers';
import { THEME_COOKIE, toTheme, type Theme } from '../core/theme-names';

export { THEME_COLOR } from '../core/theme-names';

/** The server writes it into the page, so the page never flashes in the wrong colours. */
export async function getTheme(): Promise<Theme> {
  return toTheme((await cookies()).get(THEME_COOKIE)?.value);
}
