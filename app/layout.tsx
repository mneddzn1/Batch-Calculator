import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import '@fontsource/courier-prime/latin-400.css';
import '@fontsource/courier-prime/latin-700.css';
import '@fontsource-variable/newsreader/opsz.css';
import '@fontsource-variable/newsreader/opsz-italic.css';
import '@fontsource/alexandria/latin-400.css';
import '@fontsource/alexandria/latin-600.css';
import '@fontsource/alexandria/arabic-400.css';
import '@fontsource/alexandria/arabic-600.css';
import '@fontsource/el-messiri/arabic-700.css';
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
  const [{ db, user }, { lang, t }] = await Promise.all([getSession(), getLang()]);
  const upgraded = user ? await isUpgraded(db) : false;
  const unread = upgraded
    ? (await db!.from('notifications').select('type').is('read_at', null).limit(100)).data ?? [] : [];
  const messages = unread.filter((n) => n.type === 'share').length;
  return (
    <html lang={lang} dir={lang === 'ar' ? 'rtl' : 'ltr'} data-scroll-behavior="smooth">
      <body>
        <I18nProvider lang={lang}>
          <a href="#main" className="skip">{t.skip}</a>
          <Nav signedIn={Boolean(user)} upgraded={upgraded} unread={{ messages, notifications: unread.length - messages }} />
          {children}
        </I18nProvider>
      </body>
    </html>
  );
}
