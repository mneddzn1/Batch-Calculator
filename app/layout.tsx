import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import '@fontsource/courier-prime/latin-400.css';
import '@fontsource/courier-prime/latin-700.css';
import '@fontsource-variable/newsreader/opsz.css';
import '@fontsource-variable/newsreader/opsz-italic.css';
import '@fontsource/ibm-plex-sans-arabic/latin-400.css';
import '@fontsource/ibm-plex-sans-arabic/latin-600.css';
import '@fontsource/ibm-plex-sans-arabic/arabic-400.css';
import '@fontsource/ibm-plex-sans-arabic/arabic-600.css';
import '@fontsource-variable/noto-naskh-arabic/index.css';
import './globals.css';
import { I18nProvider } from '@/components/I18n';
import { Nav } from '@/components/Nav';
import { getLang } from '@/lib/lang';
import { getSession, isUpgraded } from '@/lib/supabase';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getLang();
  return { title: { default: 'BATCH.', template: '%s | BATCH.' }, description: t.meta };
}
export const viewport: Viewport = { themeColor: '#EFE9DD' };

export default async function RootLayout({ children }: { children: ReactNode }) {
  const [{ db, user }, { lang }] = await Promise.all([getSession(), getLang()]);
  const upgraded = user ? await isUpgraded(db) : false;
  const unread = upgraded
    ? (await db!.from('notifications').select('id').is('read_at', null).limit(10)).data?.length ?? 0 : 0;
  return (
    <html lang={lang} dir={lang === 'ar' ? 'rtl' : 'ltr'} data-scroll-behavior="smooth">
      <body>
        <I18nProvider lang={lang}>
          <Nav signedIn={Boolean(user)} upgraded={upgraded} unread={unread} />
          {children}
        </I18nProvider>
      </body>
    </html>
  );
}
