import type { Lang } from './lang-names.ts';
import type { Draft, Item } from './types.ts';

// Demo recipes for showing the app quickly. Amounts are realistic for each
// drink. Prices are rough Egyptian small-shop estimates in EGP, not quotes.
type Names = Record<Lang, string>;
type DemoItem = { names: Names; item: Item };
type Demo = { names: Names; bottleMl: number; bottles: number[]; sellingPrice: number; items: DemoItem[] };

const item = (
  en: string, ar: string, amount: number, unit: Item['unit'],
  packSize: number, packUnit: Item['packUnit'], packPrice: number,
): DemoItem => ({
  names: { en, ar },
  item: { name: en, amount: String(amount), unit, packSize: String(packSize), packUnit, packPrice: String(packPrice) },
});

const water = (ml: number) => item('Filtered water', 'ماء مفلتر', ml, 'ml', 19, 'L', 75);
const lid = (price: number) => item('Lid', 'غطاء', 1, 'pcs', 100, 'pcs', price);
const label = item('Label', 'ملصق', 1, 'pcs', 100, 'pcs', 120);

export const DEMOS: Demo[] = [
  {
    names: { en: 'Lemon mint', ar: 'ليمون بالنعناع' }, bottleMl: 330, bottles: [60, 100, 150], sellingPrice: 30,
    items: [
      item('Lemon juice', 'عصير ليمون', 45, 'ml', 1, 'L', 90),
      item('Sugar', 'سكر', 30, 'g', 1, 'kg', 35),
      item('Fresh mint', 'نعناع طازج', 3, 'g', 100, 'g', 10),
      water(255),
      item('Bottle 330 ml', 'زجاجة 330 مل', 1, 'pcs', 50, 'pcs', 225),
      lid(60), label,
    ],
  },
  {
    names: { en: 'Cold brew coffee', ar: 'قهوة باردة' }, bottleMl: 250, bottles: [40, 60, 80], sellingPrice: 65,
    items: [
      item('Ground coffee', 'بن مطحون', 22, 'g', 1, 'kg', 650),
      // More water than the bottle holds, because the grounds keep some of it.
      water(285),
      item('Glass bottle 250 ml', 'زجاجة زجاجية 250 مل', 1, 'pcs', 24, 'pcs', 288),
      lid(80), label,
    ],
  },
  {
    names: { en: 'Hibiscus (karkade)', ar: 'كركديه' }, bottleMl: 330, bottles: [80, 100, 200], sellingPrice: 28,
    items: [
      item('Dried hibiscus', 'كركديه مجفف', 9, 'g', 500, 'g', 130),
      item('Sugar', 'سكر', 32, 'g', 1, 'kg', 35),
      item('Lemon juice', 'عصير ليمون', 5, 'ml', 1, 'L', 90),
      water(320),
      item('Bottle 330 ml', 'زجاجة 330 مل', 1, 'pcs', 50, 'pcs', 225),
      lid(60), label,
    ],
  },
  {
    names: { en: 'Citrus electrolyte drink', ar: 'مشروب رياضي بالليمون' }, bottleMl: 500, bottles: [100, 150, 200], sellingPrice: 28,
    items: [
      item('Sugar', 'سكر', 18, 'g', 1, 'kg', 35),
      item('Salt', 'ملح', 600, 'mg', 1, 'kg', 12),
      item('Sodium citrate', 'سترات الصوديوم', 1, 'g', 500, 'g', 150),
      item('Potassium chloride', 'كلوريد البوتاسيوم', 400, 'mg', 250, 'g', 110),
      item('Citric acid', 'حمض الستريك', 1.2, 'g', 500, 'g', 85),
      item('Citrus flavor', 'نكهة حمضيات', 1, 'ml', 250, 'ml', 220),
      water(485),
      item('Bottle 500 ml', 'زجاجة 500 مل', 1, 'pcs', 50, 'pcs', 260),
      lid(60), label,
    ],
  },
];

// Gas, delivery and work, in EGP per bottle. Rounded to 5 for the whole batch.
const OTHER = { energyCost: 0.4, deliveryCost: 0.8, laborCost: 1.5 };

function toDraft(demo: Demo, bottles: number, priceOf: (p: number) => number, lang: Lang): Draft {
  const other = (perBottle: number) => String(Math.round((perBottle * bottles) / 5) * 5);
  return {
    recipeId: null, name: demo.names[lang], bottles: String(bottles), bottleMl: String(demo.bottleMl), overage: '5',
    currency: 'EGP', sellingPrice: String(demo.sellingPrice),
    energyCost: other(OTHER.energyCost), deliveryCost: other(OTHER.deliveryCost), laborCost: other(OTHER.laborCost),
    ingredients: demo.items.map((d) => ({ ...d.item, name: d.names[lang], packPrice: String(priceOf(Number(d.item.packPrice))) })),
  };
}

/** The example shown on a first visit. Always the same. */
export function firstDemo(lang: Lang = 'en'): Draft {
  return toDraft(DEMOS[0], 100, (p) => p, lang);
}

/** A different drink each time, with small random price changes (up to 5%). */
export function randomDemo(currentName: string, lang: Lang = 'en', rand: () => number = Math.random): Draft {
  const choices = DEMOS.filter((d) => !Object.values(d.names).includes(currentName));
  const demo = choices[Math.floor(rand() * choices.length)];
  const bottles = demo.bottles[Math.floor(rand() * demo.bottles.length)];
  return toDraft(demo, bottles, (p) => Math.max(1, Math.round(p * (0.95 + rand() * 0.1))), lang);
}

/** Shows a demo that is already on screen in another language. */
export function translateDemo(draft: Draft, lang: Lang): Draft {
  const names = new Map<string, string>();
  for (const d of DEMOS) for (const n of [d.names, ...d.items.map((i) => i.names)]) for (const v of Object.values(n)) names.set(v, n[lang]);
  const to = (s: string) => names.get(s) ?? s;
  return { ...draft, name: to(draft.name), ingredients: draft.ingredients.map((i) => ({ ...i, name: to(i.name) })) };
}
