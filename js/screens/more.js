import { route, act, go, V, rerender } from '../core.js';
import { db, save, S, signOut, isAdmin } from '../store.js';
import { L, LF, lang, food, isEN, langs, langInfo, locale } from '../i18n.js';
import { icon, esc, btn, num, tag, fmt, kicker, ibtn, seg, sheet, closeSheet, toast, toggle, confirmSheet } from '../ui.js';
import { plan, isPaid, hasFull, THEMES, effectiveTheme, subUntil } from '../ent.js';
import { isNative, billingReady, prices, buy, restore } from '../billing.js';
import { aboutForm, logoSVG, setLanguage } from './onboarding.js';
import { applyInjury, n } from '../calc.js';
import { PRIVACY_URL, TERMS_URL, VERSION, WA_SUPPORT } from '../config.js';
const TH = {
  night_lime: { n: ['ليل وليمون', 'ليل وليمون', 'Night & Lime'], bg: '#0F1211', s1: '#181D1B', line: '#2C3430', text: '#EEF3EF', acc: '#C8F542', ink: '#10140F', f: 'Readex Pro', r: 14, br: 999 },
  sand_olive: { n: ['رمل وزيتون', 'رمل وزيتون', 'Sand & Olive'], bg: '#F4EFE7', s1: '#FFFFFF', line: '#E2D9CA', text: '#1D2420', acc: '#1F5A43', ink: '#FFFFFF', f: 'Alexandria', r: 12, br: 999 },
  iron: { n: ['حديد', 'حديد', 'Iron'], bg: '#0A0A0B', s1: '#141416', line: '#2E2E33', text: '#F4F4F2', acc: '#FF6B2C', ink: '#0A0A0B', f: 'Cairo', r: 6, br: 6 },
  classic: { n: ['الهوية الحالية', 'الهوية الحالية', 'Classic'], bg: '#0A0E0F', s1: '#161B1C', line: '#1E3A2C', text: '#FFFFFF', acc: '#00E676', ink: '#06110B', f: 'Tajawal', r: 14, br: 999 }
};
const themeName = k => L(...TH[k].n);
const planName = p => ({ full: L('الباقة الكاملة', 'الباقة الكاملة', 'Full plan'), workout: L('باقة التمارين', 'باقة التمارين', 'Workout plan'), free: L('ببلاش', 'مجاني', 'Free') })[p];
const topbar = (t) => `<div class="topbar"><button class="ibtn clear" data-a="back" aria-label="${L('رجوع', 'رجوع', 'Back')}">${icon('back', 20)}</button><span class="t">${t}</span><span style="width:40px"></span></div>`;
const item = (ic, t, val = '', a = '', v = '', tog = null) => {
  const right = tog !== null ? toggle(tog, a, t, `data-v="${v}"`) : `<span class="val">${val}</span>${icon('fwd', 16)}`;
  const tagName = tog !== null ? 'div' : 'button';
  return `<${tagName} class="item" ${tog === null && a ? `data-a="${a}" data-v="${v}"` : ''}><span class="ic">${icon(ic, 18)}</span><span class="grow">${t}</span>${right}</${tagName}>`;
};
const grp = (t, items) => `<div class="col" style="gap:8px">${kicker(t)}<div class="card flat">${items.join('')}</div></div>`;
const langName = l => langInfo(l).name;
const foodName = f => ({ eg: L('مصر', 'مصر', 'Egypt'), gulf: L('الخليج والعرب', 'الخليج والعرب', 'Gulf & Arab'), intl: L('عالمي', 'عالمي', 'International') })[f];
route('more', {
  tab: 4, render: () => {
    const p = db.profile; const pl = plan();
    const nm = p.dname || (S.user && S.user.displayName) || L('حسابي', 'حسابي', 'My account');
    const goal = ({ lose: L('تنشيف', 'تنشيف', 'Cut'), gain: L('تضخيم', 'تضخيم', 'Bulk'), fit: L('لياقة', 'لياقة', 'Fitness'), keep: L('ثبات', 'ثبات', 'Maintain') })[p.goal] || '';
    const prof = `<button class="card tight" data-a="go" data-v="settings/profile" style="cursor:pointer;color:var(--text);text-align:start"><div class="row" style="gap:12px"><span style="width:56px;height:56px;border-radius:999px;background:var(--s2);display:flex;align-items:center;justify-content:center;font-family:var(--font-head);font-weight:700;font-size:22px">${esc(String(nm).trim().charAt(0) || 'H')}</span><span class="col grow" style="gap:2px"><h2>${esc(nm)}</h2><span class="p sm">${[goal, p.days ? LF("{0} أيام", "{0} أيام", "{0} days", [p.days]) : '', p.weight ? p.weight + ' ' + L('كجم', 'كجم', 'kg') : ''].filter(Boolean).join(' · ')}</span></span>${tag(planName(pl), pl === 'free' ? '' : 'acc')}</div></button>`;
    return `<h1>${L('المزيد', 'المزيد', 'More')}</h1>${prof}
${S.user ? '' : btn(L('سجّل دخول واحفظ بياناتك', 'سجّل الدخول واحفظ بياناتك', 'Sign in to save your data'), 'go', 'soft sm', 'user', 'data-v="signin"')}
${grp(L('الاشتراك', 'الاشتراك', 'Subscription'), [item('star', L('باقتي', 'باقتي', 'My plan'), planName(pl), 'go', 'plans'), item('photo', L('شكل التطبيق', 'شكل التطبيق', 'App look'), themeName(effectiveTheme()), 'go', 'themes'), item('info', L('إيه الفرق بين الباقات؟', 'ما الفرق بين الباقات؟', 'How do the plans differ?'), '', 'go', 'plans')])}
${grp(L('التطبيق', 'التطبيق', 'App'), [item('globe', L('اللغة', 'اللغة', 'Language'), langName(lang()), 'pickLang'), item('food', L('منطقة الأكل', 'منطقة الطعام', 'Food region'), foodName(food()), 'pickFood'), item('timer', L('وقت الراحة', 'وقت الراحة', 'Rest timer'), (n(p.rest) || 90) + ' ' + L('ث', 'ث', 's'), 'pickRest')])}
${grp(L('التمرين', 'التمرين', 'Training'), [item('user', L('تمرين شباب أو بنات', 'تمرين الشباب أو البنات', 'Training type'), p.gender === 'f' ? L('بنات', 'بنات', 'Women') : L('شباب', 'شباب', 'Men'), 'go', 'settings/profile'), item('shield', L('وضع الإصابة', 'وضع الإصابة', 'Injury mode'), p.injury ? ({ shoulder: L('الكتف', 'الكتف', 'Shoulder'), knee: L('الركبة', 'الركبة', 'Knee'), back: L('الضهر', 'الظهر', 'Back') })[p.injury] : L('مقفول', 'مغلق', 'Off'), 'injuryMode'), item('dumbbell', L('أجهزة جيمي', 'أجهزة ناديّ', 'My gym equipment'), (p.gear && p.gear.length) ? LF("{0} أنواع", "{0} أنواع", "{0} types", [p.gear.length]) : L('الكل', 'الكل', 'All'), 'myGym')])}
${grp(L('الأكل', 'الطعام', 'Food'), [item('moon', L('وضع رمضان', 'وضع رمضان', 'Ramadan mode'), '', 'ramTog', '', !!p.ramadan)])}
${grp(L('الخصوصية والدعم', 'الخصوصية والدعم', 'Privacy & support'), [item('chat', L('كلّم الكوتش', 'راسل المدرب', 'Message the coach'), isPaid() ? '' : L('للمشتركين', 'للمشتركين', 'Members'), 'go', isPaid() ? 'coach' : 'plans'), item('eyeoff', L('سياسة الخصوصية', 'سياسة الخصوصية', 'Privacy policy'), '', 'openUrl', PRIVACY_URL), item('book', L('الشروط', 'الشروط', 'Terms'), '', 'openUrl', TERMS_URL)].concat(S.user ? [item('trash', L('امسح بياناتي', 'احذف بياناتي', 'Delete my data'), '', 'wipe'), item('logout', L('تسجيل خروج', 'تسجيل الخروج', 'Sign out'), '', 'logout')] : []))}
${!isNative() && isAdmin() ? `<a class="btn ghost sm" href="./admin.html">${L('لوحة الأدمن', 'لوحة الإدارة', 'Admin panel')}</a>` : ''}
<div class="row" style="justify-content:center;gap:8px;opacity:.7">${logoSVG(22)}<span class="p xs ltr">HMFit ${VERSION}</span></div>`;
  }
});
act('openUrl', el => window.open(el.dataset.v, '_blank', 'noopener'));
act('pickLang', () => sheet(`<h2>${L('اللغة', 'اللغة', 'Language')}</h2>${langs().map(x => `<button class="opt ${lang() === x.code ? 'on' : ''}" data-a="setLang2" data-v="${esc(x.code)}" dir="${x.dir || 'ltr'}"><span class="radio"></span><span class="grow">${esc(x.name)}</span></button>`).join('')}`));
act('setLang2', el => { closeSheet(); setLanguage(el.dataset.v); });
act('pickFood', () => sheet(`<h2>${L('منطقة الأكل', 'منطقة الطعام', 'Food region')}</h2><p class="p sm">${L('النظام والبدايل بتتعمل من أكل المنطقة دي.', 'النظام والبدائل من طعام هذه المنطقة.', 'Meal plans and swaps use this region’s foods.')}</p>${['eg', 'gulf', 'intl'].map(f => `<button class="opt ${food() === f ? 'on' : ''}" data-a="setFood2" data-v="${f}"><span class="radio"></span><span class="grow">${foodName(f)}</span></button>`).join('')}`));
act('setFood2', el => { db.profile.food = el.dataset.v; save(); closeSheet(); rerender(); });
act('pickRest', () => sheet(`<h2>${L('وقت الراحة بين المجموعات', 'وقت الراحة بين المجموعات', 'Rest between sets')}</h2><div class="row wrap" style="gap:8px">${[60, 90, 120, 150, 180].map(s => `<button class="chip ${n(db.profile.rest) === s ? 'on' : ''}" data-a="setRest" data-v="${s}">${s} ${L('ث', 'ث', 's')}</button>`).join('')}</div>`));
act('setRest', el => { db.profile.rest = Number(el.dataset.v); save(); closeSheet(); rerender(); });
act('ramTog', () => { if (!hasFull()) return go('plans'); db.profile.ramadan = !db.profile.ramadan; save(); rerender(); });
act('logout', () => confirmSheet(L('تسجيل خروج؟', 'تسجيل الخروج؟', 'Sign out?'), L('بياناتك محفوظة على حسابك وهترجع لما تدخل تاني.', 'بياناتك محفوظة في حسابك وتعود عند الدخول مجددًا.', 'Your data is saved to your account.'), L('خروج', 'خروج', 'Sign out'), L('لأ', 'لا', 'No'), () => signOut().then(() => go('welcome', true))));
act('wipe', () => confirmSheet(L('تمسح كل بياناتك؟', 'حذف جميع بياناتك؟', 'Delete all your data?'), L('هنمسح أوزانك وروتينك وأكلك من الحساب ومن الموبايل. الاشتراك مش هيتلغي، لإلغاء التجديد ادخل على جوجل بلاي أو آب ستور.', 'سنحذف أوزانك وروتينك وطعامك من الحساب والهاتف. لن يُلغى الاشتراك؛ لإلغاء التجديد ادخل إلى متجر جوجل أو آبل.', 'We delete your lifts, routine and food log from your account and phone. Your subscription is not cancelled; cancel renewal in Google Play or the App Store.'), L('امسح', 'احذف', 'Delete'), L('لأ', 'لا', 'No'), () => {
  const fs = window.firebase.firestore(); const ref = fs.collection('users').doc(S.user.uid);
  Promise.all([ref.collection('data').doc('main').delete(), ref.set({ name: '', height: '', weight: '', goal: '', photo: '' }, { merge: true })]).then(() => { localStorage.removeItem('hmfit_v4'); location.reload(); }).catch(() => toast(L('ما اتمسحتش، جرّب تاني', 'لم يتم الحذف، حاول مجددًا', 'Could not delete. Try again.')));
}, true));
// profile settings
route('settings/profile', {
  full: true, render: () => `${topbar(L('بياناتي', 'بياناتي', 'My details'))}<label class="field">${L('اسمك', 'اسمك', 'Your name')}<input class="input" value="${esc(db.profile.dname || (S.user && S.user.displayName) || '')}" data-c="dname" maxlength="30"></label>${aboutForm(db.profile)}
<div class="spacer"></div>${btn(L('احفظ', 'احفظ', 'Save'), 'profSave')}`
});
act('dname', el => { db.profile.dname = el.value.trim(); save(); });
act('profSave', () => { if (db.profile.weight && db.profile.height) db.profile.onboarded = true; delete db.profile.kcalOverride; save(); toast(L('اتحفظ', 'تم الحفظ', 'Saved')); history.back(); });
// themes
route('themes', {
  full: true, render: () => {
    const sub = isPaid(); const cur = effectiveTheme(); const saved = db.profile.theme || 'night_lime';
    const card = k => { const X = TH[k]; const locked = k !== 'night_lime' && !sub; const sel = k === cur;
      const prev = `<div aria-hidden="true" style="height:118px;border-radius:${Math.min(X.r, 14)}px;background:${X.bg};padding:12px;display:flex;flex-direction:column;gap:8px;border:1px solid ${X.line}"><div class="row" style="gap:8px"><span style="width:30px;height:30px;border-radius:999px;border:5px solid ${X.acc}"></span><span style="font-family:'${X.f}';font-weight:700;font-size:20px;color:${X.text}">2,000</span></div><span style="font-family:'${X.f}';font-weight:700;font-size:13px;color:${X.text}">${L('تمرينك بلهجتك', 'تمرينك بلغتك', 'Train your way')}</span><span style="margin-top:auto;height:26px;border-radius:${X.br}px;background:${X.acc};color:${X.ink};font-family:'${X.f}';font-size:11px;font-weight:700;display:flex;align-items:center;justify-content:center">${L('ابدأ', 'ابدأ', 'Start')}</span></div>`;
      const right = sel ? tag(L('مختار', 'مختار', 'Selected'), 'acc', 'check') : locked ? tag(L('للمشتركين', 'للمشتركين', 'Members'), 'lock', 'lock') : tag(L('استخدمه', 'استخدمه', 'Use'), '');
      return `<button type="button" class="col grow" data-a="themePick" data-v="${k}" aria-pressed="${sel}" style="min-width:0;gap:8px;padding:10px;border-radius:var(--r);background:var(--s1);border:${sel ? '2px solid var(--acc)' : '1px solid var(--line)'};cursor:pointer;color:var(--text);text-align:start">${prev}<span style="font-size:14px;font-weight:700">${themeName(k)}</span><span>${right}</span></button>`; };
    return `${topbar(L('شكل التطبيق', 'شكل التطبيق', 'App look'))}<div class="col"><h1 class="sm">${L('اختار شكلك', 'اختر شكلك', 'Pick your look')}</h1><p class="p">${sub ? L('الشكل بيتغيّر في كل التطبيق: الألوان والخط والزوايا. ترتيب الشاشات زي ما هو.', 'يتغير الشكل في كل التطبيق: الألوان والخط والزوايا. ترتيب الشاشات كما هو.', 'Changes colors, font and corners across the app. The layout stays the same.') : L('ليل وليمون هو الشكل الأساسي ليك ببلاش. التلاتة التانيين مع أي باقة.', 'ليل وليمون هو الشكل الأساسي مجانًا. الثلاثة الأخرى مع أي باقة.', 'Night & Lime is free. The other three come with any plan.')}</p></div>
<div class="row" style="gap:10px;align-items:stretch">${card('night_lime')}${card('sand_olive')}</div><div class="row" style="gap:10px;align-items:stretch">${card('iron')}${card('classic')}</div>
${!sub ? `<div class="spacer"></div><div class="card tight"><div class="row" style="gap:12px">${icon('lock', 20)}<div class="col grow" style="gap:2px"><span style="font-size:14px;font-weight:700">${L('الثيمات للمشتركين', 'الثيمات للمشتركين', 'Themes are for members')}</span><span class="p sm">${L('أي باقة تفتحلك الأشكال الأربعة.', 'أي باقة تفتح لك الأشكال الأربعة.', 'Any plan unlocks all four.')}</span></div></div></div>${btn(L('شوف الباقات', 'اطّلع على الباقات', 'See plans'), 'go', '', '', 'data-v="plans"')}` : (saved !== cur ? '' : '')}
<link rel="stylesheet" href="./fonts/sand_olive.css"><link rel="stylesheet" href="./fonts/iron.css"><link rel="stylesheet" href="./fonts/classic.css">`;
  }
});
act('themePick', el => { const k = el.dataset.v; if (k !== 'night_lime' && !isPaid()) return toast(L('الشكل ده للمشتركين', 'هذا الشكل للمشتركين', 'This look is for members')); db.profile.theme = k; save(); rerender(); });
// plans (no free trial; prices from the store)
route('plans', {
  full: true, render: () => {
    const per = Number(V.per != null ? V.per : 2); const perKey = ['m', 'q', 'y'][per];
    const P = V.prices || null; if (isNative() && billingReady() && !V.pricesAsked) { V.pricesAsked = true; prices().then(x => { V.prices = x; rerender(); }); }
    const priceOf = pl => { const x = P && P[pl] && P[pl][perKey]; return x ? x.price : null; };
    const perLabel = [L('/ شهر', '/ شهر', '/ month'), L('/ 3 شهور', '/ 3 أشهر', '/ 3 months'), L('/ سنة', '/ سنة', '/ year')][per];
    const feat = items => `<div class="col" style="gap:8px">${items.map(x => `<div class="row top" style="gap:8px"><span style="color:var(--acc)">${icon('check', 16, 2.4)}</span><span style="font-size:13px;line-height:1.5">${x}</span></div>`).join('')}</div>`;
    const cur = plan();
    const card = (pl, name, sub, items, best) => { const pr = priceOf(pl); const avail = !(pl === 'workout' && per === 1); const mine = cur === pl;
      return `<div class="card ${best ? 'hl' : ''}" style="gap:12px"><div class="row top"><div class="col grow" style="gap:2px"><h2 style="font-size:18px">${name}</h2><span class="p sm">${sub}</span></div>${mine ? tag(L('باقتك', 'باقتك', 'Your plan'), 'acc', 'check') : best ? tag(L('الأشمل', 'الأشمل', 'Most complete'), 'acc', 'star') : ''}</div>
<div class="row base" style="gap:6px">${pr ? num(esc(pr), 26) : `<span class="p">${isNative() ? L('السعر بيظهر من المتجر', 'يظهر السعر من المتجر', 'Price shown by the store') : L('السعر بعملة بلدك جوه التطبيق', 'السعر بعملة بلدك داخل التطبيق', 'Price in your currency inside the app')}</span>`}${pr ? `<span class="p sm">${perLabel}</span>` : ''}</div>${feat(items)}
${mine ? '' : !avail ? `<p class="p sm">${L('الباقة دي شهري أو سنوي بس.', 'هذه الباقة شهرية أو سنوية فقط.', 'Monthly or yearly only.')}</p>` : btn(L('اشترك في ', 'اشترك في ', 'Get ') + name, 'buyPlan', best ? '' : 'ghost', '', `data-v="${pl}"`)}</div>`; };
    const free = `<div class="card tight"><div class="row" style="gap:8px">${icon('check', 18, 2.2)}<h2 style="font-size:15px">${L('ببلاش دايمًا', 'مجاني دائمًا', 'Always free')}</h2></div><p class="p sm">${L('تسجيل التمرين والأوزان مع آخر مرة وتايمر الراحة · مكتبة 196 تمرين بالفيديو · روتينك بنفسك وبرنامجين للمبتدئين · رقم السعرات والبروتين · رسم الوزن والأوزان · يوم أكل نموذج', 'تسجيل التمرين والأوزان مع آخر مرة ومؤقت الراحة · مكتبة 196 تمرينًا بالفيديو · روتينك بنفسك وبرنامجان للمبتدئين · رقم السعرات والبروتين · رسم الوزن والأوزان · يوم طعام نموذجي', 'Workout logging with last time and rest timer · 196-exercise video library · your own routine and 2 beginner programs · calorie and protein target · weight and lift charts · one sample meal day')}</p></div>`;
    const until = subUntil();
    return `${topbar(L('الباقات', 'الباقات', 'Plans'))}<div class="col" style="gap:6px"><h1 class="sm">${L('وصّل لهدفك أسرع', 'صِل إلى هدفك أسرع', 'Reach your goal faster')}</h1><p class="p">${L('السعر بيظهر بعملة بلدك من المتجر. التجديد تلقائي وتقدر تلغيه في أي وقت.', 'يظهر السعر بعملة بلدك من المتجر. التجديد تلقائي ويمكنك إلغاؤه في أي وقت.', 'Prices show in your currency from the store. Auto-renews; cancel any time.')}</p></div>
${until > Date.now() ? `<div class="card tight"><span class="p">${L('اشتراكك شغال لحد ', 'اشتراكك فعّال حتى ', 'Active until ')}${new Date(until).toLocaleDateString(locale())}</span></div>` : ''}
${seg([L('شهري', 'شهري', 'Monthly'), L('3 شهور', '3 أشهر', '3 months'), L('سنوي', 'سنوي', 'Yearly')], per, 'perSel')}
${card('full', L('الباقة الكاملة', 'الباقة الكاملة', 'Full plan'), L('تمرين + أكل + كوتش', 'تمرين + طعام + مدرب', 'Training + food + coach'), [L('نظام أكل من أكل منطقتك، وبدائل وقائمة مشتريات', 'نظام طعام من منطقتك، وبدائل وقائمة مشتريات', 'Meal plan from your region’s food, swaps and shopping list'), L('تصوير الأكل والباركود', 'تصوير الطعام والباركود', 'Food photos and barcode'), L('تعديل السعرات أوتوماتيك كل أسبوعين وملخص أسبوعي', 'تعديل السعرات تلقائيًا كل أسبوعين وملخص أسبوعي', 'Automatic calorie updates and a weekly summary'), L('وضع رمضان', 'وضع رمضان', 'Ramadan mode'), L('الكوتش', 'المدرب', 'The coach'), L('4 ثيمات لشكل التطبيق', '4 ثيمات لشكل التطبيق', '4 app themes'), L('وكل اللي في باقة التمارين', 'وكل ما في باقة التمارين', 'Everything in the workout plan')], true)}
${card('workout', L('باقة التمارين', 'باقة التمارين', 'Workout plan'), L('تمرين بس', 'تمرين فقط', 'Training only'), [L('كل البرامج، وبرنامج أوتوماتيك حسب أيامك', 'كل البرامج، وبرنامج تلقائي حسب أيامك', 'All programs, plus an auto program for your days'), L('وضع الإصابة وأجهزة جيمك', 'وضع الإصابة وأجهزة ناديك', 'Injury mode and your gym equipment'), L('التقويم بنسبة الإنجاز', 'التقويم بنسبة الإنجاز', 'Calendar with completion %'), L('الكوتش للتمرين', 'المدرب للتمرين', 'The coach for training'), L('4 ثيمات لشكل التطبيق', '4 ثيمات لشكل التطبيق', '4 app themes')], false)}
${S.user && !isNative() ? btn(L('عندك كود هدية؟', 'لديك رمز هدية؟', 'Have a gift code?'), 'giftOpen', 'ghost sm', 'star') : ''}${free}${isNative() ? `<p class="p sm center">${L('التجديد تلقائي من المتجر.', 'التجديد تلقائي من المتجر.', 'Renews through the store.')} <a href="#" data-a="restoreBuy" style="font-weight:700">${L('استرجاع مشترياتي', 'استعادة مشترياتي', 'Restore purchases')}</a></p>` : ''}`;
  }
});
act('perSel', el => { V.per = Number(el.dataset.v); rerender(); });
act('buyPlan', async el => {
  const pl = el.dataset.v; const per = ['m', 'q', 'y'][Number(V.per != null ? V.per : 2)];
  if (!isNative()) { sheet(`<h2>${L('الاشتراك من التطبيق', 'الاشتراك من التطبيق', 'Subscribe in the app')}</h2><p class="p">${L('الاشتراك بيتم من تطبيق HMFit على جوجل بلاي أو آب ستور، بنفس حسابك. اشتراكك بيشتغل هنا كمان.', 'يتم الاشتراك من تطبيق HMFit على متجر جوجل أو آبل بنفس حسابك، ويعمل هنا أيضًا.', 'Subscribe in the HMFit app on Google Play or the App Store with the same account. It works here too.')}</p>${btn(L('تمام', 'حسنًا', 'OK'), 'closeS')}`); return; }
  if (!S.user) { toast(L('سجّل دخول الأول عشان الاشتراك يتحفظ على حسابك', 'سجّل الدخول أولًا ليُحفظ الاشتراك في حسابك', 'Sign in first so the plan is saved to your account')); go('signin'); return; }
  const P = V.prices; const x = P && P[pl] && P[pl][per]; if (!x) return toast(L('الباقة مش متاحة دلوقتي', 'الباقة غير متاحة الآن', 'Plan not available right now'));
  try { const got = await buy(x.pkg); if (got) { toast(L('مبروك، الباقة اتفعّلت', 'مبروك، تم تفعيل الباقة', 'Your plan is active')); go('today'); } } catch (e) { if (!(e && /cancel/i.test(String(e.code || e.message)))) toast(L('الدفع ما كملش', 'لم يكتمل الدفع', 'Payment not completed')); }
});
act('restoreBuy', async () => { try { const p = await restore(); toast(p ? L('رجعت باقتك', 'تمت استعادة باقتك', 'Plan restored') : L('مفيش مشتريات', 'لا توجد مشتريات', 'No purchases found')); rerender(); } catch (e) { toast(L('ما نفعش', 'تعذر ذلك', 'Could not restore')); } });
act('closeS', () => closeSheet());
act('giftOpen', () => {
  const s = sheet(`<h2>${L('كود هدية', 'رمز هدية', 'Gift code')}</h2><label class="field">${L('اكتب الكود', 'اكتب الرمز', 'Enter the code')}<input class="input ltr" id="gc" autocomplete="off" style="text-transform:uppercase"></label>${btn(L('فعّل', 'فعّل', 'Redeem'), '', '', 'check', 'id="gcOk"')}`);
  s.querySelector('#gcOk').onclick = async () => {
    const code = s.querySelector('#gc').value.trim(); if (!code) return;
    try { const fn = window.firebase.app().functions('europe-west1').httpsCallable('redeemGift'); await fn({ code }); closeSheet(); toast(L('الكود اتفعّل، مبروك', 'تم تفعيل الرمز', 'Code redeemed')); }
    catch (e) { toast(/already/.test(String(e.code || e.message)) ? L('الكود ده اتستخدم قبل كده', 'هذا الرمز مستخدم من قبل', 'This code was already used') : /not-found/.test(String(e.code || e.message)) ? L('الكود مش موجود', 'الرمز غير موجود', 'Code not found') : L('ما نفعش، جرّب تاني', 'تعذر ذلك، حاول مجددًا', 'Could not redeem. Try again.')); }
  };
});
