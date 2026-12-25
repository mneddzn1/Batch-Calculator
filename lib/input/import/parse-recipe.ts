import calc from '../../core/calc.js';
import type { Draft, Item, Unit } from '../../core/types.ts';
import { isPackaging, isWater, lookUp } from './catalog.ts';
import { limit } from './read-file.ts';

// Turns a recipe someone wrote for people into the calculator's own fields.
// Works on rows of cells: an Excel row has many cells, a line of text has one.

/** Things worth telling the user about the result. The page translates these codes. */
export type ImportNote =
  | { code: 'assumedOne'; ml: number }        // no batch or serving size in the file
  | { code: 'assumedBatch'; liters: number }  // treated the whole recipe as one big batch
  | { code: 'addedWater' }
  | { code: 'addedPackaging' }
  | { code: 'noAmount'; count: number }
  | { code: 'noPrice'; count: number }
  | { code: 'skipped'; count: number };       // units we cannot use, such as IU

export type Parsed = { draft: Draft; notes: ImportNote[] };
type Words = { bottle: string; can: string; lid: string; label: string; water: string; recipe: string };

type Quantity = { value: number; unit: Unit | null; percent?: boolean };
type Found = Quantity & {
  name: string; packSize?: number; packUnit?: Unit; packPrice?: number; perBottle?: boolean; estimated?: boolean;
};

// ---------- Numbers and units ----------

const FRACTIONS: Record<string, string> = {
  '½': '1/2', '⅓': '1/3', '⅔': '2/3', '¼': '1/4', '¾': '3/4', '⅕': '1/5', '⅛': '1/8', '⅜': '3/8', '⅝': '5/8', '⅞': '7/8',
};

/** Arabic digits to 0-9, fractions to 1/2, odd spaces and dashes to normal ones. */
export function tidy(s: string): string {
  return s
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x660))
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x6f0))
    .replace(/٫/g, '.').replace(/٬/g, ',').replace(/٪/g, '%').replace(/،/g, ',')
    .replace(/[½⅓⅔¼¾⅕⅛⅜⅝⅞]/g, (f) => ` ${FRACTIONS[f]}`)
    .replace(/[\u064b-\u0652\u0640\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, '')
    .replace(/[–—−]/g, '-')
    .replace(/[\u00a0\u2000-\u200b]/g, ' ')
    .replace(/ +/g, ' ').trim();
}

const NUM = String.raw`(?:\d{1,6} \d{1,4}\/\d{1,4}|\d{1,6}\/\d{1,4}|\d[\d,]{0,14}(?:\.\d{1,9})?|\.\d{1,9})`;

/** Reads "1 1/2", "1,000", "0,5" and ".5". */
export function toNumber(s: string): number {
  const t = s.trim();
  const mixed = t.match(/^(?:(\d+) )?(\d+)\/(\d+)$/);
  if (mixed) return Number(mixed[1] ?? 0) + Number(mixed[2]) / Number(mixed[3]);
  // A comma is for thousands in "1,000" but a decimal point in "0,5" and "2,25".
  if (/^\d{1,3}(,\d{3})+(\.\d+)?$/.test(t) && !t.startsWith('0')) return Number(t.replace(/,/g, ''));
  if (/^\d+,\d+$/.test(t)) return Number(t.replace(',', '.'));
  return /^[\d.]+$/.test(t) ? Number(t) : NaN;
}

