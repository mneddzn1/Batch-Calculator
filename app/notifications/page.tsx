import type { Metadata } from 'next';
import { Inbox } from '@/components/Inbox';
import { getLang } from '@/lib/output/lang';

export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getLang()).t.nav.notifications });

export default function NotificationsPage() {
  return <Inbox kind="notifications" />;
}
