import { route, act, go, V, A, rerender } from '../core.js';
import { db, save, S, signOut, isAdmin, syncState, pushCloud } from '../store.js';
import { L, LF, lang, food, isEN, langs, langInfo, locale } from '../i18n.js';
import { icon, esc, btn, num, tag, fmt, kicker, ibtn, seg, sheet, closeSheet, toast, toggle, confirmSheet, hero, lockpanel } from '../ui.js';
import { plan, rawPlan, hasAI, aiOption, isPaid, hasFood, THEMES, effectiveTheme, freeTheme, subUntil, listPrice, offerPrice, priceText, currency, myThemes } from '../ent.js';
import { isNative, billingReady, prices, buy, restore } from '../billing.js';
import { aboutForm, logoSVG, setLanguage, DIET_NAME, vegPick } from './onboarding.js';
import { applyInjury, n, INJURIES, dietOf, mealCount, readyKey, readyProg } from '../calc.js';
import { useReady, levelNames } from './switch.js';
import { hasWorkout } from '../ent.js';
import { trainDays } from '../device.js';
import { stepGoalText } from '../steps.js';
import { SOUNDS, soundNo, loud, soundOn, soundReady, beep, canRemind, rem, setRem, remGranted, askRemind, askExact, planReminders, restAlert } from '../device.js';
import { dayNames, weekStart } from '../i18n.js';
import { AI, GIFT_CODES, PRIVACY_URL, TERMS_URL, VERSION, VERSION_NAME, WA_SUPPORT, DELETE_URL } from '../config.js';
import { videoStats, downloadAll, downloading, stopDownload, removeDownloads, netType } from '../media.js';
import { deleteAccount, deleteNote } from '../delete.js';
import { needsVerify, verifySend, verifyCheck, authText } from '../mail.js';
import { healthPoints } from './onboarding.js';
import { waterTimes, stopRamadan } from '../device.js';
import { addMin, homeOff } from './today.js';
import { CITIES, dayTimes, iftarToday } from '../ramadan.js';
import { bgMoves, setBgMoves } from '../bg.js';
import { ALLERGENS, GROUPS, myAllergies, vegOf } from '../allergy.js';
import { inboxItems, unread, markRead, refreshInbox, pushPermission, enablePush, newsOn, setNews, iosNeedsHome } from '../push.js';
import { VAPID_KEY } from '../config.js';
// food allergies (full plan): ticked foods leave the meal plan and the swaps
route('allergy', {
  full: true, render: () => {
    if (!hasFood()) { setTimeout(() => go('plans', true)); return ''; }
    const mine = myAllergies(); const chip = k => { const a = ALLERGENS.find(x => x[0] === k); const on = mine.includes(k); return `<button type="button" class="chip ${on ? 'on' : ''}" aria-pressed="${on}" data-a="allergyTog" data-v="${k}">${on ? icon('check', 14, 2.6) : ''}${L(...a[1])}</button>`; };
    return `${topbar(L('الحساسية من الأكل', 'حساسية الطعام', 'Food allergies'))}<p class="p">${L('اختار أي حاجة عندك منها حساسية أو مش بتاكلها. هنشيلها من نظام أكلك وبنحط مكانها أقرب أكل من نفس النوع، ومش هتظهر في البدائل.', 'اختر ما لديك منه حساسية أو لا تأكله. سنحذفه من نظام طعامك ونضع مكانه أقرب طعام من النوع نفسه، ولن يظهر في البدائل.', 'Pick anything you are allergic to or do not eat. We take it out of your meal plan, put the closest food of the same kind in its place, and leave it out of swaps.')}</p>
${GROUPS.map(([g, t, keys]) => `<div class="col" style="gap:8px">${kicker(L(...t))}<div class="row wrap" style="gap:8px">${keys.map(chip).join('')}</div></div>`).join('')}
<p class="p xs">${L('لو الحساسية شديدة، اقرا مكونات أي أكل جاهز بنفسك واسأل دكتورك. التطبيق بيساعدك بس ومش بديل عن الدكتور.', 'إذا كانت الحساسية شديدة، اقرأ مكونات أي طعام جاهز بنفسك واستشر طبيبك. التطبيق يساعدك فقط ولا يغني عن الطبيب.', 'If an allergy is severe, always read the label of packaged food and ask your doctor. The app helps but does not replace medical advice.')}</p>`;
  }
});
act('allergyTog', el => { const k = el.dataset.v; const a = myAllergies().slice(); const i = a.indexOf(k); if (i >= 0) a.splice(i, 1); else a.push(k); db.profile.allergy = a; save(); rerender(); });
// the 8 looks go by number, 4 for each group (css/themes.css has the full palettes; these are the colours of the small samples)
const TH = {
  m1: ['#0C0F0E', '#2B322E', '#EEF3EF', '#C8F542', '#E6FF9C', 'linear-gradient(180deg,#DDFF6B,#B9E52F)', '#10140F'],
  m2: ['#0A0B0D', '#2C3036', '#F2F3F5', '#FF6A1F', '#FFB27F', 'linear-gradient(180deg,#FF8848,#EC5508)', '#160A03'],
  m3: ['#0A0A0A', '#2F2A21', '#F7F1E1', '#D9AE3F', '#F5DE96', 'linear-gradient(135deg,#FBEDB4 0%,#E6BE55 32%,#B8892A 64%,#F0D27C 100%)', '#1C1503'],
  m4: ['#EEF0EA', '#D9DDD3', '#101311', '#9CCB12', '#101311', 'linear-gradient(180deg,#2B302D,#0C0F0D)', '#C8F542'],
  f1: ['#FFEFF4', '#F7CFDC', '#3A1B29', '#E5457D', '#B8245A', 'linear-gradient(180deg,#F25C93,#C72E66)', '#FFFFFF'],
  f2: ['#190B12', '#452636', '#FFEEF4', '#FF5F96', '#FFA6C4', 'linear-gradient(180deg,#FFA6C4,#FF5F96)', '#2A0612'],
  f3: ['#FFF5F1', '#F6D3D4', '#3D1C22', '#E8395B', '#FF8FA6', 'linear-gradient(180deg,#F55576,#CF2547)', '#FFFFFF'],
  f4: ['#0B0A0B', '#332B30', '#FFF0F6', '#FF4FA3', '#FFB6D9', 'linear-gradient(180deg,#FF7DBB,#FF3D97)', '#1B0410']
};
const themeNo = k => Number(k[1]), isGirl = k => k[0] === 'f';
const dots = k => { const [bg, line, , acc, acc2] = TH[k]; return `<span class="thdots" aria-hidden="true"><i style="background:${bg};outline:1px solid ${line}"></i><i style="background:${acc}"></i><i style="background:${acc2}"></i></span>`; };
const themeName = k => `${dots(k)}<span>${LF('ثيم {0}', 'ثيم {0}', 'Theme {0}', [themeNo(k)])}</span>`;
const planName = p => ({ full: L('الباقة الكاملة', 'الباقة الكاملة', 'Full plan'), workout: L('باقة التمارين', 'باقة التمارين', 'Workout plan'), food: L('باقة الأكل', 'باقة الطعام', 'Food plan'), free: L('ببلاش', 'مجاني', 'Free') })[p];
const topbar = (t) => `<div class="topbar"><button class="ibtn clear" data-a="back" aria-label="${L('رجوع', 'رجوع', 'Back')}">${icon('back', 20)}</button><span class="t">${t}</span><span style="width:40px"></span></div>`;
const item = (ic, t, val = '', a = '', v = '', tog = null) => {
  const right = tog !== null ? toggle(tog, a, t, `data-v="${v}"`) : `<span class="val">${val}</span>${icon('fwd', 16)}`;
  const tagName = tog !== null ? 'div' : 'button';
  return `<${tagName} class="item" ${tog === null && a ? `data-a="${a}" data-v="${v}"` : ''}><span class="ic">${icon(ic, 18)}</span><span class="grow">${t}</span>${right}</${tagName}>`;
};
const grp = (t, items) => `<div class="col" style="gap:8px">${kicker(t)}<div class="card flat">${items.join('')}</div></div>`;
const langName = l => langInfo(l).name;
const foodName = f => ({ eg: L('مصر', 'مصر', 'Egypt'), gulf: L('الخليج والعرب', 'الخليج والعرب', 'Gulf & Arab'), intl: L('أوروبا وعالمي', 'أوروبا وعالمي', 'Europe & international'), tr: L('تركيا', 'تركيا', 'Turkey'), in: L('الهند وجنوب آسيا', 'الهند وجنوب آسيا', 'India & South Asia') })[f];
const vegItem = () => item('food', L('نباتي', 'نباتي', 'Vegetarian'), { '': L('لأ', 'لا', 'No'), egg: L('بالبيض', 'مع البيض', 'With eggs'), noegg: L('من غير بيض', 'بدون بيض', 'No eggs') }[vegOf()], 'pickVeg');
// is my data on my account? Tapping it tries again.
function syncCard() {
  if (!S.user) return ''; const s = syncState(), bad = s.state === 'error' || s.state === 'big'; if (!bad && !s.near) return ''; // shown only when something needs attention
  const t = { saved: L('اتحفظت', 'محفوظة', 'Saved'), saving: L('بيحفظ...', 'جارٍ الحفظ...', 'Saving...'), waiting: L('مستنية النت', 'بانتظار الإنترنت', 'Waiting for internet'), error: L('ما اتحفظتش، جرّب تاني', 'لم تُحفظ، حاول مجددًا', 'Not saved, try again'), big: L('السجل أكبر من المسموح', 'السجل أكبر من المسموح', 'Log is over the limit') }[s.state];
  const note = s.state === 'big' ? L('بياناتك سليمة على الموبايل ده بس. ابعتلنا ملاحظة قبل ما تغيّر الموبايل.', 'بياناتك سليمة على هذا الهاتف فقط. أرسل لنا ملاحظة قبل تغيير الهاتف.', 'Your data is safe, but only on this phone. Send us a note before you change phones.') : bad ? L('بياناتك سليمة على الموبايل ده، وهنجرّب نحفظها على حسابك تاني.', 'بياناتك سليمة على هذا الهاتف، وسنحاول حفظها في حسابك مجددًا.', 'Your data is safe on this phone. We will try to save it to your account again.') : s.near ? L('سجلك قرّب من أقصى مساحة للحساب. ابعتلنا ملاحظة نساعدك.', 'اقترب سجلك من أقصى مساحة للحساب. أرسل لنا ملاحظة لنساعدك.', 'Your log is close to the account limit. Send us a note and we will help.') : '';
  return `<div class="card flat" aria-live="polite"><button class="item" data-a="syncNow"><span class="ic"${bad ? ' style="color:var(--err)"' : ''}>${icon(bad ? 'info' : 'shield', 18)}</span><span class="col grow" style="gap:2px"><span>${L('حفظ بياناتك على حسابك', 'حفظ بياناتك في حسابك', 'Saving to your account')}</span>${note ? `<span class="p sm">${note}</span>` : ''}</span><span class="val"${bad ? ' style="color:var(--err)"' : ''}>${t}</span></button></div>`;
}
// email accounts: the address is not confirmed yet
function verifyCard() {
  if (!needsVerify(S.user)) return '';
  return `<div class="card"><div class="row">${tag(L('إيميلك لسه ما اتأكدش', 'لم يُؤكَّد بريدك بعد', 'Email not confirmed yet'), 'lock', 'mail')}</div><p class="p">${LF('افتح اللينك اللي بعتناه على {0}. لو مش لاقيه، شوف الرسايل المزعجة (Spam).', 'افتح الرابط الذي أرسلناه إلى {0}. إن لم تجده فتحقق من الرسائل المزعجة (Spam).', 'Open the link we sent to {0}. If you cannot find it, check your spam folder.', [`<bdi class="ltr">${esc(S.user.email || '')}</bdi>`])}</p><div class="row" style="gap:8px">${btn(L('أكّدته', 'أكّدته', 'I confirmed it'), 'mailCheck', 'sm', 'check', 'style="flex:1;width:auto"')}${btn(L('ابعته تاني', 'أعد الإرسال', 'Send again'), 'mailAgain', 'ghost sm', '', 'style="flex:1;width:auto"')}</div></div>`;
}
act('mailAgain', el => { el.disabled = true; verifySend().then(() => toast(L('بعتناه تاني', 'أعدنا الإرسال', 'Sent again'))).catch(e => toast(authText(e), 5000)).then(() => setTimeout(() => { el.disabled = false; }, 30000)); });
act('mailCheck', () => verifyCheck().then(ok => { if (!ok) return toast(L('لسه ما اتأكدش. افتح اللينك من الإيميل الأول.', 'لم يُؤكَّد بعد. افتح الرابط من بريدك أولًا.', 'Not confirmed yet. Open the link in the email first.'), 4000); toast(L('إيميلك اتأكد', 'تم تأكيد بريدك', 'Your email is confirmed')); rerender(); }).catch(e => toast(authText(e), 5000)));
act('syncNow', () => { const s = syncState().state; if (s === 'saved') return toast(L('كل بياناتك محفوظة على حسابك', 'كل بياناتك محفوظة في حسابك', 'Everything is saved to your account')); pushCloud().then(ok => { if (ok) toast(L('اتحفظت', 'تم الحفظ', 'Saved')); }); });
route('more', {
  tab: 5, render: () => {
    const p = db.profile; const pl = plan();
    const nm = p.dname || (S.user && S.user.displayName) || L('حسابي', 'حسابي', 'My account');
    const goal = ({ lose: L('تنشيف', 'تنشيف', 'Cut'), gain: L('تضخيم', 'تضخيم', 'Bulk'), fit: L('لياقة', 'لياقة', 'Fitness'), keep: L('ثبات', 'ثبات', 'Maintain') })[p.goal] || '';
    const av = p.avatar && String(p.avatar).startsWith('data:image/') ? `<img src="${p.avatar}" alt="" width="64" height="64" style="width:64px;height:64px;border-radius:999px;object-fit:cover;display:block">` : `<span style="width:64px;height:64px;border-radius:999px;background:var(--s2);display:flex;align-items:center;justify-content:center;font-family:var(--font-head);font-weight:700;font-size:24px">${esc(String(nm).trim().charAt(0) || 'H')}</span>`;
    const pic = `<label class="avpick" aria-label="${L('غيّر صورتك', 'غيّر صورتك', 'Change your photo')}">${av}<span class="avcam">${icon('camera', 14)}</span><input type="file" accept="image/*" class="sr" data-c="avatarPick"></label>`;
    const cu = V.coachUnread || 0;
    const row = (v, img, t, sub, end) => `<button class="card tight" data-a="go" data-v="${v}" style="cursor:pointer;color:var(--text);text-align:start"><div class="row" style="gap:12px"><img src="./img/${img}" alt="" width="44" height="44" style="width:44px;height:44px;border-radius:999px;object-fit:cover"><span class="col grow" style="gap:2px"><span style="font-size:15px;font-weight:700">${t}</span><span class="p sm">${sub}</span></span>${end}</div></button>`;
    const nw = cu + unread(), aiOn = !!(AI.coachEndpoint || AI.photoEndpoint || AI.bodyEndpoint);
    const coachRow = row('inbox', 'coach-avatar.webp', L('الرسايل', 'الرسائل', 'Messages'), cu ? L('الكوتش رد عليك', 'ردّ المدرب عليك', 'The coach replied') : L('رسايل HMFit، وكلّم الكوتش', 'رسائل HMFit، وتحدّث مع المدرب', 'HMFit messages, and talk to the coach'), nw ? `<span class="badge">${nw}</span>` : icon('fwd', 16))
      + row('smart', 'art/coach-sm.webp', L('الكوتش الذكي', 'المدرب الذكي', 'Smart coach'), L('ذكاء اصطناعي: أسئلة وصور الأكل والجسم', 'ذكاء اصطناعي: أسئلة وصور الطعام والجسم', 'AI: questions, food photos and body photos'), !aiOn ? tag(L('قريبًا', 'قريبًا', 'Coming soon'), '', 'timer') : hasAI() ? icon('fwd', 16) : tag(L('للمشتركين', 'للمشتركين', 'Members'), 'lock', 'lock'));
    const prof = `<div class="card tight"><div class="row" style="gap:12px">${pic}<button type="button" data-a="go" data-v="settings/profile" class="row grow" style="gap:12px;background:none;border:none;padding:0;cursor:pointer;color:var(--text);text-align:start"><span class="col grow" style="gap:2px"><h2>${esc(nm)}</h2><span class="p sm">${[goal, p.days ? LF("{0} أيام", "{0} أيام", "{0} days", [p.days]) : '', p.weight ? p.weight + ' ' + L('كجم', 'كجم', 'kg') : ''].filter(Boolean).join(' · ')}</span></span>${tag(planName(pl), pl === 'free' ? '' : 'acc')}</button></div></div>`;
    return `<h1>${L('المزيد', 'المزيد', 'More')}</h1>${prof}${coachRow}
${S.user ? '' : btn(L('سجّل دخول واحفظ بياناتك', 'سجّل الدخول واحفظ بياناتك', 'Sign in to save your data'), 'go', 'soft sm', 'user', 'data-v="signin"')}
${grp(L('الاشتراك', 'الاشتراك', 'Subscription'), [item('star', L('باقتي', 'باقتي', 'My plan'), planName(pl), 'go', 'plans'), item('photo', L('شكل التطبيق', 'شكل التطبيق', 'App look'), themeName(effectiveTheme()), 'go', 'themes')])}
${grp(L('الهدف والنظام', 'الهدف والنظام', 'Goal and system'), [item('spark', L('نظامي', 'نظامي', 'My system'), [goal, hasFood() ? DIET_NAME[dietOf(p)]() : ''].filter(Boolean).join(' · '), 'go', 'mysystem')])}
${verifyCard()}
${syncCard()}
${grp(L('التطبيق', 'التطبيق', 'App'), [item('home', L('شكل الرئيسية', 'شكل الرئيسية', 'Home cards'), '', 'go', 'settings/home'), item('globe', L('اللغة', 'اللغة', 'Language'), langName(lang()), 'pickLang'), item('food', L('منطقة الأكل', 'منطقة الطعام', 'Food region'), foodName(food()), 'pickFood'), item('timer', L('وقت الراحة', 'وقت الراحة', 'Rest timer'), (n(p.rest) || 90) + ' ' + L('ث', 'ث', 's'), 'pickRest'), item('play', L('الأصوات', 'الأصوات', 'Sounds'), soundOn() ? L(...SOUNDS[soundNo() - 1]) + (loud() ? ' · ' + L('عالي', 'مرتفع', 'Loud') : '') : L('مقفولة', 'متوقفة', 'Off'), 'go', 'settings/sounds'), item('down', L('الفيديوهات من غير نت', 'الفيديوهات دون إنترنت', 'Videos offline'), (st => st.total && !st.left ? L('متحمّلة', 'محمّلة', 'Saved') : '')(videoStats()), 'go', 'settings/videos')].concat(canRemind() ? [item('bell', L('التذكيرات', 'التذكيرات', 'Reminders'), remGranted() && (rem().wo || rem().we || rem().rest || rem().wa) ? L('شغّالة', 'مفعّلة', 'On') : L('مقفولة', 'متوقفة', 'Off'), 'go', 'settings/reminders')] : []))}
${grp(L('التمرين', 'التمرين', 'Training'), [item('steps', L('هدف الخطوات', 'هدف الخطوات', 'Step goal'), hasWorkout() ? stepGoalText() : L('باقة التمارين', 'باقة التمارين', 'Workout plan'), hasWorkout() ? 'stepGoal' : 'go', 'plans'), item('calendar', L('أيام التمرين', 'أيام التمرين', 'Training days'), hasWorkout() ? LF('{0} أيام', '{0} أيام', '{0} days', [trainDays().length]) : L('باقة التمارين', 'باقة التمارين', 'Workout plan'), 'go', hasWorkout() ? 'settings/days' : 'plans'), item('user', L('تمرين شباب أو بنات', 'تمرين الشباب أو البنات', 'Training type'), p.gender === 'f' ? L('بنات', 'بنات', 'Women') : L('شباب', 'شباب', 'Men'), 'go', 'settings/profile'), item('shield', L('وضع الإصابة', 'وضع الإصابة', 'Injury mode'), p.injury ? String(p.injury).split(',').map(k => (INJURIES.find(x => x[0] === k) || [k, k, k, k]).slice(1)).map(t => L(...t)).join('، ') : L('مقفول', 'مغلق', 'Off'), 'injuryMode'), item('dumbbell', L('أجهزة جيمي', 'أجهزة ناديّ', 'My gym equipment'), (p.gear && p.gear.length) ? LF("{0} مختارة", "{0} مختارة", "{0} picked", [p.gear.length]) : L('الكل', 'الكل', 'All'), 'myGym')])}
${grp(L('الأكل', 'الطعام', 'Food'), [vegItem(), item('shield', L('الحساسية من الأكل', 'حساسية الطعام', 'Food allergies'), hasFood() ? (myAllergies().length ? LF('{0} مختارة', '{0} مختارة', '{0} picked', [myAllergies().length]) : L('مفيش', 'لا يوجد', 'None')) : L('باقة الأكل', 'باقة الطعام', 'Food plan'), 'go', hasFood() ? 'allergy' : 'plans'), item('book', L('دليل المكملات', 'دليل المكملات', 'Supplement guide'), hasFood() ? L('اختياري', 'اختياري', 'Optional') : L('باقة الأكل', 'باقة الطعام', 'Food plan'), 'go', 'supps'), item('moon', L('وضع رمضان', 'وضع رمضان', 'Ramadan mode'), '', 'ramTog', '', !!p.ramadan)])}
${grp(L('الخصوصية والدعم', 'الخصوصية والدعم', 'Privacy & support'), [item('send', L('ابعت ملاحظة أو مشكلة', 'أرسل ملاحظة أو مشكلة', 'Send a note or problem'), '', 'go', S.user ? 'feedback' : 'signin'), item('shield', L('تنبيه صحي', 'تنبيه صحي', 'Health note'), '', 'healthInfo'), item('eyeoff', L('سياسة الخصوصية', 'سياسة الخصوصية', 'Privacy policy'), '', 'openUrl', PRIVACY_URL), item('book', L('الشروط', 'الشروط', 'Terms'), '', 'openUrl', TERMS_URL)].concat(S.user ? [item('trash', L('امسح بياناتي', 'احذف بياناتي', 'Delete my data'), '', 'wipe'), item('x', L('احذف حسابي نهائيًا', 'احذف حسابي نهائيًا', 'Delete my account'), '', 'delAcc'), item('logout', L('تسجيل خروج', 'تسجيل الخروج', 'Sign out'), '', 'logout')] : []))}
${!isNative() && isAdmin() ? `<a class="btn ghost sm" href="./admin.html">${L('لوحة الأدمن', 'لوحة الإدارة', 'Admin panel')}</a>` : ''}
<div class="row" style="justify-content:center;gap:8px;opacity:.7">${logoSVG(22)}<span class="p xs ltr">HMFit ${VERSION_NAME}</span></div>`;
  }
});
route('settings/home', {
  full: true, render: () => `${topbar(L('شكل الرئيسية', 'شكل الرئيسية', 'Home cards'))}<p class="p sm">${L('اختار الكروت اللي تظهر في الصفحة الرئيسية.', 'اختر البطاقات التي تظهر في الصفحة الرئيسية.', 'Pick the cards that show on the home page.')}</p><div class="card flat">${item('flame', L('كارت السعرات', 'بطاقة السعرات', 'Calories card'), '', 'homeTog', 'ring', !homeOff('ring'))}${item('camera', L('كارت تصوير التمرين', 'بطاقة تصوير التمرين', 'Workout photo card'), '', 'homeTog', 'snap', !homeOff('snap'))}</div>`
});
act('homeTog', el => { const k = el.dataset.v; db.profile.homeOff = Object.assign({}, db.profile.homeOff, { [k]: homeOff(k) ? 0 : 1 }); save(); rerender(); });
route('settings/sounds', {
  full: true, render: () => {
    const on = soundOn(), no = soundNo();
    return `${topbar(L('الأصوات', 'الأصوات', 'Sounds'))}<div class="card flat">${item('play', L('الأصوات شغالة', 'الأصوات مفعّلة', 'Sounds on'), '', 'soundTog', '', on)}</div>
${on ? `<div class="col" style="gap:8px">${kicker(L('اختار الصوت', 'اختر الصوت', 'Pick a sound'))}<div class="col" style="gap:8px">${SOUNDS.map((t, i) => `<button type="button" class="opt ${no === i + 1 ? 'on' : ''}" aria-pressed="${no === i + 1}" data-a="sndPick" data-v="${i + 1}"><span class="num ltr" style="width:28px">${i + 1}</span><span class="grow">${L(...t)}</span>${no === i + 1 ? icon('check', 18, 2.4) : icon('play', 16)}</button>`).join('')}</div></div>
<div class="card flat">${item('bell', L('صوت عالي', 'صوت مرتفع', 'Loud'), '', 'loudTog', '', loud())}</div>
<p class="p sm">${L('الصوت ده لنهاية الراحة والتذكيرات وردود الكوتش. علو الصوت نفسه بيتحكم فيه موبايلك. "صوت عالي" بيخلي الإشعار يظهر فوق الشاشة ويهز أكتر.', 'هذا الصوت لنهاية الراحة والتذكيرات وردود المدرب. يتحكم هاتفك في مستوى الصوت. "صوت مرتفع" يُظهر الإشعار أعلى الشاشة ويهتز أكثر.', 'Used for the end of rest, reminders and coach replies. Your phone sets the volume. Loud makes the alert pop up and vibrate more.')}</p>` : ''}`;
  }
});
act('sndPick', el => { db.profile.snd = Number(el.dataset.v); db.profile.sound = true; save(); soundReady(); setTimeout(() => beep(true), 80); planReminders(); rerender(); });
act('loudTog', () => { db.profile.loud = !loud(); save(); soundReady(); setTimeout(() => beep(true), 80); planReminders(); rerender(); });
act('avatarPick', async el => {
  const f = el.files && el.files[0]; if (!f) return;
  try {
    const url = URL.createObjectURL(f); const img = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = url; });
    const S0 = 320, c = document.createElement('canvas'); c.width = c.height = S0; const x = c.getContext('2d'); const m = Math.min(img.width, img.height);
    x.drawImage(img, (img.width - m) / 2, (img.height - m) / 2, m, m, 0, 0, S0, S0); URL.revokeObjectURL(url);
    const data = c.toDataURL('image/jpeg', 0.8); if (data.length > 90000) throw new Error('big'); // about 30-60 KB: small enough to sync for free
    db.profile.avatar = data; save(); rerender(); toast(L('صورتك اتغيّرت', 'تم تغيير صورتك', 'Photo updated'));
    if (S.user && isPaid() && window.firebase) window.firebase.firestore().collection('chats').doc(S.user.uid).set({ avatar: data, avatarAt: Date.now() }, { merge: true }).catch(() => { }); // the coach sees it in the chat
  } catch (e) { toast(L('ما قدرناش نفتح الصورة', 'تعذر فتح الصورة', 'Could not open the photo')); }
  el.value = '';
});
act('soundTog', () => { db.profile.sound = !soundOn(); save(); rerender(); if (soundOn()) { soundReady(); setTimeout(() => beep(true), 120); } });
// reminders (phone app). Each one is optional.
// HMFit messages: everything the admin sent that fits this user, newest first; unread ones are marked
route('inbox', {
  full: true, mount: () => { markRead(); }, render: () => {
    const items = inboxItems(), seen = V.inboxSeen0 != null ? V.inboxSeen0 : (V.inboxSeen0 = db.inboxSeen || 0);
    if (!V.inboxLoaded) { V.inboxLoaded = 1; refreshInbox(); }
    const ago = t => { const m = Math.round((Date.now() - t) / 60000); if (m < 60) return LF('من {0} دقيقة', 'منذ {0} دقيقة', '{0} min ago', [Math.max(1, m)]); const h = Math.round(m / 60); if (h < 24) return LF('من {0} ساعة', 'منذ {0} ساعة', '{0} h ago', [h]); return new Date(t).toLocaleDateString(locale(), { day: 'numeric', month: 'short' }); };
    const OPEN = { plans: L('شوف الباقات', 'اطّلع على الباقات', 'See plans'), train: L('افتح التمرين', 'افتح التمرين', 'Open training'), food: L('افتح الأكل', 'افتح التغذية', 'Open food'), body: L('افتح جسمي', 'افتح جسمي', 'Open body'), coach: L('كلّم الكوتش', 'راسل المدرب', 'Message the coach'), today: '', more: '', inbox: '' };
    const list = items.length ? items.map((b, i) => `<div class="card msgc ${(b.sentAt || 0) > seen ? 'new' : ''}" style="--i:${i}"><div class="row" style="gap:12px;align-items:flex-start"><img src="./img/hmfit-mark.svg" alt="" width="40" height="40" class="msgav"><div class="col grow" style="gap:4px"><div class="row" style="gap:8px"><h2 class="grow" style="font-size:15.5px">${esc(b.t)}</h2><span class="p xs">${ago(b.sentAt || Date.now())}</span></div>${b.b ? `<p class="p sm" style="white-space:pre-line">${esc(b.b)}</p>` : ''}${OPEN[b.route] ? btn(OPEN[b.route], 'go', 'soft sm', '', `data-v="${esc(b.route)}"`) : ''}</div></div></div>`).join('')
      : `<div class="empty"><img src="./img/art/coach-sm.webp" alt="" width="150" height="150"><h2>${L('مفيش رسايل لسه', 'لا توجد رسائل بعد', 'No messages yet')}</h2><p class="p">${L('العروض والمميزات الجديدة والنصايح هتوصلك هنا.', 'ستصلك هنا العروض والميزات الجديدة والنصائح.', 'Offers, new features and tips will show up here.')}</p></div>`;
    const cu = V.coachUnread || 0;
    return `${topbar(L('الرسايل', 'الرسائل', 'Messages'))}<div class="card flat"><button class="item" data-a="go" data-v="contact"><span class="ic">${icon('send', 18)}</span><span class="col grow" style="gap:2px"><span>${L('كلّم الكوتش', 'تحدّث مع المدرب', 'Talk to the coach')}</span><span class="p sm">${cu ? L('الكوتش رد عليك', 'ردّ المدرب عليك', 'The coach replied') : L('اقتراح أو مشكلة أو استفسار', 'اقتراح أو مشكلة أو استفسار', 'A suggestion, a problem or a question')}</span></span>${cu ? `<span class="badge">${cu}</span>` : icon('fwd', 16)}</button></div>${pushCard()}${kicker(L('رسايل HMFit', 'رسائل HMFit', 'HMFit messages'))}${list}`;
  }
});
// asks to turn on notifications only when they're off; tells iPhone website users to add HMFit to the Home Screen first
function pushCard() {
  const p = V.pushPerm; if (p === undefined) { pushPermission().then(x => { V.pushPerm = x; rerender(); }); return ''; }
  if (p === 'granted' && newsOn()) return '';
  if (p === 'unsupported' || (!isNativeApp() && !VAPID_KEY && p !== 'home')) return '';
  const t = p === 'home' ? L('عشان توصلك الرسايل على الآيفون: دوس زرار المشاركة في سفاري، وبعدين "إضافة إلى الشاشة الرئيسية"، وافتح HMFit من هناك.', 'لتصلك الرسائل على الآيفون: اضغط زر المشاركة في سفاري ثم "إضافة إلى الشاشة الرئيسية"، وافتح HMFit من هناك.', 'To get messages on iPhone: tap Share in Safari, then "Add to Home Screen", and open HMFit from there.')
    : p === 'denied' ? L('الإشعارات مقفولة لـ HMFit. افتحها من إعدادات الموبايل عشان العروض توصلك.', 'الإشعارات متوقفة لـ HMFit. فعّلها من إعدادات الهاتف لتصلك العروض.', 'Notifications are off for HMFit. Turn them on in your phone settings to get offers.')
      : L('شغّل الإشعارات عشان العروض والمميزات الجديدة توصلك أول بأول.', 'فعّل الإشعارات لتصلك العروض والميزات الجديدة أولًا بأول.', 'Turn on notifications to hear about offers and new features first.');
  return `<div class="card tight row" style="gap:12px;border-color:var(--acc)"><span style="color:var(--accT)">${icon('bell', 22)}</span><p class="p sm grow">${t}</p>${p === 'prompt' || (p === 'granted' && !newsOn()) ? btn(L('شغّله', 'فعّله', 'Turn on'), 'pushOn', 'sm') : ''}</div>`;
}
const isNativeApp = () => !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());
act('pushOn', async el => { el.disabled = true; const ok = await enablePush(); V.pushPerm = await pushPermission(); toast(ok ? L('تمام، الرسايل هتوصلك', 'تم، ستصلك الرسائل', 'Done, messages will reach you') : L('ما اتفعّلتش. افتحها من إعدادات الموبايل', 'لم تُفعَّل. فعّلها من إعدادات الهاتف', 'Not turned on. Allow it in your phone settings')); rerender(); });
act('newsTog', async () => { const on = !newsOn(); await setNews(on); V.pushPerm = await pushPermission(); rerender(); });
route('settings/reminders', {
  full: true, render: () => {
    if (!canRemind()) return `${topbar(L('التذكيرات', 'التذكيرات', 'Reminders'))}<p class="p">${L('التذكيرات بتشتغل من التطبيق على الموبايل.', 'التذكيرات تعمل من التطبيق على الهاتف.', 'Reminders work in the phone app.')}</p>`;
    if (V.pushPerm === undefined) { V.pushPerm = null; pushPermission().then(x => { V.pushPerm = x; rerender(); }); }
    const r = rem(), ok = remGranted(), nm = dayNames(true), on = k => ok && r[k];
    const days = (sel, a) => `<div class="row wrap" style="gap:8px">${Array.from({ length: 7 }, (_, i) => (weekStart() + i) % 7).map(d => `<button type="button" class="chip ${sel.includes(d) ? 'on' : ''}" aria-pressed="${sel.includes(d)}" data-a="${a}" data-v="${d}">${nm[d]}</button>`).join('')}</div>`;
    const time = (v, k) => `<label class="field">${L('الساعة', 'الساعة', 'Time')}<input type="time" class="input ltr" value="${esc(v)}" data-c="remTime" data-k="${k}"></label>`;
    const card = (k, ic, t, d, body = '') => `<div class="card"><div class="row" style="gap:12px"><span style="color:var(--accT)">${icon(ic, 20)}</span><div class="col grow" style="gap:2px"><h2 style="font-size:16px">${t}</h2><span class="p sm">${d}</span></div>${toggle(on(k), 'remTog', t, `data-v="${k}"`)}</div>${on(k) ? body : ''}</div>`;
    return `${topbar(L('التذكيرات', 'التذكيرات', 'Reminders'))}<p class="p">${L('كلها اختياري. شغّل اللي يناسبك.', 'كلها اختيارية. فعّل ما يناسبك.', 'All optional. Turn on what suits you.')}</p>
${card('wo', 'dumbbell', L('ميعاد التمرين', 'موعد التمرين', 'Workout time'), L('مش هيفكرك لو اتمرنت خلاص النهارده.', 'لن يذكّرك إن تمرّنت اليوم.', 'Skipped when you already trained that day.'), days(r.days, 'remDay') + time(r.time, 'time'))}
${card('we', 'scale', L('الوزن الأسبوعي', 'الوزن الأسبوعي', 'Weekly weigh-in'), L('مرة في الأسبوع قبل الفطار.', 'مرة أسبوعيًا قبل الفطور.', 'Once a week before breakfast.'), days([r.weDay], 'remWe') + time(r.weTime, 'weTime'))}
${card('wa', 'drop', L('اشرب مية', 'اشرب ماء', 'Drink water'), L('كل كام ساعة في وقت انت تختاره.', 'كل بضع ساعات في وقت تختاره.', 'Every few hours, in hours you pick.'), `<div class="row" style="gap:8px">${time(r.waFrom, 'waFrom').replace(L('الساعة', 'الساعة', 'Time'), L('من', 'من', 'From'))}${time(r.waTo, 'waTo').replace(L('الساعة', 'الساعة', 'Time'), L('لحد', 'حتى', 'To'))}</div><div class="row wrap" style="gap:8px">${[1, 2, 3].map(h => `<button type="button" class="chip ${Number(r.waEvery) === h ? 'on' : ''}" data-a="remWaEvery" data-v="${h}">${LF('كل {0} ساعة', 'كل {0} ساعة', 'Every {0} h', [h])}</button>`).join('')}</div><p class="p xs">${LF('{0} تذكير في اليوم', '{0} تذكير يوميًا', '{0} reminders a day', [waterTimes(r).length])}</p>`)}
${card('rest', 'timer', L('نهاية الراحة', 'نهاية الراحة', 'End of rest'), L('لو قفلت الشاشة أو فتحت تطبيق تاني وانت بتتمرن.', 'إن أغلقت الشاشة أو فتحت تطبيقًا آخر أثناء التمرين.', 'When the screen is off or you switch apps mid-workout.'))}
<div class="card"><div class="row" style="gap:12px"><span style="color:var(--accT)">${icon('mail', 20)}</span><div class="col grow" style="gap:2px"><h2 style="font-size:16px">${L('رسايل HMFit', 'رسائل HMFit', 'HMFit messages')}</h2><span class="p sm">${L('عروض ومميزات جديدة ونصايح، من وقت للتاني.', 'عروض وميزات جديدة ونصائح، من حين لآخر.', 'Offers, new features and tips, now and then.')}</span></div>${toggle(newsOn() && V.pushPerm === 'granted', 'newsTog', L('رسايل HMFit', 'رسائل HMFit', 'HMFit messages'))}</div></div>`;
  }
});
// training days of the week + level, and a new plan from the ready programs. The history and the records are not touched.
route('settings/days', {
  full: true, render: () => {
    const head = topbar(L('أيام التمرين', 'أيام التمرين', 'Training days')); if (!hasWorkout()) return head + lockpanel(L('أيام التمرين مع باقة التمارين', 'أيام التمرين مع باقة التمارين', 'Training days come with the workout plan'), L('اختار أيامك ومستواك، ونعملك خطة على قدّهم.', 'اختر أيامك ومستواك، ونُعدّ لك خطة تناسبهما.', 'Pick your days and level, and get a plan that fits.'), L('شوف الباقات', 'اطّلع على الباقات', 'See plans'));
    const sel = trainDays(), nm = dayNames(false), lv = db.profile.level || 'mid', P = sel.length > 2 ? readyProg(readyKey(sel.length, lv, db.profile.gender)) : null;
    return `${head}<div class="card"><h2>${L('بتتمرن أنهي أيام؟', 'في أي أيام تتمرن؟', 'Which days do you train?')}</h2><div class="row wrap" style="gap:8px">${Array.from({ length: 7 }, (_, i) => (weekStart() + i) % 7).map(d => `<button type="button" class="chip ${sel.includes(d) ? 'on' : ''}" aria-pressed="${sel.includes(d)}" data-a="tdTog" data-v="${d}">${nm[d]}</button>`).join('')}</div><p class="p sm">${L('من 3 لـ 6 أيام. سعراتك وتذكير التمرين بيمشوا على الأيام دي.', 'من 3 إلى 6 أيام. تتبع سعراتك وتذكير التمرين هذه الأيام.', '3 to 6 days. Your calories and the workout reminder follow these days.')}</p></div>
<div class="card"><h2>${L('مستواك', 'مستواك', 'Your level')}</h2><div class="seg">${levelNames().map(([v, t]) => `<button type="button" class="${lv === v ? 'on' : ''}" aria-pressed="${lv === v}" data-a="pset" data-f="level" data-v="${v}">${t}</button>`).join('')}</div></div>
${P ? `<p class="p sm">${L('الخطة اللي هتتعمل:', 'الخطة التي ستُنشأ:', 'The plan you will get:')} <bdi>${esc(P.n)}</bdi></p>${btn(LF('اعمل خطتي من جديد ({0} أيام)', 'أنشئ خطتي من جديد ({0} أيام)', 'Rebuild my plan ({0} days)', [sel.length]), 'tdMake', '', 'swap')}` : ''}`;
  }
});
act('tdTog', el => {
  if (!hasWorkout()) return go('plans'); const d = Number(el.dataset.v), a = trainDays(), x = a.includes(d) ? a.filter(z => z !== d) : a.concat(d);
  if (x.length > 6 || (x.length < 3 && x.length < a.length)) return toast(L('اختار من 3 لـ 6 أيام', 'اختر من 3 إلى 6 أيام', 'Pick 3 to 6 days'));
  db.profile.wd = x; db.profile.days = x.length; setRem({ days: x.slice() }); rerender();
});
act('tdMake', () => {
  if (!hasWorkout()) return go('plans'); if (db.live) return toast(L('خلّص التمرين الشغال الأول', 'أنهِ التمرين الجاري أولًا', 'Finish the running workout first'));
  const c = trainDays().length, run = () => { if (!useReady(readyKey(c, db.profile.level, db.profile.gender))) return; db.profile.days = c; save(); toast(L('خطتك الجديدة جاهزة', 'خطتك الجديدة جاهزة', 'Your new plan is ready')); go('train'); };
  confirmSheet(L('تعمل خطتك من جديد؟', 'هل تنشئ خطتك من جديد؟', 'Rebuild your plan?'), L('روتينك الحالي هيتبدّل بخطة على أيامك ومستواك. سجل تمارينك وأوزانك وأرقامك القياسية زي ما هي.', 'سيُستبدل روتينك الحالي بخطة تناسب أيامك ومستواك. يبقى سجل تمارينك وأوزانك وأرقامك القياسية كما هو.', 'Your current routine is replaced by a plan for your days and level. Your workout history, weights and records stay.'), L('اعملها', 'أنشئها', 'Rebuild'), L('لأ', 'لا', 'No'), run);
});
act('remTog', async el => {
  const k = el.dataset.v, on = remGranted() && rem()[k];
  if (!on) {
    if (!await askRemind()) { toast(L('افتح إذن الإشعارات لـ HMFit من إعدادات الموبايل', 'فعّل إذن الإشعارات لـ HMFit من إعدادات الهاتف', 'Allow notifications for HMFit in your phone settings'), 4000); return; }
    if (k === 'rest') { setRem({ rest: true }); await askExact(); return rerender(); }
  } else if (k === 'rest') restAlert(0);
  setRem({ [k]: !on }); rerender();
});
act('remDay', el => { const d = Number(el.dataset.v), a = rem().days; const x = a.includes(d) ? a.filter(z => z !== d) : a.concat(d); if (!x.length) return toast(L('اختار يوم واحد على الأقل', 'اختر يومًا واحدًا على الأقل', 'Pick at least one day')); setRem({ days: x }); rerender(); });
act('remWaEvery', el => { setRem({ waEvery: Number(el.dataset.v) }); rerender(); });
act('remWe', el => { setRem({ weDay: Number(el.dataset.v) }); rerender(); });
act('remTime', el => { if (/^\d\d:\d\d/.test(el.value)) { setRem({ [el.dataset.k]: el.value.slice(0, 5) }); if (/^wa/.test(el.dataset.k)) rerender(); } });
// suggestion or problem -> Firestore feedback/{uid_day_1..3} (max 3 a day, see the rules)
// talking to the coach (a person): a suggestion or a problem for everyone, a chat for members. The smart coach (AI) has its own screen.
route('contact', {
  full: true, render: () => {
    const cu = V.coachUnread || 0, big = (ic, v, t, sub, end) => `<button type="button" class="card" data-a="go" data-v="${v}" style="cursor:pointer;color:var(--text);text-align:start"><div class="row" style="gap:12px"><span style="color:var(--accT)">${icon(ic, 24)}</span><span class="col grow" style="gap:4px"><b style="font-size:16px">${t}</b><span class="p sm">${sub}</span></span>${end}</div></button>`;
    return `${topbar(L('كلّم الكوتش', 'تحدّث مع المدرب', 'Talk to the coach'))}
${big('send', S.user ? 'feedback' : 'signin', L('اقتراح أو مشكلة', 'اقتراح أو مشكلة', 'A suggestion or a problem'), L('حاجة وقفت معاك، أو فكرة نفسك تشوفها في التطبيق.', 'شيء تعطّل معك، أو فكرة تتمنى رؤيتها في التطبيق.', 'Something that did not work, or an idea you want in the app.'), icon('fwd', 16))}
${big('mail', isPaid() ? 'coach' : 'plans', L('استفسار ومحادثة', 'استفسار ومحادثة', 'A question, by chat'), L('محادثة بينك وبين الكوتش جوه التطبيق. للاستفسار بس، مش متابعة تمرين.', 'محادثة بينك وبين المدرب داخل التطبيق. للاستفسار فقط، وليست متابعة تدريب.', 'A chat with the coach inside the app. For questions only; it is not personal coaching.'), cu ? `<span class="badge">${cu}</span>` : isPaid() ? icon('fwd', 16) : tag(L('للمشتركين', 'للمشتركين', 'Members'), 'lock', 'lock'))}`;
  }
});
route('feedback', {
  full: true, render: () => `${topbar(L('اقتراح أو مشكلة', 'اقتراح أو مشكلة', 'A suggestion or a problem'))}<p class="p sm">${L('رسالتك بتوصل لينا على طول، ومعاها نسخة التطبيق ونوع الموبايل والشاشة اللي كنت فيها، عشان نصلّح أسرع.', 'تصلنا رسالتك مباشرة مع نسخة التطبيق ونوع الهاتف والشاشة التي كنت فيها، لنصلح أسرع.', 'Your note reaches us right away, with the app version, phone type and the screen you were on, so we can fix things faster.')}</p>${seg([L('مشكلة', 'مشكلة', 'Problem'), L('اقتراح', 'اقتراح', 'Suggestion')], V.fbType || 0, 'fbType')}
<label class="field">${(V.fbType || 0) === 0 ? L('إيه اللي حصل؟ وكنت بتعمل إيه؟', 'ماذا حدث؟ وماذا كنت تفعل؟', 'What happened, and what were you doing?') : L('نفسك في إيه في التطبيق؟', 'ماذا تتمنى في التطبيق؟', 'What would you like in the app?')}<textarea class="input" id="fbTxt" maxlength="800" rows="6" data-i="fbDraft">${esc(V.fbText || '')}</textarea></label>
<div class="spacer"></div>${btn(L('ابعت', 'أرسل', 'Send'), 'fbSend', '', 'send')}`
});
act('fbType', el => { V.fbType = Number(el.dataset.v); rerender(); });
act('fbDraft', el => { V.fbText = el.value; });
act('fbSend', async el => {
  const text = String(V.fbText || '').trim(); if (text.length < 3) return toast(L('اكتب التفاصيل الأول', 'اكتب التفاصيل أولًا', 'Write the details first')); if (!S.user) return go('signin');
  const dn = Math.floor(Date.now() / 864e5); const key = 'hmfit_fb'; let c = {}; try { c = JSON.parse(localStorage.getItem(key) || '{}'); } catch (e) { } let i = c.dn === dn ? c.i : 0;
  el.disabled = true; let ok = false; const fs = window.firebase.firestore();
  while (i < 3 && !ok) { i++; try { await fs.collection('feedback').doc(`${S.user.uid}_${dn}_${i}`).set({ uid: S.user.uid, email: S.user.email || '', name: String(db.profile.dname || S.user.displayName || '').slice(0, 60), type: (V.fbType || 0) === 0 ? 'bug' : 'idea', text: text.slice(0, 800), dn, ts: Date.now(), v: VERSION_NAME + (isNative() ? ' app' : ' web'), app: isNative() ? window.Capacitor.getPlatform() : 'web', screen: String(V._prevView || '').slice(0, 40), lang: lang(), ua: navigator.userAgent.slice(0, 200), status: 'new' }); ok = true; } catch (e) { if (!(e && e.code === 'permission-denied')) { i--; break; } } }
  try { localStorage.setItem(key, JSON.stringify({ dn, i })); } catch (e) { } el.disabled = false;
  if (ok) { V.fbText = ''; toast(L('وصلت، شكرًا ليك', 'وصلت، شكرًا لك', 'Sent, thank you')); A.back(); } else toast(i >= 3 ? L('وصلت لآخر عدد رسايل النهارده، ابعت بكرة', 'بلغت حد الرسائل اليوم، أرسل غدًا', 'Daily limit reached, try tomorrow') : L('ما اتبعتش، شوف النت وجرّب تاني', 'لم يُرسل، تحقق من الإنترنت وحاول مجددًا', 'Not sent. Check your connection and try again.'));
});
act('openUrl', el => window.open(el.dataset.v, '_blank', 'noopener'));
act('pickLang', () => sheet(`<h2>${L('اللغة', 'اللغة', 'Language')}</h2>${langs().map(x => `<button class="opt ${lang() === x.code ? 'on' : ''}" data-a="setLang2" data-v="${esc(x.code)}" dir="${x.dir || 'ltr'}"><span class="radio"></span><span class="grow">${esc(x.name)}</span></button>`).join('')}`));
act('setLang2', el => { closeSheet(); setLanguage(el.dataset.v); });
act('pickFood', () => sheet(`<h2>${L('منطقة الأكل', 'منطقة الطعام', 'Food region')}</h2><p class="p sm">${L('النظام والبدايل بتتعمل من أكل المنطقة دي.', 'النظام والبدائل من طعام هذه المنطقة.', 'Meal plans and swaps use this region’s foods.')}</p>${['eg', 'gulf', 'intl', 'tr', 'in'].map(f => `<button class="opt ${food() === f ? 'on' : ''}" data-a="setFood2" data-v="${f}"><span class="radio"></span><span class="grow">${foodName(f)}</span></button>`).join('')}`));
act('pickVeg', () => sheet(`<h2>${L('نباتي', 'نباتي', 'Vegetarian')}</h2>${vegPick()}<p class="p sm">${L('لو نباتي بنشيل اللحوم والفراخ والسمك من نظامك ومن البدايل، والبروتين بييجي من اللبن والجبن والبقوليات والصويا والواي بروتين.', 'إن كنت نباتيًا نحذف اللحوم والدجاج والسمك من نظامك ومن البدائل، ويأتي البروتين من الحليب والجبن والبقوليات والصويا وبروتين مصل اللبن.', 'If you are vegetarian, we take meat, poultry and fish out of your plan and your swaps. Your protein then comes from dairy, legumes, soya and whey.')}</p>`));
act('setFood2', el => { db.profile.food = el.dataset.v; save(); closeSheet(); rerender(); });
act('pickRest', () => sheet(`<h2>${L('وقت الراحة بين المجموعات', 'وقت الراحة بين المجموعات', 'Rest between sets')}</h2><div class="row wrap" style="gap:8px">${[60, 90, 120, 150, 180].map(s => `<button class="chip ${n(db.profile.rest) === s ? 'on' : ''}" data-a="setRest" data-v="${s}">${s} ${L('ث', 'ث', 's')}</button>`).join('')}</div>`));
act('setRest', el => { db.profile.rest = Number(el.dataset.v); save(); closeSheet(); rerender(); });
act('ramTog', () => { if (!hasFood()) return go('plans'); if (db.profile.ramadan) { stopRamadan(); save(); return rerender(); } ramSheet(); });
// Ramadan (1.1.0): pick your city and iftar and suhoor follow the real times every day (or type the time). Meals become
// Ramadan meals, the water reminder runs only from iftar to suhoor, the workout reminder moves after iftar, and workouts get lighter.
function ramSheet() {
  const p = db.profile; const city = p.ramCity || (food() === 'eg' || lang() === 'eg' ? 'cairo' : food() === 'gulf' ? 'riyadh' : '');
  const t0 = city && dayTimes(city);
  const s = sheet(`<h2>${L('وضع رمضان', 'وضع رمضان', 'Ramadan mode')}</h2><p class="p sm">${L('أكل رمضان على سحور وفطار ووجبتين خفاف بنفس سعراتك وبروتينك، ومية من الفطار للسحور، وتمرين أخف.', 'طعام رمضان على سحور وإفطار ووجبتين خفيفتين بنفس سعراتك وبروتينك، وماء من الإفطار إلى السحور، وتمرين أخف.', 'Ramadan meals (suhoor, iftar and two light meals) at your calories and protein, water from iftar to suhoor, and lighter workouts.')}</p>
<label class="field">${L('مدينتك', 'مدينتك', 'Your city')}<select class="input" id="ramCity"><option value="">${L('هكتب الميعاد بنفسي', 'سأكتب الموعد بنفسي', 'I will type the time')}</option>${CITIES.map(c => `<option value="${c[0]}" ${c[0] === city ? 'selected' : ''}>${esc(L(c[1], c[2], c[3]))}</option>`).join('')}</select></label>
<p class="p sm" id="ramT">${t0 ? LF('النهارده: الفطار {0}، والسحور لحد {1}', 'اليوم: الإفطار {0}، والسحور حتى {1}', 'Today: iftar {0}, suhoor until {1}', [t0.iftar, t0.fajr]) : ''}</p>
<label class="field" id="iftW" style="${city ? 'display:none' : ''}">${L('ميعاد الفطار عندك', 'موعد الإفطار لديك', 'Iftar time where you are')}<input type="time" class="input ltr" id="iftT" value="${esc(p.iftar || '18:00')}"></label>
<label class="row" style="gap:8px"><input type="checkbox" id="ramLight" ${p.ramLight !== false ? 'checked' : ''}> <span class="p tx">${L('تمرين أخف: مجموعة أقل في كل تمرين', 'تمرين أخف: مجموعة أقل في كل تمرين', 'Lighter workouts: one set less per exercise')}</span></label>
${canRemind() ? `<label class="row" style="gap:8px"><input type="checkbox" id="ramRem" checked> <span class="p tx">${L('تذكير التمرين بعد الفطار بساعتين، والمية من الفطار للسحور', 'تذكير التمرين بعد الإفطار بساعتين، والماء من الإفطار إلى السحور', 'Workout reminder 2 hours after iftar, water from iftar to suhoor')}</span></label>` : ''}
<button class="btn" data-ok>${L('شغّل وضع رمضان', 'فعّل وضع رمضان', 'Turn on Ramadan mode')}</button>`);
  const sel = s.querySelector('#ramCity');
  sel.onchange = () => { const t = sel.value && dayTimes(sel.value); s.querySelector('#ramT').textContent = t ? LF('النهارده: الفطار {0}، والسحور لحد {1}', 'اليوم: الإفطار {0}، والسحور حتى {1}', 'Today: iftar {0}, suhoor until {1}', [t.iftar, t.fajr]) : ''; s.querySelector('#iftW').style.display = sel.value ? 'none' : ''; };
  s.querySelector('[data-ok]').onclick = () => {
    db.profile.ramCity = sel.value; db.profile.iftar = (s.querySelector('#iftT').value || '18:00').slice(0, 5); db.profile.ramadan = true; db.profile.ramAt = Date.now(); db.profile.ramLight = s.querySelector('#ramLight').checked;
    const ift = iftarToday(); const r = s.querySelector('#ramRem');
    if (r && r.checked) { db.profile.remBeforeRam = db.profile.remBeforeRam || rem().time; setRem({ wo: remGranted() ? true : rem().wo, time: addMin(ift, 120), wa: remGranted() ? true : rem().wa }); }
    save(); closeSheet(); rerender(); toast(L('وضع رمضان شغال، رمضان كريم', 'وضع رمضان مفعّل، رمضان كريم', 'Ramadan mode on. Ramadan Kareem')); };
}
act('logout', () => confirmSheet(L('تسجيل خروج؟', 'تسجيل الخروج؟', 'Sign out?'), L('بياناتك محفوظة على حسابك وهترجع لما تدخل تاني.', 'بياناتك محفوظة في حسابك وتعود عند الدخول مجددًا.', 'Your data is saved to your account.'), L('خروج', 'خروج', 'Sign out'), L('لأ', 'لا', 'No'), () => signOut().then(() => planReminders()).then(() => go('welcome', true))));
act('wipe', () => confirmSheet(L('تمسح كل بياناتك؟', 'حذف جميع بياناتك؟', 'Delete all your data?'), L('هنمسح أوزانك وروتينك وأكلك من الحساب ومن الموبايل. الاشتراك مش هيتلغي، لإلغاء التجديد ادخل على جوجل بلاي أو آب ستور.', 'سنحذف أوزانك وروتينك وطعامك من الحساب والهاتف. لن يُلغى الاشتراك؛ لإلغاء التجديد ادخل إلى متجر جوجل أو آبل.', 'We delete your lifts, routine and food log from your account and phone. Your subscription is not cancelled; cancel renewal in Google Play or the App Store.'), L('امسح', 'احذف', 'Delete'), L('لأ', 'لا', 'No'), () => {
  const fs = window.firebase.firestore(); const uid = S.user.uid, ref = fs.collection('users').doc(uid); window.__hmDeleting = true; // nothing is written back while deleting
  Promise.all([ref.collection('data').doc('main').delete(), ref.collection('photos').get().then(q => Promise.all(q.docs.map(d => d.ref.delete()))).catch(() => { }), ref.set({ name: '', height: '', weight: '', goal: '', photo: '' }, { merge: true })]).then(() => { localStorage.removeItem('hmfit_v4'); localStorage.removeItem('hmfit_v5_' + uid); location.reload(); }).catch(() => { window.__hmDeleting = false; toast(L('ما اتمسحتش، جرّب تاني', 'لم يتم الحذف، حاول مجددًا', 'Could not delete. Try again.')); });
}, true));
act('healthInfo', () => sheet(`<h2>${L('تنبيه صحي', 'تنبيه صحي', 'Health note')}</h2>${healthPoints().map(([i, t]) => `<div class="row top" style="gap:12px">${icon(i, 18)}<span class="p tx">${t}</span></div>`).join('')}`));
// delete account (Google Play rule): account + all its data
act('delAcc', () => {
  const s = sheet(`<h2>${L('تحذف حسابك نهائيًا؟', 'حذف حسابك نهائيًا؟', 'Delete your account for good?')}</h2><p class="p">${esc(deleteNote())}</p>
<label class="field">${L('اكتب "احذف" للتأكيد', 'اكتب "احذف" للتأكيد', 'Type DELETE to confirm')}<input class="input" id="delTxt" autocomplete="off"></label><div id="delPw"></div>
<button class="btn" data-ok style="background:var(--err);color:#fff">${L('احذف حسابي', 'احذف حسابي', 'Delete my account')}</button><button class="btn ghost" data-cancel>${L('لأ', 'لا', 'No')}</button>`);
  s.querySelector('[data-cancel]').onclick = closeSheet;
  s.querySelector('[data-ok]').onclick = async ev => {
    const t = String(s.querySelector('#delTxt').value || '').trim().toLowerCase(); if (!['احذف', 'delete'].includes(t)) return toast(L('اكتب "احذف" الأول', 'اكتب "احذف" أولًا', 'Type DELETE first'));
    ev.target.disabled = true; ev.target.textContent = L('بنحذف...', 'جارٍ الحذف...', 'Deleting...');
    const pwEl = s.querySelector('#delPwIn'), r = await deleteAccount(pwEl ? pwEl.value : '');
    if (r === 'done') { closeSheet(); toast(L('حسابك اتحذف', 'تم حذف حسابك', 'Your account is deleted'), 3000); setTimeout(() => { location.hash = '#/start'; location.reload(); }, 1500); return; }
    ev.target.disabled = false; ev.target.textContent = L('احذف حسابي', 'احذف حسابي', 'Delete my account');
    if (r === 'cancel') return;
    if (r === 'password' || r === 'badpass') { // Firebase asks who you are again before it deletes an account
      if (!pwEl) s.querySelector('#delPw').innerHTML = `<label class="field">${L('كلمة سر حسابك', 'كلمة مرور حسابك', 'Your account password')}<input class="input ltr" type="password" id="delPwIn" autocomplete="current-password" maxlength="100"></label>`;
      s.querySelector('#delPwIn').focus(); return toast(r === 'badpass' ? L('كلمة السر غلط', 'كلمة المرور غير صحيحة', 'Wrong password') : L('اكتب كلمة سر حسابك ودوس احذف تاني', 'اكتب كلمة مرور حسابك واضغط احذف مجددًا', 'Type your account password and press delete again'), 4000);
    }
    if (r === 'other') { closeSheet(); return toast(L('اخترت حساب تاني، وما حذفناش حاجة. ادخل بالحساب اللي عايز تحذفه.', 'اخترت حسابًا آخر ولم نحذف شيئًا. ادخل بالحساب الذي تريد حذفه.', 'You picked a different account, so nothing was deleted. Sign in with the account you want to delete.'), 5000); }
    if (r === 'relogin') return toast(L('سجّل خروج وادخل تاني، وبعدين احذف على طول', 'سجّل الخروج ثم ادخل مجددًا، ثم احذف مباشرة', 'Sign out and in again, then delete right away'), 5000);
    toast(L('ما اتحذفش، شوف النت وجرّب تاني', 'لم يتم الحذف، تحقق من الإنترنت وحاول مجددًا', 'Not deleted. Check your connection and try again.'), 4000);
  };
});
// offline videos: download all on Wi-Fi (size shown first), or remove them
route('settings/videos', {
  full: true, render: () => {
    const st = videoStats(), busy = downloading();
    const pct = st.total ? Math.round(((V.dlDone != null && busy ? V.dlDone : st.done) / Math.max(1, busy ? V.dlTotal : st.total)) * 100) : 0;
    return `${topbar(L('الفيديوهات من غير نت', 'الفيديوهات دون إنترنت', 'Videos offline'))}
<p class="p">${L('الفيديوهات بتشتغل من النت لما تفتح التمرين. لو عايزها تشتغل في الجيم من غير نت، حمّلها كلها مرة واحدة على الواي فاي.', 'تعمل الفيديوهات من الإنترنت عند فتح التمرين. لتعمل في النادي دون إنترنت، حمّلها كلها مرة واحدة عبر الواي فاي.', 'Videos play online when you open an exercise. To use them at the gym without internet, download them all once on Wi-Fi.')}</p>
<div class="card"><div class="row"><div class="col grow" style="gap:2px"><span class="p sm">${L('متحمّل على موبايلك', 'محمّل على هاتفك', 'Saved on your phone')}</span>${num(st.done + ' / ' + st.total, 24)}</div>${icon('down', 26)}</div>${busy ? `<div class="bar" style="height:8px"><i style="width:${pct}%;background:var(--acc)"></i></div><span class="p sm">${LF('بنحمّل... {0}%', 'جارٍ التحميل... {0}%', 'Downloading... {0}%', [pct])}</span>` : ''}</div>
${busy ? btn(L('وقّف التحميل', 'أوقف التحميل', 'Stop'), 'vidStop', 'ghost') : st.left ? btn(LF('حمّل كل الفيديوهات ({0} ميجا)', 'حمّل كل الفيديوهات ({0} ميجابايت)', 'Download all videos ({0} MB)', [st.mbLeft]), 'vidAll', '', 'down') : `<div class="card tight"><div class="row" style="gap:8px">${icon('check', 18, 2.2)}<span class="p tx">${L('كل الفيديوهات على موبايلك وبتشتغل من غير نت.', 'كل الفيديوهات على هاتفك وتعمل دون إنترنت.', 'All videos are on your phone and work offline.')}</span></div></div>`}
${st.done && !busy ? btn(LF('امسحهم من الموبايل (يوفّر {0} ميجا)', 'احذفها من الهاتف (يوفّر {0} ميجابايت)', 'Remove them from the phone (frees {0} MB)', [Math.max(1, st.mbAll - st.mbLeft)]), 'vidDel', 'ghost sm', 'trash') : ''}
<p class="p xs">${L('لما فيديو يتغيّر عندنا، بيرجع يشتغل من النت لحد ما تحمّل تاني.', 'عند تحديث فيديو لدينا، يعمل من الإنترنت حتى تحمّل مجددًا.', 'When we update a video it plays online until you download again.')}</p>`;
  }
});
const startDl = () => { V.dlDone = 0; V.dlTotal = videoStats().left; let last = 0;
  downloadAll((d, t) => { V.dlDone = d; V.dlTotal = t; if (Date.now() - last > 400 || d === t) { last = Date.now(); if (location.hash.includes('settings/videos')) rerender(); } })
    .then(r => { if (location.hash.includes('settings/videos')) rerender(); toast(r.failed ? LF('اتحمّل {0}، و{1} ما اتحمّلوش. جرّب تاني.', 'تم تحميل {0}، وفشل {1}. حاول مجددًا.', '{0} saved, {1} failed. Try again.', [r.ok, r.failed]) : r.stopped ? L('اتوقف التحميل', 'توقف التحميل', 'Stopped') : L('كل الفيديوهات اتحمّلت', 'تم تحميل كل الفيديوهات', 'All videos saved'), 3000); });
  rerender(); };
