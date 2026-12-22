'use client';

import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import calc from '@/lib/calc.js';
import { api } from '@/lib/client';

const EMPTY = { name: '', packSize: '', packUnit: 'kg', packPrice: '' };

export function PriceForm() {
  const router = useRouter();
  const [price, setPrice] = useState(EMPTY);
  const [currency, setCurrency] = useState('EGP');
  const [status, setStatus] = useState<{ text: string; bad?: boolean }>({ text: '' });
  const [busy, setBusy] = useState(false);
  const set = (change: Partial<typeof EMPTY>) => setPrice({ ...price, ...change });

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await api('/api/prices', 'POST', { prices: [{ ...price, currency }] });
      setStatus({ text: `Saved ${price.name}.` });
      setPrice(EMPTY);
      router.refresh();
    } catch (err) {
      setStatus({ text: (err as Error).message, bad: true });
    } finally {
      setBusy(false);
    }
  }
  return (
    <form onSubmit={submit}>
      <div className="row">
        <div className="field wide"><label htmlFor="p-name">Item</label>
          <input id="p-name" required maxLength={80} placeholder="e.g. Sugar" value={price.name} onChange={(e) => set({ name: e.target.value })} /></div>
        <div className="field"><label htmlFor="p-size">Pack size</label>
          <input id="p-size" type="number" min="0" step="any" inputMode="decimal" required value={price.packSize} onChange={(e) => set({ packSize: e.target.value })} /></div>
        <div className="field"><label htmlFor="p-unit">Pack unit</label>
          <select id="p-unit" value={price.packUnit} onChange={(e) => set({ packUnit: e.target.value })}>
            {calc.UNITS.map((u) => <option key={u}>{u}</option>)}
          </select></div>
        <div className="field"><label htmlFor="p-price">Pack price</label>
          <input id="p-price" type="number" min="0" step="any" inputMode="decimal" required value={price.packPrice} onChange={(e) => set({ packPrice: e.target.value })} /></div>
        <div className="field"><label htmlFor="p-currency">Currency</label>
          <input id="p-currency" maxLength={6} value={currency} onChange={(e) => setCurrency(e.target.value)} /></div>
      </div>
      <div className="actions"><button type="submit" className="solid" disabled={busy}>Save price</button></div>
      <p className={status.bad ? 'error' : 'note'} role="status">{status.text}</p>
    </form>
  );
}
