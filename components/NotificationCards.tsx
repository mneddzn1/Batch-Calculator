'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/output/client';
import { focusOnShow } from '@/lib/output/focus';
import { downloadRecipe } from '@/lib/output/export';
import type { PriceAlert } from '@/lib/core/price-alerts';
import type { Draft } from '@/lib/core/types';
import { BlockButton } from './BlockButtons';
import { useI18n } from './I18n';

/** Tells the server, and the icons in the menu, that everything on this page was seen. */
export function MarkRead({ kind }: { kind: 'messages' | 'notifications' }) {
  useEffect(() => {
    api(`/api/notifications?kind=${kind}`, 'PATCH').then(() => window.dispatchEvent(new CustomEvent('inbox-read', { detail: kind }))).catch(() => {});
  }, [kind]);
  return null;
}

/** Buttons for a recipe a friend shared: keep it in my recipes, or download it as a file. */
export function ShareActions({ shareId, savedId: savedNow, from, canBlock }: { shareId: string; savedId: string | null; from: string; canBlock: boolean }) {
  // Both as they were at first, so what just happened stays on screen after the list reloads.
  const [offerBlock] = useState(canBlock);
  const [savedId] = useState(savedNow);
  const router = useRouter();
  const { t, errorText } = useI18n();
  const [id, setId] = useState(savedId);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError('');
    try { await action(); } catch (e) { setError(errorText(e)); } finally { setBusy(false); }
  }
  return (
    <>
      <div className="actions">
        {id ? <a className="btn primary" ref={savedId ? undefined : focusOnShow} href={`/calculator?recipe=${id}`}>{t.notes.openRecipe}</a> : (
          <button type="button" className="solid" disabled={busy}
            onClick={() => run(async () => { setId((await api<{ id: string }>(`/api/shares/${shareId}`, 'POST')).id); router.refresh(); })}>{t.notes.add}</button>
        )}
        <button type="button" disabled={busy}
          onClick={() => run(async () => downloadRecipe((await api<{ draft: Draft }>(`/api/shares/${shareId}`)).draft))}>{t.notes.download}</button>
        {offerBlock && <BlockButton shareId={shareId} name={from} />}
      </div>
      {id && !savedId && <p className="note" role="status">{t.notes.added}</p>}
      {error && <p className="error" role="alert">{error}</p>}
    </>
  );
}

/** What a price change does to each recipe, and a button to use the new price. */
export function PriceDetails({ id, alert }: { id: string; alert: PriceAlert }) {
  const { t, money, percent, errorText } = useI18n();
  const n = t.notes;
  const router = useRouter();
  const [status, setStatus] = useState<{ text: string; bad?: boolean; done?: boolean }>({ text: '' });
  const [busy, setBusy] = useState(false);
  const unit = t.units[alert.unit] ?? alert.unit;

  async function apply() {
    setBusy(true);
    try {
      const { updated } = await api<{ updated: number }>(`/api/notifications/${id}`, 'POST');
      setStatus({ text: n.applied(updated), done: true });
      router.refresh();
    } catch (e) {
      setStatus({ text: errorText(e), bad: true });
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <small>{n.was(money(alert.from, alert.currency), n.per(money(alert.to, alert.currency), unit))}</small>
      {alert.recipes.length === 0 ? <small>{n.noRecipes}</small> : alert.recipes.map((r) => (
        <small key={r.id}>{r.marginBefore !== null && r.marginAfter !== null
          ? n.marginMove(r.name, percent(r.marginBefore), percent(r.marginAfter))
          : n.costMove(r.name, money(r.costBefore, r.currency), money(r.costAfter, r.currency))}</small>
      ))}
      {alert.recipes.length > 0 && !status.done && (
        <div className="actions"><button type="button" disabled={busy} onClick={apply}>{n.apply}</button></div>
      )}
      {status.text && <p className={status.bad ? 'error' : 'note'} role="status" tabIndex={-1} ref={status.done ? focusOnShow : undefined}>{status.text}</p>}
    </>
  );
}
