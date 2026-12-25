'use client';

import { useState, type FormEvent } from 'react';
import { api, ApiError } from '@/lib/output/client';
import { FastLink } from './FastLink';
import { useI18n } from './I18n';

/** Sends a copy of a recipe to a friend, by username. */
export function ShareButton({ recipeId, name, hasUsername }: { recipeId: string; name: string; hasUsername: boolean }) {
  const { t, errorText } = useI18n();
  const r = t.recipes;
  const [open, setOpen] = useState(false);
  const [username, setUsername] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<{ text: string; bad?: boolean; choose?: boolean }>({ text: '' });

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const sent = await api<{ username: string }>('/api/shares', 'POST', { recipeId, username, note });
      setStatus({ text: r.sent(sent.username) });
      setOpen(false);
      setUsername('');
      setNote('');
    } catch (err) {
      setStatus({ text: errorText(err), bad: true, choose: err instanceof ApiError && err.code === 'needUsername' });
    } finally {
      setBusy(false);
    }
  }
  if (!open) {
    return (
      <div className="share">
        <button type="button" className="icon" aria-label={`${r.share}: ${name}`}
          onClick={() => { setOpen(hasUsername); setStatus(hasUsername ? { text: '' } : { text: t.account.need, choose: true }); }}>{r.share}</button>
        {status.text && <p className="note" role="status">{status.text} {status.choose && <FastLink href="/account" className="text-link">{t.account.choose}</FastLink>}</p>}
      </div>
    );
  }
  return (
    <form className="share open" onSubmit={submit}>
      <label htmlFor={`share-${recipeId}`}>{r.shareWith}</label>
      <input id={`share-${recipeId}`} dir="ltr" autoFocus required autoCapitalize="none" spellCheck={false} autoComplete="off" maxLength={21} value={username} onChange={(e) => setUsername(e.target.value)} />
      <label htmlFor={`note-${recipeId}`}>{r.note}</label>
      <textarea id={`note-${recipeId}`} dir="auto" rows={2} maxLength={280} placeholder={r.noteEg} value={note} onChange={(e) => setNote(e.target.value)} />
      <div>
        <button type="submit" className="solid" disabled={busy}>{r.send}</button>
        <button type="button" onClick={() => setOpen(false)}>{r.cancel}</button>
      </div>
      {status.bad && <p className="error" role="alert">{status.text}</p>}
    </form>
  );
}
