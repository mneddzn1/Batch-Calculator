import type { Metadata } from 'next';
import { DeleteButton } from '@/components/DeleteButton';
import { PageShell } from '@/components/PageShell';
import { PriceForm } from '@/components/PriceForm';
import { must } from '@/lib/api';
import { fmt, money } from '@/lib/format';
import { requireUser } from '@/lib/require-user';
import type { Price } from '@/lib/types';

export const metadata: Metadata = { title: 'Prices' };

export default async function PricesPage() {
  const { db } = await requireUser('/prices');
  const prices: Price[] = must(await db.from('ingredient_prices')
    .select('id, name, pack_size, pack_unit, pack_price, currency').order('updated_at', { ascending: false }));
  const startCurrency = prices[0]?.currency || 'EGP'; // the one used last
  prices.sort((a, b) => a.name.localeCompare(b.name));
  return (
    <PageShell eyebrow="Your price book" title="Know what the" accent="shop charges.">
      <p className="hint">Save each item once, then press &quot;Fill from my prices&quot; in the calculator. To change a price, save the same item again.</p>
      <PriceForm startCurrency={startCurrency} />
      {prices.length > 0 && (
        <table className="spaced">
          <thead><tr><th>Item</th><th className="num">Pack</th><th className="num">Price</th><th /></tr></thead>
          <tbody>
            {prices.map((p) => (
              <tr key={p.id}>
                <td>{p.name}</td>
                <td className="num">{fmt(p.pack_size)} {p.pack_unit}</td>
                <td className="num">{money(p.pack_price, p.currency)}</td>
                <td className="num"><DeleteButton path={`/api/prices/${p.id}`} label={p.name} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </PageShell>
  );
}
