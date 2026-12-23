import type { Unit } from '../types';

/** What the AI is allowed to answer with. */
export type AiRecipe = {
  name: string; bottleMl: number; sellingPriceEgp: number | null;
  items: { name: string; amount: number; unit: Unit; packSize: number | null; packUnit: Unit | null; packPriceEgp: number | null }[];
};
