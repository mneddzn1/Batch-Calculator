'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import calc from '@/lib/calc.js';
import { api } from '@/lib/client';
import { canConvert, convertDraft, convertPrice, type Rates } from '@/lib/currency';
import { firstDemo, randomDemo } from '@/lib/demo';
import { fmt, money } from '@/lib/format';
import type { Draft, Item, Price } from '@/lib/types';
import { CurrencySelect } from './CurrencySelect';
import { ItemRow } from './ItemRow';

// Same key as the first version of BATCH, so lists people already saved still load.
const STORAGE_KEY = 'batch-calculator-v2';

const blankItem = (name = '', unit: Item['unit'] = 'g', amount = ''): Item =>
  ({ name, amount, unit, packSize: '', packUnit: unit === 'mg' ? 'g' : unit, packPrice: '' });

const blankDraft = (currency: string): Draft => ({
  recipeId: null, name: '', bottles: '100', bottleMl: '500', overage: '5', currency, sellingPrice: '',
  ingredients: [
    blankItem('Main ingredient'), blankItem('Sweetener'), blankItem('Flavor', 'ml'),
    blankItem('Bottle', 'pcs', '1'), blankItem('Lid', 'pcs', '1'), blankItem('Label', 'pcs', '1'),
  ],
});

/** Reads the list saved in this browser. Fills in fields the first version did not have. */
function readSaved(): Draft | null {
  try {
    const s = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null');
    if (!s || !Array.isArray(s.ingredients)) return null;
    const text = (v: unknown, fallback = '') => (v === undefined || v === null ? fallback : String(v));
    return {
      recipeId: typeof s.recipeId === 'string' ? s.recipeId : null,
      name: text(s.name), bottles: text(s.bottles, '100'), bottleMl: text(s.bottleMl, '500'),
      overage: text(s.overage, '5'), currency: text(s.currency), sellingPrice: text(s.sellingPrice),
      ingredients: s.ingredients.map((i: Partial<Item>) => ({
        name: text(i.name), amount: text(i.amount), unit: i.unit ?? 'g',
        packSize: text(i.packSize), packUnit: i.packUnit ?? i.unit ?? 'g', packPrice: text(i.packPrice),
      })),
    };
  } catch {
    return null;
  }
}

function writeSaved(draft: Draft) {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(draft)); } catch { /* private mode: works, just not saved */ }
}

