import { route, act, go, V, rerender } from '../core.js';
import { db, save, S, signInGoogle, signInApple, sendEmailLink } from '../store.js';
import { L, LF, lang, food, detectLang, detectFood, isEN, langs, loadPack, refreshRemoteLangs } from '../i18n.js';
import { icon, esc, btn, bodymap, num, ring, tag, toast, fmt, hero } from '../ui.js';
import { targets } from '../calc.js';
import { hasFull } from '../ent.js';
import { isNative } from '../billing.js';
import { PRIVACY_URL, TERMS_URL, APPLE_SIGNIN } from '../config.js';
// HMFit logo (final "hm-ring"): ring = accent, letters = text color, so it follows the theme.
// 2.4.0 brand: HM + dumbbell logo (img/hmfit-mark.svg). size = height in px
export const logoSVG = (size = 32) => `<img src="./img/hmfit-mark.svg" alt="" aria-hidden="true" style="height:${size}px;width:auto;display:block">`;
export const wordmark = () => `<div class="row" role="img" aria-label="HMFit">${logoSVG(52)}</div>`;
const dots = k => `<div class="stepdots" aria-hidden="true">${[0, 1, 2].map(i => `<i class="${i < k ? 'on' : ''}"></i>`).join('')}</div>`;
route('welcome', {
  fill: true, full: true, render: () => {
    if (!db.profile.langPicked) { setTimeout(() => go('start', true)); return ''; }
    const chips = [['play', L('196 تمرين بالفيديو', '196 تمرينًا بالفيديو', '196 exercises with video')], ['food', L('أكل من بلدك', 'طعام من بلدك', 'Food from your region')], ['check', L('تسجيل الأوزان ببلاش', 'تسجيل الأوزان مجانًا', 'Free weight logging')]];
    return `${wordmark()}
${hero('onboarding', `<span class="k">HMFit</span><h1 style="font-size:24px;line-height:1.3">${L('تمرينك وأكلك، بلهجتك.', 'تمرينك وطعامك، بلغتك.', 'Your training and food, your way.')}</h1>
<p class="p" style="font-size:14px">${L('شرح كل تمرين بالفيديو، وسجّل أوزانك وتقدّمك من غير ما تدفع حاجة.', 'شرح كل تمرين بالفيديو، وسجّل أوزانك وتقدّمك مجانًا.', 'Every exercise explained on video. Log your weights and progress for free.')}</p>`, { h: 300, cls: 'tall', eager: true })}
<div class="row wrap" style="justify-content:center;gap:8px">${chips.map(([i, t]) => `<span class="tag" style="background:var(--s1);border:1px solid var(--line);padding:8px 12px">${icon(i, 14)}<span>${t}</span></span>`).join('')}</div>
<div class="spacer"></div>${btn(L('يلا نبدأ', 'لنبدأ', "Let's start"), 'go', '', '', 'data-v="region"')}
<button class="btn ghost" data-a="go" data-v="signin" style="border:none">${L('عندي حساب، سجّل دخول', 'لدي حساب، تسجيل الدخول', 'I have an account, sign in')}</button>`;
  }
});
// first screen: language, each option in its own language, phone language preselected (English for any non-Arabic phone)
route('start', {
  fill: true, full: true, render: () => {
    if (!db.profile.lang) { db.profile.lang = detectLang(); db.profile.food = db.profile.food || detectFood(); save({ local: true }); }
    const cur = lang();
    const SUB = { en: 'International', ar: 'العربية الفصحى لكل الدول العربية', eg: 'بالعامية المصرية' };
    const opt = x => `<button type="button" dir="${x.dir || 'ltr'}" class="opt ${cur === x.code ? 'on' : ''}" data-a="setLang" data-v="${esc(x.code)}" aria-pressed="${cur === x.code}" lang="${x.code === 'eg' ? 'ar' : esc(x.code)}"><span class="radio"></span><span class="col grow" style="gap:2px;text-align:start"><span style="font-size:17px;font-weight:600">${esc(x.name)}</span>${SUB[x.code] ? `<span class="p sm">${SUB[x.code]}</span>` : ''}</span></button>`;
    const order = ['en', 'ar', 'eg']; const list = langs().slice().sort((a, b) => ((order.indexOf(a.code) + 1) || 99) - ((order.indexOf(b.code) + 1) || 99));
    return `<div class="row" style="justify-content:center;padding-top:8px">${wordmark()}</div>
<div style="display:flex;justify-content:center;padding:8px 0 0"><img src="./img/intro-mascot.webp" alt="" width="660" height="574" style="width:230px;height:auto;display:block"></div>
<div class="col center" style="gap:2px"><h1 class="sm" lang="en" dir="ltr">Welcome</h1><p class="p" style="font-size:18px;font-weight:600;color:var(--text)" lang="ar" dir="rtl">أهلًا بيك</p></div>
<div class="col" style="gap:8px">${list.map(opt).join('')}</div>
<div class="spacer"></div>${btn(L('كمّل', 'متابعة', 'Continue'), 'langDone')}
<p class="p xs center">${L('تقدر تغيّر اللغة بعدين من المزيد.', 'يمكنك تغيير اللغة لاحقًا من المزيد.', 'You can change the language later in More.')}</p>${isNative() ? '' : `
<a class="p sm center" href="/download/" style="color:var(--acc);font-weight:600;padding:8px">${L('حمّل تطبيق أندرويد', 'حمّل تطبيق أندرويد', 'Get the Android app')}</a>`}`;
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
<div class="col" style="gap:12px">${healthPoints().map(([i, t]) => `<div class="card tight"><div class="row top" style="gap:12px"><span style="color:var(--acc)">${icon(i, 20)}</span><span class="p tx" style="color:var(--text)">${t}</span></div></div>`).join('')}</div>
<div class="spacer"></div>${btn(L('فاهم، كمّل', 'فهمت، متابعة', 'I understand, continue'), 'healthOk')}
<p class="p xs center">${L('بالمتابعة انت موافق على ', 'بالمتابعة أنت توافق على ', 'By continuing you agree to the ')}<a href="${TERMS_URL}" target="_blank" rel="noopener" style="color:var(--acc)">${L('الشروط', 'الشروط', 'Terms')}</a> ${L('و', 'و', 'and')} <a href="${PRIVACY_URL}" target="_blank" rel="noopener" style="color:var(--acc)">${L('سياسة الخصوصية', 'سياسة الخصوصية', 'Privacy policy')}</a></p>`
});
act('healthOk', () => { db.profile.healthOk = Date.now(); save(); go(db.profile.onboarded ? 'today' : 'welcome', true); });
route('region', {
  fill: true, full: true, render: () => {
    const reg = (v, t, f) => `<button type="button" class="opt ${food() === v ? 'on' : ''}" data-a="setFood" data-v="${v}" aria-pressed="${food() === v}"><span class="radio"></span><span class="col grow" style="gap:2px"><span style="font-size:15px;font-weight:700">${t}</span><span class="p sm">${f}</span></span></button>`;
    return `${dots(1)}<div class="col"><h1 class="sm">${L('أكلك من أنهي منطقة؟', 'طعامك من أي منطقة؟', 'Where is your food from?')}</h1><p class="p">${L('نظام الأكل والبدائل بتتعمل من أكل منطقتك. اخترناها من موبايلك، وتقدر تغيّرها في أي وقت.', 'نظام الطعام والبدائل من طعام منطقتك. اخترناها من هاتفك، ويمكنك تغييرها في أي وقت.', 'Meal plans and swaps use foods from your region. Picked from your phone; change it any time.')}</p></div>
<div class="col" style="gap:8px">${reg('eg', L('مصر', 'مصر', 'Egypt'), L('فول، كشري، عيش بلدي، ملوخية', 'فول، كشري، خبز بلدي، ملوخية', 'Ful, koshary, baladi bread, molokhia'))}${reg('gulf', L('الخليج والعرب', 'الخليج والعرب', 'Gulf & Arab'), L('كبسة، تمر، لبنة، هريس', 'كبسة، تمر، لبنة، هريس', 'Kabsa, dates, labneh, harees'))}${reg('intl', L('عالمي', 'عالمي', 'International'), L('شوفان، سلمون، بيجل، كينوا', 'شوفان، سلمون، بيجل، كينوا', 'Oats, salmon, bagel, quinoa'))}</div>
<div class="spacer"></div>${btn(L('التالي', 'التالي', 'Next'), 'go', '', '', 'data-v="about"')}`;
  }
});
route('lang', { render: () => { setTimeout(() => go('start', true)); return ''; } });
export function setLanguage(code) { db.profile.lang = code; save(); return loadPack(code).then(() => { rerender(); if (window.firebase && window.firebase.apps && window.firebase.apps.length) refreshRemoteLangs(rerender); }); }
act('setLang', el => setLanguage(el.dataset.v));
act('setFood', el => { db.profile.food = el.dataset.v; db.planSwaps = {}; save(); rerender(); });
// about you: gender (training type), goal, numbers, days, level
export function aboutForm(p) {
  const seg2 = (field, items) => `<div class="seg">${items.map(([v, t]) => `<button type="button" class="${String(p[field]) === String(v) ? 'on' : ''}" aria-pressed="${String(p[field]) === String(v)}" data-a="pset" data-f="${field}" data-v="${v}">${t}</button>`).join('')}</div>`;
  const field = (f, lb, unit) => `<label class="numbox"><span class="p sm">${lb}</span><span class="row" style="gap:4px"><input inputmode="decimal" type="number" min="0" data-c="pnum" data-f="${f}" value="${esc(p[f])}" aria-label="${esc(lb)}"><span class="p sm">${unit}</span></span></label>`;
  const goals = [['lose', L('تنشيف', 'تنشيف', 'Cut')], ['gain', L('تضخيم', 'تضخيم', 'Bulk')], ['fit', L('لياقة', 'لياقة', 'Fitness')], ['keep', L('ثبات', 'ثبات الوزن', 'Maintain')]];
  return `<div class="col" style="gap:8px">${kick(L('التمرين ليك ولا ليكي؟', 'التمرين للشباب أم للبنات؟', 'Training type'), '01')}${seg2('gender', [['m', L('تمرين شباب', 'تمرين الشباب', 'Men')], ['f', L('تمرين بنات', 'تمرين البنات', 'Women')]])}</div>
<div class="col" style="gap:8px">${kick(L('هدفك', 'هدفك', 'Your goal'), '02')}<div class="row wrap" style="gap:8px">${goals.map(([v, t]) => `<button type="button" class="chip ${p.goal === v ? 'on' : ''}" aria-pressed="${p.goal === v}" data-a="pset" data-f="goal" data-v="${v}">${t}</button>`).join('')}</div></div>
<div class="col" style="gap:8px">${kick(L('أرقامك', 'أرقامك', 'Your numbers'), '03')}<div class="row" style="gap:8px">${field('weight', L('الوزن', 'الوزن', 'Weight'), L('كجم', 'كجم', 'kg'))}${field('height', L('الطول', 'الطول', 'Height'), L('سم', 'سم', 'cm'))}${field('age', L('السن', 'العمر', 'Age'), L('سنة', 'سنة', 'yrs'))}</div></div>
<div class="col" style="gap:8px">${kick(L('بتتمرن كام يوم في الأسبوع؟', 'كم يومًا تتمرن في الأسبوع؟', 'Training days per week'), '04')}<div class="row" style="gap:8px">${[2, 3, 4, 5, 6].map(d => `<button type="button" class="chip ${Number(p.days) === d ? 'on' : ''}" aria-pressed="${Number(p.days) === d}" data-a="pset" data-f="days" data-v="${d}" style="flex:1;justify-content:center;height:48px;font-family:var(--font-num);font-size:18px">${d}</button>`).join('')}</div></div>
<div class="col" style="gap:8px">${kick(L('مستواك', 'مستواك', 'Your level'), '05')}${seg2('level', [['beg', L('مبتدئ', 'مبتدئ', 'Beginner')], ['mid', L('متوسط', 'متوسط', 'Intermediate')], ['adv', L('متقدم', 'متقدم', 'Advanced')]])}</div>`;
}
const kick = (t, n) => `<div class="kicker"><b>${n}</b><span>${t}</span></div>`;
act('pset', el => { const f = el.dataset.f; let v = el.dataset.v; if (f === 'days') v = Number(v);
  if (f === 'gender' && v !== db.profile.gender) { const t = db.profile.theme || ''; if (v === 'f' && !/^girl_/.test(t)) db.profile.theme = 'girl_rose'; else if (v === 'm' && /^girl_/.test(t)) db.profile.theme = 'night_lime'; } // 1.1.0: women get girls look 1 by default, still changeable
  db.profile[f] = v; save(); rerender(); });
const LIM = { weight: [25, 300], height: [100, 250], age: [12, 95] };
act('pnum', el => { const f = el.dataset.f, v = el.value.trim(), [a, b] = LIM[f] || [0, 1e9]; if (v !== '' && !(Number(v) >= a && Number(v) <= b)) { toast(LF('الرقم لازم يكون من {0} لـ {1}', 'يجب أن يكون الرقم من {0} إلى {1}', 'Enter a number from {0} to {1}', [a, b])); el.value = db.profile[f] || ''; return; } db.profile[f] = v; save(); });
route('about', {
  fill: true, full: true, render: () => `${dots(2)}<h1 class="sm">${L('عرّفنا بيك', 'عرّفنا بنفسك', 'About you')}</h1>${aboutForm(db.profile)}<div class="spacer"></div>${btn(L('احسب رقمي', 'احسب رقمي', 'Calculate my number'), 'calcNumber')}`
});
act('calcNumber', () => {
  const p = db.profile;
  if (!(Number(p.weight) > 25 && Number(p.weight) < 300) || !(Number(p.height) > 120 && Number(p.height) < 230)) { toast(L('اكتب وزنك وطولك الأول', 'اكتب وزنك وطولك أولًا', 'Enter your weight and height first')); return; }
  go('number');
});
const goalText = g => ({ lose: L('تنشيف', 'تنشيف', 'cut'), gain: L('تضخيم', 'تضخيم', 'bulk'), fit: L('لياقة', 'لياقة', 'fitness'), keep: L('ثبات', 'ثبات الوزن', 'maintain') })[g] || '';
route('number', {
  fill: true, full: true, render: () => {
    const p = db.profile, t = targets(p); if (!t) return `<p class="p">…</p>`;
    if (!hasFull()) { // 2.4.0: the number is in the full plan; free users see it is ready, locked
      const lockIn = `<span style="color:var(--muted)">${icon('lock', 34)}</span><span class="p sm">${L('رقمك جاهز', 'رقمك جاهز', 'Your number is ready')}</span>`;
      return `${dots(3)}<div class="col"><h1 class="sm">${L('رقمك اتحسب', 'تم حساب رقمك', 'Your number is worked out')}</h1><p class="p">${(t => t.charAt(0).toUpperCase() + t.slice(1))(LF("على {0}، {1} أيام تمرين، وزن {2} كجم.", "على {0}، {1} أيام تمرين، وزن {2} كجم.", "{0}, {1} training days, {2} kg.", [goalText(p.goal), p.days, p.weight]))}</p></div>
<div style="display:flex;justify-content:center;padding:8px 0;opacity:.6">${ring(0.78, 1, 190, lockIn, 'var(--muted)')}</div>
<div class="card">${tag(L('الباقة الكاملة', 'الباقة الكاملة', 'Full plan'), 'lock', 'lock')}<h2>${L('سعراتك وبروتينك ونظام أكل من أكل منطقتك', 'سعراتك وبروتينك ونظام طعام من منطقتك', 'Your calories, protein and a meal plan from your region’s food')}</h2><p class="p">${L('مقسوم وجبات بالجرام والمعلقة على رقمك، وبدائل بنفس السعرات. التمرين والمكتبة وتسجيل أوزانك ببلاش.', 'مقسّم إلى وجبات بالجرام والملعقة على رقمك، مع بدائل بنفس السعرات. التمرين والمكتبة وتسجيل أوزانك مجانًا.', 'Meals in grams and spoons at your number, with same-calorie swaps. Training, the library and logging your lifts are free.')}</p><div class="row" style="gap:8px">${btn(L('شوف يوم نموذج', 'شاهد يومًا نموذجيًا', 'See a sample day'), 'go', 'ghost sm', '', 'data-v="sample" style="flex:1;width:auto"')}${btn(L('الباقات', 'الباقات', 'Plans'), 'go', 'ghost sm', '', 'data-v="plans" style="flex:1;width:auto"')}</div></div>
<div class="spacer"></div>${btn(S.user ? L('احفظ وكمّل', 'احفظ وتابع', 'Save and continue') : L('اعمل حسابك واحفظ تقدّمك', 'أنشئ حسابك واحفظ تقدمك', 'Create your account and save your progress'), 'finishOnb')}`;
    }
    const name = (S.user && (S.user.displayName || '').split(' ')[0]) || '';
    const inner = `${num(fmt(t.kcal), 40)}<span class="p sm">${L('سعر في اليوم', 'سعرة في اليوم', 'kcal a day')}</span>`;
    return `${dots(3)}<div class="col"><h1 class="sm">${name ? L('ده رقمك يا ', 'هذا رقمك يا ', 'Your number, ') + esc(name) : L('ده رقمك', 'هذا رقمك', 'Your number')}</h1><p class="p">${(t => t.charAt(0).toUpperCase() + t.slice(1))(LF("على {0}، {1} أيام تمرين، وزن {2} كجم.", "على {0}، {1} أيام تمرين، وزن {2} كجم.", "{0}, {1} training days, {2} kg.", [goalText(p.goal), p.days, p.weight]))}</p></div>
<div style="display:flex;justify-content:center;padding:8px 0">${ring(0.78, 1, 190, inner)}</div>
<div class="card"><div class="row" style="gap:12px">${icon('flame', 22)}<div class="col" style="gap:4px">${num(t.protein + ' ' + L('جم', 'جم', 'g'), 24)}<span class="p sm">${LF("بروتين في اليوم ({0} جم لكل كيلو)", "بروتين في اليوم ({0} جم لكل كيلو)", "protein a day ({0} g per kg)", [t.perKg])}</span></div></div></div>
${t.low ? `<p class="p sm">${L('الرقم ده أقل حد آمن من غير متابعة دكتور.', 'هذا أدنى رقم آمن دون متابعة طبيب.', 'This is the lowest safe number without a doctor’s follow-up.')}</p>` : ''}
<div class="card">${tag(L('الباقة الكاملة', 'الباقة الكاملة', 'Full plan'), 'lock', 'lock')}<h2>${L('عاوز نظام أكل من أكل منطقتك يوصّلك للرقم ده؟', 'هل تريد نظام طعام من منطقتك يوصلك لهذا الرقم؟', 'Want a meal plan from your region’s food that hits this number?')}</h2><p class="p">${L('مقسوم وجبات بالجرام والمعلقة، وبدائل بنفس السعرات.', 'مقسّم إلى وجبات بالجرام والملعقة، مع بدائل بنفس السعرات.', 'Split into meals by grams and spoons, with same-calorie swaps.')}</p>${btn(L('شوف يوم نموذج ببلاش', 'شاهد يومًا نموذجيًا مجانًا', 'See a free sample day'), 'go', 'ghost sm', '', 'data-v="sample"')}</div>
<div class="spacer"></div>${btn(S.user ? L('احفظ وكمّل', 'احفظ وتابع', 'Save and continue') : L('اعمل حسابك واحفظ رقمك', 'أنشئ حسابك واحفظ رقمك', 'Create your account and save'), 'finishOnb')}`;
  }
});
act('finishOnb', () => { if (S.user) { db.profile.onboarded = true; save(); go('today', true); } else go('signin'); });
route('signin', {
  fill: true, full: true, render: () => {
    if (S.user) { if (!db.profile.onboarded && db.profile.weight) { db.profile.onboarded = true; save(); } setTimeout(() => go(db.profile.onboarded ? 'today' : 'lang', true)); return ''; }
    const g = `<span style="width:20px;height:20px;border-radius:999px;background:var(--s2);display:flex;align-items:center;justify-content:center;font-size:12px;font-weight:800;font-family:Arial,sans-serif">G</span>`;
    const sb = (lead, t, a) => `<button type="button" class="btn ghost" data-a="${a}">${lead}<span>${t}</span></button>`;
    return `<div class="topbar"><button class="ibtn clear" data-a="back" aria-label="${L('رجوع', 'رجوع', 'Back')}">${icon('back', 20)}</button></div>
<div class="col" style="gap:8px"><h1>${L('احفظ تقدّمك', 'احفظ تقدمك', 'Save your progress')}</h1><p class="p">${L('أوزانك وروتينك ورقمك بيتحفظوا على حسابك، وتلاقيهم لو غيّرت موبايلك.', 'أوزانك وروتينك ورقمك تُحفظ في حسابك، وتجدها إن غيّرت هاتفك.', 'Your weights, routine and numbers are saved to your account, even if you change phones.')}</p></div>
<div class="col" style="gap:12px">${sb(g, L('كمّل بجوجل', 'المتابعة بحساب جوجل', 'Continue with Google'), 'gIn')}${APPLE_SIGNIN ? sb(icon('user', 20), L('كمّل بحساب أبل', 'المتابعة بحساب أبل', 'Continue with Apple'), 'aIn') : ''}</div>
${isNative() ? '' : `<div class="row" style="color:var(--muted);font-size:12px"><span class="divider" style="flex:1"></span>${L('أو', 'أو', 'or')}<span class="divider" style="flex:1"></span></div>
<label class="field">${L('الإيميل', 'البريد الإلكتروني', 'Email')}<input class="input ltr" type="email" id="em" placeholder="name@mail.com" autocomplete="email" style="text-align:${isEN() ? 'left' : 'right'}"></label>
${btn(L('ابعتلي لينك الدخول', 'أرسل لي رابط الدخول', 'Email me a sign-in link'), 'mailIn', '', 'mail')}`}
${db.profile.weight ? `<button class="btn ghost" data-a="skipIn" style="border:none">${L('بعدين، كمّل من غير حساب', 'لاحقًا، تابع دون حساب', 'Later, continue without an account')}</button>` : ''}
<div class="spacer"></div><p class="p sm center">${L('بدخولك انت موافق على', 'بدخولك فأنت توافق على', 'By signing in you accept the')} <a href="${TERMS_URL}" target="_blank" rel="noopener" style="font-weight:700">${L('الشروط', 'الشروط', 'Terms')}</a> ${L('و', 'و', 'and')} <a href="${PRIVACY_URL}" target="_blank" rel="noopener" style="font-weight:700">${L('سياسة الخصوصية', 'سياسة الخصوصية', 'Privacy Policy')}</a>.</p>`;
  }
});
const fail = e => toast(L('الدخول ما نفعش: ', 'تعذّر الدخول: ', 'Sign-in failed: ') + ((e && (e.code || e.message)) || ''));
act('gIn', () => { if (!S.fbOK) return toast(L('محتاج نت', 'يلزم اتصال بالإنترنت', 'You need internet')); signInGoogle().catch(fail); });
act('aIn', () => { if (!S.fbOK) return toast(L('محتاج نت', 'يلزم اتصال بالإنترنت', 'You need internet')); signInApple().catch(fail); });
act('mailIn', () => { const v = (document.getElementById('em') || {}).value || ''; if (!/^\S+@\S+\.\S+$/.test(v)) return toast(L('اكتب إيميل صح', 'اكتب بريدًا صحيحًا', 'Enter a valid email'));
  sendEmailLink(v).then(() => toast(L('بعتنالك لينك على الإيميل، افتحه من الموبايل ده', 'أرسلنا رابطًا إلى بريدك، افتحه من هذا الهاتف', 'We sent you a link. Open it on this phone.'), 5000)).catch(fail); });
act('skipIn', () => { db.profile.onboarded = true; save(); go('today', true); });
