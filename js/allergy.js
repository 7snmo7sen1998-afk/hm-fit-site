// Food allergies and intolerances (1.1.0, full plan). The user ticks what to avoid in More > Allergies; those foods leave
// the meal plan (replaced by the closest safe food of the same group) and the swap lists, and get a warning in search.
// Two levels since P0-3: "contains" (the lists below) and "may contain" (MAY: depends on the recipe or the brand). Both stay out of
// the plan and the swaps; search shows which one it is. Food typed in by the user, or a product with no list, is shown as unknown.
// The lists come from the usual recipes and labels and still need a dietitian's review before launch.
// Tags follow the major food allergens lists (EU 14 / US FDA 9) plus common fruit allergies and fava beans (G6PD).
import { db } from './store.js';
import { L } from './i18n.js';
const DAIRY_LAC = ['milk_whole', 'milk_skim', 'milk_low', 'laban', 'yogurt', 'raib', 'labneh', 'quraish', 'white_cheese_lf', 'mozzarella', 'feta', 'cottage', 'kefir', 'protein_milk', 'whey', 'ice_cream', 'rice_pudding', 'saleeg', 'beleela', 'bechamel_pasta', 'fatta', 'basbousa', 'kunafa', 'pizza', 'chocolate', 'greek_yogurt',
  'paneer', 'paneer_lf', 'chaas', 'lassi', 'masala_chai', 'tandoori_chicken', 'chicken_curry', 'butter_chicken', 'palak_paneer', 'paneer_masala', 'matar_paneer', 'chicken_biryani', 'raita', 'gulab_jamun', 'kheer', 'dal_makhani', 'beyaz_peynir', 'lor', 'halloumi', 'suzme', 'ayran', 'tarhana', 'manti', 'iskender', 'gozleme', 'borek', 'cacik', 'quark_low', 'quark', 'skyr', 'buttermilk', 'camembert', 'ricotta', 'goat_cheese', 'creme_fraiche', 'stamppot', 'quiche', 'lasagna', 'crepe', 'greek_salad', 'doner_sandwich', 'hazelnut_spread', 'stroopwafel', 'onion_soup'];
