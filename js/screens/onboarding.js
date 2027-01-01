import { route, act, go, V, rerender } from '../core.js';
import { db, save, S, signInGoogle, signInApple } from '../store.js';
import { L, LF, lang, food, detectLang, detectFood, isEN, langs, loadPack, refreshRemoteLangs } from '../i18n.js';
import { icon, esc, btn, bodymap, num, ring, tag, toast, fmt, hero, closeSheet } from '../ui.js';
import { vegOf } from '../allergy.js';
import { targets, seenTarget, dietOf, paceOf, setPace, fastLock, fastLeft, mealCount } from '../calc.js';
import { hasFood } from '../ent.js';
import { isNative } from '../billing.js';
import { mailSignIn, mailSignUp, mailReset, formError, authText, isCancel, PASS_MIN } from '../mail.js';
import { PRIVACY_URL, TERMS_URL, APPLE_SIGNIN } from '../config.js';
// HMFit logo (final "hm-ring"): ring = accent, letters = text color, so it follows the theme.
// 2.4.0 brand: HM + dumbbell logo (img/hmfit-mark.svg). size = height in px
export { logoSVG } from '../logo.js';
export const wordmark = () => `<div class="row" role="img" aria-label="HMFit">${logoSVG(52)}</div>`;
import { logoSVG } from '../logo.js';
const dots = k => `<div class="stepdots" aria-hidden="true">${[0, 1, 2].map(i => `<i class="${i < k ? 'on' : ''}"></i>`).join('')}</div>`;
route('welcome', {
  fill: true, full: true, render: () => {
    if (!db.profile.langPicked) { setTimeout(() => go('start', true)); return ''; }
    const chips = [['play', L('322 تمرين بالشرح', '322 تمرينًا مشروحًا', '322 exercises explained')], ['food', L('أكل من بلدك', 'طعام من بلدك', 'Food from your region')], ['check', L('تسجيل الأوزان ببلاش', 'تسجيل الأوزان مجانًا', 'Free weight logging')]];
    return `${wordmark()}
${hero('onboarding', `<span class="k">HMFit</span><h1 style="font-size:24px;line-height:1.3">${L('تمرينك وأكلك، بلهجتك.', 'تمرينك وطعامك، بلغتك.', 'Your training and food, your way.')}</h1>
<p class="p" style="font-size:14px">${L('شرح كل تمرين بالفيديو، وسجّل أوزانك وتقدّمك من غير ما تدفع حاجة.', 'شرح كل تمرين بالفيديو، وسجّل أوزانك وتقدّمك مجانًا.', 'Every exercise explained on video. Log your weights and progress for free.')}</p>`, { h: 300, cls: 'tall', eager: true })}
<div class="row wrap" style="justify-content:center;gap:8px">${chips.map(([i, t]) => `<span class="tag" style="background:var(--s1);border:1px solid var(--line);padding:8px 12px">${icon(i, 14)}<span>${t}</span></span>`).join('')}</div>
<div class="spacer"></div>${btn(L('يلا نبدأ', 'لنبدأ', "Let's start"), 'go', '', '', 'data-v="region"')}
<button class="btn ghost" data-a="go" data-v="signin" style="border:none">${L('عندي حساب، سجّل دخول', 'لدي حساب، تسجيل الدخول', 'I have an account, sign in')}</button>`;
  }
});
// first screen: language, each option in its own language, the phone's language is first and already picked (see detectLang)
route('start', {
  fill: true, full: true, render: () => {
    if (!db.profile.lang) { db.profile.lang = detectLang(); db.profile.food = db.profile.food || detectFood(); save({ local: true }); }
    const cur = lang();
    const SUB = { en: 'International', ar: 'العربية الفصحى لكل الدول العربية', eg: 'بالعامية المصرية' };
    const opt = x => `<button type="button" dir="${x.dir || 'ltr'}" class="opt ${cur === x.code ? 'on' : ''}" data-a="setLang" data-v="${esc(x.code)}" aria-pressed="${cur === x.code}" lang="${x.code === 'eg' ? 'ar' : esc(x.code)}"><span class="radio"></span><span class="col grow" style="gap:2px;text-align:start"><span style="font-size:17px;font-weight:600">${esc(x.name)}</span>${SUB[x.code] ? `<span class="p sm">${SUB[x.code]}</span>` : ''}</span></button>`;
    const order = [...new Set([detectLang(), 'en', 'ar', 'eg'])]; const list = langs().slice().sort((a, b) => ((order.indexOf(a.code) + 1) || 99) - ((order.indexOf(b.code) + 1) || 99));
    return `<div class="row" style="justify-content:center;padding-top:8px">${wordmark()}</div>
<div style="display:flex;justify-content:center;padding:8px 0 0"><img src="./img/intro-mascot.webp" alt="" width="660" height="574" style="width:230px;height:auto;display:block"></div>
<div class="col center" style="gap:2px"><h1 class="sm" lang="en" dir="ltr">Welcome</h1></div>
<div class="col" style="gap:8px">${list.map(opt).join('')}</div>
<div class="spacer"></div>${btn(L('كمّل', 'متابعة', 'Continue'), 'langDone')}
<p class="p xs center">${L('تقدر تغيّر اللغة بعدين من المزيد.', 'يمكنك تغيير اللغة لاحقًا من المزيد.', 'You can change the language later in More.')}</p>${isNative() ? '' : `
<a class="p sm center" href="/download/" style="color:var(--accT);font-weight:600;padding:8px">${L('حمّل تطبيق أندرويد', 'حمّل تطبيق أندرويد', 'Get the Android app')}</a>`}`;
  }
});
act('langDone', () => { db.profile.langPicked = true; save(); go(db.profile.healthOk ? 'welcome' : 'health'); });
// health note, once, before anything else (Google Play checks fitness and nutrition apps for this). Old users see it once after the update.
export const healthPoints = () => [
  ['info', L('HMFit بيديك معلومات عامة عن التمرين والأكل، ومش بديل عن الدكتور أو أخصائي التغذية.', 'يقدّم HMFit معلومات عامة عن التمرين والتغذية، وليس بديلًا عن الطبيب أو أخصائي التغذية.', 'HMFit gives general training and nutrition information. It does not replace a doctor or dietitian.')],
  ['shield', L('لو عندك مرض مزمن أو إصابة أو حامل أو بتاخد علاج، اسأل دكتورك قبل ما تبدأ أي برنامج أو نظام أكل.', 'إن كان لديك مرض مزمن أو إصابة أو حمل أو تتناول علاجًا، استشر طبيبك قبل بدء أي برنامج أو نظام غذائي.', 'If you have a chronic condition, an injury, are pregnant or take medication, ask your doctor before starting any program or diet.')],
  ['flame', L('السعرات والأرقام تقديرية من مراجع عالمية، وجسمك ممكن يحتاج غير كده.', 'السعرات والأرقام تقديرية من مراجع عالمية، وقد يحتاج جسمك غير ذلك.', 'Calories and numbers are estimates from international references; your body may need something different.')],
  ['x', L('وقّف التمرين فورًا لو حسيت بألم في الصدر أو دوخة أو ضيق نفس، واطلب مساعدة طبية.', 'أوقف التمرين فورًا عند ألم الصدر أو الدوخة أو ضيق النفس، واطلب مساعدة طبية.', 'Stop right away if you feel chest pain, dizziness or shortness of breath, and get medical help.')]
];
route('health', {
  fill: true, full: true, render: () => `<div class="row" style="justify-content:center;padding-top:8px">${wordmark()}</div>
<h1 class="sm">${L('قبل ما نبدأ', 'قبل أن نبدأ', 'Before we start')}</h1>
<div class="col" style="gap:12px">${healthPoints().map(([i, t]) => `<div class="card tight"><div class="row top" style="gap:12px"><span style="color:var(--accT)">${icon(i, 20)}</span><span class="p tx" style="color:var(--text)">${t}</span></div></div>`).join('')}</div>
<div class="spacer"></div>${btn(L('فاهم، كمّل', 'فهمت، متابعة', 'I understand, continue'), 'healthOk')}
<p class="p xs center">${L('بالمتابعة انت موافق على ', 'بالمتابعة أنت توافق على ', 'By continuing you agree to the ')}<a href="${TERMS_URL}" target="_blank" rel="noopener" style="color:var(--accT)">${L('الشروط', 'الشروط', 'Terms')}</a> ${L('و', 'و', 'and')} <a href="${PRIVACY_URL}" target="_blank" rel="noopener" style="color:var(--accT)">${L('سياسة الخصوصية', 'سياسة الخصوصية', 'Privacy policy')}</a></p>`
});
act('healthOk', () => { db.profile.healthOk = Date.now(); save(); go(db.profile.onboarded ? 'today' : 'welcome', true); });
// vegetarian or not: on the region screen and in More (the food is changed in js/allergy.js and js/meals.js)
export const vegPick = () => `<div class="col" style="gap:8px"><b style="font-size:15px">${L('بتاكل إيه؟', 'ماذا تأكل؟', 'What do you eat?')}</b><div class="row wrap" style="gap:8px">${[['', L('باكل كله', 'آكل كل شيء', 'I eat everything')], ['egg', L('نباتي وباكل بيض', 'نباتي وآكل البيض', 'Vegetarian with eggs')], ['noegg', L('نباتي من غير بيض', 'نباتي بدون بيض', 'Vegetarian without eggs')]].map(([v, t]) => `<button type="button" class="chip ${vegOf() === v ? 'on' : ''}" aria-pressed="${vegOf() === v}" data-a="setVeg" data-v="${v}">${t}</button>`).join('')}</div></div>`;
act('setVeg', el => { if (vegOf() !== el.dataset.v) { db.profile.veg = el.dataset.v; db.planSwaps = {}; save(); } const s = document.querySelector('.sheet [data-a="setVeg"]'); if (s) closeSheet(); rerender(); });
route('region', {
  fill: true, full: true, render: () => {
    const reg = (v, t, f) => `<button type="button" class="opt ${food() === v ? 'on' : ''}" data-a="setFood" data-v="${v}" aria-pressed="${food() === v}"><span class="radio"></span><span class="col grow" style="gap:2px"><span style="font-size:15px;font-weight:700">${t}</span><span class="p sm">${f}</span></span></button>`;
    return `${dots(1)}<div class="col"><h1 class="sm">${L('أكلك من أنهي منطقة؟', 'طعامك من أي منطقة؟', 'Where is your food from?')}</h1><p class="p">${L('نظام الأكل والبدائل بتتعمل من أكل منطقتك. اخترناها من موبايلك، وتقدر تغيّرها في أي وقت.', 'نظام الطعام والبدائل من طعام منطقتك. اخترناها من هاتفك، ويمكنك تغييرها في أي وقت.', 'Meal plans and swaps use foods from your region. Picked from your phone; change it any time.')}</p></div>
<div class="col" style="gap:8px">${reg('eg', L('مصر', 'مصر', 'Egypt'), L('فول، كشري، عيش بلدي، ملوخية', 'فول، كشري، خبز بلدي، ملوخية', 'Ful, koshary, baladi bread, molokhia'))}${reg('gulf', L('الخليج والعرب', 'الخليج والعرب', 'Gulf & Arab'), L('كبسة، تمر، لبنة، هريس', 'كبسة، تمر، لبنة، هريس', 'Kabsa, dates, labneh, harees'))}${reg('intl', L('أوروبا وعالمي', 'أوروبا وعالمي', 'Europe & international'), L('شوفان، سلمون، سكير، عيش جاودار', 'شوفان، سلمون، سكير، خبز الجاودار', 'Oats, salmon, skyr, rye bread'))}${reg('tr', L('تركيا', 'تركيا', 'Turkey'), L('برغل، كفتة، عيران، جبنة بيضا', 'برغل، كفتة، عيران، جبنة بيضاء', 'Bulgur, köfte, ayran, white cheese'))}${reg('in', L('الهند وجنوب آسيا', 'الهند وجنوب آسيا', 'India & South Asia'), L('روتي، دال، بانير، برياني', 'روتي، دال، بانير، برياني', 'Roti, dal, paneer, biryani'))}</div>
${vegPick()}
<div class="spacer"></div>${btn(L('التالي', 'التالي', 'Next'), 'go', '', '', 'data-v="about"')}`;
  }
});
route('lang', { render: () => { setTimeout(() => go('start', true)); return ''; } });
export function setLanguage(code) { return loadPack(code, () => { db.profile.lang = code; save(); }).then(() => { rerender(); if (window.firebase && window.firebase.apps && window.firebase.apps.length) refreshRemoteLangs(rerender); }); }
act('setLang', el => setLanguage(el.dataset.v));
act('setFood', el => { db.profile.food = el.dataset.v; db.planSwaps = {}; save(); rerender(); });
// about you: gender (training type), goal, numbers, days, level
// part: '' = all (first run), 'me' = my details, 'goal' = goal and days, 'sys' = goal, days and the food choices
export function aboutForm(p, part = '') {
  const seg2 = (field, items) => `<div class="seg">${items.map(([v, t]) => `<button type="button" class="${String(p[field]) === String(v) ? 'on' : ''}" aria-pressed="${String(p[field]) === String(v)}" data-a="pset" data-f="${field}" data-v="${v}">${t}</button>`).join('')}</div>`;
  const field = (f, lb, unit) => `<label class="numbox"><span class="p sm">${lb}</span><span class="row" style="gap:4px"><input inputmode="decimal" type="number" min="0" data-c="pnum" data-f="${f}" value="${esc(p[f])}" aria-label="${esc(lb)}"><span class="p sm">${unit}</span></span></label>`;
  const goals = [['lose', L('تنشيف', 'تنشيف', 'Cut')], ['gain', L('تضخيم', 'تضخيم', 'Bulk')], ['fit', L('لياقة', 'لياقة', 'Fitness')], ['keep', L('ثبات', 'ثبات الوزن', 'Maintain')]];
  const gen = `<div class="col" style="gap:8px">${kick(L('التمرين ليك ولا ليكي؟', 'التمرين للشباب أم للبنات؟', 'Training type'), '01')}${seg2('gender', [['m', L('تمرين شباب', 'تمرين الشباب', 'Men')], ['f', L('تمرين بنات', 'تمرين البنات', 'Women')]])}</div>`;
  const goal = `<div class="col" style="gap:8px">${kick(L('هدفك', 'هدفك', 'Your goal'), '02')}<div class="row wrap" style="gap:8px">${goals.map(([v, t]) => `<button type="button" class="chip ${p.goal === v ? 'on' : ''}" aria-pressed="${p.goal === v}" data-a="pset" data-f="goal" data-v="${v}">${t}</button>`).join('')}</div></div>`;
  const nums = `<div class="col" style="gap:8px">${kick(L('أرقامك', 'أرقامك', 'Your numbers'), '03')}<div class="row" style="gap:8px">${field('weight', L('الوزن', 'الوزن', 'Weight'), L('كجم', 'كجم', 'kg'))}${field('height', L('الطول', 'الطول', 'Height'), L('سم', 'سم', 'cm'))}${field('age', L('السن', 'العمر', 'Age'), L('سنة', 'سنة', 'yrs'))}</div><p class="p xs">${L('السعرات بتتحسب من النوع والسن والوزن والطول.', 'تُحسب السعرات من النوع والعمر والوزن والطول.', 'Calories are worked out from gender, age, weight and height.')}</p></div>`;
  const days = `<div class="col" style="gap:8px">${kick(L('بتتمرن كام يوم في الأسبوع؟', 'كم يومًا تتمرن في الأسبوع؟', 'Training days per week'), '04')}<div class="row" style="gap:8px">${[3, 4, 5, 6].map(d => `<button type="button" class="chip ${Number(p.days) === d ? 'on' : ''}" aria-pressed="${Number(p.days) === d}" data-a="pset" data-f="days" data-v="${d}" style="flex:1;justify-content:center;height:48px;font-family:var(--font-num);font-size:18px">${d}</button>`).join('')}</div></div>`;
  const level = `<div class="col" style="gap:8px">${kick(L('مستواك', 'مستواك', 'Your level'), '05')}${seg2('level', [['beg', L('مبتدئ', 'مبتدئ', 'Beginner')], ['mid', L('متوسط', 'متوسط', 'Intermediate')], ['adv', L('متقدم', 'متقدم', 'Advanced')]])}</div>`;
  const food = { toString: () => `${paceForm(p)}${dietForm(p)}${mealsForm(p)}` }; let i = 0;
  const all = part === 'me' ? [gen, nums, level] : part === 'goal' ? [goal, days] : part === 'sys' ? [goal, days, food] : [gen, goal, nums, days, level, food];
  return all.join('\n').replace(/<div class="kicker"><b>\d+/g, () => `<div class="kicker"><b>${String(++i).padStart(2, '0')}`);
}
const optRow = (on, a, v, t, sub, off) => `<button type="button" class="opt ${on ? 'on' : ''}" data-a="${a}" data-v="${v}" aria-pressed="${on}"${off ? ' disabled style="opacity:.5;cursor:default"' : ''}><span class="radio"></span><span class="col grow" style="gap:2px"><span style="font-size:15px;font-weight:700">${t}</span><span class="p sm">${sub}</span></span></button>`;
// the speed of the cut or the bulk (slow, medium, fast). Fast is 3 weeks only and has its conditions (fastLock).
export function paceForm(p) {
  const cut = p.goal === 'lose'; if (!cut && p.goal !== 'gain') return ''; if (cut && Number(p.age) > 0 && Number(p.age) < 18) return '';
  const now = paceOf(p), lock = Number(p.age) > 0 ? fastLock(p) : '', left = fastLeft(p);
  const why = lock === 'minor' ? L('مش متاحة تحت 18 سنة.', 'غير متاحة دون 18 سنة.', 'Not available under 18.') : lock === 'light' ? L('مش متاحة لأن وزنك قليل على طولك.', 'غير متاحة لأن وزنك منخفض بالنسبة لطولك.', 'Not available: your weight is low for your height.') : lock === 'rest' ? LF('خلصت الـ 3 أسابيع. تقدر ترجع لها بعد {0} يوم.', 'انتهت الأسابيع الثلاثة. يمكنك العودة إليها بعد {0} يوم.', 'The 3 weeks are over. You can use it again in {0} days.', [left])
    : now === 'fast' ? LF('فاضل {0} يوم، وبعدها ترجع متوازنة لوحدها.', 'بقي {0} يوم، ثم تعود إلى المتوازنة تلقائيًا.', '{0} days left, then it goes back to balanced by itself.', [left]) : L('3 أسابيع بس، وبعدها ترجع متوازنة لوحدها.', '3 أسابيع فقط، ثم تعود إلى المتوازنة تلقائيًا.', '3 weeks only, then it goes back to balanced by itself.');
  const pc = (x, y) => cut ? LF('أقل {0}% من احتياجك.', 'أقل {0}% من احتياجك.', '{0}% under your needs.', [x]) : LF('أكتر {0}% من احتياجك.', 'أكثر {0}% من احتياجك.', '{0}% over your needs.', [y]);
  // the calories each speed gives, worked out for this person
  const kc = k => { const t = lock && k === 'fast' ? null : targets(Object.assign({}, p, { pace: k, fastAt: k === 'fast' && now !== 'fast' ? Date.now() : p.fastAt })); return t ? ' ' + LF('حوالي {0} سعر في اليوم.', 'نحو {0} سعرة في اليوم.', 'About {0} kcal a day.', [fmt(t.kcal)]) : ''; };
  return `<div class="col" style="gap:8px">${kick(cut ? L('سرعة التنشيف', 'سرعة التنشيف', 'Cutting speed') : L('سرعة التضخيم', 'سرعة التضخيم', 'Bulking speed'), '06')}${optRow(now === 'slow', 'paceSet', 'slow', L('هادية', 'هادئة', 'Slow'), pc(15, 5) + kc('slow'))}${optRow(now === 'mid', 'paceSet', 'mid', L('متوازنة', 'متوازنة', 'Balanced'), pc(20, 10) + kc('mid') + ' ' + L('الأنسب لأغلب الناس.', 'الأنسب لأغلب الناس.', 'Best for most people.'))}${optRow(now === 'fast', 'paceSet', 'fast', L('سريعة', 'سريعة', 'Fast'), pc(30, 15) + kc('fast') + ' ' + why, !!lock)}</div>`;
}
// the three systems: only carbs and fat move, protein and calories stay
export const DIET_NAME = { bal: () => L('متوازن', 'متوازن', 'Balanced'), high: () => L('كارب أعلى', 'كربوهيدرات أعلى', 'Higher carb'), low: () => L('كارب أقل', 'كربوهيدرات أقل', 'Lower carb') };
export function dietForm(p) {
  const on = dietOf(p), sub = { bal: L('أكل بيت عادي: نشويات ودهون بشكل متوسط.', 'طعام منزلي معتاد: نشويات ودهون باعتدال.', 'Everyday food: moderate starch and fat.'), high: L('رز وعيش ومكرونة أكتر ودهون أقل. مناسب للتمرين التقيل.', 'أرز وخبز ومكرونة أكثر ودهون أقل. مناسب للتمرين الشديد.', 'More rice, bread and pasta, less fat. Suits hard training.'), low: L('بيض ولحوم وجبن ومكسرات أكتر، ونشويات أقل. مش كيتو.', 'بيض ولحوم وأجبان ومكسرات أكثر، ونشويات أقل. ليس كيتو.', 'More eggs, meat, cheese and nuts, less starch. Not keto.') };
  const mac = k => { const t = targets(Object.assign({}, p, { diet: k })); return t ? ' ' + LF('كارب {0} جم ودهون {1} جم.', 'كربوهيدرات {0} جم ودهون {1} جم.', 'Carbs {0} g, fat {1} g.', [t.carbs, t.fat]) : ''; };
  return `<div class="col" style="gap:8px">${kick(L('شكل أكلك', 'شكل طعامك', 'Your eating style'), paceForm(p) ? '07' : '06')}${['bal', 'high', 'low'].map(k => optRow(on === k, 'pset', k, DIET_NAME[k](), sub[k] + mac(k)).replace('data-a="pset"', 'data-a="pset" data-f="diet"')).join('')}<p class="p xs">${L('السعرات والبروتين واحد في التلاتة. تقدر تغيّره في أي وقت.', 'السعرات والبروتين متساوية في الثلاثة. يمكنك تغييره في أي وقت.', 'Calories and protein are the same in all three. You can change it any time.')}</p></div>`;
}
// how many meals (2 to 5, 4 in Ramadan). Calories, protein, carbs and fat stay the same, only how they are split changes.
const mealChips = p => `<div class="row" style="gap:8px" role="group" aria-label="${L('عدد الوجبات', 'عدد الوجبات', 'Number of meals')}">${(p.ramadan ? [2, 3, 4] : [2, 3, 4, 5]).map(c => `<button type="button" class="chip ${mealCount(p) === c ? 'on' : ''}" aria-pressed="${mealCount(p) === c}" data-a="pset" data-f="meals" data-v="${c}" style="flex:1;justify-content:center;height:44px;font-family:var(--font-num);font-size:17px">${c}</button>`).join('')}</div>`;
// two or three very big plates: say so, the choice stays theirs
const bigMeals = (p, t) => { const c = mealCount(p); return t && c < 4 && t.kcal / c > 1000 ? `<p class="p sm">${LF('كل وجبة هتبقى حوالي {0} سعر، ودي وجبة كبيرة. {1} وجبات أو أكتر أريح.', 'كل وجبة ستكون نحو {0} سعرة، وهي وجبة كبيرة. {1} وجبات أو أكثر أريح.', 'Each meal will be about {0} kcal, which is a big plate. {1} meals or more is easier.', [fmt(Math.round(t.kcal / c / 50) * 50), c + 1])}</p>` : ''; };
export function mealsForm(p) {
  return `<div class="col" style="gap:8px">${kick(L('بتحب تاكل كام وجبة في اليوم؟', 'كم وجبة تفضّل في اليوم؟', 'How many meals a day?'), paceForm(p) ? '08' : '07')}${mealChips(p)}${bigMeals(p, targets(p))}<p class="p xs">${L('إجمالي اليوم هو المهم، مش عدد الوجبات. اختار اللي تقدر تلتزم بيه.', 'المهم هو إجمالي اليوم وليس عدد الوجبات. اختر ما يمكنك الالتزام به.', 'The day’s total is what matters, not the number of meals. Pick what you can stick to.')}</p></div>`;
}
export const mealsRow = t => `<div class="col" style="gap:8px"><span class="p sm">${L('عدد الوجبات', 'عدد الوجبات', 'Number of meals')}</span>${mealChips(db.profile)}${bigMeals(db.profile, t)}</div>`;
act('paceSet', el => { if (!setPace(el.dataset.v)) return; save(); rerender(); });
const kick = (t, n) => `<div class="kicker"><b>${n}</b><span>${t}</span></div>`;
act('pset', el => { const f = el.dataset.f; let v = el.dataset.v; if (f === 'days' || f === 'meals') v = Number(v);
  if (f === 'gender' && v !== db.profile.gender) db.profile.theme = v === 'f' ? 'f1' : 'm1'; // the look follows the training type; the other three of the group are in More > App look
  db.profile[f] = v; save(); rerender(); });