act('vidAll', () => {
  const t = netType(); const mb = videoStats().mbLeft;
  if (t === 'none' || !navigator.onLine) return toast(L('مفيش نت دلوقتي', 'لا يوجد اتصال بالإنترنت', 'No internet connection'));
  if (t === 'cellular') return toast(L('اتصل بالواي فاي الأول، التحميل بيشتغل على الواي فاي بس عشان باقة النت', 'اتصل بالواي فاي أولًا، التحميل عبر الواي فاي فقط حفاظًا على باقتك', 'Connect to Wi-Fi first. Downloads run on Wi-Fi only to save your data plan.'), 4500);
  if (t === 'wifi' || t === 'ethernet') return startDl();
  confirmSheet(L('انت على واي فاي؟', 'هل أنت على واي فاي؟', 'Are you on Wi-Fi?'), LF('مش قادرين نعرف نوع النت. التحميل حوالي {0} ميجا، كمّل بس لو انت على واي فاي.', 'لا يمكننا معرفة نوع الاتصال. التحميل نحو {0} ميجابايت، تابع فقط إن كنت على واي فاي.', 'We cannot tell your connection type. The download is about {0} MB; continue only on Wi-Fi.', [mb]), L('أيوه، حمّل', 'نعم، حمّل', 'Yes, download'), L('لأ', 'لا', 'No'), startDl);
});
act('vidStop', () => { stopDownload(); toast(L('بيقف بعد الملفات اللي شغالة', 'يتوقف بعد الملفات الجارية', 'Stopping after the current files')); });
act('vidDel', () => confirmSheet(L('تمسح الفيديوهات من الموبايل؟', 'حذف الفيديوهات من الهاتف؟', 'Remove videos from the phone?'), L('هتشتغل من النت تاني لما تفتح التمرين.', 'ستعمل من الإنترنت مجددًا عند فتح التمرين.', 'They will play online again when you open an exercise.'), L('امسح', 'احذف', 'Remove'), L('لأ', 'لا', 'No'), () => removeDownloads().then(() => { rerender(); toast(L('اتمسحت', 'تم الحذف', 'Removed')); })));
// profile settings
route('settings/profile', {
  full: true, render: () => `${topbar(L('بياناتي', 'بياناتي', 'My details'))}<label class="field">${L('اسمك', 'اسمك', 'Your name')}<input class="input" value="${esc(db.profile.dname || (S.user && S.user.displayName) || '')}" data-c="dname" maxlength="30"></label>${aboutForm(db.profile, 'me')}
<div class="spacer"></div>${btn(L('احفظ', 'احفظ', 'Save'), 'profSave')}`
});
// my system: the goal, days, speed, eating style, meals and allergies in one place. The food part opens with the food plan.
route('mysystem', {
  full: true, render: () => {
    const p = db.profile, eats = hasFood();
    return `${topbar(L('نظامي', 'نظامي', 'My system'))}${aboutForm(p, eats ? 'sys' : 'goal')}
${eats ? `<div class="card flat">${vegItem()}${item('shield', L('الحساسية من الأكل', 'حساسية الطعام', 'Food allergies'), myAllergies().length ? LF('{0} مختارة', '{0} مختارة', '{0} picked', [myAllergies().length]) : L('مفيش', 'لا يوجد', 'None'), 'go', 'allergy')}${item('info', L('عندي سكر أو كوليسترول', 'لديّ سكري أو كوليسترول', 'I have diabetes or high cholesterol'), '', 'eggTog', '', !!p.lowEgg)}</div><p class="p xs">${L('لما تشغّلها بنقلل صفار البيض لـ 3 في الأسبوع والباقي بياض. الأكل هنا إرشادي، فامشي على كلام دكتورك.', 'عند تفعيلها نخفض صفار البيض إلى 3 أسبوعيًا والباقي بياض. الطعام هنا إرشادي، فاتبع كلام طبيبك.', 'When on, we keep egg yolks to 3 a week and use whites for the rest. This is general guidance, so follow your doctor.')}</p>` : `<button type="button" class="card tight" data-a="go" data-v="plans" style="cursor:pointer;color:var(--text);text-align:start"><div class="row" style="gap:12px"><span class="col grow" style="gap:2px"><b style="font-size:15px">${L('السرعة ونظام الأكل وعدد الوجبات والحساسية', 'السرعة ونظام الطعام وعدد الوجبات والحساسية', 'Speed, eating style, meals and allergies')}</b><span class="p sm">${L('بتتفتح مع باقة الأكل أو الكاملة.', 'تُفتح مع باقة الطعام أو الكاملة.', 'They open with the food or the full plan.')}</span></span>${tag(L('باقة الأكل', 'باقة الطعام', 'Food plan'), 'lock', 'lock')}</div></button>`}
<div class="spacer"></div>${btn(L('احفظ', 'احفظ', 'Save'), 'profSave')}`;
  }
});
act('eggTog', () => { db.profile.lowEgg = !db.profile.lowEgg; save(); rerender(); });
act('dname', el => { db.profile.dname = el.value.trim(); save(); });
act('profSave', () => { if (db.profile.weight && db.profile.height) db.profile.onboarded = true; delete db.profile.kcalOverride; save(); toast(L('اتحفظ', 'تم الحفظ', 'Saved')); A.back(); });
// themes
route('themes', {
  full: true, render: () => {
    const sub = isPaid(); const cur = effectiveTheme(); const free = freeTheme();
    const card = k => { const [bg, line, text, acc, acc2, fill, ink] = TH[k]; const locked = k !== free && !sub; const sel = k === cur;
      const prev = `<div aria-hidden="true" style="height:118px;border-radius:14px;background:${bg};padding:12px;display:flex;flex-direction:column;gap:8px;border:1px solid ${line}"><div class="row" style="gap:8px"><span style="width:30px;height:30px;border-radius:999px;border:5px solid ${acc}"></span><span class="num" style="font-size:20px;color:${text}">2,000</span></div><span style="font-weight:700;font-size:13px;color:${isGirl(k) ? acc : text}">${isGirl(k) ? `♥ <span style="color:${acc2}">✦</span> ♥` : L('تمرينك بلهجتك', 'تمرينك بلغتك', 'Train your way')}</span><span style="margin-top:auto;height:26px;border-radius:${k === 'm2' ? 10 : 999}px;background:${fill};color:${ink};font-size:12px;font-weight:700;display:flex;align-items:center;justify-content:center">${L('ابدأ', 'ابدأ', 'Start')}</span></div>`;
      const right = sel ? tag(L('مختار', 'مختار', 'Selected'), 'acc', 'check') : locked ? tag(L('للمشتركين', 'للمشتركين', 'Members'), 'lock', 'lock') : tag(L('استخدمه', 'استخدمه', 'Use'), '');
      return `<button type="button" class="col" data-a="themePick" data-v="${k}" aria-pressed="${sel}" aria-label="${LF('ثيم {0}', 'ثيم {0}', 'Theme {0}', [themeNo(k)])}" style="flex:1 1 140px;min-width:0;gap:8px;padding:12px;border-radius:var(--r);background:var(--s1);border:${sel ? '2px solid var(--acc)' : '1px solid var(--line)'};cursor:pointer;color:var(--text);text-align:start">${prev}<span class="row" style="gap:6px;font-size:16px;font-weight:700">${themeName(k)}</span><span>${right}</span></button>`; };
    const grid = list => `<div class="row wrap" style="gap:12px;align-items:stretch">${list.map(card).join('')}</div>`;
    return `${topbar(L('شكل التطبيق', 'شكل التطبيق', 'App look'))}<div class="col"><h1 class="sm">${L('اختار شكلك', 'اختر شكلك', 'Pick your look')}</h1><p class="p">${sub ? L('الشكل بيتغيّر في كل التطبيق: الألوان والخط والزوايا. ترتيب الشاشات زي ما هو.', 'يتغير الشكل في كل التطبيق: الألوان والخط والزوايا. ترتيب الشاشات كما هو.', 'Changes colors, font and corners across the app. The layout stays the same.') : LF('ثيم {0} ليك ببلاش. الباقي مع أي باقة.', 'الثيم {0} مجاني لك. البقية مع أي باقة.', 'Theme {0} is free for you. The rest come with any plan.', [themeNo(free)])}</p></div>
${grid(myThemes())}
<div class="card tight"><div class="row" style="gap:12px"><div class="col grow" style="gap:2px"><span style="font-size:14px;font-weight:700">${L('خلفية بتتحرك', 'خلفية متحركة', 'Moving background')}</span><span class="p sm">${L('اقفلها لو عاوز الشاشة هادية أو توفّر بطارية.', 'أوقفها إن أردت شاشة هادئة أو توفير البطارية.', 'Turn it off for a calmer screen or to save battery.')}</span></div>${toggle(bgMoves(), 'bgTog', L('خلفية بتتحرك', 'خلفية متحركة', 'Moving background'))}</div></div>
${!sub ? `<div class="spacer"></div><div class="card tight"><div class="row" style="gap:12px">${icon('lock', 20)}<div class="col grow" style="gap:2px"><span style="font-size:14px;font-weight:700">${L('الثيمات للمشتركين', 'الثيمات للمشتركين', 'Themes are for members')}</span><span class="p sm">${L('أي باقة تفتحلك الأشكال كلها.', 'أي باقة تفتح لك كل الأشكال.', 'Any plan unlocks every look.')}</span></div></div></div>${btn(L('شوف الباقات', 'اطّلع على الباقات', 'See plans'), 'go', '', '', 'data-v="plans"')}` : ''}`;
  }
});
act('bgTog', () => { setBgMoves(!bgMoves()); rerender(); });
act('themePick', el => { const k = el.dataset.v; if (!myThemes().includes(k)) return; if (k !== freeTheme() && !isPaid()) return toast(L('الشكل ده للمشتركين', 'هذا الشكل للمشتركين', 'This look is for members')); db.profile.theme = k; save(); rerender(); });
// plans (no free trial; prices from the store)
// the smart coach line of each plan says "coming soon" for as long as its service is off
const soonAi = on => on ? '' : ' (' + L('قريبًا', 'قريبًا', 'Coming soon') + ')';
const AIL = {
  meal: () => L('الكوتش الذكي: اسأله عن أكلك، وصوّر الطبق يحسبلك السعرات', 'المدرب الذكي: اسأله عن طعامك، وصوّر الطبق ليحسب السعرات', 'Smart coach: ask about your food, or snap a plate for its calories') + soonAi(AI.photoEndpoint),
  body: () => L('الكوتش الذكي: اسأله عن تمرينك، وصوّر جسمك يقولك تركّز على إيه', 'المدرب الذكي: اسأله عن تمرينك، وصوّر جسمك ليخبرك بما تركّز عليه', 'Smart coach: ask about your training, or snap your body for what to focus on') + soonAi(AI.bodyEndpoint),
  both: () => L('الكوتش الذكي للتمرين والأكل: أسئلة، وصور الطبق، وصور الجسم', 'المدرب الذكي للتمرين والطعام: أسئلة، وصور الطبق، وصور الجسم', 'Smart coach for training and food: questions, plate photos and body photos') + soonAi(AI.photoEndpoint)
};
// Egypt: training and food are sold with or without the smart coach (a switch on the card). Everywhere else it is always in.
// In the store app the products themselves tell: the plan without the AI exists in the Egyptian store only.
const aiPick = P => P ? !!((P.workout && Object.keys(P.workout).length) || (P.food && Object.keys(P.food).length)) : aiOption();
const aiOn = pl => { const k = V.aiOn || {}; return k[pl] != null ? k[pl] : rawPlan() === pl + '_ai'; };
const variant = (pl, P) => pl === 'full' ? pl : aiPick(P) && !aiOn(pl) ? pl : pl + '_ai';
act('aiTog', el => { const pl = el.dataset.v; V.aiOn = Object.assign({}, V.aiOn, { [pl]: !aiOn(pl) }); rerender(); });
route('plans', {
  full: true, render: () => {
    const per = Number(V.per != null ? V.per : 2); const perKey = ['m', 'q', 'y'][per];
    const P = V.prices || null; if (isNative() && billingReady() && !V.pricesAsked) { V.pricesAsked = true; prices().then(x => { V.prices = x || null; rerender(); }).catch(() => { V.prices = null; rerender(); }); }
    const loading = isNative() && billingReady() && V.prices === undefined;
    // {now, base, intro:{text, cycles}}: the store's own numbers, else the list prices (Admin can change them)
    const listKey = v => aiPick(null) ? v : v.replace('_ai', ''); // our own list outside Egypt has one price for each plan
    const priceOf = pl => { const x = P && P[pl] && P[pl][perKey]; if (x) return { base: x.price, intro: x.intro }; if (loading) return null;
      const b = listPrice(listKey(pl), perKey), o = isNative() ? null : offerPrice(listKey(pl), perKey); return b ? { base: priceText(b), intro: o ? { text: priceText(o), cycles: per === 0 ? 3 : 1 } : null } : null; };
    const perLabel = [L('/ شهر', '/ شهر', '/ month'), L('/ 3 شهور', '/ 3 أشهر', '/ 3 months'), L('/ سنة', '/ سنة', '/ year')][per];
    const feat = items => `<div class="col" style="gap:8px">${items.map(x => `<div class="row top" style="gap:8px"><span style="color:var(--accT)">${icon('check', 16, 2.4)}</span><span style="font-size:13px;line-height:1.5">${x}</span></div>`).join('')}</div>`;
    const cur = plan(), raw = rawPlan();
    // what a longer period costs per month and how much it saves. Store prices are compared with store prices only.
    const perMonth = pl => { if (per === 0) return ''; const months = per === 1 ? 3 : 12, x = P && P[pl]; let a, m, txt = '';
      if (x && x[perKey]) { a = x[perKey].value; m = x.m && x.m.value; txt = x[perKey].perMonth; } else { a = listPrice(listKey(pl), perKey); m = listPrice(listKey(pl), 'm'); if (a) txt = priceText(currency() === 'EGP' ? Math.round(a / months) : Math.round(a / months * 100) / 100); }
      const off = a && m ? Math.round((1 - a / months / m) * 100) : 0; const out = [txt ? LF('يعني {0} في الشهر', 'أي {0} شهريًا', 'That is {0} a month', [esc(txt)]) : '', off > 0 ? LF('توفّر {0}%', 'توفّر {0}%', 'Save {0}%', [off]) : ''].filter(Boolean);
      return out.length ? `<span class="p sm">${out.join(' · ')}</span>` : ''; };
    const introText = pr => per === 0 ? LF('لأول {0} شهور، وبعدها {1} كل شهر', 'لأول {0} أشهر، ثم {1} كل شهر', 'for the first {0} months, then {1} a month', [pr.intro.cycles, esc(pr.base)])
      : per === 1 ? LF('لأول 3 شهور، وبعدها {0} كل 3 شهور', 'لأول 3 أشهر، ثم {0} كل 3 أشهر', 'for the first 3 months, then {0} every 3 months', [esc(pr.base)]) : LF('لأول سنة، وبعدها {0} كل سنة', 'لأول سنة، ثم {0} كل سنة', 'for the first year, then {0} a year', [esc(pr.base)]);
    const card = (kind, name, sub, items, best) => { const pl = variant(kind, P), pr = priceOf(pl), mine = raw === pl, has = mine || cur === 'full', part = !has && cur === kind; // part: the same plan, only the AI changes
      const sw = kind !== 'full' && aiPick(P) ? `<div class="row" style="gap:12px;padding:12px;border-radius:var(--r-sm);background:var(--s2)"><span class="col grow" style="gap:2px"><b style="font-size:14px">${L('ضيف الكوتش الذكي', 'أضف المدرب الذكي', 'Add the smart coach')}</b><span class="p sm">${(kind === 'food' ? AIL.meal : AIL.body)()}</span></span>${toggle(aiOn(kind), 'aiTog', L('ضيف الكوتش الذكي', 'أضف المدرب الذكي', 'Add the smart coach'), `data-v="${kind}"`)}</div>` : '';
      const price = pr && pr.intro ? `<div class="col" style="gap:4px"><div class="row base wrap" style="gap:8px">${num(esc(pr.intro.text), 26)}<s class="p sm">${esc(pr.base)}</s>${tag(L('عرض الإطلاق', 'عرض الإطلاق', 'Launch offer'), 'acc')}</div><span class="p sm">${introText(pr)}</span></div>`
        : pr ? `<div class="row base" style="gap:8px">${num(esc(pr.base), 26)}<span class="p sm">${perLabel}</span></div>${perMonth(pl)}`
        : loading ? `<span class="skel" style="width:120px;height:28px;border-radius:8px" aria-label="${L('بنجيب السعر', 'جارٍ جلب السعر', 'Loading price')}"></span>` : `<span class="p">${isNative() ? L('السعر بيظهر من المتجر', 'يظهر السعر من المتجر', 'Price shown by the store') : L('السعر بعملة بلدك جوه التطبيق', 'السعر بعملة بلدك داخل التطبيق', 'Price in your currency inside the app')}</span>`;
      return `<div class="card ${best ? 'hl' : ''}" style="gap:12px"><div class="row top"><div class="col grow" style="gap:2px"><h2 style="font-size:18px">${name}</h2><span class="p sm">${sub}</span></div>${mine ? tag(L('باقتك', 'باقتك', 'Your plan'), 'acc', 'check') : best ? tag(L('الأشمل', 'الأشمل', 'Most complete'), 'acc', 'star') : ''}</div>
${price}${sw}${feat(items.concat(kind !== 'full' && !aiPick(P) ? [(kind === 'food' ? AIL.meal : AIL.body)()] : []))}${has ? '' : btn(part ? (aiOn(kind) ? L('ضيف الكوتش الذكي', 'أضف المدرب الذكي', 'Add the smart coach') : L('كمّل من غير الكوتش الذكي', 'تابع من دون المدرب الذكي', 'Continue without the smart coach')) : L('اشترك في ', 'اشترك في ', 'Get ') + name, 'buyPlan', best ? '' : 'ghost', '', `data-v="${pl}"`)}</div>`; };
    const free = `<div class="card tight"><div class="row" style="gap:8px">${icon('check', 18, 2.2)}<h2 style="font-size:15px">${L('ببلاش دايمًا', 'مجاني دائمًا', 'Always free')}</h2></div><p class="p sm">${L('تسجيل التمرين مع آخر أوزانك وتايمر الراحة · مكتبة 322 تمرين بالفيديو والصور · روتينك بنفسك لحد 6 أيام · تسجيل وزنك ورسمه · الكاميرا بكل الستيكرات · يوم أكل نموذج', 'تسجيل التمرين مع آخر أوزانك ومؤقت الراحة · مكتبة 322 تمرينًا بالفيديو والصور · روتينك بنفسك حتى 6 أيام · تسجيل وزنك ورسمه · الكاميرا بكل الملصقات · يوم طعام نموذجي', 'Workout logging with your last weights and rest timer · 322-exercise library with videos and pictures · your own routine up to 6 days · weight log and chart · the camera with every sticker · one sample meal day')}</p></div>`;
    const until = subUntil(), looks = L('8 أشكال للتطبيق، منهم 4 للبنات', '8 أشكال للتطبيق، منها 4 للبنات', '8 app looks, 4 of them for girls');
    return `${topbar(L('الباقات', 'الباقات', 'Plans'))}${hero('subscribe', `<span class="k">HMFit</span><h1 style="font-size:22px;line-height:1.3">${L('وصّل لهدفك أسرع', 'صِل إلى هدفك أسرع', 'Reach your goal faster')}</h1><p class="p sm">${L('السعر بيظهر بعملة بلدك من المتجر. التجديد تلقائي وتقدر تلغيه في أي وقت.', 'يظهر السعر بعملة بلدك من المتجر. التجديد تلقائي ويمكنك إلغاؤه في أي وقت.', 'Prices show in your currency from the store. Auto-renews; cancel any time.')}</p>`, { h: 190, eager: true })}
${until > Date.now() ? `<div class="card tight"><span class="p">${L('اشتراكك شغال لحد ', 'اشتراكك فعّال حتى ', 'Active until ')}${new Date(until).toLocaleDateString(locale())}</span></div>` : ''}
${seg([L('شهري', 'شهري', 'Monthly'), L('3 شهور', '3 أشهر', '3 months'), L('سنوي', 'سنوي', 'Yearly')], per, 'perSel')}
${card('full', planName('full'), L('تمرين + أكل + الكوتش الذكي', 'تمرين + طعام + المدرب الذكي', 'Training + food + smart coach'), [L('كل اللي في باقة التمارين وباقة الأكل', 'كل ما في باقة التمارين وباقة الطعام', 'Everything in the workout plan and the food plan'), AIL.both(), L('ملخص أسبوعي واقتراح لتعديل سعراتك كل أسبوعين', 'ملخص أسبوعي واقتراح لتعديل سعراتك كل أسبوعين', 'A weekly summary and a calorie suggestion every 2 weeks'), looks], true)}
${card('workout', planName('workout'), L('للي عاوز التمرين بس', 'لمن يريد التمرين فقط', 'If you only want training'), [L('96 برنامج جاهز من 3 لـ 6 أيام حسب مستواك، بتسخين وإطالات', '96 برنامجًا جاهزًا من 3 إلى 6 أيام حسب مستواك، مع إحماء وإطالات', '96 ready programs, 3 to 6 days, for your level, with warm-up and stretches'), L('اقتراح الوزن الجاي، وحاسبة الطارات ومجموعات التسخين', 'اقتراح الوزن التالي، وحاسبة الأقراص ومجموعات الإحماء', 'Next weight suggestions, a plate calculator and warm-up sets'), L('كارديو بمؤقت وعدّاد خطوات', 'كارديو بمؤقت وعدّاد خطوات', 'Timed cardio and a step counter'), L('رسم تقدّمك في كل تمرين وخريطة العضلات والتقويم', 'رسم تقدمك في كل تمرين وخريطة العضلات والتقويم', 'Lift charts, the muscle map and the calendar'), L('أسبوع مؤقت، وروتين للبيت، ووضع الإصابة، وأجهزة جيمك', 'أسبوع مؤقت، وروتين للمنزل، ووضع الإصابة، وأجهزة ناديك', 'A temporary week, a home routine, injury mode and your gym equipment'), looks], false)}
${card('food', planName('food'), L('للي عاوز الأكل بس', 'لمن يريد الطعام فقط', 'If you only want food'), [L('رقمك اليومي من السعرات والبروتين', 'رقمك اليومي من السعرات والبروتين', 'Your daily calorie and protein number'), L('نظام أكل من أكل منطقتك، وبدائل وقائمة مشتريات', 'نظام طعام من منطقتك، وبدائل وقائمة مشتريات', 'Meal plan from your region’s food, swaps and shopping list'), L('تسجيل الأكل بالبحث والباركود', 'تسجيل الطعام بالبحث والباركود', 'Food logging by search and barcode'), L('الحساسية، ودليل المكملات، ووضع رمضان', 'الحساسية، ودليل المكملات، ووضع رمضان', 'Allergies, a supplement guide and Ramadan mode'), looks], false)}
${GIFT_CODES && S.user && !isNative() ? btn(L('عندك كود هدية؟', 'لديك رمز هدية؟', 'Have a gift code?'), 'giftOpen', 'ghost sm', 'star') : ''}${free}${isNative() ? `<p class="p sm center">${L('التجديد تلقائي من المتجر.', 'التجديد تلقائي من المتجر.', 'Renews through the store.')} <a href="#" data-a="restoreBuy" style="font-weight:700">${L('استرجاع مشترياتي', 'استعادة مشترياتي', 'Restore purchases')}</a></p>` : ''}`;
  }
});
act('perSel', el => { V.per = Number(el.dataset.v); rerender(); });
act('buyPlan', async el => {
  const pl = el.dataset.v; const per = ['m', 'q', 'y'][Number(V.per != null ? V.per : 2)];
  if (!isNative()) { sheet(`<h2>${L('الاشتراك من التطبيق', 'الاشتراك من التطبيق', 'Subscribe in the app')}</h2><p class="p">${L('الاشتراك بيتم من تطبيق HMFit على جوجل بلاي أو آب ستور، بنفس حسابك. اشتراكك بيشتغل هنا كمان.', 'يتم الاشتراك من تطبيق HMFit على متجر جوجل أو آبل بنفس حسابك، ويعمل هنا أيضًا.', 'Subscribe in the HMFit app on Google Play or the App Store with the same account. It works here too.')}</p>${btn(L('تمام', 'حسنًا', 'OK'), 'closeS')}`); return; }
  if (!S.user) { toast(L('سجّل دخول الأول عشان الاشتراك يتحفظ على حسابك', 'سجّل الدخول أولًا ليُحفظ الاشتراك في حسابك', 'Sign in first so the plan is saved to your account')); go('signin'); return; }
  const P = V.prices; const x = P && P[pl] && P[pl][per]; if (!x) return toast(L('الباقة مش متاحة دلوقتي', 'الباقة غير متاحة الآن', 'Plan not available right now'));
  const now = plan(); if (el.dataset.ok !== '1' && (now === 'workout' || now === 'food') && pl !== 'full' && pl.replace('_ai', '') !== now) return confirmSheet(L('تبدّل باقتك؟', 'هل تبدّل باقتك؟', 'Switch your plan?'), LF('{0} هتيجي مكان {1}. لو عاوز التمرين والأكل مع بعض، الباقة الكاملة أوفر.', 'ستحل {0} محل {1}. إن أردت التمرين والطعام معًا، فالباقة الكاملة أوفر.', '{0} will replace {1}. If you want training and food together, the full plan costs less.', [planName(pl.replace('_ai', '')), planName(now)]), L('بدّل', 'بدّل', 'Switch'), L('لأ', 'لا', 'No'), () => A.buyPlan({ dataset: { v: pl, ok: '1' } }));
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
