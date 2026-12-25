import type { Unit } from '../../core/types.ts';

// Rough small-shop prices in Egypt, in EGP. They are estimates to start from,
// never quotes, and the app marks every price that comes from here as estimated.
export type CatalogEntry = {
  match: RegExp;
  packSize: number;
  packUnit: Unit;
  price: number;
  /** Grams in 1 ml, for turning spoons, cups and ml into weight and back. */
  density?: number;
  /** Price of one piece, when a recipe counts it ("2 lemons"). */
  piece?: number;
};

const e = (match: RegExp, packSize: number, packUnit: Unit, price: number, more: Partial<CatalogEntry> = {}): CatalogEntry =>
  ({ match, packSize, packUnit, price, ...more });

// Order matters: the more exact names come first ("coconut water" before "water").
export const CATALOG: CatalogEntry[] = [
  // Packaging
  e(/\b(glass bottle)\b|زجاج[ةه] زجاج/i, 24, 'pcs', 288),
  e(/\b(alumin\w* can|empty can|cans?)\b|(^|\s)(ال)?(كانز?|علب[ةه])(\s|$)/i, 100, 'pcs', 750),
  e(/\b(lids?|caps?|closures?|corks?|crown)\b|غطاء|غطا|أغطي[ةه]/i, 100, 'pcs', 60),
  e(/\b(labels?|stickers?|sleeves?)\b|ملصق|ليبل|استيكر/i, 100, 'pcs', 120),
  e(/\b(straws?)\b|شفاط|ماص[ةه]/i, 100, 'pcs', 40),
  e(/\b(cups?|jars?)\b|برطمان|كوباي[ةه]/i, 50, 'pcs', 200),
  e(/\b(cartons?|box(es)?)\b|كرتون/i, 10, 'pcs', 150),
  e(/\b(bottles?|pouch(es)?)\b|زجاج[ةه]|زجاجات|عبو[ةه]/i, 50, 'pcs', 225),

  // Active ingredients and vitamins
  e(/caffeine|كافيين|كافين/i, 100, 'g', 350, { density: 0.6 }),
  e(/taurine|تورين/i, 500, 'g', 550, { density: 0.7 }),
  e(/glucuronolactone|جلوكورونولاكتون|جلوكورونولاكتون/i, 250, 'g', 700),
  e(/inositol|اينوزيتول|إينوزيتول/i, 250, 'g', 450),
  e(/carnitine|كارنيتين/i, 250, 'g', 600),
  e(/creatine|كرياتين/i, 300, 'g', 900),
  e(/theanine|ثيانين/i, 50, 'g', 600),
  e(/beta.?alanine|بيتا.?ألانين/i, 300, 'g', 750),
  e(/\bbcaa\b|leucine|valine|isoleucine/i, 300, 'g', 900),
  e(/arginine|citrulline|tyrosine|glutamine/i, 250, 'g', 650),
  e(/whey|protein powder|بروتين/i, 1, 'kg', 1800, { density: 0.45 }),
  e(/collagen|كولاجين/i, 300, 'g', 900),
  e(/ginseng|جنسنج|جينسنج/i, 100, 'g', 450),
  e(/guarana|جوارانا/i, 250, 'g', 500),
  e(/b\s?-?12\b|cobalamin|ب\s?12/i, 1, 'g', 400),
  e(/b\s?-?6\b|pyridoxine|ب\s?6(?!\d)/i, 25, 'g', 200),
  e(/b\s?-?5\b|pantothen|بانتوثيني/i, 100, 'g', 350),
  e(/b\s?-?3\b|niacin|nicotinamide|نياسين/i, 100, 'g', 250),
  e(/b\s?-?2\b|riboflavin|ريبوفلافين/i, 25, 'g', 250),
  e(/b\s?-?1\b(?!\d)|thiamin|ثيامين/i, 25, 'g', 200),
  e(/folic|folate|biotin|فوليك|بيوتين/i, 10, 'g', 250),
  e(/vitamin\s?c\b|ascorb|فيتامين (سي|ج)|أسكوربيك|اسكوربيك/i, 250, 'g', 220),
  e(/vitamin\s?[ade]\b|vitamin d3/i, 25, 'g', 400),
  e(/vitamin|فيتامين/i, 100, 'g', 400),

  // Acids, salts, additives
  e(/potassium sorbate|سوربات/i, 250, 'g', 120),
  e(/sodium benzoate|بنزوات/i, 250, 'g', 90),
  e(/sodium citrate|trisodium|سترات الصوديوم/i, 500, 'g', 150),
  e(/potassium citrate|سترات البوتاسيوم/i, 250, 'g', 160),
  e(/magnesium|مغنسيوم|ماغنسيوم/i, 250, 'g', 180),
  e(/calcium|كالسيوم/i, 250, 'g', 130),
  e(/zinc|زنك/i, 100, 'g', 180),
  e(/potassium|بوتاسيوم/i, 250, 'g', 110),
  e(/(sodium )?bicarbonate|baking soda|بيكربونات/i, 500, 'g', 30, { density: 0.9 }),
  e(/malic|ماليك/i, 500, 'g', 180),
  e(/tartaric|lactic|phosphoric|طرطريك|لاكتيك/i, 500, 'g', 180),
  e(/citric|acidulant|ملح ليمون|ستريك|سيتريك/i, 500, 'g', 85, { density: 0.9 }),
  e(/xanthan|زانثان/i, 100, 'g', 120),
  e(/pectin|gum arabic|stabili[sz]er|emulsifier|بكتين|صمغ/i, 250, 'g', 250),
  e(/caramel colou?r|لون كراميل/i, 500, 'ml', 150),
  e(/colou?r(ing)?|\bdye\b|لون|ملون/i, 100, 'g', 80),
  e(/carbon dioxide|\bco2\b|ثاني أكسيد الكربون/i, 10, 'kg', 450),

  // Sweeteners
  e(/sucralose|سكرالوز|سوكرالوز/i, 50, 'g', 300),
  e(/acesulfame|ace.?k\b|aspartame|saccharin|أسيسولفام|أسبارتام|سكارين/i, 100, 'g', 250),
  e(/stevia|ستيفيا/i, 100, 'g', 300),
  e(/erythritol|xylitol|إريثريتول/i, 500, 'g', 350, { density: 0.85 }),
  e(/maltodextrin|مالتودكسترين/i, 1, 'kg', 120, { density: 0.55 }),
  e(/glucose|dextrose|جلوكوز/i, 1, 'kg', 75, { density: 0.65 }),
  e(/fructose|فركتوز/i, 1, 'kg', 160, { density: 0.8 }),
  e(/honey|عسل/i, 1, 'kg', 220, { density: 1.42 }),
  e(/brown sugar|سكر بني/i, 1, 'kg', 60, { density: 0.85 }),
  e(/(simple |sugar |corn |agave |maple |fruit )?syrup|شربات|سيرب/i, 1, 'L', 120, { density: 1.3 }),
  e(/sugar|sucrose|سكر/i, 1, 'kg', 35, { density: 0.85 }),
  e(/sweetener|محلي/i, 100, 'g', 250),

  // Flavors come before the fruit they are named after ("orange flavor")
  e(/vanilla|فانيليا/i, 100, 'ml', 90),
  e(/flavou?r|extract|essence|aroma|نكه[ةه]|مستخلص|طعم/i, 250, 'ml', 220),

  // Juices, fruit, dairy
  e(/coconut water|ماء جوز الهند/i, 1, 'L', 140),
  e(/coconut milk|حليب جوز الهند/i, 1, 'L', 160),
  e(/(lemon|lime) juice|(juice of|squeezed) (lemon|lime)s?|عصير (ال)?ليمون/i, 1, 'L', 90),
  e(/orange juice|عصير (ال)?برتقال/i, 1, 'L', 55),
  e(/pomegranate|رمان/i, 1, 'L', 110),
  e(/mango (pulp|puree|juice)|عصير (ال)?مانجو|لب (ال)?مانجو/i, 1, 'L', 95),
  e(/(pulp|puree|pur\u00e9e|concentrate)|مركز/i, 1, 'L', 130, { density: 1.1 }),
  e(/juice|عصير/i, 1, 'L', 70),
  e(/almond milk|oat milk|soy milk|حليب (اللوز|الشوفان)/i, 1, 'L', 120),
  e(/condensed milk|حليب مكثف/i, 370, 'g', 75, { density: 1.3 }),
  e(/milk powder|powdered milk|حليب بودر/i, 1, 'kg', 320, { density: 0.5 }),
  e(/milk|حليب|لبن/i, 1, 'L', 45),
  e(/yogh?urt|زبادي/i, 1, 'kg', 70, { density: 1.03 }),
  e(/cream|كريم[ةه]/i, 1, 'L', 220),
  e(/lemon|lime|ليمون/i, 1, 'kg', 45, { piece: 3 }),
  e(/orange|برتقال/i, 1, 'kg', 25, { piece: 5 }),
  e(/mango|مانجو/i, 1, 'kg', 60, { piece: 20 }),
  e(/strawberr|فراول[ةه]/i, 1, 'kg', 50, { density: 0.6 }),
  e(/banana|موز/i, 1, 'kg', 35, { piece: 5 }),
  e(/pineapple|أناناس/i, 1, 'kg', 90, { piece: 110 }),
  e(/apple|تفاح/i, 1, 'kg', 60, { piece: 11 }),
  e(/berr(y|ies)|توت/i, 1, 'kg', 250, { density: 0.6 }),
  e(/peach|guava|grape|kiwi|watermelon|خوخ|جواف[ةه]|عنب|كيوي|بطيخ/i, 1, 'kg', 45, { piece: 7 }),
  e(/dates?\b|تمر|بلح/i, 1, 'kg', 70, { piece: 1 }),
  e(/cucumber|خيار/i, 1, 'kg', 20, { piece: 3 }),

  // Coffee, tea, herbs, flavor
  e(/espresso|coffee|قهو[ةه]|بن(\s|$)/i, 1, 'kg', 650, { density: 0.35 }),
  e(/matcha|ماتشا/i, 100, 'g', 450, { density: 0.4 }),
  e(/tea ?bags?|فتل[ةه] شاي/i, 100, 'pcs', 90),
  e(/\btea\b|شاي/i, 250, 'g', 70, { density: 0.35 }),
  e(/cocoa|cacao|كاكاو/i, 500, 'g', 260, { density: 0.45 }),
  e(/hibiscus|karkad|كركدي[ةه]|كركديه/i, 500, 'g', 130, { density: 0.2 }),
  e(/mint|نعناع/i, 100, 'g', 10, { density: 0.1, piece: 0.2 }),
  e(/basil|rosemary|\bsage\b|ريحان|روزماري/i, 100, 'g', 15, { density: 0.1 }),
  e(/ginger|زنجبيل|جنزبيل/i, 500, 'g', 90, { density: 0.5 }),
  e(/turmeric|cinnamon|cardamom|clove|spice|كركم|قرف[ةه]|حبهان|هيل|قرنفل/i, 100, 'g', 60, { density: 0.5 }),
  e(/chia|شيا/i, 250, 'g', 110, { density: 0.65 }),
  e(/tamarind|carob|تمر هندي|خروب/i, 500, 'g', 60, { density: 0.7 }),
  e(/rose ?water|orange blossom|ماء (الورد|ورد|الزهر|زهر)/i, 250, 'ml', 35),
  e(/yeast|scoby|kefir|culture|خمير[ةه]/i, 100, 'g', 60),
  e(/vinegar|خل(\s|$)/i, 1, 'L', 30),
  e(/salt|sodium chloride|ملح/i, 1, 'kg', 12, { density: 1.2 }),
  e(/\bice\b|ثلج/i, 5, 'kg', 25, { density: 0.9 }),
  e(/(soda|sparkling|carbonated|seltzer|tonic)( water)?|صودا|ماء فوار|مياه غازي[ةه]/i, 1, 'L', 18),
  e(/\bwater\b|ماء|مياه|مي[ةه](\s|$)/i, 19, 'L', 75),
];

export const lookUp = (name: string) => CATALOG.find((c) => c.match.test(name)) ?? null;

export const isWater = (name: string) => lookUp(name) === CATALOG[CATALOG.length - 1];
export const isPackaging = (name: string) => CATALOG.indexOf(lookUp(name)!) >= 0 && CATALOG.indexOf(lookUp(name)!) < 8;
