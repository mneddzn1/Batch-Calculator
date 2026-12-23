export type Unit = 'mg' | 'g' | 'kg' | 'ml' | 'L' | 'pcs';

// Form values stay as text while the user types, so a half-typed number is never lost.
export type Item = {
  name: string;
  amount: string;
  unit: Unit;
  packSize: string;
  packUnit: Unit;
  packPrice: string;
  /** The price is our rough guess, not one the user typed. */
  estimated?: boolean;
};

export type Draft = {
  recipeId: string | null;
  name: string;
  bottles: string;
  bottleMl: string;
  overage: string;
  currency: string;
  sellingPrice: string;
  /** Costs for the whole batch, besides ingredients and packaging. */
  energyCost: string;
  deliveryCost: string;
  laborCost: string;
  ingredients: Item[];
};

export type Price = {
  id: string;
  name: string;
  pack_size: number;
  pack_unit: Unit;
  pack_price: number;
  currency: string;
};

export type RecipeSummary = {
  id: string;
  name: string;
  bottles: number;
  bottle_ml: number;
  currency: string;
  selling_price: number | null;
  updated_at: string;
};

export type Batch = {
  id: string;
  recipe_name: string;
  bottles: number;
  bottle_ml: number;
  currency: string;
  spend: number;
  cost_per_bottle: number;
  selling_price: number | null;
  batch_profit: number | null;
  margin_pct: number | null;
  unpriced_count: number;
  /** Missing until the second database update is installed. */
  bottles_sold?: number;
  other_costs?: number;
  made_at: string;
};

export type StockItem = { id: string; name: string; amount: number; unit: 'g' | 'ml' | 'pcs' };

export type Notification = {
  id: string;
  type: 'share' | 'price' | 'sold';
  data: Record<string, unknown>;
  share_id: string | null;
  read_at: string | null;
  created_at: string;
};
