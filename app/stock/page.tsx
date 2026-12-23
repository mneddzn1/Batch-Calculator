import type { Metadata } from 'next';
import { DeleteButton } from '@/components/DeleteButton';
import { PageShell } from '@/components/PageShell';
import { StockForm } from '@/components/StockForm';
import { must } from '@/lib/api';
import { quantity } from '@/lib/format';
import { getLang } from '@/lib/lang';
import { requireUser } from '@/lib/require-user';
import type { StockItem } from '@/lib/types';

export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getLang()).t.nav.stock });

export default async function StockPage() {
  const { db, upgraded } = await requireUser('/stock');
  const { t, lang } = await getLang();
  if (!upgraded) return <PageShell eyebrow={t.stock.eyebrow} title={t.stock.title}><p className="hint">{t.notUpgraded}</p></PageShell>;
  const stock: StockItem[] = must(await db.from('stock_items').select('id, name, amount, unit').gt('amount', 0).order('name'));
  return (
    <PageShell eyebrow={t.stock.eyebrow} title={t.stock.title}>
      <p className="hint">{t.stock.text}</p>
      <StockForm />
      {stock.length === 0 ? <p className="hint">{t.stock.empty}</p> : (
        <table className="spaced">
          <thead><tr><th>{t.stock.item}</th><th className="num">{t.stock.have}</th><th><span className="sr">{t.actions}</span></th></tr></thead>
          <tbody>
            {stock.map((s) => (
              <tr key={s.id}>
                <td>{s.name}</td>
                <td className="num">{quantity(s.amount, s.unit, lang)}</td>
                <td className="num"><DeleteButton path={`/api/stock/${s.id}`} label={s.name} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </PageShell>
  );
}
