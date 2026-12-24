// "My gym equipment" (1.1.0): a full list by category. Exercises that need something your gym doesn't have are swapped
// for the closest one you can do. Bodyweight moves always count. Older saves ('machine', 'cable' ...) still work.
import { L } from './i18n.js';
// [key, eg, ar, en, exercise ids that need it (empty = by equipment type)]
export const GYM = [
  ['free', ['أوزان حرة', 'أوزان حرة', 'Free weights'], [
    ['bar', 'بار وأطباق ومسند', 'بار وأقراص وحامل', 'Barbell, plates and rack'], ['db', 'دمبلز', 'دمبلز', 'Dumbbells'], ['kb', 'كيتل بل', 'كيتل بل', 'Kettlebells'],
    ['band', 'أستك مقاومة', 'أحزمة مقاومة', 'Resistance bands'], ['smith', 'سميث ماشين', 'جهاز سميث', 'Smith machine']]],
  ['cable', ['كابلات', 'كابلات', 'Cables'], [
    ['m_cable', 'كابل (كروس أوفر)', 'كابل (كروس أوفر)', 'Cable station / crossover', ['e06', 'n02', 'n06', 'e19', 'e26', 'e29', 'n23', 'n28', 'e70', 'e103', 'n34', 'n37', 'e38', 'e87', 'n38', 'n42', 'n52', 'e105', 'e109', 'e116', 'n75', 'e61', 'e92']],
    ['m_lat', 'سحب عالي', 'سحب علوي', 'Lat pulldown', ['e13', 'e14', 'e100', 'n12', 'n19']], ['m_crow', 'سحب أرضي (كابل)', 'سحب أرضي (كابل)', 'Seated cable row', ['e15', 'n13', 'n14']]]],
  ['legs', ['أجهزة الرجل', 'أجهزة الأرجل', 'Leg machines'], [
    ['m_press', 'ليج بريس', 'جهاز دفع الأرجل', 'Leg press', ['e49', 'n47', 'e112']], ['m_hack', 'هاك سكوات', 'هاك سكوات', 'Hack squat', ['e48']], ['m_pend', 'بندولم سكوات', 'بندولوم سكوات', 'Pendulum squat', ['n46']],
    ['m_ext', 'رجل أمامي', 'تمديد الأرجل', 'Leg extension', ['e50']], ['m_lcurl', 'رجل خلفي نايم', 'ثني الأرجل منبطحًا', 'Lying leg curl', ['e51']], ['m_scurl', 'رجل خلفي قاعد', 'ثني الأرجل جالسًا', 'Seated leg curl', ['e52']],
    ['m_abd', 'أبدكتور (فتح)', 'جهاز الإبعاد', 'Hip abduction', ['e104']], ['m_add', 'أدكتور (قفل)', 'جهاز التقريب', 'Hip adduction', ['e85']], ['m_thrust', 'جهاز هيب ثرست', 'جهاز هيب ثرست', 'Hip thrust machine', ['n55']],
    ['m_kick', 'جهاز رفس الجلوتس', 'جهاز ركل الأرداف', 'Glute kickback machine', ['n56']], ['m_hyper', 'ظهر سفلي (هايبر)', 'تمديد الظهر', 'Back extension bench', ['e21', 'e113']], ['m_rhyper', 'ريفرس هايبر', 'ريفرس هايبر', 'Reverse hyper', ['n76']],
    ['m_scalf', 'سمانة واقف', 'سمانة واقفًا', 'Standing calf raise', ['e56']], ['m_secalf', 'سمانة قاعد', 'سمانة جالسًا', 'Seated calf raise', ['e57']]]],
  ['upper', ['أجهزة الصدر والضهر والكتف', 'أجهزة الصدر والظهر والكتف', 'Chest, back and shoulder machines'], [
    ['m_chest', 'تشيست بريس', 'جهاز ضغط الصدر', 'Chest press', ['e04']], ['m_incl', 'تشيست بريس عالي', 'ضغط صدر مائل', 'Incline press machine', ['e73']], ['m_pec', 'بيك دك (فراشة)', 'جهاز الفراشة', 'Pec deck', ['e07', 'e74']],
    ['m_row', 'جهاز تجديف', 'جهاز تجديف', 'Row machine', ['e72']], ['m_assist', 'جهاز عقلة ومتوازي مساعد', 'جهاز العقلة والمتوازي المساعد', 'Assisted pull-up / dip', ['n09', 'n10']], ['m_pullover', 'بول أوفر', 'بول أوفر', 'Pullover machine', ['n18']],
    ['m_shoulder', 'جهاز كتف أمامي', 'جهاز ضغط الكتف', 'Shoulder press machine', ['e24']], ['m_lat_r', 'جهاز رفرفة جانبي', 'جهاز رفرفة جانبية', 'Lateral raise machine', ['e102']], ['m_bic', 'جهاز باي', 'جهاز البايسبس', 'Biceps curl machine', ['n35']], ['m_tri', 'جهاز تراي', 'جهاز الترايسبس', 'Triceps machine', ['e45']]]],
  ['cardio', ['كارديو', 'كارديو', 'Cardio'], [
    ['m_tread', 'مشاية', 'جهاز المشي', 'Treadmill', ['e79', 'e80', 'n69']], ['m_bike', 'عجلة', 'دراجة ثابتة', 'Bike', ['e81']], ['m_ellip', 'إليبتكال', 'إليبتكال', 'Elliptical', ['e82']], ['m_rower', 'جهاز تجديف كارديو', 'جهاز تجديف هوائي', 'Rowing machine', ['e84']], ['m_stair', 'سلم (ستير)', 'جهاز الدرج', 'Stair climber', ['n68']], ['m_rope', 'حبل نط', 'حبل قفز', 'Jump rope', ['e83']]]]
];
const NEED = {}; GYM.forEach(([, , items]) => items.forEach(it => (it[4] || []).forEach(id => { NEED[id] = it[0]; })));
export const gearItems = () => GYM.flatMap(g => g[2]);
export const gearName = k => { const it = gearItems().find(x => x[0] === k); return it ? L(it[1], it[2], it[3]) : k; };
// can this exercise be done with this gym? (no list = everything)
export function gearOk(x, gear) {
  if (!x) return false; if (!gear || !gear.length || x.eq === 'bw') return true;
  const need = NEED[x.id];
  if (gear.includes(x.eq) && (!need || ['machine', 'cable'].includes(x.eq))) return true; // older saves: 'machine' / 'cable' = all of them
  return need ? gear.includes(need) : gear.includes(x.eq);
}
