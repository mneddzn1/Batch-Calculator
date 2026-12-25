export type Lang = 'en' | 'ar';
export const LANG_COOKIE = 'lang';
/** English unless the visitor chose Arabic. Anything strange in the cookie also means English. */
export const toLang = (v: unknown): Lang => (v === 'ar' ? 'ar' : 'en');