type UnitInfo = [RegExp, Unit, number];
const UNITS: UnitInfo[] = [
  [/^(kgs?|kilos?|kilograms?|كجم|كيلو ?جرام|كيلو ?غرام|كيلو|كغم?|كج)$/i, 'kg', 1],
  [/^(mcgs?|µg|μg|ugs?|micrograms?|ميكرو ?جرام|ميكرو ?غرام|مكجم)$/i, 'mg', 0.001],
  [/^(mgs?|milligrams?|مجم|ملجم|ملغم?|مغ|ملي ?جرام|ملليجرام|ملي ?غرام)$/i, 'mg', 1],
  [/^(g|gr|gs|gms?|grams?|grammes?|جم|جرام(ات)?|غرام(ات)?|غم?|ج)$/i, 'g', 1],
  [/^(ml|mls|cc|millilit(er|re)s?|مل|مللي(لتر)?|ملي ?لتر|ملليلتر|مم)$/i, 'ml', 1],
  [/^(cl)$/i, 'ml', 10],
  [/^(dl)$/i, 'ml', 100],
  [/^(l|lt|ltrs?|lit(er|re)s?|لتر(ات)?|لترين|ل)$/i, 'L', 1],
  [/^(tsps?|teaspoons?|teaspoonfuls?|معلق[ةه] صغير[ةه]|ملعق[ةه] صغير[ةه]|م ?ص)$/i, 'ml', 5],
  [/^(tbsps?|tbs|tablespoons?|tablespoonfuls?|معلق[ةه] كبير[ةه]|ملعق[ةه] كبير[ةه]|م ?ك)$/i, 'ml', 15],
  [/^(cups?|كوب|أكواب|اكواب|كوباي[ةه])$/i, 'ml', 240],
  [/^(fl\.? ?oz|fluid ounces?)$/i, 'ml', 29.5735],
  [/^(oz|ounces?|أونص[ةه])$/i, 'g', 28.3495],
  [/^(lbs?|pounds?|رطل)$/i, 'g', 453.592],
  [/^(pints?|pt)$/i, 'ml', 473.176],
  [/^(quarts?|qt)$/i, 'ml', 946.353],
  [/^(gallons?|gal|جالون)$/i, 'ml', 3785.41],
  [/^(pinch(es)?|dash(es)?|رش[ةه])$/i, 'g', 0.3],
  [/^(drops?|نقط[ةه]|نقاط)$/i, 'ml', 0.05],
  [/^(pcs?|pieces?|units?|each|ea|whole|slices?|leaves|leaf|sprigs?|bags?|sticks?|قطع[ةه]|قطع|حب[ةه]|حبات|شريح[ةه]|شرائح|ورق[ةه]|أوراق|عود|وحد[ةه])$/i, 'pcs', 1],
];

/** Finds a unit such as "mg" or "tbsp". Returns how to turn it into one of ours. */
export function toUnit(s: string): { unit: Unit; factor: number } | null {
  const t = s.trim().replace(/\.$/, '');
  const hit = UNITS.find(([re]) => re.test(t));
  return hit ? { unit: hit[1], factor: hit[2] } : null;
}

const UNIT_WORDS = String.raw`(?:fl\.? ?oz|fluid ounces?|كيلو ?[جغ]رام|ميكرو ?[جغ]رام|ملي ?[جغ]رام|ملي ?لتر|م[عل]+ق[ةه] (?:صغير[ةه]|كبير[ةه])|م ?[صك](?= )|[a-zA-Zµμ]+\.?|[\u0600-\u06ff]+)`;
const QTY_START = new RegExp(String.raw`^(${NUM})(?: ?(?:-|to|الى|إلى) ?(${NUM}))? ?(${UNIT_WORDS})?(?=$|[\s,(:-])`, 'i');
const QTY_END = new RegExp(String.raw`(${NUM})(?: ?(?:-|to|الى|إلى) ?(${NUM}))? ?(%|${UNIT_WORDS})\)?\.?$`, 'i');

/** The higher end of "2-3 g", because running short is worse than a little left over. */
const highest = (a: string, b?: string) => (b ? Math.max(toNumber(a), toNumber(b)) : toNumber(a));

function quantity(value: number, unitText: string | undefined): Quantity | null {
  if (!Number.isFinite(value)) return null;
  if (unitText === '%') return { value, unit: null, percent: true };
  if (!unitText) return { value, unit: null };
  const u = toUnit(unitText);
  return u ? { value: value * u.factor, unit: u.unit } : null;
}

// ---------- Lines that describe the batch, not an ingredient ----------

type Meta = {
  name?: string; bottleMl?: number; bottles?: number; basisMl?: number; perBottle?: boolean; sellingPrice?: number;
  currency?: string; overage?: number; energy?: number; delivery?: number; labor?: number; makes?: number; can?: boolean;
};

const CONTAINER = String.raw`(?:bottles?|cans?|servings?|drinks?|portions?|glasses|people|persons?|زجاج[ةه]|زجاجات|كانز?|علب[ةه]|علب|حصص|حص[ةه]|أشخاص|اشخاص|أفراد|كوب|أكواب)`;
const CURRENCY = String.raw`(?:egp|usd|eur|gbp|sar|aed|kwd|qar|le|l\.e\.?|\$|€|£|جنيه|ج\.?م\.?|ريال|درهم|دينار|دولار)`;
const CURRENCY_CODES: Record<string, string> = {
  '$': 'USD', '€': 'EUR', '£': 'GBP', le: 'EGP', 'l.e': 'EGP', 'l.e.': 'EGP', 'جنيه': 'EGP', 'ج.م': 'EGP', 'ج.م.': 'EGP', 'جم': 'EGP',
  'درهم': 'AED', 'دولار': 'USD',
};
const currencyCode = (s: string | undefined) => {
  const t = s?.trim().toLowerCase();
  return t ? CURRENCY_CODES[t] ?? (/^[a-z]{3}$/.test(t) ? t.toUpperCase() : undefined) : undefined;
};

