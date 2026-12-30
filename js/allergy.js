// Food allergies and intolerances (1.1.0, full plan). The user ticks what to avoid in More > Allergies; those foods leave
// the meal plan (replaced by the closest safe food of the same group) and the swap lists, and get a warning in search.
// Two levels since P0-3: "contains" (the lists below) and "may contain" (MAY: depends on the recipe or the brand). Both stay out of
// the plan and the swaps; search shows which one it is. Food typed in by the user, or a product with no list, is shown as unknown.
// The lists come from the usual recipes and labels and still need a dietitian's review before launch.
// Tags follow the major food allergens lists (EU 14 / US FDA 9) plus common fruit allergies and fava beans (G6PD).
import { db } from './store.js';
import { L } from './i18n.js';
const DAIRY_LAC = ['milk_whole', 'milk_skim', 'milk_low', 'laban', 'yogurt', 'raib', 'labneh', 'quraish', 'white_cheese_lf', 'mozzarella', 'feta', 'cottage', 'kefir', 'protein_milk', 'whey', 'ice_cream', 'rice_pudding', 'saleeg', 'beleela', 'bechamel_pasta', 'fatta', 'basbousa', 'kunafa', 'pizza', 'chocolate', 'greek_yogurt'];
export const ALLERGENS = [
  // [key, names eg/ar/en, food ids]
  ['dairy', ['اللبن وكل منتجاته', 'الحليب وكل مشتقاته', 'Milk and all dairy'], [...DAIRY_LAC, 'romi', 'cheddar', 'butter', 'ghee', 'harees', 'cookies', 'donut', 'protein_bar', 'caesar', 'burrito']],
  ['lactose', ['اللاكتوز (سكر اللبن)', 'اللاكتوز (سكر الحليب)', 'Lactose'], DAIRY_LAC],
  ['gluten', ['الجلوتين (القمح والشوفان)', 'الغلوتين (القمح والشوفان)', 'Gluten (wheat, oats)'], ['bulgur', 'jareesh', 'freekeh', 'oats', 'bread_ww', 'bread_baladi', 'bread_pita_white', 'bread_fino', 'bread_samoli', 'bread_tamees', 'bread_ragag', 'bread_white', 'bagel', 'tortilla', 'pasta', 'vermicelli', 'cornflakes', 'couscous', 'bakhsamat', 'granola', 'koshary', 'bechamel_pasta', 'fatta', 'beleela', 'hawawshi', 'shawarma_chicken', 'harees', 'marqooq', 'burger', 'pizza', 'burrito', 'chicken_wrap', 'bolognese', 'caesar', 'luqaimat', 'kunafa', 'basbousa', 'cookies', 'donut', 'protein_bar']],
  ['egg', ['البيض', 'البيض', 'Eggs'], ['egg', 'egg_white', 'shakshuka', 'bechamel_pasta', 'cookies', 'donut', 'caesar']],
  ['fish', ['السمك', 'السمك', 'Fish'], ['tuna_water', 'hammour', 'sheri', 'kanad', 'tilapia', 'mullet', 'cod', 'salmon', 'sardines', 'mackerel', 'sushi', 'caesar']],
  ['shellfish', ['الجمبري والمأكولات البحرية', 'الروبيان والمأكولات البحرية', 'Shellfish'], ['shrimp', 'sushi']],
  ['peanut', ['الفول السوداني', 'الفول السوداني', 'Peanuts'], ['peanuts', 'peanut_butter']],
  ['nuts', ['المكسرات (لوز وكاجو وفستق وعين جمل)', 'المكسرات (لوز وكاجو وفستق وجوز)', 'Tree nuts'], ['almonds', 'cashews', 'pistachios', 'almond_butter', 'walnuts', 'granola', 'kunafa', 'beleela']],
  ['sesame', ['السمسم والطحينة', 'السمسم والطحينة', 'Sesame'], ['tahini', 'halawa', 'hummus', 'bread_samoli', 'bagel', 'falafel']],
  ['soy', ['الصويا', 'الصويا', 'Soy'], ['tofu', 'protein_bar', 'sushi']],
  ['fava', ['الفول (أنيميا الفول G6PD)', 'الفول (أنيميا الفول G6PD)', 'Fava beans (G6PD)'], ['ful', 'falafel']],
  ['legumes', ['البقوليات (عدس وحمص وفاصوليا)', 'البقوليات (عدس وحمص وفاصولياء)', 'Legumes (lentils, chickpeas, beans)'], ['lentils', 'lentil_soup', 'chickpeas', 'white_beans', 'black_beans', 'hummus', 'koshary', 'ful', 'falafel', 'peas', 'tofu', 'peanuts', 'peanut_butter', 'burrito']],
  ['strawberry', ['الفراولة', 'الفراولة', 'Strawberries'], ['strawberries']],
  ['kiwi', ['الكيوي', 'الكيوي', 'Kiwi'], ['kiwi']],
  ['banana', ['الموز', 'الموز', 'Banana'], ['banana']],
  ['stone', ['الخوخ والمشمش والكريز', 'الخوخ والمشمش والكرز', 'Peach, apricot and cherries'], ['peach', 'apricot', 'cherries']],
  ['citrus', ['الموالح (برتقال ويوسفي)', 'الحمضيات (برتقال ويوسفي)', 'Citrus'], ['orange', 'mandarin', 'orange_juice']],
  ['mango', ['المانجا', 'المانجو', 'Mango'], ['mango']],
  ['pineapple', ['الأناناس', 'الأناناس', 'Pineapple'], ['pineapple']],
  ['apple', ['التفاح والكمترى', 'التفاح والكمثرى', 'Apple and pear'], ['apple', 'pear']],
  ['melon', ['البطيخ والكانتلوب', 'البطيخ والشمام', 'Watermelon and melon'], ['watermelon', 'cantaloupe']],
  ['avocado', ['الأفوكادو', 'الأفوكادو', 'Avocado'], ['avocado']]
];
// food id -> what it may contain on top of the lists above. Every mixed dish has an entry; [] = nothing expected.
export const MAY = {
  ful: ['sesame'], falafel: ['gluten'], lentils: [], lentil_soup: ['gluten', 'dairy'], chickpeas: [], white_beans: [], black_beans: [], hummus: [], koshary: ['egg'], mahshi: ['dairy'], bechamel_pasta: [], fatta: ['sesame', 'nuts'],
  shakshuka: ['dairy'], beleela: [], hawawshi: ['sesame', 'soy', 'dairy'], shawarma_chicken: ['dairy', 'sesame', 'egg', 'soy'], kabsa_chicken: ['nuts', 'dairy'], mandi_lamb: ['nuts', 'dairy'], majboos: ['nuts', 'dairy'], marqooq: ['dairy'],
  harees: [], saleeg: ['nuts'], burger: ['dairy', 'egg', 'sesame', 'soy'], pizza: ['egg', 'soy', 'fish'], burrito: ['soy'], sushi: ['gluten', 'egg', 'sesame'], chicken_wrap: ['dairy', 'egg', 'sesame', 'soy'], bolognese: ['dairy', 'egg'], caesar: [], protein_bar: ['nuts', 'peanut', 'egg'],
  chocolate: ['nuts', 'peanut', 'soy', 'gluten'], ice_cream: ['egg', 'nuts', 'peanut', 'gluten', 'soy'], halawa: ['nuts'], luqaimat: ['dairy', 'egg', 'sesame'], kunafa: ['egg', 'peanut'], basbousa: ['nuts', 'egg'], rice_pudding: ['nuts'], cookies: ['nuts', 'peanut', 'soy'], donut: ['nuts', 'soy'],
  granola: ['dairy', 'peanut', 'soy', 'sesame'], bakhsamat: ['dairy', 'egg', 'sesame'], bread_ww: ['dairy', 'soy'], bread_white: ['dairy', 'soy'], bread_fino: ['dairy', 'egg'], bagel: ['egg'], pasta: ['egg'], vermicelli: ['egg'], cornflakes: ['nuts'],
  sausage_chicken: ['gluten', 'dairy', 'soy', 'egg'], sujuk_eg: ['gluten', 'soy'], turkey_slices: ['gluten', 'dairy', 'soy'], turkey_bacon: ['gluten', 'soy'], whey: ['soy'], peanuts: ['nuts'], peanut_butter: ['nuts'], almond_butter: ['peanut'], almonds: ['peanut'], cashews: ['peanut'], pistachios: ['peanut'], walnuts: ['peanut'], tahini: ['nuts']
};
const has = (key, id) => (ALLERGENS.find(a => a[0] === key) || [, , []])[2].includes(id);
// milk hidden in a dish also brings lactose, so the lactose list follows the dairy one
const mayHave = (key, id) => !has(key, id) && ((MAY[id] || []).includes(key) || (key === 'lactose' && ((MAY[id] || []).includes('dairy') || (id in MAY && has('dairy', id)))));
export const GROUPS = [['main', ['الأشهر', 'الأشهر', 'Most common'], ['dairy', 'lactose', 'gluten', 'egg', 'fish', 'shellfish', 'peanut', 'nuts', 'sesame', 'soy']], ['fruit', ['فواكه', 'فواكه', 'Fruits'], ['strawberry', 'kiwi', 'banana', 'stone', 'citrus', 'mango', 'pineapple', 'apple', 'melon', 'avocado']], ['other', ['حاجات تانية', 'أخرى', 'Other'], ['fava', 'legumes']]];
export const allergyName = k => { const a = ALLERGENS.find(x => x[0] === k); return a ? L(...a[1]) : k; };
export const myAllergies = () => Array.isArray(db.profile && db.profile.allergy) ? db.profile.allergy : [];
let cacheKey = '', cacheSet = new Set();
export function blockedSet() {
  const mine = myAllergies(); const k = mine.join(',');
  if (k !== cacheKey) { cacheKey = k; cacheSet = new Set(); ALLERGENS.forEach(([key, , ids]) => { if (!mine.includes(key)) return; ids.forEach(i => cacheSet.add(i)); Object.keys(MAY).forEach(i => { if (mayHave(key, i)) cacheSet.add(i); }); }); }
  return cacheSet;
}
export const isBlocked = id => blockedSet().has(id);
// which of my allergies a food has (for the warning in search)
export const allergiesOf = id => myAllergies().filter(k => has(k, id));
export const maybeOf = id => myAllergies().filter(k => mayHave(k, id));
// a scanned product (Open Food Facts): { contains, may, known }. known = the product has an allergen or ingredient list there
const OFF = { milk: ['dairy', 'lactose'], gluten: ['gluten'], eggs: ['egg'], fish: ['fish'], crustaceans: ['shellfish'], molluscs: ['shellfish'], peanuts: ['peanut', 'legumes'], nuts: ['nuts'], 'sesame-seeds': ['sesame'], soybeans: ['soy', 'legumes'], lupin: ['legumes'], banana: ['banana'], kiwi: ['kiwi'], strawberry: ['strawberry'], mango: ['mango'], peach: ['stone'], apple: ['apple'], orange: ['citrus'] };
export function productAllergies(p) {
  const mine = myAllergies(), of = tags => { const k = new Set((tags || []).flatMap(t => OFF[String(t).replace(/^en:/, '')] || [])); return mine.filter(m => k.has(m)); };
  const contains = of(p.allergens_tags), may = of(p.traces_tags).filter(k => !contains.includes(k));
  return { contains, may, known: !!((p.allergens_tags || []).length || String(p.ingredients_text || '').trim()) };
}
