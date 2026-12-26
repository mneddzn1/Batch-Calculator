import type { Metadata } from 'next';
import { PolicyPage } from '@/components/PolicyPage';
import { getLang } from '@/lib/output/lang';
import { TERMS } from '@/lib/output/terms';

export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getLang()).t.terms });

export default async function TermsPage() {
  const { lang, t } = await getLang();
  return <PolicyPage name={t.terms} policy={TERMS[lang]} />;
}
