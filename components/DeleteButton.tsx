'use client';

import { useState, type MouseEvent } from 'react';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/output/client';
import { focusFirst } from '@/lib/output/focus';
import { useI18n } from './I18n';

/** Asks for a second press before deleting, so one wrong tap never loses data. */
export function DeleteButton({ path, label }: { path: string; label: string }) {
  const { t } = useI18n();
  const router = useRouter();
  const [step, setStep] = useState<'idle' | 'sure' | 'busy' | 'failed'>('idle');

  async function press(e: MouseEvent<HTMLButtonElement>) {
    if (step === 'busy') return;
    if (step !== 'sure') return setStep('sure');
    const row = e.currentTarget.closest('li, tr');
    setStep('busy');
    try {
      await api(path, 'DELETE');
      focusFirst((row?.nextElementSibling ?? row?.previousElementSibling)?.querySelector('.del'), document.querySelector('h1'));
      router.refresh();
    }
    catch { setStep('failed'); }
  }
  return (
    <button type="button" className={`icon del${step === 'sure' ? ' danger' : ''}`} aria-disabled={step === 'busy'}
      aria-label={step === 'sure' ? t.del.confirm(label) : t.del.label(label)}
      onClick={press} onBlur={() => step === 'sure' && setStep('idle')}>{t.del[step]}</button>
  );
}
