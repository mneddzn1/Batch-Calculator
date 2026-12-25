'use client';

import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/output/client';
import { useI18n } from './I18n';

/** How many bottles of a batch were really sold. */
export function SoldForm({ id, sold, made }: { id: string; sold: number; made: number }) {
  const { t, errorText } = useI18n();
  const router = useRouter();
  const [value, setValue] = useState(String(sold));
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await api(`/api/batches/${id}`, 'PATCH', { sold: value });
      setValue(String(Number(value || 0)));
      router.refresh();
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }
  return (
    <form className="sold" onSubmit={submit}>
      <label htmlFor={`sold-${id}`}>{t.history.soldLabel(made)}</label>
      <div>
        <input id={`sold-${id}`} type="number" min="0" max={made} step="1" inputMode="numeric" value={value} onChange={(e) => setValue(e.target.value)} />
        <button type="submit" disabled={busy || Number(value || 0) === sold}>{t.history.save}</button>
      </div>
      {error && <p className="error" role="alert">{error}</p>}
    </form>
  );
}
