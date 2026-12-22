import type { Draft, Item } from './types.ts';

// Demo recipes for showing the app quickly. Amounts are realistic for each
// drink. Prices are rough Egyptian small-shop estimates in EGP, not quotes.
type Demo = { id: string; name: string; bottleMl: number; bottles: number[]; sellingPrice: number; items: Item[] };

const item = (
  name: string, amount: number, unit: Item['unit'],
  packSize: number, packUnit: Item['packUnit'], packPrice: number,
): Item => ({
  name, amount: String(amount), unit,
  packSize: String(packSize), packUnit, packPrice: String(packPrice),
});

export const DEMOS: Demo[] = [
  {
    id: 'lemon-mint', name: 'Lemon mint', bottleMl: 330, bottles: [60, 100, 150], sellingPrice: 30,
    items: [
      item('Lemon juice', 45, 'ml', 1, 'L', 90),
      item('Sugar', 30, 'g', 1, 'kg', 35),
      item('Fresh mint', 3, 'g', 100, 'g', 10),
      item('Filtered water', 255, 'ml', 19, 'L', 75),
      item('Bottle 330 ml', 1, 'pcs', 50, 'pcs', 225),
      item('Lid', 1, 'pcs', 100, 'pcs', 60),
      item('Label', 1, 'pcs', 100, 'pcs', 120),
    ],
  },
  {
    id: 'cold-brew', name: 'Cold brew coffee', bottleMl: 250, bottles: [40, 60, 80], sellingPrice: 65,
    items: [
      item('Ground coffee', 22, 'g', 1, 'kg', 650),
      // More water than the bottle holds, because the grounds keep some of it.
      item('Filtered water', 285, 'ml', 19, 'L', 75),
      item('Glass bottle 250 ml', 1, 'pcs', 24, 'pcs', 288),
      item('Lid', 1, 'pcs', 100, 'pcs', 80),
      item('Label', 1, 'pcs', 100, 'pcs', 120),
    ],
  },
  {
    id: 'hibiscus', name: 'Hibiscus (karkade)', bottleMl: 330, bottles: [80, 100, 200], sellingPrice: 28,
    items: [
      item('Dried hibiscus', 9, 'g', 500, 'g', 130),
      item('Sugar', 32, 'g', 1, 'kg', 35),
      item('Lemon juice', 5, 'ml', 1, 'L', 90),
      item('Filtered water', 320, 'ml', 19, 'L', 75),
      item('Bottle 330 ml', 1, 'pcs', 50, 'pcs', 225),
      item('Lid', 1, 'pcs', 100, 'pcs', 60),
      item('Label', 1, 'pcs', 100, 'pcs', 120),
    ],
  },
  {
    id: 'electrolyte', name: 'Citrus electrolyte drink', bottleMl: 500, bottles: [100, 150, 200], sellingPrice: 28,
    items: [
      item('Sugar', 18, 'g', 1, 'kg', 35),
      item('Salt', 600, 'mg', 1, 'kg', 12),
      item('Sodium citrate', 1, 'g', 500, 'g', 150),
      item('Potassium chloride', 400, 'mg', 250, 'g', 110),
      item('Citric acid', 1.2, 'g', 500, 'g', 85),
      item('Citrus flavor', 1, 'ml', 250, 'ml', 220),
      item('Filtered water', 485, 'ml', 19, 'L', 75),
      item('Bottle 500 ml', 1, 'pcs', 50, 'pcs', 260),
      item('Lid', 1, 'pcs', 100, 'pcs', 60),
      item('Label', 1, 'pcs', 100, 'pcs', 120),
    ],
  },
];

function toDraft(demo: Demo, bottles: number, priceOf: (p: number) => number): Draft {
  return {
    recipeId: null, name: demo.name, bottles: String(bottles), bottleMl: String(demo.bottleMl), overage: '5',
    currency: 'EGP', sellingPrice: String(demo.sellingPrice),
    ingredients: demo.items.map((i) => ({ ...i, packPrice: String(priceOf(Number(i.packPrice))) })),
  };
}

/** The example shown on a first visit. Always the same. */
export function firstDemo(): Draft {
  return toDraft(DEMOS[0], 100, (p) => p);
}

/** A different drink each time, with small random price changes (up to 5%). */
export function randomDemo(currentName: string, rand: () => number = Math.random): Draft {
  const choices = DEMOS.filter((d) => d.name !== currentName);
  const demo = choices[Math.floor(rand() * choices.length)];
  const bottles = demo.bottles[Math.floor(rand() * demo.bottles.length)];
  return toDraft(demo, bottles, (p) => Math.max(1, Math.round(p * (0.95 + rand() * 0.1))));
}