const LIM = { weight: [25, 300], height: [100, 250], age: [12, 95] };
act('pnum', el => { const f = el.dataset.f, v = el.value.trim(), [a, b] = LIM[f] || [0, 1e9]; if (v !== '' && !(Number(v) >= a && Number(v) <= b)) { toast(LF('الرقم لازم يكون من {0} لـ {1}', 'يجب أن يكون الرقم من {0} إلى {1}', 'Enter a number from {0} to {1}', [a, b])); el.value = db.profile[f] || ''; return; } db.profile[f] = v; save(); });
route('about', {
  fill: true, full: true, render: () => `${dots(2)}<h1 class="sm">${L('عرّفنا بيك', 'عرّفنا بنفسك', 'About you')}</h1>${aboutForm(db.profile)}<div class="spacer"></div>${btn(L('احسب رقمي', 'احسب رقمي', 'Calculate my number'), 'calcNumber')}`
});
act('calcNumber', () => {
  const p = db.profile;
  if (!targets(p)) { toast(L('محتاجين النوع والوزن والطول والسن عشان نحسب رقمك.', 'نحتاج النوع والوزن والطول والعمر لحساب رقمك.', 'We need your gender, weight, height and age to work out your number.'), 3000); return; }
  if (hasFood()) { seenTarget(); save(); }
  go('number');
});
// under 18 with a cut goal: say why there is no deficit
export const minorNote = t => t && t.noCut ? `<div class="card tight"><p class="p sm">${L('تحت 18 سنة بنحسب سعرات تثبيت الوزن من غير تنقيص. أي تنشيف في السن ده يكون مع دكتور.', 'دون 18 سنة نحسب سعرات تثبيت الوزن بلا خفض. أي تنشيف في هذا العمر يكون مع طبيب.', 'Under 18 we use maintenance calories, with no cut. Losing weight at this age should be with a doctor.')}</p></div>` : '';
const goalText = g => ({ lose: L('تنشيف', 'تنشيف', 'cut'), gain: L('تضخيم', 'تضخيم', 'bulk'), fit: L('لياقة', 'لياقة', 'fitness'), keep: L('ثبات', 'ثبات الوزن', 'maintain') })[g] || '';
route('number', {
  fill: true, full: true, render: () => {
    const p = db.profile, t = targets(p); if (!t) return `<p class="p">…</p>`;
    if (!hasFood()) { // 2.4.0: the number is in the full plan; free users see it is ready, locked
      const lockIn = `<span style="color:var(--muted)">${icon('lock', 34)}</span><span class="p sm">${L('رقمك جاهز', 'رقمك جاهز', 'Your number is ready')}</span>`;
      return `${dots(3)}<div class="col"><h1 class="sm">${L('رقمك اتحسب', 'تم حساب رقمك', 'Your number is worked out')}</h1><p class="p">${(t => t.charAt(0).toUpperCase() + t.slice(1))(LF("على {0}، {1} أيام تمرين، وزن {2} كجم.", "على {0}، {1} أيام تمرين، وزن {2} كجم.", "{0}, {1} training days, {2} kg.", [goalText(t.noCut ? 'keep' : p.goal), p.days, p.weight]))}</p></div>
<div style="display:flex;justify-content:center;padding:8px 0;opacity:.6">${ring(0.78, 1, 190, lockIn, 'var(--muted)')}</div>
<div class="card">${tag(L('باقة الأكل', 'باقة الطعام', 'Food plan'), 'lock', 'lock')}<h2>${L('سعراتك وبروتينك ونظام أكل من أكل منطقتك', 'سعراتك وبروتينك ونظام طعام من منطقتك', 'Your calories, protein and a meal plan from your region’s food')}</h2><p class="p">${L('مقسوم وجبات بالجرام والمعلقة على رقمك، وبدائل من نفس الصنف. التمرين والمكتبة وتسجيل أوزانك ببلاش.', 'مقسّم إلى وجبات بالجرام والملعقة على رقمك، مع بدائل من نفس الصنف. التمرين والمكتبة وتسجيل أوزانك مجانًا.', 'Meals in grams and spoons at your number, with same-kind swaps. Training, the library and logging your lifts are free.')}</p><div class="row" style="gap:8px">${btn(L('شوف يوم نموذج', 'شاهد يومًا نموذجيًا', 'See a sample day'), 'go', 'ghost sm', '', 'data-v="sample" style="flex:1;width:auto"')}${btn(L('الباقات', 'الباقات', 'Plans'), 'go', 'ghost sm', '', 'data-v="plans" style="flex:1;width:auto"')}</div></div>
<div class="spacer"></div>${btn(S.user ? L('احفظ وكمّل', 'احفظ وتابع', 'Save and continue') : L('اعمل حسابك واحفظ تقدّمك', 'أنشئ حسابك واحفظ تقدمك', 'Create your account and save your progress'), 'finishOnb')}`;
    }
    const name = (S.user && (S.user.displayName || '').split(' ')[0]) || '';
    const inner = `${num(fmt(t.kcal), 40)}<span class="p sm">${L('سعر في اليوم', 'سعرة في اليوم', 'kcal a day')}</span>`;
    return `${dots(3)}<div class="col"><h1 class="sm">${name ? L('ده رقمك يا ', 'هذا رقمك يا ', 'Your number, ') + esc(name) : L('ده رقمك', 'هذا رقمك', 'Your number')}</h1><p class="p">${(t => t.charAt(0).toUpperCase() + t.slice(1))(LF("على {0}، {1} أيام تمرين، وزن {2} كجم.", "على {0}، {1} أيام تمرين، وزن {2} كجم.", "{0}, {1} training days, {2} kg.", [goalText(t.noCut ? 'keep' : p.goal), p.days, p.weight]))}</p></div>
<div style="display:flex;justify-content:center;padding:8px 0">${ring(0.78, 1, 190, inner)}</div>
<div class="card"><div class="row" style="gap:12px">${icon('flame', 22)}<div class="col" style="gap:4px">${num(t.protein + ' ' + L('جم', 'جم', 'g'), 24)}<span class="p sm">${LF("بروتين في اليوم ({0} جم لكل كيلو)", "بروتين في اليوم ({0} جم لكل كيلو)", "protein a day ({0} g per kg)", [t.perKg])}</span>${t.protKg ? `<span class="p xs">${LF('محسوب على {0} كجم، وزن مناسب لطولك.', 'محسوب على {0} كجم، وزن مناسب لطولك.', 'Counted on {0} kg, a weight that suits your height.', [t.protKg])}</span>` : ''}<span class="p sm">${LF('كارب {0} جم · دهون {1} جم · نظام {2}', 'كربوهيدرات {0} جم · دهون {1} جم · نظام {2}', 'Carbs {0} g · Fat {1} g · {2}', [t.carbs, t.fat, DIET_NAME[t.diet]()])}</span></div></div></div>
${minorNote(t)}
${t.low ? `<p class="p sm">${L('الرقم ده أقل حد آمن من غير متابعة دكتور.', 'هذا أدنى رقم آمن دون متابعة طبيب.', 'This is the lowest safe number without a doctor’s follow-up.')}</p>` : ''}
<div class="card">${tag(L('باقة الأكل', 'باقة الطعام', 'Food plan'), 'lock', 'lock')}<h2>${L('عاوز نظام أكل من أكل منطقتك يوصّلك للرقم ده؟', 'هل تريد نظام طعام من منطقتك يوصلك لهذا الرقم؟', 'Want a meal plan from your region’s food that hits this number?')}</h2><p class="p">${L('مقسوم وجبات بالجرام والمعلقة، وبدائل من نفس الصنف.', 'مقسّم إلى وجبات بالجرام والملعقة، مع بدائل من نفس الصنف.', 'Split into meals by grams and spoons, with same-kind swaps.')}</p>${btn(L('شوف يوم نموذج ببلاش', 'شاهد يومًا نموذجيًا مجانًا', 'See a free sample day'), 'go', 'ghost sm', '', 'data-v="sample"')}</div>
<div class="spacer"></div>${btn(S.user ? L('احفظ وكمّل', 'احفظ وتابع', 'Save and continue') : L('اعمل حسابك واحفظ رقمك', 'أنشئ حسابك واحفظ رقمك', 'Create your account and save'), 'finishOnb')}`;
  }
});
act('finishOnb', () => { if (S.user) { db.profile.onboarded = true; save(); go('today', true); } else go('signin'); });
// sign in / new account / forgot password, one form
const mailMode = () => V.mailMode || (db.profile.weight && !db.profile.onboarded ? 'up' : 'in');
function mailForm() {
  const m = mailMode(), al = isEN() ? 'left' : 'right', up = m === 'up';
  const tab = (k, t) => `<button type="button" class="${m === k ? 'on' : ''}" aria-pressed="${m === k}" data-a="mailMode" data-v="${k}">${t}</button>`;
  return `<form id="mailF" class="col" style="gap:12px" novalidate>${m === 'reset' ? `<div class="col" style="gap:4px"><h2>${L('نسيت كلمة السر؟', 'نسيت كلمة المرور؟', 'Forgot your password?')}</h2><p class="p sm">${L('اكتب إيميلك وهنبعتلك لينك تعمل بيه كلمة سر جديدة.', 'اكتب بريدك وسنرسل إليك رابطًا لتعيين كلمة مرور جديدة.', 'Type your email and we will send you a link to set a new one.')}</p></div>` : `<div class="seg">${tab('in', L('عندي حساب', 'لدي حساب', 'I have an account'))}${tab('up', L('حساب جديد', 'حساب جديد', 'New account'))}</div>`}
<label class="field">${L('الإيميل', 'البريد الإلكتروني', 'Email')}<input class="input ltr" type="email" id="em" name="email" value="${esc(V.mailEm || '')}" placeholder="name@mail.com" autocomplete="${up ? 'email' : 'username'}" autocapitalize="none" spellcheck="false" maxlength="200" style="text-align:${al}"></label>
${m === 'reset' ? '' : `<label class="field" for="pw">${L('كلمة السر', 'كلمة المرور', 'Password')}<span class="row" style="gap:8px"><input class="input ltr" type="password" id="pw" name="password" autocomplete="${up ? 'new-password' : 'current-password'}" maxlength="100" style="flex:1;min-width:0;text-align:${al}"><button type="button" class="ibtn" data-a="pwShow" aria-pressed="false" aria-label="${L('اظهر كلمة السر', 'أظهر كلمة المرور', 'Show password')}">${icon('eyeoff', 20)}</button></span>${up ? `<span class="p sm">${LF('{0} حروف أو أرقام على الأقل', '{0} أحرف أو أرقام على الأقل', 'At least {0} letters or numbers', [PASS_MIN])}</span>` : ''}</label>`}
<p class="p sm" id="mailMsg" role="alert" style="color:var(--err)" hidden></p>
<button type="submit" class="btn">${icon('mail', 20)}<span>${m === 'reset' ? L('ابعتلي اللينك', 'أرسل لي الرابط', 'Send me the link') : up ? L('اعمل الحساب', 'أنشئ الحساب', 'Create account') : L('ادخل', 'ادخل', 'Sign in')}</span></button>
${m === 'up' ? '' : `<button type="button" class="btn ghost" style="border:none" data-a="mailMode" data-v="${m === 'reset' ? 'in' : 'reset'}">${m === 'reset' ? L('رجوع للدخول', 'العودة إلى الدخول', 'Back to sign in') : L('نسيت كلمة السر', 'نسيت كلمة المرور', 'Forgot password')}</button>`}</form>`;
}
const mailVal = id => (document.getElementById(id) || {}).value || '';
const mailMsg = (t, ok) => { const el = document.getElementById('mailMsg'); if (!el) return toast(t); el.textContent = t; el.hidden = !t; el.style.color = ok ? 'var(--text)' : 'var(--err)'; };
act('mailMode', el => { V.mailEm = mailVal('em'); V.mailMode = el.dataset.v; rerender(); });
act('pwShow', el => { const i = document.getElementById('pw'), show = i.type === 'password'; i.type = show ? 'text' : 'password'; el.setAttribute('aria-pressed', String(show)); });
async function mailSubmit(form) {
  const m = mailMode(), em = mailVal('em'), pw = mailVal('pw'), b = form.querySelector('[type=submit]'); if (b.disabled) return;
  V.mailEm = em; const bad = formError(m, em, pw); if (bad) { mailMsg(authText(bad)); const f = document.getElementById(bad === 'auth/invalid-email' ? 'em' : 'pw'); if (f) f.focus(); return; }
  if (!S.fbOK) return mailMsg(L('محتاج نت', 'يلزم اتصال بالإنترنت', 'You need internet'));
  b.disabled = true; mailMsg('');
  try {
    if (m === 'reset') { await mailReset(em); mailMsg(L('لو الإيميل ده عليه حساب، هيوصله لينك دلوقتي. شوف الرسايل المزعجة (Spam) كمان.', 'إن كان لهذا البريد حساب فسيصله رابط الآن. تحقق من الرسائل المزعجة (Spam) أيضًا.', 'If this email has an account, a link is on its way. Check your spam folder too.'), true); }
    else if (m === 'up') { const r = await mailSignUp(em, pw); V.mailMode = ''; toast(r.sent ? L('حسابك جاهز. بعتنالك رسالة تأكّد بيها إيميلك.', 'حسابك جاهز. أرسلنا رسالة لتأكيد بريدك.', 'Your account is ready. We sent you an email to confirm your address.') : L('حسابك جاهز. أكّد إيميلك من «المزيد».', 'حسابك جاهز. أكّد بريدك من «المزيد».', 'Your account is ready. Confirm your email from More.'), 6000); }
    else { await mailSignIn(em, pw); V.mailMode = ''; }
  } catch (e) { mailMsg(authText(e)); }
  b.disabled = false;
}
route('signin', {
  fill: true, full: true, render: () => {
    if (S.user) { if (!db.profile.onboarded && db.profile.weight) { db.profile.onboarded = true; save(); } setTimeout(() => go(db.profile.onboarded ? 'today' : 'lang', true)); return ''; }
    const g = `<span style="width:20px;height:20px;border-radius:999px;background:var(--s2);display:flex;align-items:center;justify-content:center;font-size:12px;font-weight:800;font-family:Arial,sans-serif">G</span>`;
    const sb = (lead, t, a) => `<button type="button" class="btn ghost" data-a="${a}">${lead}<span>${t}</span></button>`;
    return `<div class="topbar"><button class="ibtn clear" data-a="back" aria-label="${L('رجوع', 'رجوع', 'Back')}">${icon('back', 20)}</button></div>
<div class="col" style="gap:8px"><h1>${L('احفظ تقدّمك', 'احفظ تقدمك', 'Save your progress')}</h1><p class="p">${L('أوزانك وروتينك ورقمك بيتحفظوا على حسابك، وتلاقيهم لو غيّرت موبايلك.', 'أوزانك وروتينك ورقمك تُحفظ في حسابك، وتجدها إن غيّرت هاتفك.', 'Your weights, routine and numbers are saved to your account, even if you change phones.')}</p></div>
<div class="col" style="gap:12px">${sb(g, L('كمّل بجوجل', 'المتابعة بحساب جوجل', 'Continue with Google'), 'gIn')}${APPLE_SIGNIN ? sb(icon('user', 20), L('كمّل بحساب أبل', 'المتابعة بحساب أبل', 'Continue with Apple'), 'aIn') : ''}</div>
<div class="row" style="color:var(--muted);font-size:12px"><span class="divider" style="flex:1"></span>${L('أو', 'أو', 'or')}<span class="divider" style="flex:1"></span></div>
${mailForm()}
${db.profile.weight ? `<button class="btn ghost" data-a="skipIn" style="border:none">${L('بعدين، كمّل من غير حساب', 'لاحقًا، تابع دون حساب', 'Later, continue without an account')}</button>` : ''}
<div class="spacer"></div><p class="p sm center">${L('بدخولك انت موافق على', 'بدخولك فأنت توافق على', 'By signing in you accept the')} <a href="${TERMS_URL}" target="_blank" rel="noopener" style="font-weight:700">${L('الشروط', 'الشروط', 'Terms')}</a> ${L('و', 'و', 'and')} <a href="${PRIVACY_URL}" target="_blank" rel="noopener" style="font-weight:700">${L('سياسة الخصوصية', 'سياسة الخصوصية', 'Privacy Policy')}</a>.</p>`;
  }, mount: () => { const f = document.getElementById('mailF'); if (f) f.onsubmit = ev => { ev.preventDefault(); mailSubmit(f); }; const em = document.getElementById('em'); if (em) em.oninput = () => { V.mailEm = em.value; }; }
});
const fail = e => { if (!isCancel(e)) toast(authText(e), 5000); };
act('gIn', () => { if (!S.fbOK) return toast(L('محتاج نت', 'يلزم اتصال بالإنترنت', 'You need internet')); signInGoogle().catch(fail); });
act('aIn', () => { if (!S.fbOK) return toast(L('محتاج نت', 'يلزم اتصال بالإنترنت', 'You need internet')); signInApple().catch(fail); });
act('skipIn', () => { db.profile.onboarded = true; save(); go('today', true); });
