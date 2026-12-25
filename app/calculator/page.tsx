import type { Metadata } from 'next';
import { Calculator } from '@/components/Calculator';
import { ScrollEffects } from '@/components/ScrollEffects';
import { getLang } from '@/lib/output/lang';
import { getRates } from '@/lib/input/rates';
import { visit } from '@/lib/input/supabase';
import type { StockItem } from '@/lib/core/types';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getLang();
  return { title: t.nav.calculator };
}

export default async function CalculatorPage() {
  const [visitor, rates] = await Promise.all([
    visit(async (db, _, ready): Promise<StockItem[]> => (ready ? (await db.from('stock_items').select('id, name, amount, unit').gt('amount', 0)).data ?? [] : [])),
    getRates(),
  ]);
  return (
    <>
      <main id="main" tabIndex={-1} className="calc"><Calculator signedIn={Boolean(visitor)} rates={rates} stock={visitor?.data ?? []} /></main>
      <ScrollEffects />
    </>
  );
}
