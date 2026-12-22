'use client';

import calc from '@/lib/calc.js';
import { fmt } from '@/lib/format';
import type { Item, Unit } from '@/lib/types';

type Props = {
  item: Item; index: number; currency: string; open: boolean;
  onToggle: () => void; onChange: (change: Partial<Item>) => void; onRemove: () => void;
};

/** One line on a computer. On a phone it folds into a short summary you tap to edit. */
export function ItemRow({ item, index, currency, open, onToggle, onChange, onRemove }: Props) {
  const label = item.name.trim() || `Item ${index + 1}`;
  const number = (v: string) => (v !== '' && Number.isFinite(Number(v)) ? fmt(Number(v)) : v);
  const summary = item.amount
    ? `${number(item.amount)} ${item.unit}` + (item.packSize && item.packPrice
      ? ` · ${number(item.packSize)} ${item.packUnit} for ${number(item.packPrice)} ${currency}` : ' · no price yet')
    : 'Tap to add an amount';

  const input = (key: 'amount' | 'packSize' | 'packPrice', text: string, placeholder: string) => (
    <div>
      <label htmlFor={`${key}-${index}`}>{text}</label>
      <input id={`${key}-${index}`} type="number" min="0" step="any" inputMode="decimal" placeholder={placeholder}
        aria-label={`${text}: ${label}`} value={item[key]} onChange={(e) => onChange({ [key]: e.target.value })} />
    </div>
  );
  const select = (key: 'unit' | 'packUnit', text: string) => (
    <div>
      <label htmlFor={`${key}-${index}`}>{text}</label>
      <select id={`${key}-${index}`} aria-label={`${text}: ${label}`} value={item[key]}
        onChange={(e) => onChange({ [key]: e.target.value as Unit })}>
        {calc.UNITS.map((u) => <option key={u}>{u}</option>)}
      </select>
    </div>
  );

  return (
    <div className={`ing${open ? ' open' : ''}`}>
      <button type="button" className="ing-summary" aria-expanded={open} onClick={onToggle}>
        <span><b>{label}</b><small>{summary}</small></span>
        <span aria-hidden="true">{open ? '−' : '+'}</span>
      </button>
      <div className="name-cell">
        <label htmlFor={`name-${index}`}>Item</label>
        <input id={`name-${index}`} className="name" aria-label={`Item ${index + 1} name`} placeholder="e.g. Flavor"
          maxLength={80} value={item.name} onChange={(e) => onChange({ name: e.target.value })} />
      </div>
      {input('amount', 'Per bottle', 'amount')}
      {select('unit', 'Unit')}
      {input('packSize', 'Pack size', 'optional')}
      {select('packUnit', 'Pack unit')}
      {input('packPrice', 'Pack price', 'optional')}
      <div className="remove-cell">
        <button type="button" className="icon" aria-label={`Remove ${label}`} onClick={onRemove}>✕</button>
      </div>
    </div>
  );
}
