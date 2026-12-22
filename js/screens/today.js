import { route } from '../core.js';
import { db, S, dateKey } from '../store.js';
import { L, LF, fmtDate, isEN, isArabic, weekStart, dayNames } from '../i18n.js';
import { icon, esc, btn, num, ring, tag, bar, fmt, kicker, ibtn } from '../ui.js';
import { streak, targets, eatenToday, burnedToday, nextDay, weightSeries } from '../calc.js';
import { exFind, exName } from '../data.js';
import { annc } from '../remote.js';
import { lang } from '../i18n.js';
export const weeksText = w => w === 1 ? L('أول أسبوع ليك', 'أسبوعك الأول', 'Your first week') : w === 2 ? L('أسبوعين ورا بعض', 'أسبوعان متتاليان', '2 weeks in a row') : w < 11 ? LF('{0} أسابيع ورا بعض', '{0} أسابيع متتالية', '{0} weeks in a row', [w]) : LF('{0} أسبوع ورا بعض', '{0} أسبوعًا متتاليًا', '{0} weeks in a row', [w]);
function streakCard() {
  const s = streak(weekStart()); if (!s.any) return ''; const nm = dayNames(true), first = weekStart(), today = (new Date().getDay() - first + 7) % 7;
  const left = s.need - s.done; const sub = left > 0 ? (s.weeks ? L('كمّل الأسبوع ده عشان السلسلة ما تقفش.', 'أكمل هذا الأسبوع لتستمر السلسلة.', 'Finish this week to keep it going.') : L('ابدأ سلسلتك الأسبوع ده.', 'ابدأ سلسلتك هذا الأسبوع.', 'Start your streak this week.')) : L('الأسبوع ده اتحسب. كمّل كده.', 'احتُسب هذا الأسبوع. واصل.', 'This week counts. Keep going.');
  return `<div class="card"><div class="row" style="gap:12px"><span class="flame ${s.weeks ? 'on' : ''}">${icon('flame', 22, 2)}</span><div class="col grow" style="gap:2px"><h2 style="font-size:16px">${s.weeks ? weeksText(s.weeks) : L('سلسلة الأسابيع', 'سلسلة الأسابيع', 'Weekly streak')}</h2><span class="p sm">${sub}</span></div><span class="num ltr" style="font-size:18px">${s.done}/${s.goal}</span></div>
<div class="weekdots">${s.days.map((on, i) => `<span class="${on ? 'on' : ''}${i === today ? ' now' : ''}"><i>${on ? icon('check', 13, 2.8) : ''}</i>${nm[(first + i) % 7]}</span>`).join('')}</div></div>`;
}
function greet() {
  const h = new Date().getHours(); const name = (db.profile.dname || (S.user && S.user.displayName) || '').split(' ')[0];
  const base = h < 12 ? L('صباح الخير', 'صباح الخير', 'Good morning') : h < 18 ? L('أهلًا', 'مرحبًا', 'Hello') : L('مساء الخير', 'مساء الخير', 'Good evening');
  return base + (name ? (isArabic() ? ' يا ' : ', ') + esc(name) : '');
}
route('today', {
  tab: 0, render: () => {
    const t = targets(); const e = eatenToday(); const burned = burnedToday();
    const macro = (nm, v, m, c) => `<div class="col grow" style="gap:6px"><div class="row between p sm"><span>${nm}</span><span class="num ltr" style="color:var(--text);font-size:12px">${fmt(v)}/${fmt(m)}</span></div>${bar(v, m, c, 6)}</div>`;
    let ringCard = '';
    if (t) {
      const left = Math.max(0, t.kcal - e.k + burned);
      const inner = `${num(fmt(left), 34)}<span class="p sm">${L('فاضلك', 'المتبقي', 'left')}</span>`;
      ringCard = `<div class="card" style="gap:16px"><div class="row" style="gap:16px">${ring(e.k, t.kcal + burned, 128, inner)}<div class="col grow" style="gap:10px">
<div class="col" style="gap:2px"><span class="p sm">${L('أكلت', 'أكلت', 'Eaten')}</span>${num(fmt(e.k), 22)}</div>
<div class="col" style="gap:2px"><span class="p sm">${L('هدفك', 'هدفك', 'Goal')}</span>${num(fmt(t.kcal), 22)}</div>
<div class="col" style="gap:2px"><span class="p sm">${L('حرقت في التمرين', 'حرقت في التمرين', 'Burned')}</span>${num(fmt(burned), 22, 'var(--acc2)')}</div></div></div>
<div class="row" style="gap:10px">${macro(L('بروتين', 'بروتين', 'Protein'), e.p, t.protein, 'var(--p)')}${macro(L('كارب', 'كربوهيدرات', 'Carbs'), e.c, t.carbs, 'var(--c)')}${macro(L('دهون', 'دهون', 'Fat'), e.f, t.fat, 'var(--f)')}</div>
${btn(L('سجّل أكل', 'سجّل طعامًا', 'Log food'), 'go', 'soft sm', 'plus', 'data-v="logfood"')}</div>`;
    } else ringCard = `<div class="card"><h2>${L('احسب رقمك اليومي', 'احسب رقمك اليومي', 'Get your daily number')}</h2><p class="p">${L('اكتب وزنك وطولك ونحسبلك السعرات والبروتين.', 'أدخل وزنك وطولك لنحسب السعرات والبروتين.', 'Add your weight and height to get calories and protein.')}</p>${btn(L('اكتب أرقامك', 'أدخل أرقامك', 'Add your numbers'), 'go', '', '', 'data-v="settings/profile"')}</div>`;
    const d = nextDay();
    let wk;
    if (d) {
      const exs = d.exercises.map(x => exName(exFind(x.id || x.name)) || x.name);
      const done = db.program.lastDate === dateKey() && db.program.lastDid === d.id;
      const mins = Math.round(d.exercises.reduce((s, x) => s + x.sets.length, 0) * 2.6 + 6);
      wk = `<div class="card" style="gap:14px"><div class="row top"><div class="col grow" style="gap:4px">${kicker(L('تمرين النهارده', 'تمرين اليوم', "Today's workout"), '01')}<h2 class="num ltr" style="font-size:22px;text-align:start">${esc(d.name)}</h2></div>${tag(LF("{0} تمارين · {1} د", "{0} تمارين · {1} د", "{0} exercises · {1} min", [exs.length, mins]), '')}</div>
<div class="row wrap" style="gap:6px">${exs.slice(0, 4).map(x => `<span class="tag">${esc(x)}</span>`).join('')}${exs.length > 4 ? `<span class="p sm" style="padding:4px">+${exs.length - 4}</span>` : ''}</div>
${done ? `<div class="row">${tag(L('خلّصته النهارده', 'أنهيته اليوم', 'Done today'), 'acc', 'check')}</div>` : btn(db.live ? L('كمّل التمرين', 'تابع التمرين', 'Resume workout') : L('ابدأ التمرين', 'ابدأ التمرين', 'Start workout'), 'startDay', '', 'play', `data-v="${d.id}"`)}</div>`;
    } else wk = `<div class="card">${kicker(L('تمرين النهارده', 'تمرين اليوم', "Today's workout"), '01')}<h2>${L('لسه ما اخترتش روتين', 'لم تختر روتينًا بعد', 'No routine yet')}</h2><p class="p">${L('ابدأ ببرنامج جاهز للمبتدئين أو ابني روتينك بنفسك، ببلاش.', 'ابدأ ببرنامج جاهز للمبتدئين أو ابنِ روتينك بنفسك، مجانًا.', 'Start a free beginner program or build your own routine.')}</p>${btn(L('اختار روتين', 'اختر روتينًا', 'Pick a routine'), 'go', '', '', 'data-v="train"')}</div>`;
    const ws = weightSeries(); const lastW = ws.length ? ws[ws.length - 1].ts || 0 : 0; const days = lastW ? Math.floor((Date.now() - lastW) / 86400000) : 99;
    const alert = days >= 7 ? [L('وقت الوزن', 'حان وقت الوزن', 'Time to weigh in'), L('اتوزن الصبح قبل الفطار عشان الرقم يبقى مظبوط.', 'تَوزّن صباحًا قبل الفطور ليكون الرقم دقيقًا.', 'Before breakfast, for an accurate trend.'), 'go', 'body']
      : days === 6 ? [L('بكرة يوم الوزن', 'غدًا يوم الوزن', 'Weigh-in tomorrow'), L('اتوزن الصبح قبل الفطار عشان الرقم يبقى مظبوط.', 'تَوزّن صباحًا قبل الفطور ليكون الرقم دقيقًا.', 'Before breakfast, for an accurate trend.'), '', '']
        : null;
    const al = alert ? `<div class="card tight"><div class="row" style="gap:12px"><span style="width:40px;height:40px;border-radius:var(--r-sm);background:var(--s2);display:flex;align-items:center;justify-content:center;color:var(--acc)">${icon('scale', 20)}</span><div class="col grow" style="gap:2px"><span style="font-size:14px;font-weight:600">${alert[0]}</span><span class="p sm">${alert[1]}</span></div>${alert[2] ? `<button class="ibtn sm" data-a="go" data-v="${alert[3]}" aria-label="${alert[0]}">${icon('fwd', 16)}</button>` : ''}</div></div>` : '';
    const an = annc(); const anText = an && an.active && (!an.until || an.until > Date.now()) && an.text ? (an.text[lang()] || an.text.en || '') : '';
    const anCard = anText ? `<div class="card tight" style="border:1.5px solid var(--acc)"><div class="row top" style="gap:10px">${icon('bell', 18)}<span class="grow" style="font-size:14px;white-space:pre-wrap">${esc(anText)}</span></div></div>` : '';
    return `<div class="row"><div class="col grow" style="gap:2px"><span class="p">${fmtDate(Date.now(), { weekday: 'long', day: 'numeric', month: 'long' })}</span><h1 class="sm">${greet()}</h1></div>${S.user ? '' : ibtn('user', L('سجّل دخول', 'تسجيل الدخول', 'Sign in'), 'go', 'data-v="signin"')}</div>${anCard}${ringCard}${wk}${streakCard()}${al}`;
  }
});
