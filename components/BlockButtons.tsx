'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/output/client';
import { focusFirst, focusOnShow } from '@/lib/output/focus';
import { useI18n } from './I18n';

/** Stops messages from the person who sent this one. Asks for a second press first. */
export function BlockButton({ shareId, name }: { shareId: string; name: string }) {
  const { t, errorText } = useI18n();
  const b = t.block;
  const router = useRouter();
  const [step, setStep] = useState<'idle' | 'sure' | 'busy' | 'done'>('idle');
  const [error, setError] = useState('');

  async function press() {
    if (step === 'busy') return;
    if (step !== 'sure') return setStep('sure');
    setStep('busy');
    setError('');
    try {
      await api('/api/blocks', 'POST', { shareId });
      setStep('done');
      router.refresh(); // other messages from the same person lose their button too
    } catch (e) {
      setError(errorText(e));
      setStep('idle');
    }
  }
  if (step === 'done') return <p className="note" role="status" tabIndex={-1} ref={focusOnShow}>{b.done(name)}</p>;
  return (
    <>
      <button type="button" className={step === 'sure' ? 'danger' : ''} onClick={press} onBlur={() => step === 'sure' && setStep('idle')}>
        {step === 'sure' ? b.sure(name) : step === 'busy' ? t.del.busy : b.block(name)}
      </button>
      {error && <p className="error" role="alert">{error}</p>}
    </>
  );
}

/** The people I blocked, on the account page. */
export function BlockedList({ people }: { people: { id: string; username: string }[] }) {
  const { t, errorText } = useI18n();
  const router = useRouter();
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');

  async function unblock(id: string, row: Element | null) {
    if (busy) return;
    setBusy(id);
    setError('');
    try {
      await api(`/api/blocks/${id}`, 'DELETE');
      focusFirst((row?.nextElementSibling ?? row?.previousElementSibling)?.querySelector('button'), document.querySelector('h1'));
      router.refresh();
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy('');
    }
  }
  return (
    <>
      <ul className="blocked">
        {people.map(({ id, username }) => (
          <li key={id}>
            <bdi dir="ltr">{username}</bdi>
            <button type="button" className="icon" aria-label={t.block.undoLabel(username)}
              onClick={(e) => unblock(id, e.currentTarget.closest('li'))}>{busy === id ? t.del.busy : t.block.undo}</button>
          </li>
        ))}
      </ul>
      {error && <p className="error" role="alert">{error}</p>}
    </>
  );
}
