import type { Metadata } from 'next';
import { PolicyPage } from '@/components/PolicyPage';
import { getLang } from '@/lib/output/lang';
import { PRIVACY } from '@/lib/output/privacy';

export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getLang()).t.privacy });

export default async function PrivacyPage() {
  const { lang, t } = await getLang();
  return <PolicyPage name={t.privacy} policy={PRIVACY[lang]} />;
}
