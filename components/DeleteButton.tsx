'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/client';

/** Asks for a second press before deleting, so one wrong tap never loses data. */
export function DeleteButton({ path, label }: { path: string; label: string }) {
  const router = useRouter();
  const [step, setStep] = useState<'idle' | 'sure' | 'busy' | 'failed'>('idle');

  async function press() {
    if (step !== 'sure') return setStep('sure');
    setStep('busy');
    try { await api(path, 'DELETE'); router.refresh(); }
    catch { setStep('failed'); }
  }
  const text = { idle: 'Delete', sure: 'Sure?', busy: '...', failed: 'Try again' }[step];
  return (
    <button type="button" className={`icon${step === 'sure' ? ' danger' : ''}`} disabled={step === 'busy'}
      aria-label={step === 'sure' ? `Confirm: delete ${label}` : `Delete ${label}`}
      onClick={press} onBlur={() => step === 'sure' && setStep('idle')}>{text}</button>
  );
}
