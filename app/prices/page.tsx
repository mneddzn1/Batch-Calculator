import type { Metadata } from 'next';
import { DeleteButton } from '@/components/DeleteButton';
import { PageShell } from '@/components/PageShell';
import { PriceForm } from '@/components/PriceForm';
import { must } from '@/lib/input/api';
import { money, quantity } from '@/lib/output/format';
import { getLang } from '@/lib/output/lang';
import { requireUser } from '@/lib/input/require-user';
import type { Price } from '@/lib/core/types';

export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getLang()).t.nav.prices });

export default async function PricesPage() {
  const { data } = await requireUser('/prices', async (db) => db.from('ingredient_prices')
    .select('id, name, pack_size, pack_unit, pack_price, currency').order('updated_at', { ascending: false }));
  const { t, lang } = await getLang();
  const prices: Price[] = must(data);
  const startCurrency = prices[0]?.currency || 'EGP'; // the one used last
  prices.sort((a, b) => a.name.localeCompare(b.name, lang));
  return (
    <PageShell eyebrow={t.prices.eyebrow} title={t.prices.title}>
      <p className="hint">{t.prices.text}</p>
      <PriceForm startCurrency={startCurrency} />
      {prices.length > 0 && (
        <table className="spaced">
          <thead><tr><th>{t.calc.item}</th><th className="num">{t.prices.pack}</th><th className="num">{t.prices.price}</th><th><span className="sr">{t.actions}</span></th></tr></thead>
          <tbody>
            {prices.map((p) => (
              <tr key={p.id}>
                <td>{p.name}</td>
                <td className="num">{quantity(p.pack_size, p.pack_unit, lang)}</td>
                <td className="num">{money(p.pack_price, p.currency, lang)}</td>
                <td className="num"><DeleteButton path={`/api/prices/${p.id}`} label={p.name} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </PageShell>
  );
}
