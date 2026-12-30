// "My gym equipment" (1.1.0): a full list by category. Exercises that need something your gym doesn't have are swapped
// for the closest one you can do. Bodyweight moves always count. Older saves ('machine', 'cable' ...) still work.
import { L } from './i18n.js';
// [key, eg, ar, en, exercise ids that need it (empty = by equipment type)]
export const GYM = [
  ['free', ['أوزان حرة', 'أوزان حرة', 'Free weights'], [
    ['bar', 'بار وأطباق ومسند', 'بار وأقراص وحامل', 'Barbell, plates and rack'], ['db', 'دمبلز', 'دمبلز', 'Dumbbells'], ['kb', 'كيتل بل', 'كيتل بل', 'Kettlebells'],
    ['band', 'أستك مقاومة', 'أحزمة مقاومة', 'Resistance bands'], ['smith', 'سميث ماشين', 'جهاز سميث', 'Smith machine'], ['m_grip', 'ضاغط يد وبكرة ريست', 'ضاغط يد وبكرة رسغ', 'Hand gripper and wrist roller', ['p036', 'p037']]]],
  ['cable', ['كابلات', 'كابلات', 'Cables'], [
    ['m_cable', 'كابل (كروس أوفر)', 'كابل (كروس أوفر)', 'Cable station / crossover', ['e06', 'n02', 'n06', 'e19', 'e26', 'e29', 'n23', 'n28', 'e70', 'e103', 'n34', 'n37', 'e38', 'e87', 'n38', 'n42', 'n52', 'e105', 'e109', 'e116', 'n75', 'e61', 'e92', 'p002', 'p003', 'p020', 'p021', 'p030', 'p035', 'p045', 'p051', 'p052', 'p099']],
    ['m_lat', 'سحب عالي', 'سحب علوي', 'Lat pulldown', ['e13', 'e14', 'e100', 'n12', 'n19', 'p013']], ['m_crow', 'سحب أرضي (كابل)', 'سحب أرضي (كابل)', 'Seated cable row', ['e15', 'n13', 'n14']]]],
  ['legs', ['أجهزة الرجل', 'أجهزة الأرجل', 'Leg machines'], [
    ['m_press', 'ليج بريس', 'جهاز دفع الأرجل', 'Leg press', ['e49', 'n47', 'e112']], ['m_hack', 'هاك سكوات', 'هاك سكوات', 'Hack squat', ['e48']], ['m_pend', 'بندولم سكوات', 'بندولوم سكوات', 'Pendulum squat', ['n46']],
    ['m_ext', 'رجل أمامي', 'تمديد الأرجل', 'Leg extension', ['e50', 'p059']], ['m_lcurl', 'رجل خلفي نايم', 'ثني الأرجل منبطحًا', 'Lying leg curl', ['e51', 'p068']], ['m_scurl', 'رجل خلفي قاعد', 'ثني الأرجل جالسًا', 'Seated leg curl', ['e52']],
    ['m_abd', 'أبدكتور (فتح)', 'جهاز الإبعاد', 'Hip abduction', ['e104']], ['m_add', 'أدكتور (قفل)', 'جهاز التقريب', 'Hip adduction', ['e85']], ['m_thrust', 'جهاز هيب ثرست', 'جهاز هيب ثرست', 'Hip thrust machine', ['n55']],
    ['m_kick', 'جهاز رفس الجلوتس', 'جهاز ركل الأرداف', 'Glute kickback machine', ['n56']], ['m_hyper', 'ظهر سفلي (هايبر)', 'تمديد الظهر', 'Back extension bench', ['e21', 'e113']], ['m_rhyper', 'ريفرس هايبر', 'ريفرس هايبر', 'Reverse hyper', ['n76']],
    ['m_scalf', 'سمانة واقف', 'سمانة واقفًا', 'Standing calf raise', ['e56', 'p083']], ['m_secalf', 'سمانة قاعد', 'سمانة جالسًا', 'Seated calf raise', ['e57']],
    ['m_belt', 'بيلت سكوات (حزام)', 'سكوات بالحزام', 'Belt squat', ['p057']], ['m_ghd', 'جهاز GHD (جلوت هام)', 'جهاز GHD', 'Glute-ham bench (GHD)', ['p069']]]],
  ['upper', ['أجهزة الصدر والضهر والكتف', 'أجهزة الصدر والظهر والكتف', 'Chest, back and shoulder machines'], [
    ['m_chest', 'تشيست بريس', 'جهاز ضغط الصدر', 'Chest press', ['e04']], ['m_incl', 'تشيست بريس عالي', 'ضغط صدر مائل', 'Incline press machine', ['e73']], ['m_pec', 'بيك دك (فراشة)', 'جهاز الفراشة', 'Pec deck', ['e07', 'e74']],
    ['m_row', 'جهاز تجديف', 'جهاز تجديف', 'Row machine', ['e72', 'p015']], ['m_assist', 'جهاز عقلة ومتوازي مساعد', 'جهاز العقلة والمتوازي المساعد', 'Assisted pull-up / dip', ['n09', 'n10']], ['m_pullover', 'بول أوفر', 'بول أوفر', 'Pullover machine', ['n18']],
    ['m_shoulder', 'جهاز كتف أمامي', 'جهاز ضغط الكتف', 'Shoulder press machine', ['e24']], ['m_lat_r', 'جهاز رفرفة جانبي', 'جهاز رفرفة جانبية', 'Lateral raise machine', ['e102']], ['m_bic', 'جهاز باي', 'جهاز البايسبس', 'Biceps curl machine', ['n35', 'p046']], ['m_tri', 'جهاز تراي', 'جهاز الترايسبس', 'Triceps machine', ['e45', 'p050']], ['m_abs', 'جهاز بطن (كرنش)', 'جهاز البطن (كرنش)', 'Ab crunch machine', ['p098']]]],
  ['cardio', ['كارديو', 'كارديو', 'Cardio'], [
    ['m_tread', 'مشاية', 'جهاز المشي', 'Treadmill', ['e79', 'e80', 'n69']], ['m_bike', 'عجلة', 'دراجة ثابتة', 'Bike', ['e81', 'p101']], ['m_ellip', 'إليبتكال', 'إليبتكال', 'Elliptical', ['e82']], ['m_rower', 'جهاز تجديف كارديو', 'جهاز تجديف هوائي', 'Rowing machine', ['e84']], ['m_stair', 'سلم (ستير)', 'جهاز الدرج', 'Stair climber', ['n68']], ['m_rope', 'حبل نط', 'حبل قفز', 'Jump rope', ['e83']], ['m_sled', 'زلاجة دفع', 'زلاجة دفع', 'Push sled', ['p102']]]]
];
const NEED = {}; GYM.forEach(([, , items]) => items.forEach(it => (it[4] || []).forEach(id => { NEED[id] = it[0]; })));
export const gearItems = () => GYM.flatMap(g => g[2]);
export const gearName = k => { const it = gearItems().find(x => x[0] === k); return it ? L(it[1], it[2], it[3]) : k; };
// ---------- training at home ----------
// a chair, a sofa, a wall, a step, a towel and a backpack are in every home, so they are never asked for
export const HOME = [['h_db', 'دمبلز', 'دمبلز', 'Dumbbells'], ['h_band', 'أستك مقاومة', 'أحزمة مقاومة', 'Resistance bands'], ['h_bar', 'عقلة', 'عارضة عقلة', 'Pull-up bar'], ['h_bench', 'بنش', 'مقعد تمرين', 'Bench'], ['h_kb', 'كيتل بل', 'كيتل بل', 'Kettlebell']];
const H_BAR = new Set(['e12', 'n11', 'p012', 'n31', 'e59', 'n63', 'p100', 'n20']), H_BENCH = new Set(['e02', 'e05', 'e11', 'e67', 'n01', 'n04', 'e101', 'n27', 'e37', 'n36', 'p022', 'p008', 'p001', 'n67']);
const H_NO = new Set(['e10', 'n41', 'n64', 'n53', 'e63', 'e91', 'e99', 'p036', 'p037', 'p102']), H_ANY = new Set(['n44', 'p060', 'n71', 'e122']); // H_ANY: a dumbbell does the same job as the kettlebell
export function homeOk(x, list) {
  if (!x || x.own || H_NO.has(x.id) || ['bar', 'machine', 'cable', 'smith'].includes(x.eq)) return false; const has = k => list.includes(k);
  return (!H_BAR.has(x.id) || has('h_bar')) && (!H_BENCH.has(x.id) || has('h_bench')) && (x.eq !== 'db' || has('h_db')) && (x.eq !== 'band' || has('h_band')) && (x.eq !== 'kb' || has('h_kb') || (H_ANY.has(x.id) && has('h_db')));
}
// can this exercise be done with this gym? (no list = everything). { home: [...] } = at home with these things
export function gearOk(x, gear) {
  if (!x) return false; if (gear && gear.home) return homeOk(x, gear.home); if (!gear || !gear.length || x.eq === 'bw') return true;
  const need = NEED[x.id];
  if (x.eq === 'other') return !need || gear.includes(need); // a towel, a plate on the neck: nothing special is needed
  if (gear.includes(x.eq) && (!need || ['machine', 'cable'].includes(x.eq))) return true; // older saves: 'machine' / 'cable' = all of them
  return need ? gear.includes(need) : gear.includes(x.eq);
}