const inMl = (value: string, unit: string) => {
  const q = quantity(toNumber(value), unit);
  if (!q || !q.unit) return undefined;
  // In "makes 64 oz" the ounces are for liquid.
  if (/^(oz|ounces?)$/i.test(unit.trim())) return toNumber(value) * 29.5735;
  const base = calc.toBase(q.value, q.unit);
  return base.unit === 'ml' ? base.amount : undefined;
};

const re = (source: string) => new RegExp(source, 'i');
const N = `(${NUM})`;
const U = `(${UNIT_WORDS})`;
const SEP = String.raw`\s*[:=\-]?\s*`;

/** Tries to read a line as information about the batch. Returns true if it was. */
function readMeta(line: string, meta: Meta): boolean {
  let m: RegExpMatchArray | null;
  const start = (words: string) => String.raw`^(?:${words})`;

  if ((m = line.match(re(start(String.raw`recipe(?: name)?|product(?: name)?|drink(?: name)?|name|اسم (?:ال)?(?:وصف[ةه]|منتج|مشروب)|الوصف[ةه]`) + String.raw`\s*[:=]\s*(.+)$`)))) {
    meta.name = m[1].trim(); return true;
  }
  if ((m = line.match(re(start(String.raw`(?:suggested |target )?(?:selling|sale|sell|retail|shelf)(?: price)?|price per (?:bottle|can|unit)|سعر (?:ال)?بيع|سعر (?:ال)?(?:زجاج[ةه]|علب[ةه])`) + String.raw`[^:=\d$€£]*[:=]?\s*(${CURRENCY})?\s*${N}\s*(${CURRENCY})?`)))) {
    meta.sellingPrice = toNumber(m[2]); meta.currency = currencyCode(m[1]) ?? currencyCode(m[3]) ?? meta.currency; return true;
  }
  if ((m = line.match(re(start('currency|العمل[ةه]') + SEP + '([A-Za-z]{3})$')))) { meta.currency = m[1].toUpperCase(); return true; }
  if ((m = line.match(re(start(String.raw`extra[^:]*|overage|waste|wastage|هالك|زياد[ةه][^:]*|فاقد`) + String.raw`\s*[:=]?\s*${N}\s*%?$`)))) { meta.overage = toNumber(m[1]); return true; }
  const cost = (words: string) => line.match(re(start(words) + String.raw`[^:=\d]*[:=]\s*(?:${CURRENCY})?\s*${N}\s*(?:${CURRENCY})?$`));
  if ((m = cost('gas|electricity|energy cost|utilities|غاز|كهرباء|الغاز'))) { meta.energy = toNumber(m[1]); return true; }
  if ((m = cost('delivery|shipping|transport|توصيل|التوصيل|نقل|شحن'))) { meta.delivery = toNumber(m[1]); return true; }
  if ((m = cost('labou?r|your work|work|wages|عمال[ةه]|أجر|الشغل|شغلك'))) { meta.labor = toNumber(m[1]); return true; }

  // "Per 100 ml", "per litre", "amounts per 250 ml can", "لكل 100 مل"
  if ((m = line.match(re(String.raw`^(?:[\w\s]{0,40}\b)?(?:per|for (?:each|every|one)|each|لكل|في كل|كل)\s+(?:${N}\s*)?${U}(?:\s+(?:of|${CONTAINER}|drink|product|finished)[\w\s]*)?\s*:?$`)))) {
    const ml = inMl(m[1] ?? '1', m[2]);
    if (ml) { meta.basisMl = ml; if (re(`(?:^|\\s)${CONTAINER}`).test(line)) { meta.bottleMl = ml; meta.perBottle = true; } return true; }
    if (re(`^${CONTAINER}$`).test(m[2])) { meta.perBottle = true; return true; }
  }
  if ((m = line.match(re(String.raw`^(?:amounts? |quantity |ingredients )?(?:per|for (?:one|each|1))\s+(${CONTAINER})\s*(?:\(?\s*${N}\s*${U}\s*\)?)?\s*:?$`)))) {
    meta.perBottle = true;
    const ml = m[2] ? inMl(m[2], m[3]) : undefined;
    if (ml) meta.bottleMl = ml;
    return true;
  }
  // "Serving size: 250 ml", "Bottle size (ml): 330", "Volume 500 ml"
  if ((m = line.match(re(start(String.raw`(?:serving|bottle|can|container|pack|unit)\s*(?:size|volume|capacity)|net volume|volume|size|حجم (?:ال)?(?:زجاج[ةه]|عبو[ةه]|علب[ةه]|كان|حص[ةه])|السع[ةه]`)
    + String.raw`\s*(?:\(\s*${U}\s*\))?\s*[:=\-]?\s*(?:1 (?:can|bottle)\s*)?\(?\s*${N}\s*${U}?`)))) {
    const ml = inMl(m[2], m[3] ?? m[1] ?? 'ml');
    if (ml) { meta.bottleMl = ml; return true; }
  }
  // "Makes 20 bottles of 330 ml", "Yield: 10 L", "Batch size 100 liters", "Serves 4", "يكفي 10 زجاجات"
  if ((m = line.match(re(start(String.raw`makes?|yields?|serves?|servings?|batch(?: size| volume)?|total(?: volume| yield)?|for|produces?|quantity made|bottles(?: to make)?|number of (?:bottles|cans)|cans|يكفي|تكفي|ينتج|تنتج|الناتج|الكمي[ةه] الناتج[ةه]|عدد (?:ال)?(?:زجاجات|علب|حصص)|حجم (?:ال)?(?:دفع[ةه]|كمي[ةه])|لعمل|ل`)
    + String.raw`\s*(?:is|of|about|approx\.?|around|حوالي)?${SEP}${N}\s*(${CONTAINER}|${UNIT_WORDS})?(?:\s*(?:of|x|×|\(|،|,|@|بحجم|سع[ةه])?\s*(?:about\s*)?${N}\s*${U})?`)))) {
    const count = toNumber(m[1]);
    const second = m[3] ? inMl(m[3], m[4]) : undefined;
    const ml = m[2] ? inMl(m[1], m[2]) : undefined;
    const isCount = !m[2] ? /^(serves?|servings?|bottles|number|cans|عدد|يكفي|تكفي)/i.test(line) : re(`^${CONTAINER}$`).test(m[2]);
    if (isCount && Number.isInteger(count) && count > 0) {
      if (/^(bottles|number|cans|عدد)/i.test(line)) meta.bottles = count; else meta.makes = count;
      if (second) meta.bottleMl = second;
      return true;
    }
    if (ml) { meta.basisMl = ml; return true; }
  }
  return false;
}

