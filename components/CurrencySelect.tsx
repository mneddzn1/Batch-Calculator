'use client';

import { CURRENCIES, currencyName } from '@/lib/currency';

const COMMON = ['EGP', 'USD', 'EUR', 'GBP', 'SAR', 'AED', 'KWD', 'QAR'];

export function CurrencySelect({ id, value, onChange }: { id: string; value: string; onChange: (code: string) => void }) {
  const option = (c: string) => <option key={c} value={c}>{c} · {currencyName(c)}</option>;
  return (
    <select id={id} value={value} onChange={(e) => onChange(e.target.value)}>
      {/* Lists from version 1 may hold a currency typed by hand. */}
      {!CURRENCIES.includes(value) && <option value={value}>{value || 'None'}</option>}
      <optgroup label="Common">{COMMON.map(option)}</optgroup>
      <optgroup label="All currencies">{CURRENCIES.filter((c) => !COMMON.includes(c)).map(option)}</optgroup>
    </select>
  );
}
