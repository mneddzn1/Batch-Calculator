'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import calc from '@/lib/core/calc.js';
import { api, ApiError } from '@/lib/output/client';
import { canConvert, convertDraft, convertPrice, decimals, type Rates } from '@/lib/core/currency';
import { firstDemo, randomDemo, translateDemo } from '@/lib/core/demo';
import { downloadRecipe } from '@/lib/output/export';
import type { Dict } from '@/lib/output/i18n';
import type { Draft, Item, Price, StockItem } from '@/lib/core/types';
import { CurrencySelect } from './CurrencySelect';
import { FastLink } from './FastLink';
import { Heading } from './Heading';
import { useI18n } from './I18n';
import { focusFirst } from '@/lib/output/focus';
import { ItemRow } from './ItemRow';
import { Pour } from './Pour';
import { Roll } from './Roll';

// Same key as the first version of BATCH, so lists people already saved still load.
const STORAGE_KEY = 'batch-calculator-v2';
const FILE_TYPES = '.xlsx,.xls,.docx,.doc,.pdf,.csv,.tsv,.txt,.md';

const blankItem = (name = '', unit: Item['unit'] = 'g', amount = ''): Item =>
  ({ name, amount, unit, packSize: '', packUnit: unit === 'mg' ? 'g' : unit, packPrice: '' });

const blankDraft = (currency: string, w: Dict['words']): Draft => ({
  recipeId: null, name: '', bottles: '100', bottleMl: '500', overage: '5', currency, sellingPrice: '',
  energyCost: '', deliveryCost: '', laborCost: '',
  ingredients: [
    blankItem(w.main), blankItem(w.sweetener), blankItem(w.flavor, 'ml'),
    blankItem(w.bottle, 'pcs', '1'), blankItem(w.lid, 'pcs', '1'), blankItem(w.label, 'pcs', '1'),
  ],
});

/** Reads the list saved in this browser. Fills in fields that older versions did not have. */
function readSaved(): { draft: Draft; isDemo: boolean } | null {
  try {
    const s = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null');
    if (!s || !Array.isArray(s.ingredients)) return null;
    const text = (v: unknown, fallback = '') => (v === undefined || v === null ? fallback : String(v));
    const unit = (u: unknown): Item['unit'] => (calc.UNITS.includes(u as Item['unit']) ? (u as Item['unit']) : 'g');
    return {
      isDemo: s.isDemo === true,
      draft: {
        recipeId: typeof s.recipeId === 'string' ? s.recipeId : null,
        name: text(s.name), bottles: text(s.bottles, '100'), bottleMl: text(s.bottleMl, '500'),
        overage: text(s.overage, '5'), currency: text(s.currency), sellingPrice: text(s.sellingPrice),
        energyCost: text(s.energyCost), deliveryCost: text(s.deliveryCost), laborCost: text(s.laborCost),
        ingredients: s.ingredients.map((i: Partial<Item>) => ({
          name: text(i.name), amount: text(i.amount), unit: unit(i.unit),
          packSize: text(i.packSize), packUnit: unit(i.packUnit ?? i.unit), packPrice: text(i.packPrice),
          ...(i.estimated ? { estimated: true } : {}),
        })),
      },
    };
  } catch {
    return null;
  }
}

function writeSaved(draft: Draft, isDemo = false) {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...draft, isDemo })); } catch { /* private mode: works, just not saved */ }
}

