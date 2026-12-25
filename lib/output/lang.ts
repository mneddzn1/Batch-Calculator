import 'server-only';
import { cookies } from 'next/headers';
import { dictionaries, LANG_COOKIE, toLang } from './i18n';

/** The visitor's language and its texts, for pages made on the server. */
export async function getLang() {
  const lang = toLang((await cookies()).get(LANG_COOKIE)?.value);
  return { lang, t: dictionaries[lang] };
}
