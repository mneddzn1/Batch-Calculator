import type { Unit } from './types';

type Quantity = { amount: number; unit: string };

export type BatchRow = {
  name: string;
  perBottle: Quantity;
  exact: Quantity;
  fromStock: Quantity;
  buy: Quantity;
  packs: { count: number; size: Quantity; leftover: Quantity } | null;
  cost: number | null;
  usedCost: number | null;
};

export type BatchResult = {
  bottles: number;
  bottleMl: number;
  totalLiquidL: number;
  rows: BatchRow[];
  spend: number;
  costPerBottle: number;
  costPerBottleExact: number;
  otherCosts: number;
  stockChanges: { name: string; unit: string; delta: number }[];
  unpricedCount: number;
};

export type ProfitResult = {
  sellingPrice: number;
  profitPerBottle: number;
  marginPct: number | null;
  revenue: number;
  batchProfit: number;
  breakEvenBottles: number | null;
};

declare const calc: {
  DEFAULT_BOTTLE_ML: number;
  UNITS: Unit[];
  toBase(amount: number, unit: string): Quantity;
  batchTotal(perBottle: number, bottles: number, overagePct?: number): number;
  purchaseStep(baseAmount: number): number;
  purchaseRound(baseAmount: number, baseUnit: string): Quantity;
  packsNeeded(needBase: number, packBase: number): { count: number; leftover: number };
  calculateBatch(input: {
    bottles: number;
    bottleMl?: number | string;
    overagePct?: number;
    ingredients: Array<Record<string, unknown>>;
    otherCosts?: number | string;
    stock?: { name: string; unit: string; amount: number }[];
  }): BatchResult;
  calculateProfit(input: {
    costPerBottle: number;
    sellingPrice: number | string | null | undefined;
    bottles: number;
    spend: number;
  }): ProfitResult | null;
  suggestPrice(costPerBottle: number, marginPct: number, decimals?: number): number | null;
};
export default calc;