export function Calculator({ signedIn, rates }: { signedIn: boolean; rates: Rates }) {
  const [draft, setDraft] = useState<Draft>(firstDemo);
  const [isDemo, setIsDemo] = useState(true);
  const [undo, setUndo] = useState<{ draft: Draft; isDemo: boolean } | null>(null);
  // The prices before any currency change. Every change starts from these, so
  // switching EGP > USD > EGP brings back exactly the same numbers.
  const [original, setOriginal] = useState<Draft | null>(null);
  const [open, setOpen] = useState<number | null>(null);
  const [note, setNote] = useState('');
  const [status, setStatus] = useState<{ text: string; bad?: boolean }>({ text: '' });
  const [busy, setBusy] = useState(false);
  const itemsRef = useRef<HTMLDivElement>(null);

  // On load: open the recipe in the link if there is one, else the list saved in this browser.
  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get('recipe');
    const saved = readSaved();
    if (saved) { setDraft(saved); setIsDemo(false); }
    if (!id) return;
    let active = true;
    api<{ draft: Draft }>(`/api/recipes/${encodeURIComponent(id)}`).then(({ draft: loaded }) => {
      if (!active) return;
      setDraft(loaded);
      setIsDemo(false);
      setNote(`Opened "${loaded.name}".`);
      if (saved && saved.recipeId !== loaded.recipeId) setUndo({ draft: saved, isDemo: false });
      writeSaved(loaded);
      window.history.replaceState(null, '', '/#inputs');
      document.getElementById('inputs')?.scrollIntoView();
    }).catch((e: Error) => active && setStatus({ text: e.message, bad: true }));
    return () => { active = false; };
  }, []);

  function edit(change: Partial<Draft>) {
    const next = { ...draft, ...change };
    setDraft(next);
    setIsDemo(false);
    setUndo(null);
    if ('sellingPrice' in change || 'ingredients' in change) setOriginal(null);
    setNote('');
    setStatus({ text: '' });
    writeSaved(next);
  }
  const editItem = (index: number, change: Partial<Item>) =>
    edit({ ingredients: draft.ingredients.map((it, i) => (i === index ? { ...it, ...change } : it)) });

  /** Swaps the whole list, and remembers the old one so nothing typed is lost by accident. */
  function replace(next: Draft, demo: boolean, message: string) {
    setUndo({ draft, isDemo });
    setOriginal(null);
    setDraft(next);
    setIsDemo(demo);
    setOpen(null);
    setNote(message);
    setStatus({ text: '' });
    writeSaved(next);
  }
  function useDemo() {
    const demo = randomDemo(draft.name);
    // Demo prices are written in EGP. Show them in the currency already chosen.
    const currency = draft.currency.trim();
    const next = canConvert(demo.currency, currency, rates) ? convertDraft(demo, currency, rates) : demo;
    replace(next, true, `Demo loaded: ${next.name}, ${next.bottles} bottles.`);
  }
  function changeCurrency(to: string) {
    const from = draft.currency.trim();
    if (to === from) return;
    const base = original ?? draft;
    const hasPrices = Boolean(draft.sellingPrice || draft.ingredients.some((i) => i.packPrice));
    const converts = hasPrices && canConvert(base.currency.trim(), to, rates);
    const source = { ...draft, currency: base.currency, sellingPrice: base.sellingPrice, ingredients: base.ingredients };
    const next = converts ? convertDraft(source, to, rates) : { ...draft, currency: to };
    setUndo(converts ? { draft, isDemo } : null);
    setOriginal(converts ? base : null);
    setDraft(next);
    setStatus({ text: '' });
    setNote(converts ? `Prices changed from ${from} to ${to} (rates from ${rates.date}).` : '');
    writeSaved(next);
  }
  function undoReplace() {
    if (!undo) return;
    setOriginal(null);
    setDraft(undo.draft);
    setIsDemo(undo.isDemo);
    writeSaved(undo.draft);
    setUndo(null);
    setNote('Undone.');
  }
  function addItem() {
    const index = draft.ingredients.length;
    edit({ ingredients: [...draft.ingredients, blankItem()] });
    setOpen(index);
    requestAnimationFrame(() => itemsRef.current?.querySelectorAll<HTMLInputElement>('.name')[index]?.focus());
  }

  const { result, profit, error } = useMemo(() => {
    try {
      const r = calc.calculateBatch({
        bottles: Number(draft.bottles), bottleMl: draft.bottleMl,
        overagePct: Number(draft.overage || 0), ingredients: draft.ingredients,
      });
      const priced = r.rows.length > r.unpricedCount;
      return { result: r, error: '', profit: priced ? calc.calculateProfit({ ...r, costPerBottle: r.costPerBottleExact, sellingPrice: draft.sellingPrice }) : null };
    } catch (e) {
      return { result: null, profit: null, error: e instanceof Error ? e.message : 'Please check your numbers' };
    }
  }, [draft]);

  const cash = (n: number) => money(n, draft.currency);
  const priced = Boolean(result && result.rows.length > result.unpricedCount);

  function shoppingText() {
    if (!result?.rows.length) return '';
    const lines = [`Shopping list for ${result.bottles} bottles (${fmt(result.bottleMl)} ml):`];
    for (const row of result.rows) {
      const buy = row.packs
        ? `${row.packs.count} x ${fmt(row.packs.size.amount)} ${row.packs.size.unit}`
        : `${fmt(row.buy.amount)} ${row.buy.unit}`;
      lines.push(`- ${row.name}: ${buy}${row.cost !== null ? ` (${cash(row.cost)})` : ''}`);
    }
    if (priced) lines.push(`Total: ${cash(result.spend)} | cost per bottle: ${cash(result.costPerBottleExact)}`);
    return lines.join('\n');
  }
  async function copy() {
    const text = shoppingText();
    if (!text) return setStatus({ text: 'Nothing to copy yet.' });
    try {
      await navigator.clipboard.writeText(text);
      setStatus({ text: 'Copied! Paste it into WhatsApp or your notes.' });
    } catch {
      setStatus({ text });
    }
  }

  /** Runs one server action at a time and shows what happened. */
  async function run(action: () => Promise<string>) {
    setBusy(true);
    setStatus({ text: 'Working...' });
    try { setStatus({ text: await action() }); }
    catch (e) { setStatus({ text: (e as Error).message, bad: true }); }
    finally { setBusy(false); }
  }
  const saveRecipe = (asNew: boolean) => run(async () => {
    const sent = { ...draft, recipeId: asNew ? null : draft.recipeId };
    const { id } = await api<{ id: string }>('/api/recipes', 'POST', sent);
    const next = { ...sent, recipeId: id };
    setDraft(next);
    setIsDemo(false);
    writeSaved(next);
    return `Saved "${draft.name.trim()}" to your recipes.`;
  });
  const logBatch = () => run(async () => {
    await api('/api/batches', 'POST', draft);
    return 'Added to your batch history.';
  });
  const savePrices = () => run(async () => {
    const prices = draft.ingredients
      .filter((i) => i.name.trim() && i.packSize && i.packPrice)
      .map((i) => ({ name: i.name, packSize: i.packSize, packUnit: i.packUnit, packPrice: i.packPrice, currency: draft.currency }));
    const { saved } = await api<{ saved: number }>('/api/prices', 'POST', { prices });
    return `${saved} price${saved === 1 ? '' : 's'} saved to your price book.`;
  });
  const fillPrices = () => run(async () => {
    const { prices } = await api<{ prices: Price[] }>('/api/prices');
    const book = new Map(prices.map((p) => [p.name.trim().toLowerCase(), p]));
    let filled = 0;
    const ingredients = draft.ingredients.map((i) => {
      const p = book.get(i.name.trim().toLowerCase());
      const currency = draft.currency.trim();
      if (!p || (p.currency !== currency && !canConvert(p.currency, currency, rates))) return i;
      // Skip items sold by weight when the recipe uses volume.
      if (calc.toBase(1, p.pack_unit).unit !== calc.toBase(1, i.unit).unit) return i;
      filled++;
      return { ...i, packSize: String(p.pack_size), packUnit: p.pack_unit, packPrice: convertPrice(String(p.pack_price), p.currency, currency, rates) };
    });
    if (!filled) return 'No matching items in your price book yet.';
    edit({ ingredients });
    return `${filled} price${filled === 1 ? '' : 's'} filled from your price book.`;
  });

  const field = (key: 'bottles' | 'bottleMl' | 'overage' | 'sellingPrice', text: string, extra: object = {}) => (
    <div className="field">
      <label htmlFor={key}>{text}</label>
      <input id={key} type="number" min="0" step="any" inputMode="decimal" value={draft[key]}
        onChange={(e) => edit({ [key]: e.target.value })} {...extra} />
    </div>
  );
  const stat = (text: string, value: string, tone = '') => (
    <div className={`stat ${tone}`}><span>{text}</span><b>{value}</b></div>
  );

  return (
    <>
      <section className="section" id="inputs">
        <div className="wrap">
          <div className="split">
            <div>
              <span className="mono eyebrow">01 / Batch</span>
              <h2 className="serif">Set the <span className="accent-italic">batch size.</span></h2>
            </div>
            <button type="button" className="solid" id="demo" onClick={useDemo}>Use demo data</button>
          </div>
          <div className="demo-note" role="status">
            {note || (isDemo ? `Showing an example: ${draft.name}. Prices are rough estimates. Change anything, or start blank.` : '')}
            {undo && <button type="button" className="link" onClick={undoReplace}>Undo</button>}
          </div>
          <div className="row">
            <div className="field wide">
              <label htmlFor="recipeName">Recipe name</label>
              <input id="recipeName" maxLength={80} placeholder="e.g. Lemon mint" value={draft.name}
                onChange={(e) => edit({ name: e.target.value })} />
            </div>
            {field('bottles', 'Bottles to make', { min: 1, step: 1, inputMode: 'numeric' })}
            {field('bottleMl', 'Bottle size (ml)', { min: 1, list: 'bottle-sizes' })}
            <datalist id="bottle-sizes">
              {[250, 330, 500, 750, 1000, 1500].map((n) => <option key={n} value={n} />)}
            </datalist>
            {field('overage', 'Extra for spills (%)', { max: 100 })}
            {field('sellingPrice', 'Selling price per bottle', { placeholder: 'e.g. 30' })}
            <div className="field">
              <label htmlFor="currency">Currency</label>
              <CurrencySelect id="currency" value={draft.currency.trim()} onChange={changeCurrency} />
            </div>
          </div>

          <div className="step">
            <span className="mono eyebrow">02 / Ingredients and packaging</span>
            <h2 className="serif">What goes in <span className="accent-italic">one bottle.</span></h2>
            <p className="hint">Amount per bottle is required. Pack size and price are optional: fill them in to get packs to buy, costs and profit.</p>
          </div>
          <div className="ing-head" aria-hidden="true">
            <div>Item</div><div>Per bottle</div><div>Unit</div><div>Shop pack size</div><div>Pack unit</div><div>Pack price</div><div />
          </div>
          <div id="ingredients" ref={itemsRef}>
            {draft.ingredients.map((item, i) => (
              <ItemRow key={i} item={item} index={i} currency={draft.currency} open={open === i}
                onToggle={() => setOpen(open === i ? null : i)}
                onChange={(change) => editItem(i, change)}
                onRemove={() => { setOpen(null); edit({ ingredients: draft.ingredients.filter((_, n) => n !== i) }); }} />
            ))}
          </div>
          <div className="actions">
            <button type="button" id="add" onClick={addItem}>+ Add item</button>
            {signedIn && <button type="button" disabled={busy} onClick={fillPrices}>Fill from my prices</button>}
            <button type="button" id="reset" onClick={() => replace(blankDraft(draft.currency), false, 'Started a blank list.')}>Start blank</button>
          </div>
          <p className="note">Your list is saved automatically in this browser, so it is still here next time.</p>
          <p className="error" id="error" role="alert">{error}</p>
        </div>
        {profit && (
          <a href="#results" className="mini-bar" aria-label="See full results">
            <span><small>Cost</small>{cash(result!.costPerBottleExact)}</span>
            <span><small>Profit</small>{cash(profit.profitPerBottle)}</span>
            <span><small>Margin</small>{profit.marginPct != null ? `${fmt(profit.marginPct, 1)}%` : '–'}</span>
          </a>
        )}
      </section>

      <section className="section alt" id="results">
        <div className="wrap">
          <span className="mono eyebrow">03 / Profit and shopping list</span>
          <h2 className="serif">Know your <span className="accent-italic">bottom line.</span></h2>
          {result && (
            <>
              <div className="stats" id="stats">
                {stat('Cost per bottle', priced ? cash(result.costPerBottleExact) : '–', 'hi')}
                {stat('Profit per bottle', profit ? cash(profit.profitPerBottle) : '–', profit && profit.profitPerBottle < 0 ? 'hi loss' : 'hi')}
                {stat('Margin', profit?.marginPct != null ? `${fmt(profit.marginPct, 1)}%` : '–', profit && profit.profitPerBottle < 0 ? 'hi loss' : 'hi')}
                {stat('Profit on this batch', profit ? cash(profit.batchProfit) : '–', profit && profit.batchProfit < 0 ? 'hi loss' : 'hi')}
                {stat('Spend at the shop', priced ? cash(result.spend) : '–')}
                {stat('Earn it back after', profit?.breakEvenBottles != null ? `${fmt(profit.breakEvenBottles)} bottles` : '–')}
                {stat('Bottles', `${fmt(result.bottles)} × ${fmt(result.bottleMl)} ml`)}
                {stat('Total liquid', `${fmt(result.totalLiquidL)} L`)}
              </div>
              <p className="note tip">
                {!priced ? 'Tip: add a pack size and pack price to see what each bottle costs.'
                  : result.unpricedCount ? `${result.unpricedCount} item(s) have no pack price yet, so the real cost is higher and the profit is lower than shown.`
                    : !profit ? 'Tip: add your selling price to see profit and margin.'
                      : 'Profit counts ingredients and packaging only, not rent, electricity, delivery or your time.'}
              </p>
              <table>
                <thead><tr><th>Item</th><th className="num">You need</th><th className="num">Buy</th><th className="num">Cost</th></tr></thead>
                <tbody>
                  {result.rows.length === 0 && (
                    <tr><td colSpan={4} className="empty">Type an amount per bottle above to see your shopping list.</td></tr>
                  )}
                  {result.rows.map((row, i) => (
                    <tr key={i}>
                      <td>{row.name}</td>
                      <td className="num">{fmt(row.exact.amount)} {row.exact.unit}</td>
                      <td className="num buy">
                        {row.packs ? (
                          <>{row.packs.count} × {fmt(row.packs.size.amount)} {row.packs.size.unit}
                            <small>{fmt(row.packs.leftover.amount)} {row.packs.leftover.unit} left over</small></>
                        ) : `${fmt(row.buy.amount)} ${row.buy.unit}`}
                      </td>
                      <td className="num">{row.cost === null ? '–' : cash(row.cost)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </>
          )}
          {error && <p className="error">{error}</p>}
          <div className="actions">
            {signedIn && (
              <>
                <button type="button" className="solid" disabled={busy || Boolean(error)} onClick={() => saveRecipe(false)}>
                  {draft.recipeId ? 'Save changes' : 'Save recipe'}
                </button>
                {draft.recipeId && <button type="button" disabled={busy || Boolean(error)} onClick={() => saveRecipe(true)}>Save as new</button>}
                <button type="button" disabled={busy || !priced} onClick={logBatch}>Log this batch</button>
                <button type="button" disabled={busy || !priced} onClick={savePrices}>Save prices</button>
              </>
            )}
            <button type="button" className="primary" id="copy" onClick={copy}>Copy shopping list</button>
            <button type="button" onClick={() => window.print()}>Print</button>
          </div>
          <p className={status.bad ? 'error' : 'note'} id="status" role="status">{status.text}</p>
          {!signedIn && (
            <p className="note"><Link href="/signup" className="text-link">Create a free account</Link> to save recipes, prices and batch history.</p>
          )}
        </div>
      </section>
    </>
  );
}
