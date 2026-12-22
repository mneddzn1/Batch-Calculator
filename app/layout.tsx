import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import '@fontsource/courier-prime/latin-400.css';
import '@fontsource/courier-prime/latin-700.css';
import '@fontsource-variable/newsreader/opsz.css';
import '@fontsource-variable/newsreader/opsz-italic.css';
import './globals.css';
import { getSession } from '@/lib/supabase';
import { Nav } from '@/components/Nav';

export const metadata: Metadata = {
  title: { default: 'BATCH.', template: '%s | BATCH.' },
  description: 'Shopping lists, real cost per bottle, profit and margin for small-batch drink makers.',
};
export const viewport: Viewport = { themeColor: '#EFE9DD' };

export default async function RootLayout({ children }: { children: ReactNode }) {
  const { user } = await getSession();
  return (
    <html lang="en" data-scroll-behavior="smooth">
      <body>
        <Nav signedIn={Boolean(user)} />
        {children}
      </body>
    </html>
  );
}
