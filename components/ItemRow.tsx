'use client';

import type { Item } from '@/lib/core/types';
import { useI18n } from './I18n';
import { UnitSelect } from './UnitSelect';

type Props = {
  item: Item; index: number; currency: string; open: boolean;
  onToggle: () => void; onChange: (change: Partial<Item>) => void; onRemove: () => void;
};

/** One line on a computer. On a phone it folds into a short summary you tap to edit. */
export function ItemRow({ item, index, currency, open, onToggle, onChange, onRemove }: Props) {
  const { t, fmt, money } = useI18n();
  const c = t.calc;
  const label = item.name.trim() || c.itemN(index + 1);
  const number = (v: string) => (v !== '' && Number.isFinite(Number(v)) ? fmt(Number(v), 6) : v);
  const price = item.packSize && item.packPrice && Number.isFinite(Number(item.packPrice))
    ? c.packFor(`${number(item.packSize)} ${t.units[item.packUnit]}`, money(Number(item.packPrice), currency)) : c.noPrice;

  const input = (key: 'amount' | 'packSize' | 'packPrice', text: string, placeholder: string) => (
    <div>
      <label htmlFor={`${key}-${index}`}>{text}</label>
      <input id={`${key}-${index}`} type="number" min="0" step="any" inputMode="decimal" placeholder={placeholder}
        aria-label={`${text}: ${label}`} value={item[key]} onChange={(e) => onChange({ [key]: e.target.value })} />
    </div>
  );

  return (
    <div className={`ing${open ? ' open' : ''}${item.estimated ? ' est' : ''}`}>
      <button type="button" className="ing-summary" aria-expanded={open} onClick={onToggle}>
        <span><b>{label}</b><small>{item.amount ? `${number(item.amount)} ${t.units[item.unit]} · ${price}` : c.tapAmount}</small>
          {item.estimated && <small className="est-tag">{c.estimated}</small>}</span>
        <span className="plus" aria-hidden="true" />
      </button>
      {/* Two boxes, so the row can unfold smoothly on a phone. On a computer they do nothing. */}
      <div className="ing-body"><div className="ing-fields">
        <div className="name-cell">
          <label htmlFor={`name-${index}`}>{c.item}</label>
          <input id={`name-${index}`} className="name" aria-label={c.itemN(index + 1)} placeholder={c.itemEg}
            maxLength={80} value={item.name} onChange={(e) => onChange({ name: e.target.value })} />
        </div>
        {input('amount', c.perBottle, c.amount)}
        <div><label htmlFor={`unit-${index}`}>{c.unit}</label>
          <UnitSelect id={`unit-${index}`} label={`${c.unit}: ${label}`} value={item.unit} onChange={(unit) => onChange({ unit })} /></div>
        {input('packSize', c.packSize, c.optional)}
        <div><label htmlFor={`packUnit-${index}`}>{c.packUnit}</label>
          <UnitSelect id={`packUnit-${index}`} label={`${c.packUnit}: ${label}`} value={item.packUnit} onChange={(packUnit) => onChange({ packUnit })} /></div>
        {input('packPrice', c.packPrice, c.optional)}
        <div className="remove-cell">
          <button type="button" className="icon" aria-label={c.remove(label)} onClick={onRemove}>✕</button>
        </div>
      </div></div>
      {item.estimated && <span className="est-note">{c.estimated}</span>}
    </div>
  );
}
