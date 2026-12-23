import type { Rates } from '../currency';
import { InputError } from '../errors';
import { dictionaries, type Lang } from '../i18n';
import type { Draft, Price } from '../types';
import { parseRecipeRows } from './parse-recipe';
import { fillPrices } from './prices';
import { readFile } from './read-file';

export type Note = { code: string; [param: string]: string | number };
export type ImportResult = { draft: Draft; notes: Note[] };

type Options = {
  bytes: Uint8Array; fileName: string; currency: string; lang: Lang; rates: Rates; book: Price[];
};

/** From a chosen file to a filled-in calculator. Runs in the visitor's browser. */
export async function importRecipe({ bytes, fileName, currency, lang, rates, book }: Options): Promise<ImportResult> {
  const rows = await readFile(bytes, fileName);
  const parsed = parseRecipeRows(rows, dictionaries[lang].words, fileName);
  if (!parsed) throw new InputError('fileNoRecipe', 'No ingredients with amounts found');
  const notes: Note[] = [...parsed.notes];
  const money = parsed.draft.currency && rates.rates[parsed.draft.currency] ? parsed.draft.currency : currency;

  // Prices from the file, then the user's own, then our estimates.
  const { items, missing } = fillPrices(parsed.draft.ingredients, book, money, rates);
  const draft: Draft = { ...parsed.draft, currency: money, ingredients: items };

  if (draft.ingredients.some((i) => i.estimated)) notes.push({ code: 'estimated' });
  if (missing > 0) notes.push({ code: 'noPrice', count: missing });
  if (!draft.sellingPrice) notes.push({ code: 'needPrice' });
  return { draft, notes };
}
