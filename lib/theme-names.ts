export type Theme = 'light' | 'dark';
export const THEME_COOKIE = 'theme';
/** Light unless the visitor chose dark. Anything strange in the cookie also means light. */
export const toTheme = (value: unknown): Theme => (value === 'dark' ? 'dark' : 'light');
/** The colour of the browser's own bar on a phone */
export const THEME_COLOR: Record<Theme, string> = { light: '#EFE9DD', dark: '#0E0D0C' };
