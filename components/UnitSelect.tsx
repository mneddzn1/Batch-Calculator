'use client';

import calc from '@/lib/core/calc.js';
import type { Unit } from '@/lib/core/types';
import { useI18n } from './I18n';

export function UnitSelect({ id, value, onChange, label }: { id: string; value: Unit; onChange: (u: Unit) => void; label?: string }) {
  const { t } = useI18n();
  return (
    <select id={id} aria-label={label} value={value} onChange={(e) => onChange(e.target.value as Unit)}>
      {calc.UNITS.map((u) => <option key={u} value={u}>{t.units[u]}</option>)}
    </select>
  );
}