// ---------- Ingredient lines ----------

const STOP = /^(#+\s*)?(instructions?|method|directions?|steps|preparation|procedure|how to (make|prepare)|notes?|طريق[ةه] (ال)?(تحضير|عمل)|الطريق[ةه]|الخطوات|التحضير|ملاحظات)[\s:]*$/i;
// Rows of a nutrition label that repeat ingredients already listed, or are not ingredients.
const NOT_INGREDIENT = /^(total |of which |saturated )*(calories|energy|kcal|kj|proteins?|fats?|saturates|trans fat|carbohydrates?|carbs|fib(er|re)|cholesterol|sodium|daily value|rda|nrv|ph|brix|abv|temperature|time|shelf life|total|subtotal|sum|السعرات|طاق[ةه]|دهون|كربوهيدرات|الإجمالي|المجموع)(?=$|[\s:,(])/i;

const cleanName = (s: string) => s
  .replace(/^[\s\-*•·●▪◦>–:,.()\]]+|[\s\-:=,.(\[]+$/g, '')
  .replace(/^(of|من)\s+/i, '')
  .replace(/^(ingredients?|المكونات|مكونات)\s*:\s*/i, '')
  .replace(/\s+/g, ' ').slice(0, 80).trim();

/** Reads a price such as "35 EGP per kg", "1 kg = 35 EGP" or "500 g for 85 EGP" and removes it from the line. */
function takePrice(line: string): { line: string; price: Partial<Found> } {
  const forms: [RegExp, number, number | null, number][] = [
    // [pattern, group of price, group of pack size, group of pack unit]
    [re(String.raw`[@(,;·\-]?\s*(?:${CURRENCY})?\s*${N}\s*(?:${CURRENCY})\s*(?:\/|per|for|لل|لكل|ل)\s*(?:${N})?\s*(kg|g|mg|l|ml|pcs?|piece|liter|litre|kilo|كيلو|كجم|جم|لتر|مل|قطع[ةه])\)?`), 1, 2, 3],
    [re(String.raw`[@(,;·\-]?\s*${N}\s*(kg|g|mg|l|ml|pcs?|pieces?|liter|litre|kilo|كيلو|كجم|جم|لتر|مل|قطع[ةه])\s*(?:=|for|at|costs?|ب|بـ|بسعر)\s*(?:${CURRENCY})?\s*${N}\s*(?:${CURRENCY})\)?`), 3, 1, 2],
  ];
  for (const [pattern, p, size, unit] of forms) {
    const m = line.match(pattern);
    if (!m) continue;
    const packUnit = toUnit(m[unit]);
    if (!packUnit) continue;
    return {
      line: (line.slice(0, m.index) + ' ' + line.slice(m.index! + m[0].length)).replace(/ +/g, ' ').trim(),
      price: { packPrice: toNumber(m[p]), packSize: (size && m[size] ? toNumber(m[size]) : 1) * packUnit.factor, packUnit: packUnit.unit },
    };
  }
  return { line, price: {} };
}

/** Reads "250 g sugar", "Taurine: 1000 mg", "Sugar (27 g)", "Citric acid 0.7%" and "2 lemons". */
function readLine(raw: string): Found | 'skipped' | null {
  // Remove bullets and list numbers, but keep amounts such as "1.5 g".
  let line = raw.replace(/^[\s\-*•·●▪◦>]+/, '').replace(/^\(?\d{1,2}[.)]\s+(?=\D|\d)/, '').trim();
  // "a pinch of salt" and "معلقة صغيرة سكر" mean one.
  line = line.replace(/^(?:an?|one) (?=(?:pinch|dash|drop|cup|teaspoon|tablespoon|tsp|tbsp|piece|slice)\b)/i, '1 ')
    .replace(/^(?=(?:م[عل]+ق[ةه] (?:صغير|كبير)|كوب |كوباي[ةه] |رش[ةه] ))/, '1 ');
  if (!line || !/\d/.test(line)) return null;
  const taken = takePrice(line);
  line = taken.line;
  // "Vitamin B12 (cyanocobalamin) 5 mcg (200% RDA)": the last bracket is only a comment.
  line = line.replace(/\s*\((?=[^)]*(?:rda|nrv|dv|daily|optional|اختياري))[^)]*\)/gi, '').trim();

  let m = line.match(QTY_START);
  if (m) {
    const rest = line.slice(m[0].length);
    const q = quantity(highest(m[1], m[2]), m[3]);
    if (q && m[3]) {
      const name = cleanName(rest);
      if (name && /\p{L}/u.test(name)) return { ...q, name, ...taken.price };
    } else {
      // "2 lemons": a count with no unit. Only for short lines, so "10 minutes later" is not food.
      const name = cleanName(line.slice(m[1].length));
      const known = lookUp(name);
      if (known && (known.piece || known.packUnit === 'pcs') && name.split(' ').length <= 5) {
        return { value: highest(m[1], m[2]), unit: 'pcs', name, ...taken.price };
      }
    }
  }
  m = line.match(QTY_END) ?? line.match(re(String.raw`(${NUM})(?: ?- ?(${NUM}))? ?(%|${UNIT_WORDS})\)?\s*\([^)]*\)$`));
  if (m && m.index! > 0) {
    const name = cleanName(line.slice(0, m.index));
    if (!name || !/\p{L}{2}/u.test(name) || name.split(' ').length > 8) return null;
    if (/^(iu|ui)$/i.test(m[3])) return 'skipped';
    const q = quantity(highest(m[1], m[2]), m[3]);
    if (q) return { ...q, name, ...taken.price };
  }
  return null;
}

// ---------- Tables ----------

type Column = 'name' | 'amount' | 'unit' | 'percent' | 'packSize' | 'packUnit' | 'packPrice';
type Header = { row: number; at: Partial<Record<Column, number>>; amountUnit?: Unit; amountFactor?: number; priceUnit?: Unit };

const HEADERS: [Column, RegExp][] = [
  ['packSize', /^(shop )?pack(age|et)? ?size|^pack$|^package$|^purchase size|حجم (ال)?(عبو[ةه]|باك)/i],
  ['packUnit', /^pack(age)? ?unit|وحد[ةه] (ال)?(عبو[ةه]|باك)/i],
  ['packPrice', /price|^cost|السعر|سعر|التكلف[ةه]|تكلف[ةه]/i],
  ['name', /^(ingredients?|items?|name|components?|materials?|raw materials?|substance|nutrients?|المكونات?|مكونات?|الصنف|صنف|الماد[ةه]|الخامات?|الاسم|البند)/i],
  ['percent', /%|percent|\bw\/[vw]\b|نسب[ةه]/i],
  ['unit', /^(units?|uom|measure|الوحد[ةه]|وحد[ةه])$/i],
  ['amount', /amount|quantity|^qty|^dose|dosage|per (bottle|can|serving|lit|l\b|100|batch|250|330|500)|^value|^weight|^volume|الكمي[ةه]|كمي[ةه]|المقدار|مقدار|الوزن|لكل/i],
];

function findHeader(rows: string[][], meta: Meta): Header | null {
  for (let row = 0; row < Math.min(rows.length, 40); row++) {
    const cells = rows[row];
    if (cells.filter(Boolean).length < 2) continue;
    const at: Header['at'] = {};
    let extra: Partial<Header> = {};
    cells.forEach((cell, i) => {
      if (!cell || cell.length > 60) return;
      const hit = HEADERS.find(([column, pattern]) => pattern.test(cell) && at[column] === undefined);
      if (!hit) return;
      at[hit[0]] = i;
      if (hit[0] === 'amount') {
        // "Amount (mg)", "g per 100 ml", "mg/L", "Per bottle (g)"
        const inner = [...cell.matchAll(new RegExp(`${UNIT_WORDS}`, 'gi'))].map((x) => x[0]);
        const per = cell.match(re(String.raw`(?:per|\/|لكل)\s*(?:${N}\s*)?${U}`));
        const perMl = per ? inMl(per[1] ?? '1', per[2]) : undefined;
        if (perMl) { meta.basisMl = perMl; if (re(CONTAINER).test(cell)) { meta.bottleMl = perMl; meta.perBottle = true; } }
        else if (per && re(`^${CONTAINER}`).test(per[2])) meta.perBottle = true;
        const before = per ? cell.slice(0, per.index) + cell.slice(per.index! + per[0].length) : cell;
        const u = inner.map((w) => (before.includes(w) ? toUnit(w) : null)).find((x) => x && x.unit !== 'pcs');
        if (u) extra = { ...extra, amountUnit: u.unit, amountFactor: u.factor };
      }
      if (hit[0] === 'packPrice') {
        const per = cell.match(/(?:per|\/|لل|لكل) ?(kg|kilo|l|lit(?:er|re)|g|ml|piece|pc|كيلو|لتر|قطع[ةه])/i);
        const u = per && toUnit(per[1]);
        if (u) extra = { ...extra, priceUnit: u.unit };
      }
    });
    if (at.name !== undefined && (at.amount !== undefined || at.percent !== undefined)) return { row, at, ...extra };
  }
  return null;
}

function readTable(rows: string[][], header: Header, counts: { skipped: number; noAmount: number }): Found[] {
  const found: Found[] = [];
  const { at } = header;
  for (const cells of rows.slice(header.row + 1)) {
    const cell = (c: Column) => (at[c] === undefined ? '' : cells[at[c]!] ?? '');
    const name = cleanName(cell('name'));
    if (STOP.test(cells.filter(Boolean).join(' '))) break;
    if (!name || !/\p{L}/u.test(name) || NOT_INGREDIENT.test(name)) continue;
    // "Selling price | 45 | EGP" under the table is about the batch, not an ingredient.
    if (!lookUp(name) && readMeta(cells.filter(Boolean).join(' '), {})) continue;

    let q: Quantity | null = null;
    const amount = cell('amount');
    const alone = amount.match(new RegExp(`^${NUM}$`));
    if (alone) {
      const unitText = cell('unit');
      const u = unitText ? toUnit(unitText) : header.amountUnit ? { unit: header.amountUnit, factor: header.amountFactor! } : null;
      if (unitText === '%') q = { value: toNumber(amount), unit: null, percent: true };
      else if (unitText && !u) { counts.skipped++; continue; }
      else if (u) q = { value: toNumber(amount) * u.factor, unit: u.unit };
      else {
        // No unit anywhere: count packaging in pieces. For anything else, guessing would be wrong.
        const known = lookUp(name);
        q = known?.packUnit === 'pcs' ? { value: toNumber(amount), unit: 'pcs' } : null;
      }
    } else if (amount) {
      const m = amount.match(QTY_START);
      q = m && m[3] ? quantity(highest(m[1], m[2]), m[3]) : /%$/.test(amount) ? { value: toNumber(amount.slice(0, -1)), unit: null, percent: true } : null;
    }
    if (!q && cell('percent')) {
      const value = toNumber(cell('percent').replace('%', '').trim());
      if (Number.isFinite(value)) q = { value, unit: null, percent: true };
    }
    const item: Found = q && Number.isFinite(q.value) ? { ...q, name } : { value: NaN, unit: null, name };
    if (Number.isNaN(item.value)) counts.noAmount++;

    const price = toNumber(cell('packPrice').replace(re(CURRENCY), '').replace(re(CURRENCY), '').trim());
    if (Number.isFinite(price)) {
      const sizeText = cell('packSize');
      const size = sizeText.match(new RegExp(String.raw`^(${NUM}) ?(${UNIT_WORDS})?$`, 'i'));
      const u = toUnit(size?.[2] ?? cell('packUnit') ?? '') ?? (header.priceUnit ? { unit: header.priceUnit, factor: 1 } : null);
      if (size && (u || item.unit)) {
        Object.assign(item, { packPrice: price, packSize: toNumber(size[1]) * (u?.factor ?? 1), packUnit: u?.unit ?? item.unit! });
      } else if (header.priceUnit) Object.assign(item, { packPrice: price, packSize: 1, packUnit: header.priceUnit });
    }
    if (cells.some((c) => /^(estimated|estimate|تقديري)$/i.test(c))) item.estimated = true;
    found.push(item);
  }
  return found;
}

// ---------- Putting it together ----------

const round = (n: number) => Number(n.toPrecision(6));

/** An easy-to-read unit: 0.08 g becomes 80 mg. */
function pretty(amount: number, base: string): { amount: string; unit: Unit } {
  if (base === 'g' && amount > 0 && amount < 1) return { amount: String(round(amount * 1000)), unit: 'mg' };
  return { amount: String(round(amount)), unit: base as Unit };
}

export function parseRecipeRows(input: string[][], words: Words, fileName = ''): Parsed | null {
  const rows = limit(input).map((r) => r.map(tidy)).filter((r) => r.some(Boolean));
  const meta: Meta = {};
  const notes: ImportNote[] = [];
  const counts = { skipped: 0, noAmount: 0 };
  meta.can = rows.some((r) => /\b(per can|cans? of|1 can|one can|\d+ ?ml can|cans)\b|(^|\s)كانز?(\s|$)/i.test(r.join(' ')));

  const header = findHeader(rows, meta);
  const loose = header ? rows.slice(0, header.row) : rows;
  let found: Found[] = [];
  let title = '';

  for (const cells of loose) {
    const filled = cells.filter(Boolean);
    const line = filled.join(filled.length === 2 && !/[:=]$/.test(filled[0]) ? ': ' : ' ').slice(0, 400);
    if (STOP.test(line)) break;
    if (readMeta(line, meta)) continue;
    if (!header) {
      // "Ingredients: Water, Sugar 27 g, Taurine (0.4%), ..." all in one line
      const list = line.split(/[,;](?!\d{3})\s*(?![^(]*\))/).map((s) => s.trim()).filter(Boolean);
      if ((list.length >= 4 && list.length <= 60) || (/^(ingredients|المكونات|مكونات)\s*:/i.test(line) && list.length >= 2)) {
        for (const part of list) {
          const item = readLine(part);
          if (item === 'skipped') counts.skipped++;
          else if (item) { if (!NOT_INGREDIENT.test(item.name)) found.push(item); }
          else {
            const name = cleanName(part);
            if (name && !/\d/.test(name) && name.split(' ').length <= 5) { found.push({ name, value: NaN, unit: null }); counts.noAmount++; }
          }
        }
        continue;
      }
      const item = readLine(line);
      if (item === 'skipped') { counts.skipped++; continue; }
      if (item) { if (!NOT_INGREDIENT.test(item.name)) found.push(item); continue; }
    }
    if (!title && !found.length && /\p{L}{2}/u.test(line) && line.length <= 60 && !/^(ingredients?|المكونات|مكونات|calculations?|recipe|batch)\s*:?$/i.test(line)) title = line;
  }
  if (header) {
    for (const cells of rows.slice(header.row + 1)) {
      const filled = cells.filter(Boolean);
      // Notes under the table, such as "Selling price | 45 EGP". Never a real ingredient row.
      if (filled.length <= 3 && !lookUp(filled[0])) readMeta(filled.length === 2 ? filled.join(': ') : filled.join(' '), meta);
    }
    found = readTable(rows, header, counts);
  }
  if (!found.some((f) => Number.isFinite(f.value) && f.value > 0)) return null;

  // Spoons, cups and ml of a powder become grams, so they can be matched with a price.
  const items = found.map((f) => {
    if (!f.unit || !Number.isFinite(f.value)) return { ...f, base: '' };
    const { amount, unit } = calc.toBase(f.value, f.unit);
    const known = lookUp(f.name);
    const wanted = f.packUnit ? calc.toBase(1, f.packUnit).unit : known ? calc.toBase(1, known.packUnit).unit : unit;
    const density = known?.density ?? 1;
    if (unit === 'ml' && wanted === 'g' && known?.density) return { ...f, value: amount * density, base: 'g' };
    if (unit === 'g' && wanted === 'ml') return { ...f, value: amount / density, base: 'ml' };
    return { ...f, value: amount, base: unit };
  });

  // What volume are these amounts for?
  const liquid = items.reduce((n, i) => n + (i.base === 'ml' && !isPackaging(i.name) ? i.value : 0), 0);
  let bottleMl = meta.bottleMl;
  let scale = 1;
  const allPercent = items.every((i) => i.percent || !Number.isFinite(i.value) || isPackaging(i.name));
  if (meta.perBottle) {
    bottleMl ??= meta.basisMl ?? 330;
  } else if (meta.basisMl) {
    bottleMl ??= meta.makes ? meta.basisMl / meta.makes : 330;
    scale = bottleMl / meta.basisMl;
  } else if (meta.makes) {
    scale = 1 / meta.makes;
    bottleMl ??= liquid * scale >= 100 && liquid * scale <= 2000 ? Math.round((liquid * scale) / 10) * 10 : 330;
  } else if (allPercent) {
    bottleMl ??= 330;
  } else if (liquid > (bottleMl ?? 1000) * 1.3) {
    bottleMl ??= 330;
    scale = bottleMl / liquid;
    notes.push({ code: 'assumedBatch', liters: round(Number((liquid / 1000).toFixed(2))) });
  } else {
    if (!bottleMl) {
      bottleMl = liquid >= 150 ? Math.round(liquid / 10) * 10 : 330;
      notes.push({ code: 'assumedOne', ml: bottleMl });
    }
  }

  const draftItems: Item[] = [];
  let used = 0;
  for (const i of items) {
    const known = lookUp(i.name);
    let amount = i.value;
    let base = i.base;
    if (i.percent) {
      base = known && calc.toBase(1, known.packUnit).unit === 'ml' ? 'ml' : 'g';
      amount = (i.value / 100) * bottleMl;
    } else if (isPackaging(i.name) && base === 'pcs') {
      // "1 bottle" is per bottle even when the liquids are for the whole batch.
      amount = i.value === 1 ? 1 : i.value * scale;
    } else amount *= scale;

    const blank = !Number.isFinite(amount);
    if (!blank && base !== 'pcs') used += base === 'ml' ? amount : amount * 0.6;
    const shown = blank ? { amount: '', unit: (known?.packUnit === 'pcs' ? 'pcs' : known && calc.toBase(1, known.packUnit).unit === 'ml' ? 'ml' : 'g') as Unit } : pretty(amount, base);
    draftItems.push({
      name: i.name, ...shown,
      packSize: i.packSize ? String(round(i.packSize)) : '', packUnit: i.packUnit ?? shown.unit,
      packPrice: i.packPrice !== undefined && Number.isFinite(i.packPrice) ? String(i.packPrice) : '',
      ...(i.estimated ? { estimated: true } : {}),
    });
  }

  // Water is the rest of the bottle. Fill it in when the recipe leaves it out or gives no amount.
  const missing = Math.round(bottleMl - used);
  const water = draftItems.find((i) => isWater(i.name));
  if (missing > bottleMl * 0.1 && (!water || !water.amount)) {
    if (water) { Object.assign(water, { amount: String(missing), unit: 'ml' }); counts.noAmount--; }
    else draftItems.push({ name: words.water, amount: String(missing), unit: 'ml', packSize: '', packUnit: 'L', packPrice: '' });
    notes.push({ code: 'addedWater' });
  }
  if (!draftItems.some((i) => isPackaging(i.name))) {
    const piece = (name: string): Item => ({ name, amount: '1', unit: 'pcs', packSize: '', packUnit: 'pcs', packPrice: '' });
    if (meta.can) draftItems.push(piece(words.can));
    else draftItems.push(piece(words.bottle), piece(words.lid), piece(words.label));
    notes.push({ code: 'addedPackaging' });
  }
  if (counts.noAmount > 0) notes.push({ code: 'noAmount', count: counts.noAmount });
  if (counts.skipped > 0) notes.push({ code: 'skipped', count: counts.skipped });

  const text = (n: number | undefined) => (n && Number.isFinite(n) ? String(n) : '');
  return {
    notes,
    draft: {
      recipeId: null,
      name: (meta.name || title.replace(/^#+\s*|\s*[:\-]\s*$/g, '').replace(/\s+(recipe|formula|ingredients)$/i, '') || fileName.replace(/\.\w+$/, '').replace(/[_-]+/g, ' ') || words.recipe).slice(0, 80).trim(),
      bottles: String(meta.bottles && meta.bottles <= 1_000_000 ? meta.bottles : meta.makes && meta.makes >= 10 && meta.makes <= 1_000_000 ? meta.makes : 100),
      bottleMl: String(round(bottleMl)),
      overage: meta.overage !== undefined && meta.overage <= 100 ? String(meta.overage) : '5',
      currency: meta.currency ?? '',
      sellingPrice: text(meta.sellingPrice),
      energyCost: text(meta.energy), deliveryCost: text(meta.delivery), laborCost: text(meta.labor),
      ingredients: draftItems.slice(0, 60),
    },
  };
}
