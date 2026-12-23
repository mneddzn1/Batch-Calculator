'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/client';
import { useI18n } from './I18n';

/** Asks for a second press before deleting, so one wrong tap never loses data. */
export function DeleteButton({ path, label }: { path: string; label: string }) {
  const { t } = useI18n();
  const router = useRouter();
  const [step, setStep] = useState<'idle' | 'sure' | 'busy' | 'failed'>('idle');

  async function press() {
    if (step !== 'sure') return setStep('sure');
    setStep('busy');
    try { await api(path, 'DELETE'); router.refresh(); }
    catch { setStep('failed'); }
  }
  return (
    <button type="button" className={`icon del${step === 'sure' ? ' danger' : ''}`} disabled={step === 'busy'}
      aria-label={step === 'sure' ? t.del.confirm(label) : t.del.label(label)}
      onClick={press} onBlur={() => step === 'sure' && setStep('idle')}>{t.del[step]}</button>
  );
}
