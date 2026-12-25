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
import './shell.css';
import './landing.css';
import './dark.css';
import './motion.css';
import { I18nProvider } from '@/components/I18n';
import { Motion } from '@/components/Motion';
import { Nav } from '@/components/Nav';
import { getLang } from '@/lib/output/lang';
import { visit } from '@/lib/input/supabase';
import { getTheme, THEME_COLOR } from '@/lib/input/theme';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getLang();
  return { title: { default: 'BATCH.', template: '%s | BATCH.' }, description: t.meta,
    // What a shared link shows. The picture is app/opengraph-image.jpg.
    openGraph: { type: 'website', siteName: 'BATCH.', title: 'BATCH.', description: t.meta }, twitter: { card: 'summary_large_image' } };
}
export async function generateViewport(): Promise<Viewport> {
  return { themeColor: THEME_COLOR[await getTheme()] };
}

export default async function RootLayout({ children }: { children: ReactNode }) {
  const [visitor, { lang, t }, theme] = await Promise.all([
    visit(async (db, _, ready) => (ready ? (await db.from('notifications').select('type').is('read_at', null).limit(100)).data ?? [] : [])),
    getLang(),
    getTheme(),
  ]);
  const unread = visitor?.data ?? [];
  const messages = unread.filter((n) => n.type === 'share').length;
  return (
    <html lang={lang} dir={lang === 'ar' ? 'rtl' : 'ltr'} data-theme={theme} data-scroll-behavior="smooth">
      <body>
        <I18nProvider lang={lang}>
          <a href="#main" className="skip">{t.skip}</a>
          <Nav signedIn={Boolean(visitor)} upgraded={visitor?.upgraded ?? false} unread={{ messages, notifications: unread.length - messages }} />
          {children}
          <Motion />
        </I18nProvider>
      </body>
    </html>
  );
}
