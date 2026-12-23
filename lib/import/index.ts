import { canConvert, convertPrice, type Rates } from '../currency';
import { InputError } from '../errors';
import { dictionaries, type Lang } from '../i18n';
import type { Draft, Price } from '../types';
import type { AiRecipe } from './ai-schema';
import { parseRecipeRows } from './parse-recipe';
import { fillPrices } from './prices';
import { readFile } from './read-file';

export type Note = { code: string; [param: string]: string | number };
export type ImportResult = { draft: Draft; notes: Note[] };

type Options = {
  bytes: Uint8Array; fileName: string; currency: string; lang: Lang; rates: Rates; book: Price[];
  /** Asks the AI through our server, if this user may use it. */
  ai: (text: string) => Promise<AiRecipe | null>;
};

const key = (s: string) => s.trim().toLowerCase();

/** From a chosen file to a filled-in calculator. Runs in the visitor's browser. */
export async function importRecipe({ bytes, fileName, currency, lang, rates, book, ai }: Options): Promise<ImportResult> {
  const rows = await readFile(bytes, fileName);
  const parsed = parseRecipeRows(rows, dictionaries[lang].words, fileName);
  const notes: Note[] = parsed ? [...parsed.notes] : [];
  let draft = parsed?.draft ?? null;

  const money = draft?.currency && rates.rates[draft.currency] ? draft.currency : currency;
  const egp = (n: number) => convertPrice(String(n), 'EGP', money, rates);
  const usable = canConvert('EGP', money, rates);

  // Prices from the file, then the user's own, then our estimates.
  let missing = 0;
  const priced = (d: Draft) => {
    const r = fillPrices(d.ingredients, book, money, rates);
    missing = r.missing;
    return { ...d, currency: money, ingredients: r.items };
  };
  if (draft) draft = priced(draft);

  const incomplete = !draft || !draft.sellingPrice || missing > 0 || draft.ingredients.some((i) => !i.amount);
  const help = incomplete ? await ai(rows.map((r) => r.filter(Boolean).join(' | ')).join('\n')) : null;
  if (help?.items.length) {
    if (!draft) {
      draft = priced({
        recipeId: null, name: help.name || fileName.replace(/\.\w+$/, ''), bottles: '100', bottleMl: String(Math.round(help.bottleMl)), overage: '5',
        currency: money, sellingPrice: '', energyCost: '', deliveryCost: '', laborCost: '',
        ingredients: help.items.map((i) => ({ name: i.name, amount: String(i.amount), unit: i.unit, packSize: '', packUnit: i.unit, packPrice: '' })),
      });
    }
    const byName = new Map(help.items.map((i) => [key(i.name), i]));
    let guessed = 0;
    draft.ingredients = draft.ingredients.map((item) => {
      const h = byName.get(key(item.name));
      if (!h) return item;
      const next = { ...item };
      if (!next.amount) { next.amount = String(h.amount); next.unit = h.unit; guessed++; }
      if (!next.packPrice && h.packPriceEgp && usable) {
        Object.assign(next, { packSize: String(h.packSize), packUnit: h.packUnit, packPrice: egp(h.packPriceEgp), estimated: true });
        missing--;
      }
      return next;
    });
    if (guessed) {
      const old = notes.findIndex((n) => n.code === 'noAmount');
      if (old >= 0) notes.splice(old, 1);
      const left = draft.ingredients.filter((i) => !i.amount).length;
      if (left) notes.push({ code: 'noAmount', count: left });
      notes.push({ code: 'aiAmounts', count: guessed });
    }
    if (!draft.sellingPrice && help.sellingPriceEgp && usable) {
      draft.sellingPrice = egp(help.sellingPriceEgp);
      notes.push({ code: 'aiPrice' });
    }
  }
  if (!draft) throw new InputError('fileNoRecipe', 'No ingredients with amounts found');

  if (draft.ingredients.some((i) => i.estimated)) notes.push({ code: 'estimated' });
  if (missing > 0) notes.push({ code: 'noPrice', count: missing });
  if (!draft.sellingPrice) notes.push({ code: 'needPrice' });
  return { draft, notes };
}
