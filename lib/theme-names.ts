export type Theme = 'light' | 'dark';
export const THEME_COOKIE = 'theme';
/** Dark unless the visitor chose light. Anything strange in the cookie also means dark. */
export const toTheme = (value: unknown): Theme => (value === 'light' ? 'light' : 'dark');
/** The colour of the browser's own bar on a phone */
export const THEME_COLOR: Record<Theme, string> = { light: '#EFE9DD', dark: '#0E0D0C' };
