'use client';

import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/output/client';
import type { Unit } from '@/lib/core/types';
import { useI18n } from './I18n';
import { UnitSelect } from './UnitSelect';

const EMPTY = { name: '', amount: '', unit: 'g' as Unit };

export function StockForm() {
  const { t, errorText } = useI18n();
  const router = useRouter();
  const [item, setItem] = useState(EMPTY);
  const [status, setStatus] = useState<{ text: string; bad?: boolean }>({ text: '' });
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await api('/api/stock', 'POST', item);
      setStatus({ text: t.stock.saved(item.name) });
      setItem(EMPTY);
      router.refresh();
    } catch (err) {
      setStatus({ text: errorText(err), bad: true });
    } finally {
      setBusy(false);
    }
  }
  return (
    <form onSubmit={submit}>
      <div className="row">
        <div className="field wide"><label htmlFor="s-name">{t.stock.item}</label>
          <input id="s-name" required maxLength={80} placeholder={t.prices.eg} value={item.name} onChange={(e) => setItem({ ...item, name: e.target.value })} /></div>
        <div className="field"><label htmlFor="s-amount">{t.stock.amount}</label>
          <input id="s-amount" type="number" min="0" step="any" inputMode="decimal" required value={item.amount} onChange={(e) => setItem({ ...item, amount: e.target.value })} /></div>
        <div className="field"><label htmlFor="s-unit">{t.stock.unit}</label>
          <UnitSelect id="s-unit" value={item.unit} onChange={(unit) => setItem({ ...item, unit })} /></div>
      </div>
      <p className="note">{t.stock.hint}</p>
      <div className="actions"><button type="submit" className="solid" disabled={busy}>{t.stock.save}</button></div>
      <p className={status.bad ? 'error' : 'note'} role="status">{status.text}</p>
    </form>
  );
}
