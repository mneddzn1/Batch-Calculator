'use client';

import { CURRENCIES, currencyName } from '@/lib/core/currency';
import { useI18n } from './I18n';

const COMMON = ['EGP', 'USD', 'EUR', 'GBP', 'SAR', 'AED', 'KWD', 'QAR'];

export function CurrencySelect({ id, value, onChange }: { id: string; value: string; onChange: (code: string) => void }) {
  const { t, lang } = useI18n();
  const option = (c: string) => <option key={c} value={c}>{lang === 'ar' ? `${currencyName(c, lang)} (${c})` : `${c} · ${currencyName(c)}`}</option>;
  return (
    <select id={id} value={value} onChange={(e) => onChange(e.target.value)}>
      {/* Lists from version 1 may hold a currency typed by hand. */}
      {!CURRENCIES.includes(value) && <option value={value}>{value || t.calc.none}</option>}
      <optgroup label={t.calc.common}>{COMMON.map(option)}</optgroup>
      <optgroup label={t.calc.allCurrencies}>{CURRENCIES.filter((c) => !COMMON.includes(c)).map(option)}</optgroup>
    </select>
  );
}
