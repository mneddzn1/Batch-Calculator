'use client';

import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/output/client';
import type { Unit } from '@/lib/core/types';
import { CurrencySelect } from './CurrencySelect';
import { useI18n } from './I18n';
import { UnitSelect } from './UnitSelect';

const EMPTY = { name: '', packSize: '', packUnit: 'kg' as Unit, packPrice: '' };

export function PriceForm({ startCurrency }: { startCurrency: string }) {
  const { t, errorText } = useI18n();
  const router = useRouter();
  const [price, setPrice] = useState(EMPTY);
  const [currency, setCurrency] = useState(startCurrency);
  const [status, setStatus] = useState<{ text: string; bad?: boolean }>({ text: '' });
  const [busy, setBusy] = useState(false);
  const set = (change: Partial<typeof EMPTY>) => setPrice({ ...price, ...change });

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const { alerts } = await api<{ alerts: number }>('/api/prices', 'POST', { prices: [{ ...price, currency }] });
      setStatus({ text: (alerts ? t.prices.savedAlert : t.prices.saved)(price.name) });
      setPrice(EMPTY);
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
        <div className="field wide"><label htmlFor="p-name">{t.calc.item}</label>
          <input id="p-name" required maxLength={80} placeholder={t.prices.eg} value={price.name} onChange={(e) => set({ name: e.target.value })} /></div>
        <div className="field"><label htmlFor="p-size">{t.calc.packSize}</label>
          <input id="p-size" type="number" min="0" step="any" inputMode="decimal" required value={price.packSize} onChange={(e) => set({ packSize: e.target.value })} /></div>
        <div className="field"><label htmlFor="p-unit">{t.calc.packUnit}</label>
          <UnitSelect id="p-unit" value={price.packUnit} onChange={(packUnit) => set({ packUnit })} /></div>
        <div className="field"><label htmlFor="p-price">{t.calc.packPrice}</label>
          <input id="p-price" type="number" min="0" step="any" inputMode="decimal" required value={price.packPrice} onChange={(e) => set({ packPrice: e.target.value })} /></div>
        <div className="field currency"><label htmlFor="p-currency">{t.calc.currency}</label>
          <CurrencySelect id="p-currency" value={currency} onChange={setCurrency} /></div>
      </div>
      <div className="actions"><button type="submit" className="solid" disabled={busy}>{t.prices.save}</button></div>
      <p className={status.bad ? 'error' : 'note'} role="status">{status.text}</p>
    </form>
  );
}