export function Calculator({ signedIn, rates, stock }: { signedIn: boolean; rates: Rates; stock: StockItem[] }) {
  const { t, lang, fmt, money, percent, quantity, packs, errorText } = useI18n();
  const c = t.calc;
  const router = useRouter();
  const [draft, setDraft] = useState<Draft>(() => firstDemo(lang));
  const [isDemo, setIsDemo] = useState(true);
  const [undo, setUndo] = useState<{ draft: Draft; isDemo: boolean } | null>(null);
  // The prices before any currency change. Every change starts from these, so
  // switching EGP > USD > EGP brings back exactly the same numbers.
  const [original, setOriginal] = useState<Draft | null>(null);
  const [open, setOpen] = useState<number[]>([]); // rows unfolded on a phone
  const [note, setNote] = useState<string[]>([]);
  const [status, setStatus] = useState<{ text: string; bad?: boolean }>({ text: '' });
  const [uploadError, setUploadError] = useState('');
  const [busy, setBusy] = useState(false);
  const [useStock, setUseStock] = useState(true);
  const [target, setTarget] = useState('50');
  const [bar, setBar] = useState(false);
  const itemsRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  // On load: open the recipe in the link if there is one, else the list saved in this browser.
  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get('recipe');
    const saved = readSaved();
    if (saved) { setDraft(saved.isDemo ? translateDemo(saved.draft, lang) : saved.draft); setIsDemo(saved.isDemo); }
    if (!id) return;
    let active = true;
    api<{ draft: Draft }>(`/api/recipes/${encodeURIComponent(id)}`).then(({ draft: loaded }) => {
      if (!active) return;
      setDraft(loaded);
      setIsDemo(false);
      setNote([c.opened(loaded.name)]);
      if (saved && saved.draft.recipeId !== loaded.recipeId) setUndo(saved);
      writeSaved(loaded);
      window.history.replaceState(null, '', '/calculator');
      document.getElementById('inputs')?.scrollIntoView();
    }).catch((e) => active && setUploadError(errorText(e)));
    return () => { active = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, when the page opens
  }, []);

  // On a phone, the profit bar stays at the bottom while you type, and leaves when the real results show up.
  useEffect(() => {
    const parts = ['inputs', 'items', 'results'].map((id) => document.getElementById(id)!);
    const visible = new Map<Element, boolean>();
    const watch = new IntersectionObserver((entries) => {
      for (const e of entries) visible.set(e.target, e.isIntersecting);
      setBar(!visible.get(parts[2]) && (visible.get(parts[0]) || visible.get(parts[1])) === true);
    }, { rootMargin: '-35% 0px -12% 0px' });
    parts.forEach((p) => watch.observe(p));
    return () => watch.disconnect();
  }, []);

  function clearMessages() {
    setNote([]);
    setUploadError('');
    setStatus({ text: '' });
  }
  function edit(change: Partial<Draft>) {
    const next = { ...draft, ...change };
    setDraft(next);
    setIsDemo(false);
    setUndo(null);
    if (['sellingPrice', 'ingredients', 'energyCost', 'deliveryCost', 'laborCost'].some((k) => k in change)) setOriginal(null);
    clearMessages();
    writeSaved(next);
  }
  const editItem = (index: number, change: Partial<Item>) =>
    edit({
      ingredients: draft.ingredients.map((it, i) => {
        if (i !== index) return it;
        const next = { ...it, ...change };
        // Once someone types a price it is theirs, not our estimate.
        if ('packPrice' in change || 'packSize' in change || 'packUnit' in change) delete next.estimated;
        return next;
      }),
    });

  /** Swaps the whole list, and remembers the old one so nothing typed is lost by accident. */
  function replace(next: Draft, demo: boolean, messages: string[]) {
    setUndo({ draft, isDemo });
    setOriginal(null);
    setDraft(next);
    setIsDemo(demo);
    setOpen([]);
    clearMessages();
    setNote(messages);
    writeSaved(next, demo);
  }
  function useDemo() {
    const demo = randomDemo(draft.name, lang);
    // Demo prices are written in EGP. Show them in the currency already chosen.
    const currency = draft.currency.trim();
    const next = canConvert(demo.currency, currency, rates) ? convertDraft(demo, currency, rates) : demo;
    replace(next, true, [c.demoLoaded(next.name, Number(next.bottles))]);
  }
  async function upload(file: File) {
    setBusy(true);
    clearMessages();
    setNote([c.reading]);
    try {
      if (file.size > 3 * 1024 * 1024) throw new ApiError('fileBig', 'Too big');
      // The file is read here, in this browser. It is never sent to the server.
      const { importRecipe } = await import('@/lib/input/import');
      const book = signedIn ? await api<{ prices: Price[] }>('/api/prices').then((r) => r.prices).catch(() => []) : [];
      const currency = draft.currency.trim();
      const { draft: next, notes } = await importRecipe({
        bytes: new Uint8Array(await file.arrayBuffer()), fileName: file.name.slice(0, 120), words: t.words, rates, book,
        currency: rates.rates[currency] ? currency : 'EGP',
      });
      replace(next, false, [c.imported(next.name, next.ingredients.length), ...notes.map((n) => c.notes[n.code]?.(n) ?? '').filter(Boolean)]);
    } catch (e) {
      setNote([]);
      setUploadError(errorText(e));
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = ''; // so the same file can be chosen again
    }
  }
  function changeCurrency(to: string) {
    const from = draft.currency.trim();
    if (to === from) return;
    const base = original ?? draft;
    const hasPrices = Boolean(draft.sellingPrice || draft.energyCost || draft.deliveryCost || draft.laborCost || draft.ingredients.some((i) => i.packPrice));
    const converts = hasPrices && canConvert(base.currency.trim(), to, rates);
    const source: Draft = {
      ...draft, currency: base.currency, sellingPrice: base.sellingPrice, ingredients: base.ingredients,
      energyCost: base.energyCost, deliveryCost: base.deliveryCost, laborCost: base.laborCost,
    };
    const next = converts ? convertDraft(source, to, rates) : { ...draft, currency: to };
    setUndo(converts ? { draft, isDemo } : null);
    setOriginal(converts ? base : null);
    setDraft(next);
    clearMessages();
    setNote(converts ? [c.converted(from, to, rates.date)] : []);
    writeSaved(next, isDemo);
  }
  function undoReplace() {
    if (!undo) return;
    setOriginal(null);
    setDraft(undo.draft);
    setIsDemo(undo.isDemo);
    writeSaved(undo.draft, undo.isDemo);
    setUndo(null);
    clearMessages();
    setNote([c.undone]);
  }
  /** After a row is removed, the keyboard goes to the row that took its place. */
  function focusAfterRemove(index: number) {
    requestAnimationFrame(() => {
      const rows = itemsRef.current?.querySelectorAll('.ing') ?? [];
      const row = rows[Math.min(index, rows.length - 1)];
      focusFirst(row?.querySelector('.ing-summary'), row?.querySelector('.name'), document.getElementById('add'));
    });
  }
  function addItem() {
    const index = draft.ingredients.length;
    edit({ ingredients: [...draft.ingredients, blankItem()] });
    setOpen([...open, index]);
    requestAnimationFrame(() => itemsRef.current?.querySelectorAll<HTMLInputElement>('.name')[index]?.focus());
  }

  // Leftovers only matter for items that are in this recipe.
  const names = new Set(draft.ingredients.map((i) => i.name.trim().toLowerCase()));
  const matchingStock = stock.filter((s) => names.has(s.name.trim().toLowerCase()));
  const activeStock = useStock && matchingStock.length ? matchingStock : null;

  const { result, profit, error } = useMemo(() => {
    try {
      const costs = [draft.energyCost, draft.deliveryCost, draft.laborCost].map((v) => Number(v || 0));
      const r = calc.calculateBatch({
        bottles: Number(draft.bottles), bottleMl: draft.bottleMl,
        overagePct: Number(draft.overage || 0), ingredients: draft.ingredients, stock: activeStock ?? [],
        // One bad number must not hide behind the others when they are added up.
        otherCosts: costs.some((n) => !(n >= 0)) ? -1 : costs[0] + costs[1] + costs[2],
      });
      const priced = r.rows.length > r.unpricedCount;
      return {
        result: r, error: '',
        profit: priced ? calc.calculateProfit({ ...r, costPerBottle: r.costPerBottleExact, spend: r.spend + r.otherCosts, sellingPrice: draft.sellingPrice }) : null,
      };
    } catch (e) {
      return { result: null, profit: null, error: errorText(e) };
    }
  }, [draft, activeStock, errorText]);

  const cash = (n: number) => money(n, draft.currency);
  const priced = Boolean(result && result.rows.length > result.unpricedCount);
  const suggested = priced && target.trim() !== '' ? calc.suggestPrice(result!.costPerBottleExact, Number(target), decimals(draft.currency)) : null;

  function shoppingText() {
    const rows = result?.rows.filter((r) => (r.packs ? r.packs.count > 0 : r.buy.amount > 0)) ?? [];
    if (!result || !rows.length) return '';
    const lines = [c.listTitle(result.bottles, `${fmt(result.bottleMl)} ${t.units.ml}`)];
    for (const row of rows) {
      const buy = row.packs ? packs(row.packs.count, row.packs.size.amount, row.packs.size.unit) : `${fmt(row.buy.amount)} ${t.units[row.buy.unit]}`;
      lines.push(`- ${row.name}: ${buy}${row.cost !== null ? ` (${cash(row.cost)})` : ''}`);
    }
    if (priced) lines.push(c.listTotal(cash(result.spend), cash(result.costPerBottleExact)));
    return lines.join('\n');
  }
  async function copy() {
    const text = shoppingText();
    if (!text) return setStatus({ text: c.nothingToCopy });
    try {
      await navigator.clipboard.writeText(text);
      setStatus({ text: c.copied });
    } catch {
      setStatus({ text });
    }
  }

  /** Runs one server action at a time and shows what happened. */
  async function run(action: () => Promise<string>) {
    setBusy(true);
    setStatus({ text: c.working });
    try { setStatus({ text: await action() }); }
    catch (e) { setStatus({ text: errorText(e), bad: true }); }
    finally { setBusy(false); }
  }
  const saveRecipe = (asNew: boolean) => run(async () => {
    const send = (recipeId: string | null) => api<{ id: string }>('/api/recipes', 'POST', { ...draft, recipeId });
    let id: string;
    try {
      ({ id } = await send(asNew ? null : draft.recipeId));
    } catch (e) {
      // The saved copy was deleted, or belongs to another account: save it as a new one.
      if (!(e instanceof ApiError && e.code === 'notFound') || !draft.recipeId) throw e;
      ({ id } = await send(null));
    }
    const next = { ...draft, recipeId: id };
    setDraft(next);
    setIsDemo(false);
    writeSaved(next);
    router.refresh();
    return c.savedRecipe(draft.name.trim());
  });
  const logBatch = () => run(async () => {
    const { stock: changed } = await api<{ stock: boolean }>('/api/batches', 'POST', { ...draft, useStock });
    router.refresh(); // loads the new stock
    return changed ? c.loggedStock : c.logged;
  });
  const savePrices = () => run(async () => {
    const own = draft.ingredients.filter((i) => i.name.trim() && i.packSize && i.packPrice);
    const prices = own.filter((i) => !i.estimated)
      .map((i) => ({ name: i.name, packSize: i.packSize, packUnit: i.packUnit, packPrice: i.packPrice, currency: draft.currency }));
    if (own.length && !prices.length) return c.onlyEstimates;
    const { saved } = await api<{ saved: number }>('/api/prices', 'POST', { prices });
    router.refresh();
    return c.savedPrices(saved);
  });
  const fillPrices = () => run(async () => {
    const { prices } = await api<{ prices: Price[] }>('/api/prices');
    const book = new Map(prices.map((p) => [p.name.trim().toLowerCase(), p]));
    const currency = draft.currency.trim();
    let filled = 0;
    const ingredients = draft.ingredients.map((i) => {
      const p = book.get(i.name.trim().toLowerCase());
      if (!p || (p.currency !== currency && !canConvert(p.currency, currency, rates))) return i;
      // Skip items sold by weight when the recipe uses volume.
      if (calc.toBase(1, p.pack_unit).unit !== calc.toBase(1, i.unit).unit) return i;
      filled++;
      const { estimated: _, ...own } = i;
      return { ...own, packSize: String(p.pack_size), packUnit: p.pack_unit, packPrice: convertPrice(String(p.pack_price), p.currency, currency, rates) };
    });
    if (!filled) return c.noMatch;
    edit({ ingredients });
    return c.filled(filled);
  });

  type NumberField = 'bottles' | 'bottleMl' | 'overage' | 'sellingPrice' | 'energyCost' | 'deliveryCost' | 'laborCost';
  const field = (key: NumberField, text: string, extra: object = {}) => (
    <div className="field">
      <label htmlFor={key}>{text}</label>
      <input id={key} type="number" min="0" step="any" inputMode="decimal" value={draft[key]}
        onChange={(e) => edit({ [key]: e.target.value })} {...extra} />
    </div>
  );
  const stat = (text: string, value: string, tone = '') => (
    <div className={`stat ${tone}`}><span>{text}</span><Roll value={value} /></div>
  );
  const tone = (n: number | undefined) => (n !== undefined && n < 0 ? 'hi loss' : 'hi');
  const messages = note.length ? note : isDemo ? [c.demoNote(draft.name)] : [];
  const tip = !result ? '' : !priced ? c.tipPack : result.unpricedCount ? c.tipUnpriced(result.unpricedCount) : !profit ? c.tipPrice
    : draft.ingredients.some((i) => i.estimated && i.amount) ? c.tipEstimated : !result.otherCosts ? c.tipCosts : '';

  return (
    <>
      <section className="section sec" id="inputs">
        <Pour />
        <div className="wrap">
          <div className="split">
            <div>
              <span className="mono eyebrow">{c.s1}</span>
              <Heading as="h1" parts={c.h1} className="calc-title" />
            </div>
            <div className="split-actions">
              <button type="button" id="upload" disabled={busy} title={c.uploadHint} aria-describedby="upload-hint" onClick={() => fileRef.current?.click()}>{c.upload}</button>
              <button type="button" className="solid" id="demo" disabled={busy} onClick={useDemo}>{c.demo}</button>
              <small id="upload-hint">{c.uploadHint}</small>
              <input ref={fileRef} type="file" hidden accept={FILE_TYPES} aria-label={c.upload}
                onChange={(e) => { const f = e.target.files?.[0]; if (f) void upload(f); }} />
            </div>
          </div>
          <div className="demo-note" role="status">
            {messages.length > 0 && (
              <div>{messages.map((m, i) => <p key={i} className={i ? undefined : 'first'}>{m}</p>)}</div>
            )}
            {undo && <button type="button" className="link" onClick={undoReplace}>{c.undo}</button>}
          </div>
          {uploadError && <p className="error" role="alert">{uploadError}</p>}
          <div className="row">
            <div className="field wide">
              <label htmlFor="recipeName">{c.recipeName}</label>
              <input id="recipeName" maxLength={80} placeholder={c.recipeNameEg} value={draft.name}
                onChange={(e) => edit({ name: e.target.value })} />
            </div>
            {field('bottles', c.bottles, { min: 1, step: 1, inputMode: 'numeric' })}
            {field('bottleMl', c.bottleSize, { min: 1, list: 'bottle-sizes' })}
            <datalist id="bottle-sizes">
              {[250, 330, 500, 750, 1000, 1500].map((n) => <option key={n} value={n} />)}
            </datalist>
            {field('overage', c.extra, { max: 100 })}
            {field('sellingPrice', c.sellingPrice, { placeholder: c.eg30 })}
            <div className="field">
              <label htmlFor="currency">{c.currency}</label>
              <CurrencySelect id="currency" value={draft.currency.trim()} onChange={changeCurrency} />
            </div>
          </div>

        </div>
      </section>

      <section className="section alt sec" id="items">
        <Pour />
        <div className="wrap">
          <span className="mono eyebrow">{c.s2}</span>
          <Heading parts={c.h2} />
          <p className="hint">{c.hint}</p>
          <div className="ing-head" aria-hidden="true">
            <div>{c.item}</div><div>{c.perBottle}</div><div>{c.unit}</div><div>{c.shopPack}</div><div>{c.packUnit}</div><div>{c.packPrice}</div><div />
          </div>
          <div id="ingredients" ref={itemsRef}>
            {draft.ingredients.map((item, i) => (
              <ItemRow key={i} item={item} index={i} currency={draft.currency} open={open.includes(i)}
                onToggle={() => setOpen(open.includes(i) ? open.filter((n) => n !== i) : [...open, i])}
                onChange={(change) => editItem(i, change)}
                onRemove={() => { focusAfterRemove(i); setOpen(open.filter((n) => n !== i).map((n) => (n > i ? n - 1 : n))); edit({ ingredients: draft.ingredients.filter((_, n) => n !== i) }); }} />
            ))}
          </div>
          <div className="actions">
            <button type="button" id="add" disabled={draft.ingredients.length >= 60} onClick={addItem}>{c.add}</button>
            {signedIn && <button type="button" disabled={busy} onClick={fillPrices}>{c.fill}</button>}
            <button type="button" id="reset" onClick={() => replace(blankDraft(draft.currency, t.words), false, [c.blank])}>{c.startBlank}</button>
          </div>

          <details className="other" id="other">
            <summary>
              <b>{c.other}</b>
              <span>{result?.otherCosts ? c.otherAdds(cash(result.otherCosts / result.bottles)) : c.otherNone}</span>
            </summary>
            <p className="note">{c.otherHint}</p>
            <div className="row">
              {field('energyCost', c.energy, { placeholder: '0' })}
              {field('deliveryCost', c.delivery, { placeholder: '0' })}
              {field('laborCost', c.labor, { placeholder: '0' })}
            </div>
          </details>
          <p className="note">{c.savedHere}</p>
          <p className="error" id="error" role="alert">{error}</p>
        </div>
        {profit && (
          <a href="#results" className={`mini-bar${bar ? ' show' : ''}`} tabIndex={bar ? undefined : -1} aria-hidden={!bar}>
            <span><small>{t.hero.cost}</small>{cash(result!.costPerBottleExact)}</span>
            <span><small>{t.hero.profit}</small>{cash(profit.profitPerBottle)}</span>
            <span><small>{t.hero.margin}</small>{profit.marginPct != null ? percent(profit.marginPct) : '–'}</span>
          </a>
        )}
      </section>

      <section className="section sec" id="results">
        <Pour />
        <div className="wrap">
          <span className="mono eyebrow">{c.s3}</span>
          <Heading parts={c.h3} />
          {result && (
            <>
              <div className="stats" id="stats">
                {stat(c.costPerBottle, priced ? cash(result.costPerBottleExact) : '–', 'hi')}
                {stat(c.profitPerBottle, profit ? cash(profit.profitPerBottle) : '–', tone(profit?.profitPerBottle))}
                {stat(c.margin, profit?.marginPct != null ? percent(profit.marginPct) : '–', tone(profit?.profitPerBottle))}
                {stat(c.batchProfit, profit ? cash(profit.batchProfit) : '–', tone(profit?.batchProfit))}
                {stat(c.spend, priced ? cash(result.spend) : '–')}
                {stat(c.breakEven, profit?.breakEvenBottles != null ? c.bottlesN(profit.breakEvenBottles) : '–')}
                {stat(c.bottlesLabel, `${packs(result.bottles, result.bottleMl, 'ml')}`)}
                {stat(c.liquid, quantity(result.totalLiquidL * 1000, 'ml'))}
              </div>
              {tip && <p className="note tip">{tip}</p>}
              {priced && (
                <div className="suggest rise" id="suggest">
                  <span>{c.suggest[0]} <input aria-label={c.suggestLabel} type="number" min="0" max="95" inputMode="decimal" value={target}
                    onChange={(e) => setTarget(e.target.value)} />%{suggested !== null && <>{c.suggest[1]} <b>{cash(suggested)}</b></>}</span>
                  {suggested !== null
                    ? <button type="button" disabled={Number(draft.sellingPrice) === suggested} onClick={() => edit({ sellingPrice: String(suggested) })}>{c.usePrice}</button>
                    : <small>{c.suggestBad}</small>}
                </div>
              )}
              {matchingStock.length > 0 && (
                <label className="check"><input type="checkbox" checked={useStock} onChange={(e) => setUseStock(e.target.checked)} />{c.useStock}</label>
              )}
              <table className="shopping">
                <thead><tr><th>{c.item}</th><th className="num">{c.need}</th><th className="num">{c.buy}</th><th className="num">{c.cost}</th></tr></thead>
                <tbody>
                  {result.rows.length === 0 && (
                    <tr><td colSpan={4} className="empty">{c.emptyList}</td></tr>
                  )}
                  {result.rows.map((row, i) => (
                    <tr key={i}>
                      <td>{row.name}{row.fromStock.amount > 0 && <small>{c.inStock(quantity(row.fromStock.amount, row.fromStock.unit))}</small>}</td>
                      <td className="num need" data-label={c.need}>{quantity(row.exact.amount, row.exact.unit)}</td>
                      <td className="num buy" data-label={c.buy}>
                        {(row.packs ? row.packs.count : row.buy.amount) === 0 && row.exact.amount > 0 ? <span className="none">{c.nothingToBuy}</span>
                          : row.packs ? (
                            <>{packs(row.packs.count, row.packs.size.amount, row.packs.size.unit)}
                              <small>{c.left(quantity(row.packs.leftover.amount, row.packs.leftover.unit))}</small></>
                          ) : `${fmt(row.buy.amount)} ${t.units[row.buy.unit]}`}
                      </td>
                      <td className="num cost">{row.cost === null ? '–' : cash(row.cost)}</td>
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
                <button type="button" className="solid" id="save" disabled={busy || Boolean(error)} onClick={() => saveRecipe(false)}>
                  {draft.recipeId ? c.saveChanges : c.save}
                </button>
                {draft.recipeId && <button type="button" disabled={busy || Boolean(error)} onClick={() => saveRecipe(true)}>{c.saveNew}</button>}
                <button type="button" id="log" disabled={busy || !priced} onClick={logBatch}>{c.log}</button>
                <button type="button" id="save-prices" disabled={busy || !priced} onClick={savePrices}>{c.savePrices}</button>
              </>
            )}
            <button type="button" className="primary" id="copy" onClick={copy}>{c.copy}</button>
            <button type="button" id="download" onClick={() => downloadRecipe(draft)}>{c.download}</button>
            <button type="button" onClick={() => window.print()}>{c.print}</button>
          </div>
          <p className={status.bad ? 'error' : 'note'} id="status" role="status">{status.text}</p>
          {!signedIn && (
            <p className="note"><FastLink href="/signup" className="text-link">{c.account[0]}</FastLink>{c.account[1]}</p>
          )}
        </div>
      </section>
    </>
  );
}