export const ALLERGENS = [
  // [key, names eg/ar/en, food ids]
  ['dairy', ['اللبن وكل منتجاته', 'الحليب وكل مشتقاته', 'Milk and all dairy'], [...DAIRY_LAC, 'romi', 'cheddar', 'butter', 'ghee', 'harees', 'cookies', 'donut', 'protein_bar', 'caesar', 'burrito', 'paratha', 'naan', 'dal_tadka', 'khichdi', 'pav_bhaji', 'tr_pilaf', 'kasar', 'ezogelin', 'kiymali_pide', 'croissant', 'gouda', 'emmental', 'parmesan', 'risotto', 'apple_cake']],
  ['lactose', ['اللاكتوز (سكر اللبن)', 'اللاكتوز (سكر الحليب)', 'Lactose'], DAIRY_LAC],
  ['gluten', ['الجلوتين (القمح والشوفان)', 'الغلوتين (القمح والشوفان)', 'Gluten (wheat, oats)'], ['bulgur', 'jareesh', 'freekeh', 'oats', 'bread_ww', 'bread_baladi', 'bread_pita_white', 'bread_fino', 'bread_samoli', 'bread_tamees', 'bread_ragag', 'bread_white', 'bagel', 'tortilla', 'pasta', 'vermicelli', 'cornflakes', 'couscous', 'bakhsamat', 'granola', 'koshary', 'bechamel_pasta', 'fatta', 'beleela', 'hawawshi', 'shawarma_chicken', 'harees', 'marqooq', 'burger', 'pizza', 'burrito', 'chicken_wrap', 'bolognese', 'caesar', 'luqaimat', 'kunafa', 'basbousa', 'cookies', 'donut', 'protein_bar',
    'roti', 'paratha', 'naan', 'upma', 'pav_bhaji', 'samosa', 'gulab_jamun', 'jalebi', 'simit', 'pide_bread', 'lavash', 'bulgur_pilaf', 'kofte', 'ezogelin', 'tarhana', 'lentil_kofte', 'cig_kofte', 'manti', 'lahmacun', 'kiymali_pide', 'iskender', 'gozleme', 'borek', 'baklava', 'rye_bread', 'rye_whole', 'baguette', 'crispbread', 'croissant', 'pretzel', 'muesli', 'spaetzle', 'gnocchi', 'onion_soup', 'quiche', 'lasagna', 'schnitzel', 'doner_sandwich', 'crepe', 'apple_cake', 'stroopwafel']],
  ['egg', ['البيض', 'البيض', 'Eggs'], ['egg', 'egg_white', 'shakshuka', 'bechamel_pasta', 'cookies', 'donut', 'caesar', 'egg_curry', 'kofte', 'menemen', 'borek', 'spaetzle', 'quiche', 'schnitzel', 'crepe', 'stroopwafel']],
  ['fish', ['السمك', 'السمك', 'Fish'], ['tuna_water', 'hammour', 'sheri', 'kanad', 'tilapia', 'mullet', 'cod', 'salmon', 'sardines', 'mackerel', 'sushi', 'caesar', 'rohu', 'pomfret', 'fish_curry', 'hamsi', 'seabass', 'seabream', 'salmon_smoked', 'trout', 'herring', 'plaice']],
  ['shellfish', ['الجمبري والمأكولات البحرية', 'الروبيان والمأكولات البحرية', 'Shellfish'], ['shrimp', 'sushi', 'mussels']],
  ['peanut', ['الفول السوداني', 'الفول السوداني', 'Peanuts'], ['peanuts', 'peanut_butter', 'poha']],
  ['nuts', ['المكسرات (لوز وكاجو وفستق وعين جمل)', 'المكسرات (لوز وكاجو وفستق وجوز)', 'Tree nuts'], ['almonds', 'cashews', 'pistachios', 'almond_butter', 'walnuts', 'granola', 'kunafa', 'beleela', 'paneer_masala', 'kheer', 'cig_kofte', 'baklava', 'hazelnuts', 'hazelnut_spread']],
  ['sesame', ['السمسم والطحينة', 'السمسم والطحينة', 'Sesame'], ['tahini', 'halawa', 'hummus', 'bread_samoli', 'bagel', 'falafel', 'simit']],
  ['soy', ['الصويا', 'الصويا', 'Soy'], ['tofu', 'protein_bar', 'sushi', 'soya_chunks', 'stroopwafel', 'hazelnut_spread']],
  ['fava', ['الفول (أنيميا الفول G6PD)', 'الفول (أنيميا الفول G6PD)', 'Fava beans (G6PD)'], ['ful', 'falafel']],
  ['legumes', ['البقوليات (عدس وحمص وفاصوليا)', 'البقوليات (عدس وحمص وفاصولياء)', 'Legumes (lentils, chickpeas, beans)'], ['lentils', 'lentil_soup', 'chickpeas', 'white_beans', 'black_beans', 'hummus', 'koshary', 'ful', 'falafel', 'peas', 'tofu', 'peanuts', 'peanut_butter', 'burrito',
    'dal_tadka', 'moong_dal', 'dal_makhani', 'rajma', 'chole', 'sambar', 'idli', 'dosa', 'masala_dosa', 'roasted_chana', 'khichdi', 'pakora', 'keema', 'matar_paneer', 'pav_bhaji', 'samosa', 'veg_pulao', 'soya_chunks', 'kuru_fasulye', 'nohut', 'ezogelin', 'lentil_kofte', 'pea_soup', 'lentil_stew', 'poha']],
  ['strawberry', ['الفراولة', 'الفراولة', 'Strawberries'], ['strawberries']],
  ['kiwi', ['الكيوي', 'الكيوي', 'Kiwi'], ['kiwi']],
  ['banana', ['الموز', 'الموز', 'Banana'], ['banana']],
  ['stone', ['الخوخ والمشمش والكريز', 'الخوخ والمشمش والكرز', 'Peach, apricot and cherries'], ['peach', 'apricot', 'cherries', 'plum', 'dried_apricot']],
  ['citrus', ['الموالح (برتقال ويوسفي)', 'الحمضيات (برتقال ويوسفي)', 'Citrus'], ['orange', 'mandarin', 'orange_juice']],
  ['mango', ['المانجا', 'المانجو', 'Mango'], ['mango']],
  ['pineapple', ['الأناناس', 'الأناناس', 'Pineapple'], ['pineapple']],
  ['apple', ['التفاح والكمترى', 'التفاح والكمثرى', 'Apple and pear'], ['apple', 'pear', 'apple_cake']],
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
  sausage_chicken: ['gluten', 'dairy', 'soy', 'egg'], sujuk_eg: ['gluten', 'soy'], turkey_slices: ['gluten', 'dairy', 'soy'], turkey_bacon: ['gluten', 'soy'], whey: ['soy'], peanuts: ['nuts'], peanut_butter: ['nuts'], almond_butter: ['peanut'], almonds: ['peanut'], cashews: ['peanut'], pistachios: ['peanut'], walnuts: ['peanut'], tahini: ['nuts'],
  roti: ['dairy'], paratha: [], naan: ['egg', 'sesame'], idli: [], dosa: ['dairy'], masala_dosa: ['dairy'], poha: ['nuts'], upma: ['nuts', 'dairy', 'legumes'], dal_tadka: [], moong_dal: ['dairy'], dal_makhani: [], rajma: ['dairy'], chole: ['dairy'], sambar: [], roasted_chana: ['peanut', 'nuts'], chicken_curry: ['nuts'], butter_chicken: ['nuts'], fish_curry: ['dairy'], egg_curry: ['dairy', 'nuts'], keema: ['dairy'], palak_paneer: ['nuts'], paneer_masala: [], matar_paneer: ['nuts'], aloo_gobi: ['dairy'], baingan_bharta: ['dairy'], bhindi_masala: ['dairy'], khichdi: [], chicken_biryani: ['nuts'], veg_pulao: ['dairy', 'nuts'], pav_bhaji: ['soy', 'egg', 'sesame'], samosa: ['dairy'], pakora: ['gluten'], raita: [], gulab_jamun: ['nuts', 'egg'], jalebi: ['dairy'], kheer: [], lassi: ['nuts'], makhana: ['dairy'],
  simit: ['dairy', 'egg'], pide_bread: ['dairy', 'egg', 'sesame'], lavash: ['dairy', 'soy'], bulgur_pilaf: ['dairy'], adana: ['gluten'], doner_beef: ['gluten', 'dairy', 'soy'], doner_chicken: ['gluten', 'dairy', 'soy'], sucuk: ['gluten', 'soy'], pastirma: ['gluten'], menemen: ['dairy'], kuru_fasulye: ['dairy'], nohut: ['dairy'], ezogelin: [], tarhana: ['egg'], lentil_kofte: [], cig_kofte: ['sesame', 'soy'], sarma: ['nuts'], biber_dolma: ['dairy'], karniyarik: ['dairy'], imam_bayildi: [], taze_fasulye: [], manti: ['egg'], lahmacun: ['dairy', 'sesame'], kiymali_pide: ['egg', 'sesame'], iskender: ['sesame', 'soy'], gozleme: ['egg'], borek: ['sesame'], cacik: [], coban: ['dairy'], baklava: ['dairy', 'egg', 'peanut'], lokum: ['nuts'], hazelnuts: ['peanut'], kofte: ['dairy'], tr_pilaf: ['gluten'],
  rye_bread: ['dairy', 'sesame'], rye_whole: ['dairy', 'sesame', 'nuts'], baguette: ['dairy', 'soy'], crispbread: ['dairy', 'sesame'], croissant: ['egg', 'nuts', 'soy'], pretzel: ['dairy', 'sesame'], muesli: ['nuts', 'dairy', 'peanut', 'soy', 'sesame'], spaetzle: ['dairy'], gnocchi: ['egg', 'dairy'], potato_salad: ['egg'], pea_soup: ['dairy'], lentil_stew: [], onion_soup: ['egg'], ratatouille: [], stamppot: [], quiche: [], lasagna: ['egg'], risotto: [], greek_salad: [], schnitzel: ['dairy'], doner_sandwich: ['sesame', 'soy', 'egg'], crepe: [], hazelnut_spread: ['peanut'], apple_cake: ['egg', 'nuts'], stroopwafel: ['nuts'], sunflower_seeds: ['nuts', 'peanut'], dried_apricot: ['nuts'], dried_figs: ['nuts'], salmon_smoked: [], soya_chunks: ['gluten']
};
const has = (key, id) => (ALLERGENS.find(a => a[0] === key) || [, , []])[2].includes(id);
// milk hidden in a dish also brings lactose, so the lactose list follows the dairy one
const mayHave = (key, id) => !has(key, id) && ((MAY[id] || []).includes(key) || (key === 'lactose' && ((MAY[id] || []).includes('dairy') || (id in MAY && has('dairy', id)))));
export const GROUPS = [['main', ['الأشهر', 'الأشهر', 'Most common'], ['dairy', 'lactose', 'gluten', 'egg', 'fish', 'shellfish', 'peanut', 'nuts', 'sesame', 'soy']], ['fruit', ['فواكه', 'فواكه', 'Fruits'], ['strawberry', 'kiwi', 'banana', 'stone', 'citrus', 'mango', 'pineapple', 'apple', 'melon', 'avocado']], ['other', ['حاجات تانية', 'أخرى', 'Other'], ['fava', 'legumes']]];
export const allergyName = k => { const a = ALLERGENS.find(x => x[0] === k); return a ? L(...a[1]) : k; };
export const myAllergies = () => Array.isArray(db.profile && db.profile.allergy) ? db.profile.allergy : [];
// Vegetarian: '' = eats everything, 'egg' = no meat, poultry or fish, 'noegg' = no eggs either. Milk stays. Parmesan is made with calf rennet.
const MEAT = ['chicken_breast', 'turkey_breast', 'turkey_slices', 'turkey_bacon', 'chicken_thigh', 'camel', 'beef_lean', 'beef_liver', 'gizzards', 'beef_mince_90', 'beef_mince_reg', 'lamb', 'ribeye', 'sausage_chicken', 'sujuk_eg', 'tuna_water', 'shrimp', 'hammour', 'sheri', 'kanad', 'tilapia', 'mullet', 'cod', 'salmon', 'sardines', 'mackerel',
  'tandoori_chicken', 'goat', 'rohu', 'pomfret', 'kofte', 'adana', 'doner_beef', 'doner_chicken', 'hamsi', 'seabass', 'seabream', 'sucuk', 'pastirma', 'salmon_smoked', 'trout', 'herring', 'plaice', 'mussels', 'veal', 'duck', 'parmesan', 'risotto',
  'bechamel_pasta', 'fatta', 'hawawshi', 'shawarma_chicken', 'kabsa_chicken', 'mandi_lamb', 'majboos', 'marqooq', 'harees', 'saleeg', 'burger', 'burrito', 'sushi', 'chicken_wrap', 'bolognese', 'caesar', 'mahshi', 'chicken_curry', 'butter_chicken', 'fish_curry', 'keema', 'chicken_biryani', 'biber_dolma', 'karniyarik', 'manti', 'lahmacun', 'kiymali_pide', 'iskender', 'lasagna', 'schnitzel', 'doner_sandwich'];
export const VEG_KINDS = ['', 'egg', 'noegg'];
export const vegOf = () => { const v = db.profile && db.profile.veg; return v === 'egg' || v === 'noegg' ? v : ''; };
export const notVeg = (id, v = vegOf()) => !!v && (MEAT.includes(id) || (v === 'noegg' && has('egg', id)));
let cacheKey = '', cacheSet = new Set();
export function blockedSet() {
  const mine = myAllergies(); const veg = vegOf(), k = veg + ':' + mine.join(',');
  if (k !== cacheKey) { cacheKey = k; cacheSet = new Set(veg ? MEAT.concat(veg === 'noegg' ? ALLERGENS.find(x => x[0] === 'egg')[2] : []) : []); ALLERGENS.forEach(([key, , ids]) => { if (!mine.includes(key)) return; ids.forEach(i => cacheSet.add(i)); Object.keys(MAY).forEach(i => { if (mayHave(key, i)) cacheSet.add(i); }); }); }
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
