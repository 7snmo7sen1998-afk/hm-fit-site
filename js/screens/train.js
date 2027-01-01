import { route, act, go, V, A, rerender } from '../core.js';
import { GYM, gearItems, gearOk } from '../gym.js';
import { openSnap, workoutData } from '../photo.js';
import { db, save, dateKey } from '../store.js';
import { L, LF, lang, isEN, isArabic, fmtDate } from '../i18n.js';
import { icon, esc, btn, num, tag, bar, fmt, kicker, ibtn, seg, sheet, closeSheet, toast, confirmSheet, bodymap, linechart, lockpanel, artImg, hero, isGirlTheme } from '../ui.js';
import { D, exFind, exName, exKey, groupName, eqName, EQ_NAMES, loadDesc, finds, partsOf, partName, partTag } from '../data.js';
import { mediaHTML } from '../media.js';
import { lastOf, toKg, fromKg, setKg, isLb, topW, stepUp } from '../calc.js';
import { READY_DAYS, LEVELS, readyDays, readyList, readyProg, readyFrom, readyWhy, warmSteps, stretchSteps, progAsk, askLater, freshExercises, stalled, emptyProgram, SPLITS, splitsFor, splitProgram, newEx, applyInjury, nextDay, doneToday, turnOrder, sessionsOf, lastSession, wAdd, wUndo, wEdit, exHist, repsOnly, bestReps, loggedNames, epley, isPl, unitOf, setUnit, hKey, histVal, suggest, warmup, n } from '../calc.js';
import { beep, buzz, soundReady, restAlert, planReminders, shareText } from '../device.js';
import { cardSheet } from '../card.js';
import { prCelebrate, pop, restDone } from '../fx.js';
import { restShow, restClear } from '../device.js';
import { setProgram, weekBox, useReady, levelNames } from './switch.js';
import { injSheet } from './injury.js';
import { SETS_KEEP, pastDays, dayLifts, setPast, delPastDay, saveMyEx, delMyEx, isFav, favTog, deloadOn, liveMs, liveIdle, liveTouch, liveMin, INJURIES, injuryBad } from '../calc.js';
const noteT = x => Array.isArray(x && x.note) ? L(...x.note) : String((x && x.note) || '');
import { report } from '../report.js';
const kgT = () => L('كجم', 'كجم', 'kg'), plT = () => L('بلاطات', 'بلاطات', 'Plates'), lbT = () => L('باوند', 'رطل', 'lb');
const uT = u => u === 'pl' ? unitT('#pl') : u === 'lb' ? lbT() : kgT();
const unitT = key => repsOnly(key) ? L('عدة', 'تكرارًا', 'reps') : isPl(key) ? L('بلاطة', 'بلاطة', 'plates') : isLb(key) ? lbT() : kgT();
const liftName = key => { const e = exFind(key); return (e ? exName(e) : String(key).replace(/#pl$/, '')) + (isPl(key) ? ' · ' + plT() : ''); };
// a ready program keeps its name in the app's current language (it was saved in the language used when picked)
// 2.4.0: program and day names are English in every language; names saved before keep working
const DEF_NAMES = { 'روتيني': 'My Routine', 'My routine': 'My Routine', 'برنامجي الأوتوماتيك': 'My Auto Program', 'برنامجي التلقائي': 'My Auto Program', 'My auto program': 'My Auto Program' };
// routines made from the ready programs of older versions, saved then with an Arabic name
const OLD_NAMES = { fb_beg: 'Beginner full body', girls_fb: 'Women: Full Body & Glutes', ul4: 'Upper / Lower', ppl6: 'Push · Pull · Legs', hassan: 'My Program: Upper · Lower · Full Body' };
const progName = p => (p && OLD_NAMES[p.tpl] && /[\u0600-\u06ff]/.test(p.name) && !p.named ? OLD_NAMES[p.tpl] : p && (DEF_NAMES[p.name] || p.name)) || '';
import { hasWorkout } from '../ent.js';
const locktag = (t = L('باقة التمارين', 'باقة التمارين', 'Workout plan')) => tag(t, 'lock', 'lock');
// injury mode: the mark on exercises that load the chosen area, and the note about the ones taken out
const injTag = e => db.profile.injury && injuryBad(e, db.profile.injury) ? ` <span class="tag" style="color:var(--err)">${L('بيضغط على مكان الإصابة', 'يضغط على مكان الإصابة', 'Loads your injured area')}</span>` : db.profile.injury && e.own ? ` <span class="tag">${L('تمرينك: راجعه بنفسك مع الإصابة', 'تمرينك: راجعه بنفسك مع الإصابة', 'Your own: check it yourself for the injury')}</span>` : '';
const addedMsg = id => { const e = D.byId[id]; return e && db.profile.injury && injuryBad(e, db.profile.injury) ? L('اتضاف، بس بيضغط على مكان إصابتك', 'تمت الإضافة، لكنه يضغط على مكان إصابتك', 'Added, but it loads your injured area') : L('اتضاف', 'تمت الإضافة', 'Added'); };
const outNote = d => d && (d.out || []).length ? `<p class="p sm">${LF('اتشال مؤقتًا لأن مالوش بديل مناسب: {0}. بيرجع لما تقفل وضع الإصابة أو تغيّر أجهزة جيمك.', 'أُزيل مؤقتًا لعدم وجود بديل مناسب: {0}. يعود عند إيقاف وضع الإصابة أو تغيير أجهزة ناديك.', 'Taken out for now, no suitable replacement: {0}. It comes back when you turn injury mode off or change your gym equipment.', [d.out.map(o => { const e = exFind(o.x.id || o.x.name); return esc(e ? exName(e) : o.x.name); }).join(isEN() ? ', ' : '، ')])}</p>` : '';
const T3 = a => L(a[0], a[1], a[2]);
// ---------------- Train tab ----------------
route('train', {
  tab: 1, render: (rest) => {
    const tabIdx = Number(V.trainTab || 0);
    const s = seg([L('روتيني', 'روتيني', 'My routine'), L('البرامج', 'البرامج', 'Programs'), L('المكتبة', 'المكتبة', 'Library'), L('أوزاني', 'أوزاني', 'My lifts')], tabIdx, 'trainTab');
    const head = `<div class="row"><h1 class="grow">${L('تمرين', 'التمرين', 'Train')}</h1>${ibtn('search', L('دوّر', 'بحث', 'Search'), 'trainTab', 'data-v="2"')}</div>${s}`;
    return head + [mine, programs, library, lifts][tabIdx]();
  }, mount: root => { const q = root.querySelector('#exq'); if (q && V.libFocus) { q.focus(); q.setSelectionRange(q.value.length, q.value.length); V.libFocus = false; } }
});
act('trainTab', el => { V.trainTab = Number(el.dataset.v); if (location.hash !== '#/train') go('train'); else rerender(); });
function mine() {
  const p = db.program;
  if (!p) return `<div class="card">${kicker(L('روتيني', 'روتيني', 'My routine'), '01')}<h2>${L('لسه مفيش روتين', 'لا يوجد روتين بعد', 'No routine yet')}</h2><p class="p">${hasWorkout() ? L('ابني روتينك بنفسك، أو اختار برنامج جاهز تحت.', 'ابنِ روتينك بنفسك، أو اختر برنامجًا جاهزًا بالأسفل.', 'Build your own routine, or pick a ready program below.') : L('ابني روتينك بنفسك ببلاش: اختار كام يوم في الأسبوع والتقسيمة (بوش بول ليج، أبر ولور...)، وبعدين ضيف تمارين كل عضلة من المكتبة.', 'ابنِ روتينك بنفسك مجانًا: اختر عدد الأيام والتقسيم (دفع سحب أرجل، علوي وسفلي...)، ثم أضف تمارين كل عضلة من المكتبة.', 'Build your own routine for free: pick your days and a split (push/pull/legs, upper/lower...), then add exercises for each muscle from the library.')}</p>${btn(L('ابني روتينك', 'ابنِ روتينك', 'Build your routine'), 'newRoutine', '', 'plus')}</div>`
    + progList(true);
  const nd = nextDay(p), dt = doneToday(p); const sel = V.selDay || (nd && nd.id);
  // 1.1.0: the day whose turn it is comes first and the one you just did goes to the end (workouts go by turn, not weekday)
  const days = turnOrder(p).map((d, i) => { const on = d.id === sel; const isNext = nd && d.id === nd.id; const was = dt && d.id === dt.id;
    return `<div class="daypill ${on ? 'on' : ''}"><button type="button" class="col" data-a="selDay" data-v="${d.id}" aria-pressed="${on}"><span class="num ltr" style="font-size:15px">${esc(d.name)}</span><span style="font-size:12px;opacity:.85">${isNext ? L('اللي عليه الدور', 'التالي', 'Next') : was ? L('اتمرنته ✓', 'أنجزته ✓', 'Done ✓') : i === 1 ? L('بعده', 'بعده', 'Then') : L('بعدين', 'لاحقًا', 'Later')}</span></button><button type="button" class="pen" data-a="editDay" data-v="${d.id}" aria-label="${L('عدّل', 'عدّل', 'Edit')} ${esc(d.name)}">${icon('edit', 15)}</button></div>`; }).join('');
  const sd = p.days.find(d => d.id === sel) || p.days[0];
  const list = sd ? sd.exercises.map(x => { const e = exFind(x.id || x.name); return `<button type="button" class="item" data-a="openEx" data-v="${e ? e.id : ''}">${e ? mediaHTML(e.id, exName(e), true).replace('class="media sm"', 'class="media sm" style="width:72px"') : ''}<span class="col grow" style="gap:2px"><span style="font-weight:600">${esc(e ? exName(e) : x.name)}</span><span class="p sm">${x.sets.length} × ${esc(x.rep || '8-12')}${noteT(x) ? ' · ' + esc(noteT(x)) : ''}</span></span>${icon('fwd', 16)}</button>`; }).join('') : '';
  return `<div class="card"><div class="row"><div class="col grow" style="gap:4px">${kicker(L('روتيني', 'روتيني', 'My routine'), '01')}<h2><bdi>${esc(progName(p))}</bdi></h2><span class="p sm">${LF("{0} أيام", "{0} أيام", "{0} days", [p.days.length])}</span></div>${`<button type="button" class="chip" data-a="editWeek" aria-label="${L('عدّل البرنامج كله', 'عدّل البرنامج كاملًا', 'Edit the whole program')}">${icon('edit', 15)}${L('البرنامج كله', 'البرنامج كاملًا', 'Whole program')}</button>`}</div>
<div class="row" style="gap:8px;overflow-x:auto">${days}</div>${sd ? btn((db.live ? L('كمّل ', 'تابع ', 'Resume ') : L('ابدأ ', 'ابدأ ', 'Start ')) + esc(sd.name), 'startDay', 'sm', 'play', `data-v="${sd.id}"`) : ''}</div>
${askCard()}${weekBox()}${list ? `<div class="card flat">${list}</div>` : ''}${readyNote(sd)}${outNote(sd)}${btn(L('اعمل روتين جديد بنفسك', 'أنشئ روتينًا جديدًا بنفسك', 'Build my own routine'), 'newRoutine', 'ghost sm', 'plus')}${progList(true)}`;
}
act('selDay', el => { V.selDay = el.dataset.v; rerender(); });
act('editDay', el => { V.bDay = Math.max(0, db.program.days.findIndex(d => d.id === el.dataset.v)); go('builder'); });
// the whole week on one screen: open any day, move a day up or down
route('week', {
  full: true, render: () => {
    const p = db.program; if (!p) { setTimeout(() => go('train', true)); return ''; }
    return `${topbar(L('البرنامج كله', 'البرنامج كاملًا', 'Whole program'))}<label class="field">${L('اسم الروتين', 'اسم الروتين', 'Routine name')}<input class="input" value="${esc(progName(p))}" data-c="bName"></label>
${p.days.map((d, i) => `<div class="card flat"><div class="row" style="gap:8px;padding:12px 0 6px"><h3 class="grow" style="margin:0;"><bdi>${esc(d.name)}</bdi></h3>${p.days.length > 1 ? ibtn('up', L('لفوق', 'للأعلى', 'Move up'), 'dayMove', `data-i2="${i}" data-v="-1" ${i ? '' : 'disabled'}`, 'sm') + ibtn('down', L('لتحت', 'للأسفل', 'Move down'), 'dayMove', `data-i2="${i}" data-v="1" ${i < p.days.length - 1 ? '' : 'disabled'}`, 'sm') : ''}${ibtn('edit', L('عدّل', 'عدّل', 'Edit') + ' ' + esc(d.name), 'editDay', `data-v="${d.id}"`, 'sm')}</div>${d.exercises.map(x => { const e = exFind(x.id || x.name); return `<div class="item" style="cursor:default"><span class="grow">${esc(e ? exName(e) : x.name)}</span><span class="num ltr p sm">${x.sets.length} × ${esc(x.rep || '8-12')}</span></div>`; }).join('') || `<p class="p sm" style="padding-bottom:12px">${L('اليوم ده فاضي', 'هذا اليوم فارغ', 'This day is empty')}</p>`}</div>`).join('')}
${p.days.length < 7 ? btn(L('ضيف يوم', 'أضف يومًا', 'Add a day'), 'weekAdd', 'ghost sm', 'plus') : ''}`;
  }
});
act('editWeek', () => go('week'));
act('weekAdd', () => { A.bAddDay(); go('builder'); });
act('dayMove', el => { const a = db.program.days, i = Number(el.dataset.i2), j = i + Number(el.dataset.v); if (j < 0 || j >= a.length) return; [a[i], a[j]] = [a[j], a[i]]; save(); rerender(); });
// after 8 weeks, when the main lifts stop moving, or when the days, level or goal changed: keep it, change the exercises, or pick another program
const askCard = () => { const w = hasWorkout() ? progAsk() : ''; if (!w) return ''; const names = w === 'stall' ? stalled().slice(0, 2).map(k => esc(liftName(k))).join(isEN() ? ', ' : '، ') : '';
  const t = w === 'fit' ? [L('بياناتك اتغيّرت', 'تغيّرت بياناتك', 'Your details changed'), L('أيامك أو مستواك أو هدفك مش زي وقت ما بدأت البرنامج ده. تحب نشوف برنامج أنسب؟', 'أيامك أو مستواك أو هدفك ليست كما كانت عند بدء هذا البرنامج. هل ترى برنامجًا أنسب؟', 'Your days, level or goal are not what they were when you started this program. See one that fits better?')]
    : w === 'stall' ? [L('الأوزان واقفة بقالها 3 أسابيع', 'الأوزان ثابتة منذ 3 أسابيع', 'Your lifts have not moved for 3 weeks'), LF('{0}: مفيش زيادة. تغيير بسيط ممكن يحرّكها.', '{0}: لا زيادة. تغيير بسيط قد يحرّكها.', '{0}: no progress. A small change can help.', [names])]
      : [L('بقالك 8 أسابيع أو أكتر على البرنامج ده', 'مضت 8 أسابيع أو أكثر على هذا البرنامج', 'You have been on this program for 8 weeks or more'), L('لو لسه بتزيد فيه كمّل عليه، وده أحسن اختيار. لو زهقت غيّر التمارين.', 'إن كنت ما زلت تتقدم فيه فاستمر، وهذا أفضل خيار. وإن مللت فغيّر التمارين.', 'If you are still improving, keep it: that is the best choice. If you are bored, change the exercises.')];
  return `<div class="card hl"><h2 style="font-size:16px">${t[0]}</h2><p class="p">${t[1]}</p><div class="row wrap" style="gap:8px">${btn(L('كمّل عليه', 'استمر عليه', 'Keep it'), 'askKeep', 'sm', '', 'style="flex:1 1 120px;width:auto"')}${w === 'fit' ? '' : btn(L('غيّر التمارين بس', 'غيّر التمارين فقط', 'Change the exercises only'), 'askFresh', 'soft sm', '', 'style="flex:1 1 120px;width:auto"')}${btn(L('برنامج جديد', 'برنامج جديد', 'New program'), 'readyOpen', 'soft sm', '', 'style="flex:1 1 120px;width:auto"')}</div></div>`; };
act('askKeep', () => { askLater(); save(); rerender(); });
act('askFresh', () => confirmSheet(L('نغيّر التمارين؟', 'هل نغيّر التمارين؟', 'Change the exercises?'), L('نفس الأيام والمجموعات والعدّات، بتمارين تانية لنفس الأجزاء. سجل التمارين القديمة وأوزانها محفوظ.', 'الأيام والمجموعات والتكرارات نفسها، بتمارين أخرى للأجزاء نفسها. يبقى سجل التمارين القديمة وأوزانها محفوظًا.', 'The same days, sets and reps, with other exercises for the same parts. The history of the old ones is kept.'), L('غيّرها', 'غيّرها', 'Change them'), L('لأ', 'لا', 'No'), () => { if (!hasWorkout()) return plansGate(); if (liveBusy()) return; const c = freshExercises(); save(); toast(LF('اتغيّر {0} تمرين', 'تغيّر {0} تمرينًا', '{0} exercises changed', [c])); rerender(); }));
function specialCard(a, ic, t, s) {
  const locked = !hasWorkout();
  return `<button type="button" class="card tight" data-a="${a}" style="text-align:start;cursor:pointer;color:var(--text)"><div class="row" style="gap:12px"><span style="width:48px;height:48px;border-radius:var(--r-sm);background:var(--s2);display:flex;align-items:center;justify-content:center;color:${locked ? 'var(--muted)' : 'var(--text)'}">${icon(ic, 22)}</span><span class="col grow" style="gap:2px"><span style="font-size:15px;font-weight:600">${t}</span><span class="p sm">${s}</span></span>${locked ? locktag() : ''}</div></button>`;
}
function progList(short) {
  return `<div class="col" style="gap:12px">${kicker(L('برامج جاهزة مع باقة التمارين', 'برامج جاهزة مع باقة التمارين', 'Ready programs with the workout plan'), '02')}${specialCard('readyOpen', 'calendar', L('96 برنامج جاهز', '96 برنامجًا جاهزًا', '96 ready programs'), L('من 3 لـ 6 أيام، لكل مستوى، شباب وبنات، وإحنا نقولك الأنسب ليك', 'من 3 إلى 6 أيام، لكل مستوى، للشباب والبنات، ونخبرك بالأنسب لك', '3 to 6 days, every level, men and women, with the best one for you marked'))}
${specialCard('homeProg', 'home', L('تمارين البيت', 'تمارين المنزل', 'Home workouts'), L('من غير أجهزة، أو بالدمبل والأستك والعقلة اللي عندك', 'بدون أجهزة، أو بما لديك من دمبلز وأحزمة وعارضة', 'With no equipment, or the dumbbells, bands and bar you have'))}
${specialCard('injuryMode', 'shield', L('وضع الإصابة', 'وضع الإصابة', 'Injury mode'), L('بيشيل التمارين اللي بتتعب المفصل', 'يستبدل التمارين التي تجهد المفصل', 'Swaps exercises that load the joint'))}</div>`;
}
const programs = () => progList(false) + specialCard('myGym', 'dumbbell', L('أجهزة جيمي', 'أجهزة ناديّ', 'My gym equipment'), L('التمارين بتتختار من الأجهزة اللي عندك بس', 'تُختار التمارين من الأجهزة المتوفرة فقط', 'Exercises picked only from what your gym has'));
const plansGate = () => { go('plans'); };
// ---------- the 96 ready programs: days, split, level and training type, look at the days, start ----------
const T3r = a => (a ? L(...a) : '');
const readyNote = () => D.ready && String((db.program || {}).tpl || '').startsWith('r_') ? `<div class="card tight"><p class="p sm"><b>${L('الزيادة: ', 'الزيادة: ', 'Progress: ')}</b>${T3r(D.ready.progress)}</p></div>` : '';
const SPLIT_T = { full: () => L('الجسم كله كل يوم تمرين', 'الجسم كله في كل يوم تمرين', 'The whole body every training day'), ppl: () => L('يوم دفع، يوم سحب، يوم رجل', 'يوم دفع، يوم سحب، يوم أرجل', 'A push day, a pull day, a leg day'), ulf: () => L('أيام فوق وأيام تحت ويوم للجسم كله', 'أيام علوية وسفلية ويوم للجسم كله', 'Upper and lower days, and one full-body day'), ulu: () => L('يومين فوق ويوم تحت', 'يومان للجزء العلوي ويوم للسفلي', 'Two upper days and one lower day'), ul: () => L('يومين فوق ويومين تحت', 'يومان علويان ويومان سفليان', 'Two upper and two lower days'), pplf: () => L('دفع وسحب ورجل، ويوم للجسم كله', 'دفع وسحب وأرجل، ويوم للجسم كله', 'Push, pull, legs and a full-body day'), pp2: () => L('دفع مع الرجل الأمامية، وسحب مع الخلفية، مرتين', 'دفع مع الفخذ الأمامي وسحب مع الخلفي، مرتين', 'Push with quads and pull with hamstrings, twice'), pplul: () => L('دفع وسحب ورجل، وبعدهم فوق وتحت', 'دفع وسحب وأرجل، ثم علوي وسفلي', 'Push, pull, legs, then upper and lower'), pplpp: () => L('دفع وسحب ورجل، وبعدهم دفع وسحب تاني', 'دفع وسحب وأرجل، ثم دفع وسحب مرة أخرى', 'Push, pull, legs, then push and pull again'), bro: () => L('كل يوم عضلة أساسية', 'كل يوم عضلة أساسية', 'One main muscle a day'), ppl2: () => L('دفع وسحب ورجل مرتين', 'دفع وسحب وأرجل مرتين', 'Push, pull, legs, twice'), ul3: () => L('فوق وتحت 3 مرات', 'علوي وسفلي 3 مرات', 'Upper and lower, three times'), arnold: () => L('صدر وضهر، كتف ودراع، رجل، مرتين', 'صدر وظهر، أكتاف وذراعان، أرجل، مرتين', 'Chest and back, shoulders and arms, legs, twice'), mix: () => L('دفع وسحب ورجل، وفوق وتحت، ويوم للجسم كله', 'دفع وسحب وأرجل، وعلوي وسفلي، ويوم للجسم كله', 'Push, pull, legs, upper, lower and full body'), glute: () => L('الأرداف والرجل الأول، والجزء اللي فوق متغطي', 'الأرداف والأرجل أولًا مع تغطية الجزء العلوي', 'Glutes and legs first, with the upper body covered') };
act('readyOpen', () => { if (!hasWorkout()) return plansGate(); V.rd = null; go('ready'); });
const rdNow = () => V.rd || (V.rd = { d: readyDays(db.profile.days), l: LEVELS.includes(db.profile.level) ? db.profile.level : 'mid', g: db.profile.gender === 'f' ? 'f' : 'm' });
const rdSeg = (f, items) => `<div class="seg">${items.map(([v, t]) => `<button type="button" class="${rdNow()[f] === v ? 'on' : ''}" aria-pressed="${rdNow()[f] === v}" data-a="rdSet" data-f="${f}" data-v="${v}">${t}</button>`).join('')}</div>`;
const bestTag = () => tag(L('الأنسب ليك', 'الأنسب لك', 'Best for you'), 'acc');
const noReady = () => `<p class="p">${L('البرامج مش متحمّلة دلوقتي. اقفل التطبيق وافتحه تاني.', 'البرامج غير محمّلة الآن. أغلق التطبيق وافتحه مرة أخرى.', 'The programs are not loaded. Close the app and open it again.')}</p>`;
route('ready', {
  full: true, render: () => {
    if (!hasWorkout()) { setTimeout(() => go('plans', true)); return ''; } const c = rdNow(), list = readyList(c.d, c.l, c.g);
    return `${topbar(L('البرامج الجاهزة', 'البرامج الجاهزة', 'Ready programs'))}${kicker(L('كام يوم في الأسبوع؟', 'كم يومًا في الأسبوع؟', 'Days a week'), '01')}<div class="row" style="gap:8px">${READY_DAYS.map(d => `<button type="button" class="chip ${c.d === d ? 'on' : ''}" aria-pressed="${c.d === d}" data-a="rdSet" data-f="d" data-v="${d}" style="flex:1;justify-content:center;height:48px;font-family:var(--font-num);font-size:18px">${d}</button>`).join('')}</div>
${kicker(L('مستواك', 'مستواك', 'Your level'), '02')}${rdSeg('l', levelNames())}${rdSeg('g', [['m', L('تمرين شباب', 'تمرين الشباب', 'Men')], ['f', L('تمرين بنات', 'تمرين البنات', 'Women')]])}
${kicker(L('التقسيمة', 'التقسيم', 'Split'), '03')}${list.length ? `${btn(L('اختارلي انت', 'اختر لي', 'Pick for me'), 'rdPick', '', 'spark')}<div class="col" style="gap:8px">${list.map(P => `<button type="button" class="card tight" data-a="rdPick" data-v="${P.k}" style="text-align:start;cursor:pointer;color:var(--text)"><div class="row" style="gap:12px"><span class="col grow" style="gap:2px"><span class="row wrap" style="gap:8px"><b class="ltr">${esc(P.n)}</b>${P.best ? bestTag() : ''}</span><span class="p sm">${SPLIT_T[P.s]()}</span></span>${icon('fwd', 16)}</div></button>`).join('')}</div>` : noReady()}`;
  }
});
// one program: its days, why another one could suit better, start
route('ready/show', {
  full: true, render: () => {
    if (!hasWorkout()) { setTimeout(() => go('plans', true)); return ''; } const c = rdNow(), P = readyProg(V.rdKey) || readyList(c.d, c.l, c.g)[0]; if (!P) return topbar(L('البرامج الجاهزة', 'البرامج الجاهزة', 'Ready programs')) + noReady();
    const p = readyFrom(P.k), why = readyWhy(P), best = readyList(P.d, P.l, P.g)[0], sets = p.days.map(d => d.exercises.reduce((a, x) => a + x.sets.length, 0)), lv = (levelNames().find(x => x[0] === P.l) || [])[1];
    return `${topbar(L('البرنامج', 'البرنامج', 'Program'))}<div class="col" style="gap:6px"><div class="row wrap" style="gap:8px"><h1 class="ltr" style="font-size:22px">${esc(P.n)}</h1>${P.best && !why ? bestTag() : ''}</div><p class="p">${LF('{0} أيام · {1} · من {2} لـ {3} مجموعة في اليوم', '{0} أيام · {1} · من {2} إلى {3} مجموعة في اليوم', '{0} days · {1} · {2} to {3} sets a day', [P.d, lv, Math.min(...sets), Math.max(...sets)])}</p></div>
${why ? `<div class="card hl"><p class="p">${why === 'six' ? L('6 أيام كتير على حد لسه بادئ. 3 أو 4 أيام هيدّوك نفس النتيجة براحة أحسن.', '6 أيام كثيرة على المبتدئ. 3 أو 4 أيام تعطيك النتيجة نفسها براحة أفضل.', '6 days is a lot when you are new. 3 or 4 days give the same results with better rest.') : why === 'once' ? LF('التقسيمة دي بتمرّن عضلات مهمة مرة واحدة تقريبًا في الأسبوع. {0} بتوزّع التمرين أحسن.', 'هذا التقسيم يمرّن عضلات مهمة مرة واحدة تقريبًا في الأسبوع. {0} يوزّع التمرين أفضل.', 'This split trains some big muscles about once a week. {0} spreads the work better.', ['<bdi>' + esc(best.n) + '</bdi>']) : LF('التقسيمة دي معمولة لحد متمرن أكتر. {0} أسهل في الأول.', 'هذا التقسيم لمن تمرّن أكثر. {0} أسهل في البداية.', 'This split is made for more trained people. {0} is easier to start with.', ['<bdi>' + esc(best.n) + '</bdi>'])}</p>${btn(why === 'six' ? L('شوف برامج 4 أيام', 'اعرض برامج 4 أيام', 'See the 4-day programs') : L('شوف الأنسب ليا', 'اعرض الأنسب لي', 'Show the best one for me'), why === 'six' ? 'rdFour' : 'rdPick', 'soft sm')}</div>` : ''}
${p.days.map(d => `<div class="card flat"><h3 class="" style="margin:0;padding:14px 0 6px"><bdi>${esc(d.name)}</bdi></h3>${d.exercises.map(x => { const e = D.byId[x.id]; return `<button type="button" class="item" data-a="openEx" data-v="${x.id}"><span class="grow" style="font-weight:600">${esc(e ? exName(e) : x.name)}</span><span class="num ltr p sm">${x.sets.length} × ${esc(x.rep)}</span>${icon('fwd', 16)}</button>`; }).join('')}</div>`).join('')}
<p class="p sm">${L('كل يوم بيبدأ بتسخين قصير وبيخلص بإطالات، وتقدر تتخطاهم. وبعد ما تبدأ تقدر تعدّل أي يوم.', 'يبدأ كل يوم بإحماء قصير وينتهي بإطالات، ويمكنك تخطيهما. وبعد البدء يمكنك تعديل أي يوم.', 'Every day starts with a short warm-up and ends with stretches; you can skip them. You can edit any day after you start.')}${db.profile.injury || (db.profile.gear || []).length ? ' ' + L('وضع الإصابة وأجهزة جيمك بيتطبقوا على البرنامج لما تبدأه.', 'يُطبَّق وضع الإصابة وأجهزة ناديك على البرنامج عند بدئه.', 'Your injury mode and gym equipment are applied when you start it.') : ''}</p>${btn(why ? L('كمّل باختياري', 'تابع باختياري', 'Keep my choice') : L('ابدأ البرنامج ده', 'ابدأ هذا البرنامج', 'Start this program'), 'readyUse', '', 'check', `data-v="${P.k}"`)}`;
  }
});
act('rdPick', el => { const c = rdNow(), P = el.dataset.v ? readyProg(el.dataset.v) : readyList(c.d, c.l, c.g)[0]; if (!P) return; V.rdKey = P.k; if (location.hash === '#/ready/show') { rerender(); window.scrollTo(0, 0); } else go('ready/show'); });
act('rdFour', () => { rdNow().d = 4; A.back(); });
act('rdSet', el => { const c = rdNow(), f = el.dataset.f; c[f] = f === 'd' ? Number(el.dataset.v) : el.dataset.v; rerender(); });
const liveBusy = () => { if (!db.live) return false; toast(L('خلّص التمرين الشغال الأول', 'أنهِ التمرين الجاري أولًا', 'Finish the running workout first')); return true; };
act('readyUse', el => {
  if (!hasWorkout()) return plansGate(); if (liveBusy()) return; const key = el.dataset.v, P = readyProg(key); if (!P) return;
  const run = () => { if (!useReady(key)) return; db.profile.days = P.d; db.profile.level = P.l; save(); toast(L('الروتين اتغيّر', 'تم تغيير الروتين', 'Routine changed')); go('train'); };
  confirmSheet(L('تبدأ البرنامج ده؟', 'هل تبدأ هذا البرنامج؟', 'Start this program?'), L('هيتبدّل روتينك الحالي، وعدد أيامك ومستواك هيتغيّروا معاه، وسعراتك بتتحسب على عدد الأيام. سجل تمارينك وأوزانك وأرقامك القياسية زي ما هي.', 'سيُستبدل روتينك الحالي، ويتغيّر معه عدد أيامك ومستواك، وتُحسب سعراتك على عدد الأيام. يبقى سجل تمارينك وأوزانك وأرقامك القياسية كما هو.', 'It replaces your current routine and sets your days and level, and your calories follow the number of days. Your workout history, weights and records stay.'), L('ابدأ', 'ابدأ', 'Start'), L('لأ', 'لا', 'No'), run);
});
act('injuryMode', () => { if (!hasWorkout()) return plansGate(); injSheet(); });
act('myGym', () => {
  if (!hasWorkout()) return plansGate();
  const g = db.profile.gear || [];
  sheet(`<h2>${L('أجهزة جيمي', 'أجهزة ناديّ', 'My gym equipment')}</h2><p class="p">${L('علّم على اللي موجود في جيمك. أي تمرين محتاج حاجة مش عندك هيتبدّل بأقرب تمرين تقدر تعمله. تمارين وزن الجسم دايمًا متاحة، ولو ما علّمتش على حاجة يبقى كله متاح.', 'حدد المتوفر في ناديك. أي تمرين يحتاج شيئًا غير متوفر سيُستبدل بأقرب تمرين يمكنك أداؤه. تمارين وزن الجسم متاحة دائمًا، وإن لم تحدد شيئًا فالكل متاح.', 'Tick what your gym has. Any exercise that needs something missing is swapped for the closest one you can do. Bodyweight moves always count; tick nothing and everything counts.')}</p>
${GYM.map(([k, t, items]) => `<div class="col" style="gap:8px">${kicker(L(...t))}<div class="row wrap" style="gap:8px">${items.map(it => `<button type="button" class="chip ${g.includes(it[0]) ? 'on' : ''}" data-a="gearTog" data-v="${it[0]}" aria-pressed="${g.includes(it[0])}">${L(it[1], it[2], it[3])}</button>`).join('')}</div></div>`).join('')}
<div class="row" style="gap:8px">${btn(L('تمام', 'تم', 'Done'), 'gearDone', '', 'check', 'style="flex:2;width:auto"')}${btn(L('علّم الكل', 'حدد الكل', 'Tick all'), 'gearAll', 'ghost', '', 'style="flex:1;width:auto"')}</div>`);
});
act('gearAll', () => { db.profile.gear = gearItems().map(x => x[0]); save(); closeSheet(); A.myGym(); });
act('gearTog', el => { const g = db.profile.gear = (db.profile.gear || []).filter(x => !['machine', 'cable'].includes(x)); const k = el.dataset.v; const i = g.indexOf(k); if (i < 0) g.push(k); else g.splice(i, 1); save(); el.classList.toggle('on'); el.setAttribute('aria-pressed', el.classList.contains('on')); });
act('gearDone', () => { closeSheet(); if (db.program) applyInjury(db.program, db.profile.injury, db.profile.gear), save(); rerender(); });
// split helper: pick days a week + a split -> named days with their muscles, then add exercises per muscle in the builder
function splitSheet() {
  const n = Math.min(6, Math.max(3, Number(V.spDays || n2(db.profile.days) || 3))); const gd = db.profile.gender; const keys = splitsFor(n, gd); const sel = keys.includes(V.spKey) ? V.spKey : keys[0];
  const dayChips = [3, 4, 5, 6].map(d => `<button type="button" class="chip ${d === n ? 'on' : ''}" data-a="spDays" data-v="${d}" aria-pressed="${d === n}">${d}</button>`).join('');
  const opt = k => { const X = SPLITS[k]; const prev = splitProgram(k, n, '', gd).days.map(d => d.name).join(' · ');
    return `<button type="button" class="opt ${k === sel ? 'on' : ''}" data-a="spKey" data-v="${k}" aria-pressed="${k === sel}"><span class="radio"></span><span class="col grow" style="gap:2px"><span style="font-weight:600">${Array.isArray(X.name) ? T3(X.name) : X.name}</span><span class="p sm">${k === 'custom' ? T3(X.sub) : esc(prev)}</span></span></button>`; };
  return `<h2>${L('ابني روتينك', 'ابنِ روتينك', 'Build your routine')}</h2><p class="p sm">${L('اختار كام يوم والتقسيمة، وإحنا نعملك الأيام بأساميها وعضلاتها. بعدها تضيف التمارين اللي تحبها.', 'اختر عدد الأيام والتقسيم، ونجهّز لك الأيام بأسمائها وعضلاتها. ثم تضيف التمارين التي تحبها.', 'Pick your days and a split. We set up the days and their muscles, then you add the exercises you like.')}</p>
<span class="p sm" style="font-weight:600">${L('كام يوم في الأسبوع؟', 'كم يومًا في الأسبوع؟', 'Days a week')}</span><div class="row wrap" style="gap:8px">${dayChips}</div>
<span class="p sm" style="font-weight:600">${L('التقسيمة', 'التقسيم', 'Split')}</span><div class="col" style="gap:8px">${keys.map(opt).join('')}</div>
${btn(L('اعمل الأيام', 'أنشئ الأيام', 'Create the days'), 'spMake', '', 'check', `data-v="${sel}"`)}`;
}
const n2 = x => Number(x) || 0;
const openSplit = () => { V.spDays = V.spDays || Math.min(6, Math.max(3, n2(db.profile.days) || 3)); const s = document.querySelector('.sheet'); if (s && s.querySelector('[data-a="spMake"]')) { s.innerHTML = '<span class="grab"></span>' + splitSheet(); return; } sheet(splitSheet()); };
act('newRoutine', () => { V.spKey = null; V.spDays = null; openSplit(); });
act('spDays', el => { V.spDays = Number(el.dataset.v); openSplit(); });
act('spKey', el => { V.spKey = el.dataset.v; openSplit(); });
act('spMake', el => {
  const mk = () => { const n = V.spDays || 3; setProgram(splitProgram(el.dataset.v, n, 'My Routine', db.profile.gender)); save(); V.bDay = 0; closeSheet(); go('builder'); };
  if (db.program) confirmSheet(L('روتين جديد؟', 'روتين جديد؟', 'New routine?'), L('الروتين الحالي هيتبدّل. أوزانك المسجلة مش هتتمسح.', 'سيُستبدل الروتين الحالي. لن تُحذف أوزانك.', 'This replaces your current routine. Your logged weights stay.'), L('ابدأ', 'ابدأ', 'Start'), L('لأ', 'لا', 'No'), mk); else mk();
});
// ---------------- Library ----------------
function library(pick = false) {
  const q = (V.libQ || '').trim().toLowerCase(); const g = V.libG || ''; const eq = V.libE || '';
  const groups = [['', L('الكل', 'الكل', 'All')]].concat(D.groups.map(x => [x.key, groupName(x.key)]));
  const eqs = ['bar', 'db', 'machine', 'cable', 'bw', 'smith', 'band', 'kb', 'other'], parts = partsOf(g), pt = parts.some(x => x.key === V.libP) ? V.libP : '';
  const kind = V.libS || ''; let items = (kind === 'mine' ? D.mine : D.mine.concat(D.ex)).filter(e => (kind !== 'fav' || isFav(e.id)) && (!g || e.g === g) && (!pt || e.sub === pt) && (!eq || e.eq === eq) && finds(q, [e.n.eg, e.n.ar, e.n.en]));
  const rows = items.slice(0, 80).map(e => `<button type="button" class="item" data-a="${pick ? 'pickEx' : 'openEx'}" data-v="${e.id}">${mediaHTML(e.id, exName(e), true).replace('class="media sm"', 'class="media sm" style="width:112px"')}<span class="col grow" style="gap:4px"><span style="font-size:15px;font-weight:600">${esc(exName(e))}</span><span class="p sm">${esc(partTag(e) || groupName(e.g))} · ${esc(eqName(e.eq))}${e.own ? ' · ' + L('تمرينك', 'تمرينك', 'Yours') : ''}</span>${injTag(e)}</span>${isFav(e.id) ? `<span style="color:var(--accT)" role="img" aria-label="${L('مفضّل', 'مفضّل', 'Favourite')}">${icon('star', 16)}</span>` : ''}${pick ? icon('plus', 18) : icon('fwd', 18)}</button>`).join('');
  return `${pick ? '' : `<div class="row"><div class="col grow" style="gap:2px"><h2>${L('المكتبة', 'المكتبة', 'Library')}</h2><p class="p sm">${L('كل تمرين بفيديو أو صورة وشرح بلهجتك', 'كل تمرين بفيديو أو صورة وشرح بلغتك', 'Every exercise with a video or picture and a clear guide')}</p></div>${tag(L('ببلاش', 'مجاني', 'Free'), 'acc')}</div>`}
<label class="row" style="height:48px;border-radius:var(--r-btn);background:var(--s1);border:1px solid var(--line);padding:0 16px;color:var(--muted)">${icon('search', 18)}<input id="exq" type="search" data-i="libQ" value="${esc(V.libQ || '')}" placeholder="${L('دوّر في 322 تمرين', 'ابحث في 322 تمرينًا', 'Search 322 exercises')}" aria-label="${L('دوّر', 'بحث', 'Search')}" style="flex:1;background:none;border:none;color:var(--text);height:100%;outline:none"></label>
<div class="chips">${[['fav', 'star', L('المفضّلة', 'المفضّلة', 'Favourites')], ['mine', 'user', L('تمارينك', 'تمارينك', 'Yours')]].map(([k, ic, t]) => `<button type="button" class="chip ${kind === k ? 'on' : ''}" data-a="libS" data-v="${k}" aria-pressed="${kind === k}">${icon(ic, 15)}${t}</button>`).join('')}<button type="button" class="chip" data-a="myExNew">${icon('plus', 15)}${L('تمرين من عندك', 'تمرين من عندك', 'Add your own')}</button></div>
<div class="chips">${groups.map(([k, t]) => `<button type="button" class="chip ${g === k ? 'on' : ''}" data-a="libG" data-v="${k}" aria-pressed="${g === k}">${esc(t)}</button>`).join('')}</div>
${parts.length > 1 ? `<div class="chips" role="group" aria-label="${L('جزء العضلة', 'جزء العضلة', 'Part of the muscle')}">${[['', L('كل الأجزاء', 'كل الأجزاء', 'All parts')]].concat(parts.map(x => [x.key, partName(x.key)])).map(([k, t]) => `<button type="button" class="chip ${pt === k ? 'on' : ''}" data-a="libP" data-v="${k}" aria-pressed="${pt === k}">${esc(t)}</button>`).join('')}</div>
` : ''}<div class="chips">${eqs.map(k => `<button type="button" class="chip ${eq === k ? 'on' : ''}" data-a="libE" data-v="${k}" aria-pressed="${eq === k}">${esc(eqName(k))}</button>`).join('')}</div>
${!pick && !g && !q && !eq && !kind ? muscleGrid() : ''}${!pick && g ? hero(g, `<span class="k">${L('العضلة', 'العضلة', 'Muscle')}</span><h2>${esc(pt ? partName(pt) : groupName(g))}</h2><span class="p sm">${LF("{0} تمرين", "{0} تمرينًا", "{0} exercises", [items.length])}</span>`, { h: 140 }) : ''}
<p class="p sm tx" style="font-weight:600">${g ? esc(groupName(g)) + ' · ' : ''}${pt ? esc(partName(pt)) + ' · ' : ''}${LF("{0} تمرين", "{0} تمرينًا", "{0} exercises", [items.length])}</p><div class="col" style="gap:0">${rows || `<p class="p" style="padding:12px 0">${kind === 'fav' ? L('مفيش تمارين مفضّلة هنا. افتح أي تمرين ودوس على النجمة.', 'لا توجد تمارين مفضّلة هنا. افتح أي تمرين واضغط النجمة.', 'No favourites here. Open an exercise and tap the star.') : kind === 'mine' ? L('لسه ما ضفتش تمارين من عندك.', 'لم تضف تمارين من عندك بعد.', 'You have not added your own exercises yet.') : L('ملقيناش التمرين ده. جرّب اسم تاني، أو ضيفه من عندك.', 'لم نجد هذا التمرين. جرّب اسمًا آخر، أو أضفه بنفسك.', 'We could not find it. Try another name, or add your own.')}</p>`}</div>`;
}
// browse by muscle: one picture card per group
function muscleGrid() {
  const cnt = {}; D.ex.forEach(e => { cnt[e.g] = (cnt[e.g] || 0) + 1; });
  return `<p class="p sm tx" style="font-weight:600">${L('اختار العضلة', 'اختر العضلة', 'Pick a muscle')}</p><div class="mgrid">${D.groups.map(x => `<button type="button" class="hero" data-a="libG" data-v="${x.key}" style="--hh:112px">${artImg(x.key, false, 112)}<span class="hero-txt"><b>${esc(groupName(x.key))}</b><span>${LF("{0} تمرين", "{0} تمرينًا", "{0} exercises", [cnt[x.key] || 0])}</span></span></button>`).join('')}</div>`;
}
let qT = null;
const pickBox = () => document.getElementById('pickLib');
const pickRefresh = (focus) => { const b = pickBox(); if (!b) return false; b.innerHTML = library(true); if (focus) { const q = b.querySelector('#exq'); if (q) { q.focus(); q.setSelectionRange(q.value.length, q.value.length); } } return true; };
act('libQ', el => { V.libQ = el.value; clearTimeout(qT); qT = setTimeout(() => { if (pickRefresh(true)) return; V.libFocus = true; rerender(); }, 250); });
const chipView = () => setTimeout(() => document.querySelectorAll('.chips .chip.on').forEach(c => { const r = c.parentElement; if (r.scrollWidth > r.clientWidth) c.scrollIntoView({ inline: 'center', block: 'nearest' }); }), 30); // the picked filter stays in sight
act('libP', el => { V.libP = el.dataset.v; chipView(); if (pickRefresh()) return; rerender(); });
act('libG', el => { V.libG = el.dataset.v; V.libP = ''; chipView(); if (pickRefresh()) return; rerender(); if (el.classList.contains('hero')) window.scrollTo(0, 0); });
act('libE', el => { V.libE = V.libE === el.dataset.v ? '' : el.dataset.v; if (pickRefresh()) return; rerender(); });
act('libS', el => { V.libS = V.libS === el.dataset.v ? '' : el.dataset.v; if (pickRefresh()) return; rerender(); });
act('favTog', el => { const on = favTog(el.dataset.v); toast(on ? L('اتضاف للمفضّلة', 'أُضيف إلى المفضّلة', 'Added to favourites') : L('اتشال من المفضّلة', 'أُزيل من المفضّلة', 'Removed from favourites'), 1500); rerender(); });
// the user's own exercise: name, muscle, equipment. From the "add" sheet of the builder it is added to the day as well.
function myExSheet(e) {
  const picking = !!pickBox(); let g = e ? e.g : V.libG || '', eq = e ? e.eq : '';
  const chips = (a, list, on) => `<div class="row wrap" style="gap:8px" role="group">${list.map(([k, t]) => `<button type="button" class="chip ${k === on ? 'on' : ''}" aria-pressed="${k === on}" data-${a}="${k}">${esc(t)}</button>`).join('')}</div>`;
  const s = sheet(`<h2>${e ? L('عدّل تمرينك', 'عدّل تمرينك', 'Edit your exercise') : L('تمرين من عندك', 'تمرين من عندك', 'Your own exercise')}</h2><label class="field">${L('اسم التمرين', 'اسم التمرين', 'Exercise name')}<input class="input" id="meN" maxlength="40" value="${esc(e ? exName(e) : V.libQ || '')}"></label><span class="p sm">${L('العضلة', 'العضلة', 'Muscle')}</span>${chips('mg', D.groups.map(x => [x.key, groupName(x.key)]), g)}<span class="p sm">${L('الأداة', 'الأداة', 'Equipment')}</span>${chips('me', Object.keys(EQ_NAMES).map(k => [k, eqName(k)]), eq)}<p class="p xs">${L('بيتحفظ عندك بس، ومن غير فيديو. البرنامج الأوتوماتيك مش بيختاره.', 'يُحفظ لديك فقط وبدون فيديو. لا يختاره البرنامج التلقائي.', 'Saved only for you, with no video. The auto program never picks it.')}</p>${btn(L('احفظ', 'احفظ', 'Save'), '', '', 'check', 'id="meOk"')}`);
  const wire = (a, set) => s.querySelectorAll(`[data-${a}]`).forEach(b => { b.onclick = () => { set(b.getAttribute('data-' + a)); s.querySelectorAll(`[data-${a}]`).forEach(z => { z.classList.toggle('on', z === b); z.setAttribute('aria-pressed', z === b); }); }; });
  wire('mg', v => { g = v; }); wire('me', v => { eq = v; });
  s.querySelector('#meOk').onclick = () => { if (!g || !eq) return toast(L('اختار العضلة والأداة', 'اختر العضلة والأداة', 'Pick the muscle and equipment'));
    const x = saveMyEx({ id: e && e.id, n: s.querySelector('#meN').value, g, eq }); if (x === 'name') return toast(L('اكتب اسم التمرين', 'اكتب اسم التمرين', 'Enter the exercise name')); if (x === 'dup') return toast(L('التمرين ده موجود بالاسم ده', 'يوجد تمرين بهذا الاسم', 'An exercise with this name already exists'));
    if (picking) { curDay().exercises.push(newEx(x.id)); save(); } closeSheet(); V.libQ = ''; toast(picking ? addedMsg(x.id) : L('اتحفظ', 'تم الحفظ', 'Saved')); if (!e && !picking) go('ex/' + x.id); else rerender(); };
}
act('myExNew', () => myExSheet(null));
act('myExEdit', el => { const e = D.byId[el.dataset.v]; if (e && e.own) myExSheet(e); });
act('myExDel', el => { const id = el.dataset.v; confirmSheet(L('تمسح التمرين ده؟', 'حذف هذا التمرين؟', 'Delete this exercise?'), L('أوزانك المسجلة فيه هتفضل، وهيفضل في روتينك لحد ما تشيله.', 'تبقى أوزانك المسجلة فيه، ويبقى في روتينك حتى تزيله.', 'Your logged weights stay, and it stays in your routine until you remove it.'), L('امسح', 'احذف', 'Delete'), L('لأ', 'لا', 'No'), () => { delMyEx(id); go('train', true); }, true); });
act('openEx', el => { if (el.dataset.v) go('ex/' + el.dataset.v); });
// ---------------- My lifts ----------------
function lifts() {
  const names = loggedNames(); const past = pastDays().length ? btn(L('تمارينك اللي فاتت', 'تمارينك السابقة', 'Past workouts'), 'go', 'soft sm', 'calendar', 'data-v="history"') : '';
  if (!names.length) return past + `<div class="card"><h2>${L('لسه مفيش أوزان', 'لا توجد أوزان بعد', 'No lifts yet')}</h2><p class="p">${L('أول ما تسجّل تمرين، هتلاقي هنا رسم تقدّمك في كل تمرين.', 'عند تسجيل أول تمرين، ستجد هنا رسم تقدمك.', 'Log a workout and your progress chart for each lift shows here.')}</p></div>`;
  const list = `<div class="card flat">${names.slice(0, 30).map(nm => { const h = exHist(nm); const last = h[h.length - 1]; return `<button class="item" data-a="${hasWorkout() ? 'liftSel' : 'go'}" data-v="${hasWorkout() ? esc(nm) : 'plans'}"><span class="grow" style="font-weight:600">${esc(liftName(nm))}</span><span class="num" style="font-size:14px;color:var(--muted)">${last ? fmt(last.max ? topW(nm, last.max) : last.reps, 1) + ' ' + unitT(nm) : ''}</span></button>`; }).join('')}</div>`;
  if (!hasWorkout()) return `${past}${lockpanel(L('رسم التقدم مع باقة التمارين', 'رسم التقدم مع باقة التمارين', 'Progress charts come with the workout plan'), L('آخر أوزانك قدامك تحت، والرسم بيوريك تقدّمك في كل تمرين.', 'آخر أوزانك أمامك بالأسفل، والرسم يُظهر تقدمك في كل تمرين.', 'Your last weights are below. The chart shows how each lift moves.'), L('شوف الباقات', 'اطّلع على الباقات', 'See plans'))}${list}`;
  const sel = V.liftSel && names.includes(V.liftSel) ? V.liftSel : names[0];
  const H = exHist(sel); const e = exFind(sel);
  const best = Math.max(...H.map(h => histVal(sel, h))); const first = H[0] ? histVal(sel, H[0]) : 0;
  return `${past}<div class="card"><div class="row"><div class="col grow" style="gap:4px">${kicker(L('أوزانك', 'أوزانك', 'Your lifts'), '01')}<h2>${esc(liftName(sel))}</h2></div><button class="chip" data-a="liftPick">${L('غيّر التمرين', 'غيّر التمرين', 'Change')}</button></div>
<div class="row base" style="gap:8px">${num(fmt(best, 1), 30)}<span class="p sm">${repsOnly(sel) ? L('عدة، أحسن مجموعة', 'تكرارًا، أفضل مجموعة', 'reps, best set') : isPl(sel) ? L('بلاطة، أعلى عدد', 'بلاطة، أعلى عدد', 'plates, best') : isLb(sel) ? L('باوند أقصى تقديري', 'رطل أقصى تقديري', 'lb est. max') : L('كجم أقصى تقديري', 'كجم أقصى تقديري', 'kg est. max')}</span><span class="spacer"></span>${best > first ? tag('+' + fmt(best - first, 1) + ' ' + unitT(sel), '', 'up') : ''}</div>
${H.length > 1 ? linechart(H.slice(-12).map(h => histVal(sel, h)), { col: 'var(--c)', label: L('رسم التقدم', 'رسم التقدم', 'Progress chart') }) : `<p class="p sm">${L('الرسم بيظهر بعد جلستين.', 'يظهر الرسم بعد جلستين.', 'The chart shows after 2 sessions.')}</p>`}</div>
${list}`;
}
act('liftSel', el => { V.liftSel = el.dataset.v; rerender(); scrollTo(0, 0); });
act('liftPick', () => { const names = loggedNames(); sheet(`<h2>${L('اختار تمرين', 'اختر تمرينًا', 'Pick an exercise')}</h2><div class="card flat">${names.map(nm => `<button class="item" data-a="liftSel2" data-v="${esc(nm)}">${esc(liftName(nm))}</button>`).join('')}</div>`); });
act('liftSel2', el => { V.liftSel = el.dataset.v; closeSheet(); rerender(); });
// ---------------- Past workouts: open a day, correct or remove what was logged (P2-5) ----------------
const dayT = k => fmtDate(new Date(k + 'T12:00'), { weekday: 'long', day: 'numeric', month: 'short', year: k.slice(0, 4) === dateKey().slice(0, 4) ? undefined : 'numeric' });
const topbar = t => `<div class="topbar"><button class="ibtn clear" data-a="back" aria-label="${L('رجوع', 'رجوع', 'Back')}">${icon('back', 20)}</button><span class="t">${t}</span><span style="width:40px"></span></div>`;
const sets$ = c => LF('{0} مجموعة', '{0} مجموعة', '{0} sets', [c]);
route('history', {
  full: true, render: rest => {
    if (rest[0]) return pastDay(rest[0]);
    const all = pastDays(), max = V.hMore || 30;
    return topbar(L('تمارينك اللي فاتت', 'تمارينك السابقة', 'Past workouts')) + (all.length ? `<div class="card flat">${all.slice(0, max).map(k => { const w = (db.wlog || {})[k] || [], X = dayLifts(k), c = w.reduce((s, x) => s + n(x.sets), 0) || X.reduce((s, x) => s + n(x.row.sets), 0), vol = w.reduce((s, x) => s + n(x.vol), 0);
      return `<button class="item" data-a="go" data-v="history/${k}"><span class="col grow" style="gap:2px"><span style="font-weight:600">${dayT(k)}</span><span class="p sm">${w.length ? w.map(x => esc(x.day)).join(' · ') : LF('{0} تمرين', '{0} تمرينًا', '{0} exercises', [X.length])}</span></span><span class="p sm">${sets$(c)}${vol ? ' · ' + fmt(vol) + ' ' + kgT() : ''}</span>${icon('fwd', 16)}</button>`; }).join('')}</div>${all.length > max ? btn(LF('شوف كمان ({0})', 'عرض المزيد ({0})', 'Show more ({0})', [all.length - max]), 'hMore', 'soft sm', 'down') : ''}` : `<p class="p">${L('لسه مفيش تمارين متسجلة.', 'لا توجد تمارين مسجلة بعد.', 'No workouts logged yet.')}</p>`);
  }
});
act('hMore', () => { V.hMore = (V.hMore || 30) + 30; rerender(); });
function pastDay(k) {
  const ok = pastDays().includes(k), X = ok ? dayLifts(k) : [], w = ok ? (db.wlog || {})[k] || [] : []; if (!X.length && !w.length) return topbar(L('التمرين', 'التمرين', 'Workout')) + `<p class="p">${L('مفيش حاجة متسجلة في اليوم ده.', 'لا يوجد شيء مسجل في هذا اليوم.', 'Nothing is logged on this day.')}</p>`;
  return `${topbar(dayT(k))}${w.length ? `<div class="card flat">${w.map(x => `<div class="item" style="cursor:default"><span class="grow" style="font-weight:600">${esc(x.day)}</span><span class="p sm">${LF('{0} دقيقة', '{0} دقيقة', '{0} min', [n(x.min)])} · ${sets$(n(x.sets))}${x.vol ? ' · ' + fmt(x.vol) + ' ' + kgT() : ''}</span></div>`).join('')}</div>` : ''}
${X.map(({ name, row, sets }) => `<button type="button" class="card tight" data-a="pastEdit" data-k="${k}" data-v="${esc(name)}" style="text-align:start;cursor:pointer;color:var(--text)"><div class="row"><span class="grow" style="font-weight:600">${esc(liftName(name))}</span><span style="color:var(--muted)">${icon('edit', 16)}</span></div>${sets ? `<div class="row wrap" style="gap:8px">${sets.map(s => `<span class="tag ltr">${n(s.w) > 0 ? esc(topW(name, s.w)) + (isLb(name) ? ' lb' : '') + ' × ' : ''}${esc(s.r || '0')}${s.drop ? ' D' : ''}</span>`).join('')}</div>` : `<span class="p sm">${sets$(n(row.sets))}${row.max ? ' · ' + LF('أعلى وزن {0}', 'أعلى وزن {0}', 'top weight {0}', [fmt(topW(name, row.max), 1)]) : ''}</span>`}</button>`).join('')}
<p class="p xs">${LF('المجموعات بالتفصيل محفوظة لآخر {0} مرات من كل تمرين.', 'تفاصيل المجموعات محفوظة لآخر {0} مرات من كل تمرين.', 'Set details are kept for the last {0} times of each exercise.', [SETS_KEEP])}</p>${btn(L('امسح تمرين اليوم ده كله', 'احذف تمرين هذا اليوم كاملًا', 'Delete this whole workout'), 'pastDel', 'ghost sm', 'trash', `data-k="${k}"`)}`;
}
const busyDay = k => { if (!(db.live && k === dateKey())) return false; toast(L('خلّص التمرين الشغال الأول', 'أنهِ التمرين الجاري أولًا', 'Finish the running workout first')); return true; };
act('pastDel', el => { const k = el.dataset.k; if (busyDay(k)) return; confirmSheet(L('تمسح تمرين اليوم ده؟', 'حذف تمرين هذا اليوم؟', 'Delete this workout?'), L('هيتشال من أوزانك والرسم والسجل، ومش هيرجع.', 'سيُزال من أوزانك والرسم والسجل ولا يمكن استرجاعه.', 'It leaves your lifts, charts and history, and cannot be brought back.'), L('امسح', 'احذف', 'Delete'), L('لأ', 'لا', 'No'), () => { delPastDay(k); go('history', true); }, true); });
act('pastEdit', el => {
  const k = el.dataset.k, name = el.dataset.v, x = dayLifts(k).find(z => z.name === name); if (!x || busyDay(k)) return; const pl = isPl(name), u = pl ? 'pl' : unitOf(name) === 'lb' ? 'lb' : '';
  let rows = x.sets ? x.sets.map(s => { const w = fromKg(s.w, u); return { ...s, w, was: w, kg: s.w }; }) : []; // kg = what is saved, kept as it is when the weight is not touched
  const s = sheet(`<h2>${esc(liftName(name))}</h2><p class="p sm">${dayT(k)}</p>${x.sets ? '<div class="col" id="peR" style="gap:8px"></div>' : `<p class="p">${L('المجموعات القديمة دي مش محفوظة بالتفصيل، فتقدر تمسح التمرين من اليوم بس.', 'تفاصيل هذه المجموعات القديمة غير محفوظة، لذا يمكنك فقط حذف التمرين من هذا اليوم.', 'These older sets are not kept in detail, so you can only remove the exercise from this day.')}</p>`}${x.sets ? btn(L('ضيف مجموعة', 'أضف مجموعة', 'Add set'), '', 'soft sm', 'plus', 'id="peA"') + btn(L('احفظ', 'احفظ', 'Save'), '', '', 'check', 'id="peOk"') : ''}${btn(L('امسح التمرين من اليوم ده', 'احذف التمرين من هذا اليوم', 'Remove from this day'), '', 'ghost sm', 'trash', 'id="peD"')}`);
  const box = s.querySelector('#peR'); const read = () => box && box.querySelectorAll('[data-r]').forEach((r, i) => { const q = r.querySelectorAll('input'); rows[i].w = q[0].value; rows[i].r = q[1].value; });
  const draw = () => { if (!box) return; box.innerHTML = rows.map((z, i) => `<div class="row" data-r style="gap:8px"><span class="num" style="width:20px">${z.drop ? 'D' : i + 1}</span><input class="input grow" type="number" inputmode="decimal" min="0" value="${esc(z.w)}" aria-label="${pl ? L('عدد البلاطات مجموعة ', 'عدد البلاطات، المجموعة ', 'Plates, set ') : L('الوزن مجموعة ', 'الوزن، المجموعة ', 'Weight, set ')}${i + 1}" placeholder="${pl ? plT() : uT(u)}" style="min-width:0"><span class="p">×</span><input class="input grow" type="number" inputmode="numeric" min="0" value="${esc(z.r)}" aria-label="${L('العدات مجموعة ', 'التكرارات، المجموعة ', 'Reps, set ')}${i + 1}" placeholder="${L('عدة', 'تكرارًا', 'reps')}" style="min-width:0">${ibtn('trash', L('امسح المجموعة', 'احذف المجموعة', 'Delete set'), '', '', 'sm clear')}</div>`).join(''); box.querySelectorAll('[data-r] .ibtn').forEach((b, i) => { b.onclick = () => { read(); rows.splice(i, 1); draw(); }; }); };
  draw(); const end = t => { closeSheet(); toast(t); if (pastDays().includes(k)) rerender(); else go('history', true); };
  if (box) { s.querySelector('#peA').onclick = () => { read(); if (rows.length < 20) rows.push({ w: (rows[rows.length - 1] || {}).w || '', r: '' }); draw(); };
    s.querySelector('#peOk').onclick = () => { read(); if (rows.some(z => n(z.w) < 0 || n(toKg(z.w, u)) > 1000 || n(z.r) < 1 || n(z.r) > 500 || n(z.r) % 1)) return toast(L('كل مجموعة محتاجة عدّات صح', 'كل مجموعة تحتاج تكرارات صحيحة', 'Every set needs valid reps')); if (!rows.length) return toast(L('لو عايز تشيله خالص، دوس امسح', 'لإزالته تمامًا اضغط حذف', 'To remove it, tap remove')); setPast(name, k, rows.map(z => ({ w: z.was != null && String(z.w) === z.was ? z.kg : toKg(z.w, u), r: z.r, drop: z.drop }))); end(L('اتعدّل', 'تم التعديل', 'Changed')); }; }
  s.querySelector('#peD').onclick = () => { setPast(name, k, []); end(L('اتمسح', 'تم الحذف', 'Deleted')); };
});
// ---------------- Exercise detail ----------------
route('ex', {
  full: true, render: (rest) => {
    const e = D.byId[rest[0]]; if (!e) return `<p class="p">—</p>`;
    const favB = ibtn('star', isFav(e.id) ? L('شيل من المفضّلة', 'أزل من المفضّلة', 'Remove from favourites') : L('ضيف للمفضّلة', 'أضف إلى المفضّلة', 'Add to favourites'), 'favTog', `data-v="${e.id}" aria-pressed="${isFav(e.id)}"${isFav(e.id) ? ' style="color:var(--accT)"' : ''}`);
    if (e.own) return `<div class="topbar"><button class="ibtn clear" data-a="back" aria-label="${L('رجوع', 'رجوع', 'Back')}">${icon('back', 20)}</button><span class="t">${L('تمرينك', 'تمرينك', 'Your exercise')}</span>${favB}</div>
<div class="col" style="gap:8px"><h1 class="sm">${esc(exName(e))}</h1><div class="row wrap" style="gap:8px">${tag(esc(groupName(e.g)))}${tag(esc(eqName(e.eq)))}${injTag(e)}</div></div>
<p class="p">${L('ده تمرين ضفته بنفسك، فمالوش فيديو ولا شرح.', 'هذا تمرين أضفته بنفسك، لذا لا يوجد له فيديو أو شرح.', 'You added this exercise yourself, so it has no video or guide.')}</p>
${btn(L('ضيفه لروتيني', 'أضفه إلى روتيني', 'Add to my routine'), 'addToRoutine', '', 'plus', `data-v="${e.id}"`)}${btn(L('عدّل', 'عدّل', 'Edit'), 'myExEdit', 'soft sm', 'edit', `data-v="${e.id}"`)}${btn(L('امسح التمرين', 'احذف التمرين', 'Delete exercise'), 'myExDel', 'ghost sm', 'trash', `data-v="${e.id}"`)}`;
    const d = (D.desc[lang()] || {})[e.id];
    if (!d) { loadDesc().then(() => rerender()); return `<div class="skel" style="height:220px"></div><div class="skel" style="height:300px"></div>`; }
    const li = (items, ok) => `<div class="col" style="gap:8px">${items.map(x => `<div class="row top" style="gap:8px"><span style="color:${ok ? 'var(--acc)' : 'var(--err)'}">${icon(ok ? 'check' : 'x', 16, 2.4)}</span><span style="font-size:14px;line-height:1.55">${esc(x)}</span></div>`).join('')}</div>`;
    const sec = (t, b) => `<div class="col" style="gap:8px"><h2 style="font-size:16px">${t}</h2>${b}</div>`;
    const alts = swapsOf(e).slice(0, 3);
    const legend = `<div class="row" style="justify-content:center;gap:8px"><span style="width:10px;height:10px;border-radius:3px;background:var(--acc)"></span><span class="p sm">${L('أساسي', 'أساسية', 'Primary')}</span><span style="width:10px;height:10px;border-radius:3px;background:var(--acc);opacity:.42;margin-inline-start:12px"></span><span class="p sm">${L('مساعد', 'مساعدة', 'Secondary')}</span></div>`;
    const showMap = e.mp.length || e.ms.length;
    return `<div class="topbar"><button class="ibtn clear" data-a="back" aria-label="${L('رجوع', 'رجوع', 'Back')}">${icon('back', 20)}</button><span class="t">${L('شرح التمرين', 'شرح التمرين', 'Exercise')}</span><span class="row" style="gap:8px">${favB}${ibtn('share', L('شارك', 'مشاركة', 'Share'), 'shareEx', `data-v="${e.id}"`)}</span></div>
${mediaHTML(e.id, exName(e))}
<div class="col" style="gap:8px"><h1 class="sm">${esc(exName(e))}</h1><div class="row wrap" style="gap:8px">${tag(esc(groupName(e.g)))}${partTag(e) ? tag(esc(partTag(e))) : ''}${tag(esc(eqName(e.eq)))}${tag(e.cmp ? L('مركّب', 'مركّب', 'Compound') : L('عزل', 'عزل', 'Isolation'))}${injTag(e)}</div></div>
${showMap ? `<div class="card" style="gap:8px;align-items:center">${bodymap(e.mp, e.ms, 300, [L('أمام', 'أمام', 'Front'), L('خلف', 'خلف', 'Back')], L('خريطة العضلات', 'خريطة العضلات', 'Muscle map'))}${legend}</div>` : ''}
${sec(L('الأدوات', 'الأدوات', 'Equipment'), `<p class="p tx">${esc(d.equip)}</p>`)}${sec(L('وضع البداية', 'وضع البداية', 'Setup'), `<p class="p tx">${esc(d.setup)}</p>`)}${sec(L('الحركة', 'الحركة', 'Movement'), `<p class="p tx">${esc(d.move)}</p>`)}
${sec(L('اعمل كده', 'افعل ذلك', 'Do'), li(d.cues || [], true))}${sec(L('ابعد عن', 'تجنّب', 'Avoid'), li(d.avoid || [], false))}
${alts.length ? `<div class="col" style="gap:8px"><h2 style="font-size:16px">${L('بدايل لنفس الجزء', 'بدائل لنفس الجزء', 'Alternatives, same part')}</h2><div class="row top" style="gap:12px">${alts.map(a => `<button type="button" class="col grow" data-a="openEx" data-v="${a.id}" style="gap:8px;background:none;border:none;color:var(--text);padding:0;text-align:start;cursor:pointer">${mediaHTML(a.id, exName(a), true).replace('class="media sm"', 'class="media sm" style="width:100%"')}<span style="font-size:12px;font-weight:600;line-height:1.4">${esc(exName(a))}</span></button>`).join('')}</div></div>` : ''}
${btn(L('ضيفه لروتيني', 'أضفه إلى روتيني', 'Add to my routine'), 'addToRoutine', '', 'plus', `data-v="${e.id}"`)}`;
  }
});
act('shareEx', el => { const e = D.byId[el.dataset.v]; const t = exName(e) + ' · HMFit'; shareText({ title: t, text: t, url: 'https://hm-fit.com/' }); });
act('addToRoutine', el => {
  const id = el.dataset.v;
  if (!db.program) { db.program = emptyProgram('My Routine', Math.min(6, Math.max(1, n(db.profile.days) || 3))); }
  sheet(`<h2>${L('ضيفه لأنهي يوم؟', 'أضفه إلى أي يوم؟', 'Add to which day?')}</h2><div class="card flat">${db.program.days.map((d, i) => `<button class="item" data-a="addToDay" data-v="${i}" data-x="${id}"><span class="grow" style="font-weight:600">${esc(d.name)}</span><span class="p sm">${d.exercises.length}</span></button>`).join('')}</div>`);
});
act('addToDay', el => { const d = db.program.days[Number(el.dataset.v)]; d.exercises.push(newEx(el.dataset.x)); save(); closeSheet(); toast(addedMsg(el.dataset.x), 3000); });
// ---------------- Builder ----------------
route('builder', {
  full: true, render: () => {
    if (!db.program) db.program = emptyProgram('My Routine', 3);
    const p = db.program; const di = Math.min(V.bDay || 0, p.days.length - 1); const d = p.days[di];
    const tabs = p.days.map((x, i) => `<button type="button" class="chip ${i === di ? 'on' : ''}" data-a="bDay" data-v="${i}">${L('يوم ', 'يوم ', 'Day ')}${i + 1} · ${esc(x.name)}</button>`).join('') + (p.days.length < 7 ? `<button type="button" class="chip" data-a="bAddDay" aria-label="${L('ضيف يوم', 'أضف يومًا', 'Add day')}">${icon('plus', 16)}</button>` : '');
    const exs = d.exercises.map((x, i) => { const e = exFind(x.id || x.name);
      return `<div class="card tight"><div class="row" style="gap:8px">${e ? mediaHTML(e.id, exName(e), true).replace('class="media sm"', 'class="media sm" style="width:64px"') : ''}<span class="col grow" style="gap:4px"><span style="font-size:14px;font-weight:600">${esc(e ? exName(e) : x.name)}</span>${e ? injTag(e) : ''}</span><span class="row" style="gap:10px">${ibtn('swap', L('بدّل التمرين', 'بدّل التمرين', 'Swap exercise'), 'bSwap', `data-i2="${i}"`, 'sm')}${ibtn('trash', L('امسح', 'احذف', 'Remove'), 'bDel', `data-i2="${i}"`, 'sm')}</span></div>
<div class="row" style="gap:6px"><button class="ibtn sm" data-a="bSets" data-i2="${i}" data-v="-1" aria-label="${L('مجموعة أقل', 'مجموعة أقل', 'Fewer sets')}">${icon('minus', 14)}</button><span class="num" style="font-size:14px">${x.sets.length}</span><button class="ibtn sm" data-a="bSets" data-i2="${i}" data-v="1" aria-label="${L('مجموعة زيادة', 'مجموعة أكثر', 'More sets')}">${icon('plus', 14)}</button><span class="p sm">×</span><input class="input" style="height:44px;width:60px;padding:0 4px;font-size:13px;text-align:center" value="${esc(x.rep || '8-12')}" data-c="bRep" data-i2="${i}" aria-label="${L('العدات', 'التكرارات', 'Reps')}">
<span class="spacer"></span>${i < d.exercises.length - 1 ? `<button type="button" class="chip ${x.ss ? 'on' : ''}" data-a="bSS" data-i2="${i}" aria-pressed="${!!x.ss}" title="${L('سوبر سِت مع اللي بعده', 'مجموعة مركبة مع التالي', 'Superset with the next one')}" style="padding:8px 8px">SS</button>` : ''}<span class="row" style="gap:10px">${ibtn('up', L('لفوق', 'للأعلى', 'Move up'), 'bMove', `data-i2="${i}" data-v="-1"`, 'sm')}${ibtn('down', L('لتحت', 'للأسفل', 'Move down'), 'bMove', `data-i2="${i}" data-v="1"`, 'sm')}</span></div></div>`; }).join('');
    return `<div class="topbar"><button class="ibtn clear" data-a="back" aria-label="${L('رجوع', 'رجوع', 'Back')}">${icon('back', 20)}</button><span class="t">${L('روتيني', 'روتيني', 'My routine')}</span><span style="width:40px"></span></div>
${p.week ? `<p class="p sm">${L('دي أيام الأسبوع المؤقت. تعديلك هنا للأسبوع ده بس، وروتينك الأصلي زي ما هو.', 'هذه أيام الأسبوع المؤقت. تعديلك هنا لهذا الأسبوع فقط، وروتينك الأصلي كما هو.', 'These are the days of the temporary week. Edits here count for this week only; your own routine is untouched.')}</p>` : ''}<label class="field">${L('اسم الروتين', 'اسم الروتين', 'Routine name')}<input class="input" value="${esc(progName(p))}" data-c="bName"></label>
<div class="chips">${tabs}</div>
<div class="row" style="gap:8px"><label class="field grow">${L('اسم اليوم', 'اسم اليوم', 'Day name')}<input class="input" value="${esc(d.name)}" data-c="bDayName"></label>${p.days.length > 1 ? `<button class="btn ghost xs" style="margin-top:20px" data-a="bDelDay">${L('امسح اليوم', 'احذف اليوم', 'Delete day')}</button>` : ''}</div>
${(d.muscles || []).length ? `<div class="col" style="gap:8px"><span class="p sm" style="font-weight:600">${L('عضلات اليوم ده: دوس على العضلة وضيف تمارينها', 'عضلات هذا اليوم: اضغط العضلة وأضف تمارينها', 'Muscles for this day: tap one to add its exercises')}</span><div class="chips">${d.muscles.map(g => { const c = d.exercises.filter(x => { const e = exFind(x.id || x.name); return e && e.g === g; }).length;
  return `<button type="button" class="chip ${c ? 'on' : ''}" data-a="bAddG" data-v="${g}">${icon(c ? 'check' : 'plus', 14)} ${esc(groupName(g))}${c ? ` <span class="num ltr">${c}</span>` : ''}</button>`; }).join('')}</div></div>` : ''}
<div class="col" style="gap:8px">${exs || `<p class="p">${L('اليوم ده فاضي. ضيف تمارين من المكتبة.', 'هذا اليوم فارغ. أضف تمارين من المكتبة.', 'This day is empty. Add exercises from the library.')}</p>`}${outNote(d)}</div>
${btn(L('ضيف تمرين من المكتبة', 'أضف تمرينًا من المكتبة', 'Add from the library'), 'bAdd', 'ghost sm', 'plus')}
<div class="spacer"></div>${btn(L('احفظ الروتين', 'احفظ الروتين', 'Save routine'), 'bSave')}`;
  }
});
const curDay = () => db.program.days[Math.min(V.bDay || 0, db.program.days.length - 1)];
act('bDay', el => { V.bDay = Number(el.dataset.v); rerender(); });
act('bSS', el => { const x = curDay().exercises[Number(el.dataset.i2)]; x.ss = !x.ss; save(); rerender(); if (x.ss) toast(L('سوبر سِت: هتلعبه مع اللي بعده من غير راحة', 'مجموعة مركبة: تؤديه مع التالي بدون راحة', 'Superset: done with the next one, no rest between')); });
act('bAddDay', () => { db.program.days.push({ id: Date.now().toString(36), name: 'Day ' + (db.program.days.length + 1), exercises: [] }); V.bDay = db.program.days.length - 1; save(); rerender(); });
act('bDelDay', () => confirmSheet(L('تمسح اليوم ده؟', 'حذف هذا اليوم؟', 'Delete this day?'), '', L('امسح', 'احذف', 'Delete'), L('لأ', 'لا', 'No'), () => { db.program.days.splice(Math.min(V.bDay || 0, db.program.days.length - 1), 1); V.bDay = 0; save(); rerender(); }, true));
act('bName', el => { db.program.name = el.value.slice(0, 40) || db.program.name; db.program.named = true; save(); });
act('bDayName', el => { curDay().name = el.value.slice(0, 24) || curDay().name; save(); });
act('bSets', el => { const x = curDay().exercises[Number(el.dataset.i2)]; const v = Number(el.dataset.v); if (v > 0 && x.sets.length < 10) x.sets.push({ w: '', r: '' }); if (v < 0 && x.sets.length > 1) x.sets.pop(); save(); rerender(); });
act('bRep', el => { curDay().exercises[Number(el.dataset.i2)].rep = el.value.slice(0, 10); save(); });
act('bMove', el => { const a = curDay().exercises, i = Number(el.dataset.i2), j = i + Number(el.dataset.v); if (j < 0 || j >= a.length) return; [a[i], a[j]] = [a[j], a[i]]; save(); rerender(); });
act('bDel', el => { curDay().exercises.splice(Number(el.dataset.i2), 1); save(); rerender(); });
act('bSwap', el => { const i = Number(el.dataset.i2); const x = curDay().exercises[i]; const e = exFind(x.id || x.name); if (!e) return;
  altSheet(e, id => { const ne = D.byId[id]; x.id = ne.id; x.name = exKey(ne); x.muscle = ne.g; save(); closeSheet(); rerender(); }); });
act('bAddG', el => { V.libG = el.dataset.v; V.libQ = ''; V.libE = ''; V.picking = true; sheet(`<h2>${L('ضيف تمرين ', 'أضف تمرين ', 'Add ')}${esc(groupName(el.dataset.v))}</h2><div id="pickLib">${library(true)}</div>`); });
act('bAdd', () => { V.picking = true; sheet(`<h2>${L('ضيف تمرين', 'أضف تمرينًا', 'Add exercise')}</h2><div id="pickLib">${library(true)}</div>`); });
act('pickEx', el => { curDay().exercises.push(newEx(el.dataset.v)); save(); rerender(); toast(addedMsg(el.dataset.v), 2000); }); // the builder behind the sheet updates too
act('bSave', () => { save(); V.trainTab = 0; toast(L('الروتين اتحفظ', 'تم حفظ الروتين', 'Routine saved')); go('train'); });
// re-render the library inside the add sheet when filters change
const _libQ = null;
// swaps for an exercise: the very same part only. What is safe and in the user's gym comes first.
function swapsOf(e) {
  const p = db.profile, ok = a => !injuryBad(a, p.injury) && gearOk(a, db.program && db.program.home ? { home: db.program.home } : p.gear && p.gear.length ? p.gear : null) ? 0 : 1;
  return (e.alt || []).map(id => D.byId[id]).filter(Boolean).sort((a, b) => ok(a) - ok(b));
}
function altSheet(e, onPick) {
  const alts = swapsOf(e);
  if (!alts.length) { sheet(`<h2>${L('مفيش بديل', 'لا يوجد بديل', 'No swap for this one')}</h2><p class="p">${e.own ? L('ده تمرين ضفته بنفسك، فمش عارفين بيشغّل أنهي جزء بالظبط. اختار غيره من المكتبة.', 'هذا تمرين أضفته بنفسك، فلا نعرف الجزء الذي يعمل عليه بالضبط. اختر غيره من المكتبة.', 'You added this exercise yourself, so we do not know its exact part. Pick another one from the library.') : L('مفيش في المكتبة تمرين تاني بيشغّل نفس الجزء بالظبط، ومش هنرشّح لك جزء تاني مكانه.', 'لا يوجد في المكتبة تمرين آخر يعمل على الجزء نفسه بالضبط، ولن نقترح جزءًا آخر مكانه.', 'The library has no other exercise for exactly this part, and we will not offer a different part instead.')}</p>${btn(L('تمام', 'تم', 'Done'), 'closeS')}`); return; }
  const s = sheet(`<h2>${L('بدايل لـ ', 'بدائل لـ ', 'Alternatives for ')}${esc(exName(e))}</h2><p class="p sm">${L('نفس الجزء بالظبط، الأقرب في الحركة الأول.', 'الجزء نفسه بالضبط، والأقرب حركةً أولًا.', 'Exactly the same part, closest movement first.')}${partName(e.sub) ? ' · ' + esc(partName(e.sub)) : ''}</p><div class="card flat">${alts.map(a => `<button class="item" data-alt="${a.id}">${mediaHTML(a.id, exName(a), true).replace('class="media sm"', 'class="media sm" style="width:72px"')}<span class="col grow" style="gap:2px"><span style="font-weight:600">${esc(exName(a))}</span><span class="p sm">${esc(eqName(a.eq))}</span>${injTag(a)}</span></button>`).join('')}</div>`);
  s.querySelectorAll('[data-alt]').forEach(b => b.onclick = () => onPick(b.dataset.alt));
}
// ---------------- Live workout ----------------
act('startDay', el => {
  const id = el.dataset.v; const p = db.program; const d = p && p.days.find(x => x.id === id); if (!d) return;
  if (db.live && db.live.dayId === id && db.live.ex.length) return go('log');
  if (!d.exercises.length && (d.out || []).length) return toast(L('تمارين اليوم ده واقفة عشان الإصابة', 'تمارين هذا اليوم متوقفة بسبب الإصابة', 'This day is resting because of your injury'), 3000);
  if (!d.exercises.length) { V.bDay = p.days.indexOf(d); toast(L('اليوم ده فاضي، ضيف تمارينه الأول', 'هذا اليوم فارغ، أضف تمارينه أولًا', 'This day is empty. Add its exercises first.'), 3000); return go('builder'); }
  const begin = () => {
    db.live = { dayId: id, name: d.name, start: Date.now(), i: 0, prs: {}, ex: d.exercises.map(x => { const e = exFind(x.id || x.name); const name = e ? exKey(e) : x.name; const u = unitOf(name); const last = lastOf({ name, u }); const same = (x.u || '') === u; // saved weights count only in the same unit
      const light = db.profile.ramadan && db.profile.ramLight !== false && x.sets.length > 2; const xs = light ? x.sets.slice(0, x.sets.length - 1) : x.sets; // Ramadan: one set less
      return { id: e ? e.id : '', name, u, rep: x.rep || '8-12', note: x.note || '', ss: !!x.ss, plan: xs.length, sets: xs.map((s, j) => ({ w: (same && s.w) || (last && last.sets[j] ? last.sets[j].w : ''), r: '', done: false })) }; }) };
    db.live.ex.forEach(x => { const k = hKey(x); db.live.prs[k] = db.prs[k] ? n(db.prs[k].w) : 0; });
    if (hasWorkout() && warmSteps(db.live.ex).length) db.live.wu = 1;
    save({ local: true }); go('log');
  };
  if (db.live) confirmSheet(L('فيه تمرين شغال', 'يوجد تمرين جارٍ', 'A workout is running'), L('تبدأ اليوم ده بدل اللي شغال؟ المجموعات اللي علّمت عليها اتسجلت.', 'هل تبدأ هذا اليوم بدل الجاري؟ المجموعات المعلّمة سُجّلت.', 'Start this day instead? Sets you ticked are already logged.'), L('ابدأ', 'ابدأ', 'Start'), L('لأ', 'لا', 'No'), begin); else begin();
});
let restIv = null, lastLeft = 0;
function restTick() {
  const L0 = db.live; const box = document.getElementById('restBox'); if (!L0 || !box) { clearInterval(restIv); restIv = null; return; }
  const left = Math.max(0, Math.ceil(((L0.restEnd || 0) - Date.now()) / 1000));
  const t = document.getElementById('restT'), b = document.getElementById('restB'), c = document.getElementById('clockT');
  if (c) { const s = Math.floor(liveMs(L0) / 1000); const idle = liveIdle(L0); c.textContent = Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0') + (idle ? ' ❚❚' : ''); c.title = idle ? L('العداد واقف لحد ما تكمّل', 'العداد متوقف حتى تتابع', 'Paused until you continue') : ''; }
  if (t) t.textContent = Math.floor(left / 60) + ':' + String(left % 60).padStart(2, '0');
  // the ring fills as the rest goes by; at the end it stays full for a moment
  const over = L0.restEnd && left === 0 && Date.now() - L0.restEnd < 2000, show = left > 0 || over;
  if (b) b.style.strokeDashoffset = L0.restLen ? Math.max(0, Math.min(100, (left - 1) / L0.restLen * 100)) : 0;
  if (over && t) t.textContent = isArabic() ? '\u200f' + L('يلا!', 'هيا!', 'Go!') + '\u200f' : 'Go!';
  box.classList.toggle('over', !!over); box.style.display = show ? '' : 'none'; box.parentElement.classList.toggle('resting', show);
  if (left !== lastLeft) { if (left >= 1 && left <= 3 && lastLeft > left) beep(); lastLeft = left; if (left === 1 && !document.hidden) restAlert(0); } // on screen: no notification needed
  if (left === 0 && L0.restEnd && !L0.restBuzz) { L0.restBuzz = true; if (Date.now() - L0.restEnd < 3000) { beep(true); buzz([200, 100, 200]); restDone(); } }
}
// the short warm-up before the first exercise, and the stretches after the last one. Both can be skipped and neither is logged.
const moveRow = (id, t) => { const e = D.byId[id]; return `<button type="button" class="item" data-a="openEx" data-v="${id}">${mediaHTML(id, exName(e), true).replace('class="media sm"', 'class="media sm" style="width:96px"')}<span class="col grow" style="gap:2px"><span style="font-weight:600">${esc(exName(e))}</span><span class="p sm">${t}</span></span>${icon('fwd', 16)}</button>`; };
const warmView = lv => `<div class="row"><button class="ibtn" data-a="logClose" aria-label="${L('اقفل', 'إغلاق', 'Close')}">${icon('x', 18)}</button><div class="col grow" style="align-items:center;gap:0"><h2 class="num ltr">${esc(lv.name)}</h2><span class="num ltr p" style="font-size:13px" id="clockT">0:00</span></div><button class="btn ghost xs" data-a="warmEnd">${L('تخطي', 'تخطٍّ', 'Skip')}</button></div>
<div class="col" style="gap:4px"><h1 style="font-size:24px">${L('التسخين الأول', 'الإحماء أولًا', 'Warm up first')}</h1><p class="p">${L('5 دقايق مشي أو عجلة، وبعدها لفّة واحدة من دول. وقبل أول تمرين تقيل اعمل مجموعة أو اتنين خفاف منه.', '5 دقائق مشي أو دراجة، ثم جولة واحدة من هذه. وقبل أول تمرين ثقيل أدِّ مجموعة أو مجموعتين خفيفتين منه.', '5 minutes of walking or cycling, then one round of these. Before the first heavy exercise do one or two light sets of it.')}</p></div>
<div class="card flat">${warmSteps(lv.ex).map(([id, c]) => moveRow(id, LF('{0} عدّات', '{0} تكرارات', '{0} reps', [c]))).join('')}</div><div class="spacer"></div>${btn(L('سخّنت، يلا نبدأ', 'انتهيت من الإحماء، لنبدأ', 'Warmed up, let’s start'), 'warmEnd', '', 'check')}`;
const stretchView = d => `<div class="row"><span class="spacer"></span><button class="btn ghost xs" data-a="strEnd">${L('تخطي', 'تخطٍّ', 'Skip')}</button></div><div class="col" style="gap:4px"><h1 style="font-size:24px">${L('إطالات قبل ما تمشي', 'إطالات قبل أن تغادر', 'Stretch before you go')}</h1><p class="p">${L('التمرين اتحفظ. 30 ثانية لكل واحدة، ولكل ناحية، من غير وجع.', 'حُفظ التمرين. 30 ثانية لكل واحدة ولكل جانب، بدون ألم.', 'Your workout is saved. 30 seconds each, on each side, without pain.')}</p></div>
<div class="card flat">${d.str.map(id => moveRow(id, L('30 ثانية', '30 ثانية', '30 seconds'))).join('')}</div><div class="spacer"></div>${btn(L('خلصت', 'انتهيت', 'Done'), 'strEnd', '', 'check')}`;
act('warmEnd', () => { if (!db.live) return; delete db.live.wu; save({ local: true }); rerender(); window.scrollTo(0, 0); });
act('strEnd', () => { if (V.done) V.done.str = null; rerender(); window.scrollTo(0, 0); });
route('log', {
  full: true, render: () => {
    const lv = db.live; if (!lv || !lv.ex.length) { db.live = null; setTimeout(() => go('train', true)); return ''; }
    if (lv.wu && warmSteps(lv.ex).length) return warmView(lv);
    const i = Math.min(lv.i, lv.ex.length - 1); const x = lv.ex[i]; const e = exFind(x.id || x.name);
    const last = lastOf(x); const pl = x.u === 'pl';
    const rows = x.sets.map((s, j) => { const ls = !s.drop && last && last.sets[j - x.sets.slice(0, j).filter(z => z.drop).length]; const act = !s.done && x.sets.findIndex(z => !z.done) === j;
      return `<div class="setgrid setrow ${act ? 'act' : ''}"><span class="num" style="font-size:15px">${s.drop ? `<span class="tg" title="${L('دروب سِت', 'مجموعة تنازلية', 'Drop set')}">D</span>` : j + 1 - x.sets.slice(0, j).filter(z => z.drop).length}</span><span class="num ltr p" style="font-size:13px">${ls ? esc(ls.w) + ' × ' + esc(ls.r) : '—'}</span>
${pl ? `<input readonly value="${esc(s.w)}" placeholder="${ls ? esc(ls.w) : '؟'}" data-a="platePick" data-j="${j}" style="cursor:pointer" aria-label="${L('عدد البلاطات مجموعة ', 'عدد البلاطات، المجموعة ', 'Plates, set ')}${j + 1}">` : `<input inputmode="decimal" type="number" step="0.5" min="0" value="${esc(s.w)}" placeholder="${ls ? esc(ls.w) : uT(x.u)}" data-i="setW" data-j="${j}" aria-label="${L('الوزن مجموعة ', 'الوزن، المجموعة ', 'Weight, set ')}${j + 1}">`}
<input inputmode="numeric" type="number" min="0" value="${esc(s.r)}" placeholder="${ls ? esc(ls.r) : ''}" data-i="setR" data-j="${j}" aria-label="${L('العدات مجموعة ', 'التكرارات، المجموعة ', 'Reps, set ')}${j + 1}">
<button type="button" class="ok ${s.done ? 'on' : ''}" data-a="setDone" data-j="${j}" aria-pressed="${s.done}" aria-label="${L('خلصت المجموعة ', 'أنهيت المجموعة ', 'Set done ')}${j + 1}">${icon('check', 18, 2.4)}</button></div>`; }).join('');
    const helps = hasWorkout(), sg = helps ? suggest(x, e) : null; const fresh = !x.sets.some(s => s.done); const uName = uT(x.u); const using = sg && sg.up && x.sets.some(s => n(s.w) >= sg.w);
    const ww = n((x.sets.find(s => !s.done) || {}).w) || (sg ? sg.w : 0); const wu = helps && fresh && e && !['bw', 'band'].includes(e.eq) ? warmup(ww, x.u, e.eq) : [];
    const tip = (sg && !x.sets.every(s => s.done)) || wu.length ? `<div class="tipbox">${sg && !x.sets.every(s => s.done) ? `<div class="row" style="gap:12px"><span style="color:var(--accT)">${icon(sg.up ? 'up' : 'star', 18, 2.2)}</span><span class="grow">${sg.up ? (using ? LF('شغال على {0} {1}. ركّز في الأداء.', 'تعمل على {0} {1}. ركّز على الأداء.', 'Working at {0} {1}. Keep the form clean.', [sg.w, uName]) : LF('كمّلت كل العدّات المرة اللي فاتت. جرّب {0} {1}.', 'أكملت كل التكرارات المرة السابقة. جرّب {0} {1}.', 'You hit every rep last time. Try {0} {1}.', [sg.w, uName])) : LF('كمّل على {0} {1} لحد ما توصل {2} عدّة في كل المجموعات.', 'ابقَ على {0} {1} حتى تصل إلى {2} تكرارًا في كل المجموعات.', 'Stay at {0} {1} until you reach {2} reps in every set.', [sg.w, uName, sg.top])}</span>${sg.up && !using ? `<button type="button" class="chip on" data-a="useSug">${L('استخدمه', 'استخدمه', 'Use it')}</button>` : ''}</div>` : ''}${wu.length ? `<button type="button" class="chip" data-a="warmup" style="align-self:flex-start">${icon('flame', 15)}${L('تسخين (اختياري)', 'إحماء (اختياري)', 'Warm-up (optional)')}</button>` : ''}</div>` : '';
    const nx = lv.ex[i + 1]; const nxe = nx && exFind(nx.id || nx.name);
    const dots = lv.ex.map((z, k) => `<button type="button" class="logdot" data-a="logGo" data-v="${k}" aria-label="${esc(exName(exFind(z.id || z.name)) || z.name)}" style="flex:1;height:6px;border-radius:6px;border:none;padding:0;cursor:pointer;background:${k === i ? 'var(--acc)' : z.sets.every(s => s.done) ? 'var(--acc)' : 'var(--s2)'};opacity:${k === i || z.sets.every(s => s.done) ? 1 : .9};${k !== i && z.sets.every(s => s.done) ? 'opacity:.5' : ''}"></button>`).join('');
    return `<div class="row"><button class="ibtn" data-a="logClose" aria-label="${L('اقفل', 'إغلاق', 'Close')}">${icon('x', 18)}</button><div class="col grow" style="align-items:center;gap:0"><h2 class="num ltr">${esc(lv.name)}</h2><span class="num ltr p" style="font-size:13px" id="clockT">0:00</span></div><button class="btn ghost xs" data-a="logFinish">${L('إنهاء', 'إنهاء', 'Finish')}</button></div>
<div class="row" style="gap:4px">${dots}</div>
<div class="card" style="gap:12px"><div class="row" style="gap:12px">${e ? mediaHTML(e.id, exName(e), true) : ''}<div class="col grow" style="gap:2px"><h2>${esc(e ? exName(e) : x.name)}</h2><span class="p sm">${LF("تمرين {0} من {1} · الهدف {2}", "تمرين {0} من {1} · الهدف {2}", "Exercise {0} of {1} · target {2}", [i + 1, lv.ex.length, x.rep])}${noteT(x) ? ' · ' + esc(noteT(x)) : ''}</span></div>${e ? ibtn('info', L('الشرح', 'الشرح', 'How to'), 'openEx', `data-v="${e.id}"`, 'sm') : ''}</div>${tip}
<div class="setgrid head"><span>${L('مجموعة', 'مجموعة', 'Set')}</span><span>${L('آخر مرة', 'آخر مرة', 'Last time')}</span><button type="button" class="unitbtn" data-a="unitTog" aria-label="${L('وحدة الوزن', 'وحدة الوزن', 'Weight unit')}: ${pl ? plT() : uT(x.u)}">${pl ? plT() : uT(x.u)}${icon('swap', 12, 2.2)}</button><span class="center">${L('عدّات', 'تكرارات', 'Reps')}</span><span></span></div>${rows}
${x.ss && nx ? `<div class="sslink">${icon('swap', 14, 2.2)}${LF('سوبر سِت مع {0}: من غير راحة بينهم', 'مجموعة مركبة مع {0}: بدون راحة بينهما', 'Superset with {0}: no rest between', [esc(nxe ? exName(nxe) : nx.name)])}</div>` : i > 0 && lv.ex[i - 1].ss ? `<div class="sslink">${icon('swap', 14, 2.2)}${L('سوبر سِت مع اللي قبله', 'مجموعة مركبة مع السابق', 'Superset with the previous one')}</div>` : ''}${deloadOn() ? `<div class="sslink">${icon('down', 14, 2.2)}${L('أسبوع تخفيف: خلي الأوزان حوالي 60% ومجموعات أقل', 'أسبوع تخفيف: أوزان نحو 60% ومجموعات أقل', 'Deload week: about 60% weight and fewer sets')}</div>` : ''}
${x.sets.length > 1 ? `<p class="p xs center swhint">${L('عايز تمسح مجموعة؟ اسحبها للجنب أو دوس عليها مطوّل', 'لحذف مجموعة اسحبها جانبًا أو اضغط عليها مطولًا', 'To delete a set, swipe it sideways or long-press it')}</p>` : ''}<div class="row wrap" style="gap:8px">${btn(L('ضيف مجموعة', 'أضف مجموعة', 'Add set'), 'logAddSet', 'soft sm', 'plus', 'style="flex:1 1 130px;width:auto"')}${x.sets.some(z => z.done) ? btn(L('دروب سِت', 'مجموعة تنازلية', 'Drop set'), 'logDrop', 'soft sm', 'down', 'style="flex:1 1 130px;width:auto"') : ''}${btn(L('الجهاز مشغول؟', 'الجهاز مشغول؟', 'Machine busy?'), 'logSwap', 'soft sm', 'swap', 'style="flex:1 1 130px;width:auto"')}</div>${helps && e && ['bar', 'smith'].includes(e.eq) && !pl ? btn(L('حاسبة الطارات', 'حاسبة الأقراص', 'Plate calculator'), 'plateCalc', 'ghost sm', 'dumbbell') : ''}</div>
<div class="row" style="gap:8px">${i > 0 ? btn(L('اللي قبله', 'السابق', 'Previous'), 'logGo', 'ghost sm', '', `data-v="${i - 1}" style="flex:1;width:auto"`) : ''}${nx ? `<button type="button" class="card tight" data-a="logGo" data-v="${i + 1}" style="flex:2;cursor:pointer;color:var(--text);text-align:start"><div class="row"><span class="p sm">${L('اللي بعده', 'التالي', 'Next')}</span><span class="grow" style="font-size:14px;font-weight:600">${esc(nxe ? exName(nxe) : nx.name)} · ${nx.sets.length} × ${esc(nx.rep)}</span>${icon('fwd', 18)}</div></button>` : btn(L('خلّص التمرين', 'أنهِ التمرين', 'Finish workout'), 'logFinish', '', 'check', 'style="flex:2;width:auto"')}</div>
<div class="spacer"></div>
<div class="restbar" id="restBox" style="display:none"><button type="button" class="restadj" data-a="restAdd" data-v="-15" aria-label="${L('قلّل 15 ثانية', 'إنقاص 15 ثانية', '15 seconds less')}"><b class="ltr">−15</b><span>${L('ثانية', 'ثانية', 'sec')}</span></button>
<div class="restring"><svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="45"/><circle class="v" id="restB" cx="50" cy="50" r="45" pathLength="100"/></svg><div class="in"><span class="p sm">${L('راحة', 'راحة', 'Rest')}</span><span class="num ltr" id="restT" role="timer">0:00</span></div></div>
<button type="button" class="restadj" data-a="restAdd" data-v="15" aria-label="${L('زوّد 15 ثانية', 'زيادة 15 ثانية', '15 seconds more')}"><b class="ltr">+15</b><span>${L('ثانية', 'ثانية', 'sec')}</span></button>
<button type="button" class="btn soft sm restskip" data-a="restSkip">${L('تخطّي', 'تخطَّ', 'Skip')}</button></div>`;
  }, mount: root => { restTick(); clearInterval(restIv); restIv = setInterval(restTick, 250); setSwipe(root); }
});
// one step up on every set that is still open; lighter ramp sets keep their distance
act('useSug', () => { const x = curEx(), s = suggest(x); if (!s || !s.up) return; const last = lastOf(x); x.sets.forEach((z, j) => { if (!z.done) { const was = n(z.w) || n(last.sets[j] && last.sets[j].w) || (s.w - s.step); z.w = String(stepUp(was, s.step, x.u === 'lb')); } }); buzz(15); save({ local: true }); rerender(); });
act('warmup', () => {
  const x = curEx(), e = exFind(x.id || x.name), sg = suggest(x, e); const w = n((x.sets.find(s => !s.done) || {}).w) || (sg ? sg.w : 0);
  sheet(`<h2>${L('مجموعات تسخين', 'مجموعات إحماء', 'Warm-up sets')}</h2><p class="p sm">${LF('قبل {0} {1}. راحة قصيرة بينهم، ومش بيتسجلوا في أوزانك.', 'قبل {0} {1}. راحة قصيرة بينها، ولا تُسجَّل في أوزانك.', 'Before {0} {1}. Short rests, and they are not logged.', [w, uT(x.u)])}</p><div class="card flat">${warmup(w, x.u, e && e.eq).map((s, i) => `<div class="item" style="cursor:default"><span class="ic num">${i + 1}</span><span class="grow num" style="font-size:18px">${s.w} <span class="p sm">${uT(x.u)}</span></span><span class="num ltr" style="font-size:16px">× ${s.r}</span></div>`).join('')}</div>${btn(L('تمام', 'تم', 'Done'), 'closeS')}`);
});
const curEx = () => { liveTouch(db.live); return db.live.ex[Math.min(db.live.i, db.live.ex.length - 1)]; };
// kg, lb or number of plates, remembered per exercise. kg <-> lb shows the same weights in the other unit; to or from plates the numbers stay
// and move to the other history, because a plate has no known weight.
function setUnitTo(u) {
  const x = curEx(), from = x.u || ''; if (from === u) return;
  if (from !== 'pl' && u !== 'pl') { x.sets.forEach(s => { const k = setKg(x, s); s.w = fromKg(k, u); if (s.done && toKg(s.w, u) !== k) s.k = k; else delete s.k; }); x.u = u; setUnit(x.name, u); }
  else {
    const done = x.sets.filter(s => s.done); done.forEach(s => { wUndo(hKey(x), setKg(x, s), s.r); delete s.k; }); if (!exHist(hKey(x)).length) delete db.prs[hKey(x)];
    x.u = u; setUnit(x.name, u); const k = hKey(x), last = lastOf(x);
    if (db.live.prs[k] == null) db.live.prs[k] = db.prs[k] ? n(db.prs[k].w) : 0;
    done.forEach(s => wAdd(k, toKg(s.w, u), s.r, s.drop ? 'drop' : '')); x.sets.forEach((s, j) => { if (!s.done) s.w = last && last.sets[j] ? last.sets[j].w : ''; });
  }
  save(); rerender(); toast(u === 'pl' ? L('الوزن بقى بعدد البلاطات', 'الوزن الآن بعدد البلاطات', 'Weight is now in plates') : u === 'lb' ? L('الوزن بقى بالباوند', 'الوزن الآن بالرطل', 'Weight is now in pounds') : L('الوزن بقى بالكيلو', 'الوزن الآن بالكيلوجرام', 'Weight is now in kg'));
}
act('unitTog', () => {
  const on = curEx().u || '', opts = [['', L('كيلوجرام', 'كيلوجرام', 'Kilograms (kg)'), ''], ['lb', L('باوند', 'رطل (باوند)', 'Pounds (lb)'), L('1 كيلو = 2.2 باوند', '1 كيلوجرام = 2.2 رطل', '1 kg = 2.2 lb')], ['pl', L('عدد البلاطات', 'عدد البلاطات', 'Number of plates'), L('للأجهزة اللي بلاطاتها من غير أرقام', 'للأجهزة التي لا أرقام على بلاطاتها', 'For machines with no numbers on the stack')]];
  const s = sheet(`<h2>${L('وحدة الوزن', 'وحدة الوزن', 'Weight unit')}</h2><p class="p sm">${L('للتمرين ده بس، وبنفتكرها لك.', 'لهذا التمرين فقط، ونتذكرها لك.', 'For this exercise only, and we remember it.')}</p><div class="card flat">${opts.map(([k, t, p]) => `<button type="button" class="item" data-u="${k}" aria-pressed="${on === k}"><span class="col grow" style="gap:2px"><span style="font-weight:600">${t}</span>${p ? `<span class="p sm">${p}</span>` : ''}</span>${on === k ? icon('check', 18, 2.4) : ''}</button>`).join('')}</div>`);
  s.querySelectorAll('[data-u]').forEach(b => { b.onclick = () => { closeSheet(); setUnitTo(b.dataset.u); }; });
});
act('platePick', el => {
  const j = Number(el.dataset.j), s = curEx().sets[j]; if (s.done) return; const now = n(s.w || el.placeholder);
  sheet(`<h2>${L('كام بلاطة؟', 'كم بلاطة؟', 'How many plates?')}</h2><p class="p sm">${['bar', 'db', 'smith', 'bw'].includes((exFind(curEx().id || curEx().name) || {}).eq) ? L('عدد البلاطات اللي مركّبها.', 'عدد البلاطات التي تستخدمها.', 'How many plates you loaded.') : L('عدّ البلاطات من فوق لحد مكان المسمار.', 'عُدّ البلاطات من الأعلى حتى موضع المسمار.', 'Count from the top down to the pin.')}</p><div class="plates">${Array.from({ length: 30 }, (_, i) => `<button type="button" class="${i + 1 === now ? 'on' : ''}" data-a="plateSet" data-j="${j}" data-v="${i + 1}">${i + 1}</button>`).join('')}</div>`);
});
act('plateSet', el => { const x = curEx(), j = Number(el.dataset.j), old = x.sets[j].w; x.sets.forEach((s, i) => { if (i === j || (i > j && !s.done && (!s.w || s.w === old))) s.w = el.dataset.v; }); save({ local: true }); closeSheet(); rerender(); });
// a set that is already ticked is corrected in the history too
const setVal = (el, f) => { const x = curEx(), s = x.sets[Number(el.dataset.j)], was = [setKg(x, s), s.r]; s[f] = el.value; if (f === 'w') delete s.k; if (s.done) wEdit(hKey(x), was[0], was[1], setKg(x, s), s.r, s.drop ? 'drop' : ''); save({ local: !s.done }); };
act('setW', el => setVal(el, 'w'));
act('setR', el => setVal(el, 'r'));
act('setDone', el => {
  const x = curEx(), j = Number(el.dataset.j), s = x.sets[j];
  if (s.done) { s.done = false; wUndo(hKey(x), setKg(x, s), s.r); delete s.k; save(); rerender(); return; }
  const row = el.closest('.setrow'); const wv = row.querySelectorAll('input')[0].value, rv = row.querySelectorAll('input')[1].value;
  const w = wv || (row.querySelectorAll('input')[0].placeholder.match(/^[\d.]+$/) ? row.querySelectorAll('input')[0].placeholder : ''), r = rv || (row.querySelectorAll('input')[1].placeholder.match(/^\d+$/) ? row.querySelectorAll('input')[1].placeholder : '');
  if (!w && !r) { toast(L('اكتب الوزن أو العدات', 'اكتب الوزن أو التكرارات', 'Enter weight or reps')); return; }
  s.w = w; s.r = r; s.done = true; delete s.k; const kg = n(toKg(w, x.u)); wAdd(hKey(x), toKg(w, x.u), r, s.drop ? 'drop' : ''); soundReady(); buzz(20); lastLeft = 0;
  // new personal record during the workout: mascot + vibration, once per exercise
  const k = hKey(x), was = db.live.prs[k] || 0; db.live.cel = db.live.cel || {};
  const was0 = !(n(w) > 0) && !s.drop ? bestReps(k, dateKey()) : 0; // a bodyweight exercise: the record is in reps
  if (was0 && n(r) > was0 && !db.live.cel[k]) { db.live.cel[k] = 1; const e0 = exFind(x.id || x.name); setTimeout(() => prCelebrate(e0 ? exName(e0) : x.name, r, L('عدة', 'تكرارًا', 'reps')), 250); }
  if (x.u !== 'pl' && was > 0 && kg > was && !db.live.cel[k]) { db.live.cel[k] = 1; const e0 = exFind(x.id || x.name); setTimeout(() => prCelebrate(e0 ? exName(e0) : x.name, w, uT(x.u)), 250); }
  const lv = db.live, i = lv.i, nxt = lv.ex[i + 1], prv = i > 0 ? lv.ex[i - 1] : null;
  const open = z => z && z.sets.some(q => !q.done);
  const nextIsDrop = x.sets[j + 1] && x.sets[j + 1].drop && !x.sets[j + 1].done;
  // superset: A -> B without rest, then rest and back to A
  if (nextIsDrop || (x.ss && open(nxt))) { lv.restEnd = 0; restAlert(0); restClear(); if (!nextIsDrop) lv.i = i + 1; }
  else {
    const rest = n(db.profile.rest) || 90; lv.restLen = rest; lv.restEnd = Date.now() + rest * 1000; lv.restBuzz = false; restAlert(lv.restEnd); restShow(lv.restEnd);
    if (prv && prv.ss && open(prv)) lv.i = i - 1;
    else if (x.sets.every(z => z.done) && lv.i < lv.ex.length - 1) lv.i++;
  }
  const same = lv.i === i; save(); rerender(); if (same) pop(document.querySelector(`[data-a="setDone"][data-j="${j}"]`));
  if (lv.ex.every(z => z.sets.every(q => q.done)) && !lv.cheered) { lv.cheered = 1; cheer(); } // last set of the workout: the mascot cheers
});
function cheer() {
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const el = document.createElement('div'); el.className = 'cheer'; el.setAttribute('role', 'status');
  el.innerHTML = `<img src="./img/art/biceps-sm.webp" alt=""><b>${L('آخر مجموعة! عاش يا بطل', 'آخر مجموعة! أحسنت يا بطل', 'Last set done! Well done, champ')}</b>`;
  document.body.appendChild(el); setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 300); }, 2200);
}
act('restAdd', el => { const lv = db.live; lv.restEnd = Math.max(Date.now(), (lv.restEnd || Date.now()) + Number(el.dataset.v) * 1000); lv.restLen = Math.max(lv.restLen || 0, Math.ceil((lv.restEnd - Date.now()) / 1000)); lv.restBuzz = false; soundReady(); restAlert(lv.restEnd); restShow(lv.restEnd); save({ local: true }); restTick(); });
act('restSkip', () => { db.live.restEnd = 0; restAlert(0); restClear(); save({ local: true }); restTick(); });
act('logGo', el => { liveTouch(db.live); db.live.i = Number(el.dataset.v); save({ local: true }); rerender(); scrollTo(0, 0); });
// drop set: right after the last ticked set, about 25% lighter, no rest before it
act('logDrop', () => { const x = curEx(); let j = -1; x.sets.forEach((z, k) => { if (z.done) j = k; }); if (j < 0) return; const w0 = n(x.sets[j].w); const step = x.u === 'pl' ? 1 : x.u === 'lb' ? 5 : 2.5;
  const w = w0 ? String(x.u === 'pl' ? Math.max(1, Math.round(w0 * 0.75)) : Math.max(step, Math.round(w0 * 0.75 / step) * step)) : '';
  x.sets.splice(j + 1, 0, { w, r: '', done: false, drop: true }); db.live.restEnd = 0; restAlert(0); restClear(); save({ local: true }); rerender(); toast(L('دروب سِت: نزّل الوزن وكمّل على طول', 'مجموعة تنازلية: خفّف الوزن وأكمل فورًا', 'Drop set: lower the weight and go straight away')); });
// plate calculator: plates on each side of the bar
const LB_PLATES = [45, 35, 25, 10, 5, 2.5];
export function platesFor(total, bar = 20, have = [25, 20, 15, 10, 5, 2.5, 1.25]) { let side = (n(total) - bar) / 2; const out = []; if (side < 0) return null; for (const p of have) while (side >= p - 1e-9) { out.push(p); side = Math.round((side - p) * 100) / 100; } return { out, left: side }; }
act('plateCalc', () => { const x = curEx(); const w0 = n((x.sets.find(z => !z.done) || x.sets[x.sets.length - 1] || {}).w), lb = x.u === 'lb'; if (!!V.pcLb !== lb) { V.pcLb = lb; V.pcW = 0; V.pcBar = null; } V.pcW = V.pcW || w0 || (lb ? 135 : 60); V.pcBar = V.pcBar || (lb ? 45 : 20); plateSheet(); });
function plateSheet() {
  const lb = !!V.pcLb, r = lb ? platesFor(V.pcW, V.pcBar, LB_PLATES) : platesFor(V.pcW, V.pcBar);
  sheet(`<h2>${L('حاسبة الطارات', 'حاسبة الأقراص', 'Plate calculator')}</h2><div class="row" style="gap:8px"><label class="field grow">${lb ? L('الوزن الكلي (باوند)', 'الوزن الكلي (رطل)', 'Total weight (lb)') : L('الوزن الكلي (كجم)', 'الوزن الكلي (كجم)', 'Total weight (kg)')}<input class="input ltr" type="number" inputmode="decimal" step="${lb ? 5 : 2.5}" id="pcW" value="${esc(V.pcW)}"></label></div>
<div class="row wrap" style="gap:8px">${(lb ? [45, 35, 25] : [20, 15, 10]).map(b => `<button type="button" class="chip ${V.pcBar === b ? 'on' : ''}" data-a="pcBar" data-v="${b}">${LF('بار {0}', 'بار {0}', 'Bar {0}', [b])}</button>`).join('')}<button type="button" class="chip ${V.pcBar === 0 ? 'on' : ''}" data-a="pcBar" data-v="0">${L('من غير بار', 'بدون بار', 'No bar')}</button></div>
${!r ? `<p class="p">${L('الوزن أقل من البار.', 'الوزن أقل من البار.', 'Lighter than the bar.')}</p>` : `<span class="p sm">${L('في كل ناحية:', 'في كل جانب:', 'On each side:')}</span><div class="plates2">${r.out.map(p => `<span class="num ltr">${p}</span>`).join('') || `<span>—</span>`}</div>${r.left > 0 ? `<p class="p xs">${lb ? LF('فاضل {0} باوند في كل ناحية مش متاحة بالطارات دي.', 'يتبقى {0} رطل بكل جانب غير متاحة بهذه الأقراص.', '{0} lb per side cannot be made with these plates.', [r.left]) : LF('فاضل {0} كجم في كل ناحية مش متاحة بالطارات دي.', 'يتبقى {0} كجم بكل جانب غير متاحة بهذه الأقراص.', '{0} kg per side cannot be made with these plates.', [r.left])}</p>` : ''}`}`);
  const inp = document.getElementById('pcW'); if (inp) inp.addEventListener('change', () => { V.pcW = n(inp.value); plateSheet(); });
}
act('pcBar', el => { V.pcBar = Number(el.dataset.v); plateSheet(); });
act('logAddSet', () => { const x = curEx(); const l = x.sets.filter(z => !z.drop).pop() || { w: '' }; x.sets.push({ w: l.w, r: '', done: false }); save({ local: true }); rerender(); });
act('logSwap', () => { const x = curEx(); const e = exFind(x.id || x.name); if (!e) return;
  altSheet(e, id => { const ne = D.byId[id]; const name = exKey(ne); x.id = ne.id; x.name = name; x.u = unitOf(name); x.plan = x.plan || x.sets.length; const last = lastOf(x); x.sets = x.sets.map((s, j) => s.done ? s : { w: last && last.sets[j] ? last.sets[j].w : '', r: '', done: false });
    db.live.prs[hKey(x)] = db.prs[hKey(x)] ? n(db.prs[hKey(x)].w) : 0; save({ local: true }); closeSheet(); rerender(); }); });
act('logClose', () => go('train'));
const doneCount = lv => lv.ex.reduce((s, x) => s + x.sets.filter(z => z.done).length, 0);
function saveLive(lv, at = Date.now()) {
    const doneSets = doneCount(lv); restClear();
    const min = liveMin(lv, doneSets, at);
    const pls = lv.ex.filter(x => x.u === 'pl' && x.sets.some(z => z.done)).length; // plates are not kg: left out of the volume
    const vol = lv.ex.reduce((s, x) => x.u === 'pl' ? s : s + x.sets.filter(z => z.done).reduce((a, z) => a + n(setKg(x, z)) * n(z.r), 0), 0); // always in kilos
    const prs = lv.ex.map(x => [hKey(x), x.u || '']).filter(([k]) => db.prs[k] && n(db.prs[k].w) > (lv.prs[k] || 0) && (lv.prs[k] || 0) > 0).map(([k, u]) => ({ name: k, w: fromKg(db.prs[k].w, u), r: db.prs[k].r, was: fromKg(lv.prs[k], u), u }));
    const k = dateKey(at);
    lv.ex.forEach(x => { const h = hKey(x), was = bestReps(h, k), now = Math.max(0, ...x.sets.filter(z => z.done && !(n(z.w) > 0)).map(z => n(z.r))); if (was && now > was && !prs.some(p => p.name === h)) prs.push({ name: h, w: String(now), r: '', was }); }); // bodyweight records, in reps
    db.wlog = db.wlog || {}; (db.wlog[k] = db.wlog[k] || []).push({ day: lv.name, min, vol: Math.round(vol), sets: doneSets, pls });
    const kk = Object.keys(db.wlog).sort(); while (kk.length > 400) delete db.wlog[kk.shift()];
    // previous session of the same day for the volume comparison
    const prev = Object.entries(db.wlog).filter(([d]) => d !== k).flatMap(([d, a]) => a.filter(z => z.day === lv.name)).slice(-1).filter(z => (z.pls || 0) === pls).map(z => z.vol)[0] || 0; // compare only like with like
    if (db.program) { db.program.lastDid = lv.dayId; db.program.lastDate = k; db.program.doneDays = db.program.doneDays || {}; db.program.doneDays[k] = lv.dayId;
      // remember the weights for next time
      const d = db.program.days.find(z => z.id === lv.dayId); if (d) d.exercises.forEach((x, j) => { const L0 = lv.ex[j]; if (L0 && L0.name === x.name) { if ((x.u || '') !== (L0.u || '')) { x.sets.forEach(s => { s.w = ''; }); if (L0.u) x.u = L0.u; else delete x.u; } const norm = L0.sets.filter(z => !z.drop); x.sets.forEach((s, m) => { if (norm[m] && norm[m].done) s.w = norm[m].w; }); } }); }
    const top = lv.ex.map(x => { const best = x.sets.filter(z => z.done && n(z.w) > 0).sort((a, b) => n(b.w) * n(b.r) - n(a.w) * n(a.r))[0]; return best ? [String(exName(exFind(x.id || x.name)) || x.name), `${best.w} ${x.u || 'kg'} × ${best.r}`] : null; }).filter(Boolean);
    const mus = [...new Set(lv.ex.filter(x => x.sets.some(z => z.done)).map(x => { const e = exFind(x.id || x.name); return e ? groupName(e.g) : ''; }).filter(Boolean))];
    const trend = Object.entries(db.wlog).sort(([a], [b]) => a.localeCompare(b)).flatMap(([, a]) => a.filter(z => z.day === lv.name && !z.pls).map(z => z.vol)).slice(-6);
    // how the volume was made, per exercise (shown under "how is this counted?")
    const br = lv.ex.filter(x => x.u !== 'pl' && x.sets.some(z => z.done && n(z.w) * n(z.r) > 0)).map(x => { const ds = x.sets.filter(z => z.done && n(z.w) * n(z.r) > 0); return [String(exName(exFind(x.id || x.name)) || x.name), ds.map(z => `${fromKg(setKg(x, z), '')}×${z.r}`).join(' · '), Math.round(ds.reduce((a, z) => a + n(setKg(x, z)) * n(z.r), 0))]; });
    V.selDay = null; // the next day in turn is shown first
    V.done = { br, name: lv.name, min, vol: Math.round(vol), sets: doneSets, prs, prev, top, muscles: mus, trend, mp: [...new Set(lv.ex.filter(x => x.sets.some(z => z.done)).flatMap(x => (exFind(x.id || x.name) || {}).mp || []))], str: hasWorkout() ? stretchSteps(lv.ex.filter(x => x.sets.some(z => z.done))) : null };
    db.live = null; save({ now: 1 }); restAlert(0); planReminders();
}
// a workout forgotten open (nothing done for 3 hours) ends by itself, on its own day and with its real time
export function closeStale() {
  const lv = db.live; if (!lv) return; const last = lv.last || lv.start; if (Date.now() - last < 3 * 36e5) return;
  if (!doneCount(lv)) { db.live = null; save({ local: true }); return; }
  saveLive(lv, last); V.done = null; toast(LF('تمرين {0} كان لسه مفتوح، قفلناه وحفظناه.', 'تمرين {0} كان مفتوحًا، أغلقناه وحفظناه.', 'Your {0} workout was still open. We closed and saved it.', [lv.name]), 4500); rerender();
}
document.addEventListener('visibilitychange', () => { if (!document.hidden && D.ex) closeStale(); });
act('logFinish', () => {
  const lv = db.live; const doneSets = doneCount(lv); const finish = () => { saveLive(lv); go('done', true); };
  if (!doneSets) confirmSheet(L('تقفل التمرين؟', 'إغلاق التمرين؟', 'End workout?'), L('ما علّمتش على أي مجموعة.', 'لم تعلّم أي مجموعة.', 'You did not tick any set.'), L('اقفله', 'أغلقه', 'End it'), L('كمّل', 'تابع', 'Keep going'), () => { db.live = null; save(); restAlert(0); restClear(); go('train', true); });
  else finish();
});
route('done', {
  full: true, fill: true, render: () => {
    const d = V.done; if (!d) { setTimeout(() => go('today', true)); return ''; }
    if (d.str && d.str.length) return stretchView(d);
    const st = (v, l) => `<div class="card tight grow" style="align-items:center;text-align:center;gap:4px">${num(v, 26)}<span class="p sm">${l}</span></div>`;
    const pr = d.prs[0]; const pe = pr && exFind(pr.name);
    const up = d.prev ? Math.round((d.vol - d.prev) / d.prev * 100) : null;
    const party = !d.seen ? `<div class="confetti" aria-hidden="true">${Array.from({ length: 26 }, (_, i) => `<i class="${isGirlTheme() ? 'gh' : ''}" style="--x:${(i * 37) % 100}%;--d:${(i % 7) * 0.12}s;--r:${(i * 71) % 360}deg;--c:var(--${['acc', 'acc2', 'c', 'f'][i % 4]})">${isGirlTheme() ? (i % 3 ? '♥' : '✦') : ''}</i>`).join('')}</div>` : ''; d.seen = true;
    return `${party}<div class="row"><span class="spacer"></span>${ibtn('x', L('اقفل', 'إغلاق', 'Close'), 'go', 'data-v="today"')}</div>
<div class="col" style="align-items:center;gap:12px;text-align:center;padding-top:12px"><img class="mascot-win" src="./img/intro-mascot.webp" alt="" width="172" height="150"><h1>${db.profile.gender === 'f' ? L('برافو يا بطلة', 'أحسنتِ يا بطلة', 'Well done, champ') : L('تمرين عظيم', 'تمرين رائع', 'Great workout')}</h1><p class="p">${esc(d.name)} ${L('خلص.', 'انتهى.', 'done.')}${up != null ? ' ' + (up >= 0 ? L('الحجم زاد عن المرة اللي فاتت.', 'زاد الحجم عن المرة السابقة.', 'Volume is up from last time.') : L('الحجم أقل شوية من المرة اللي فاتت.', 'الحجم أقل قليلًا من المرة السابقة.', 'Volume a bit lower than last time.')) : ''}</p></div>
<div class="row" style="gap:8px">${st(d.min + ' ' + L('د', 'د', 'min'), L('المدة', 'المدة', 'Time'))}${st(fmt(d.vol), L('كجم رفعتهم', 'كجم إجمالي', 'kg lifted'))}${st(d.sets, L('مجموعة', 'مجموعة', 'sets'))}</div>
${pr ? `<div class="card tight"><div class="row" style="gap:12px">${icon('star', 22)}<div class="col grow" style="gap:2px"><span style="font-size:15px;font-weight:700">${L('رقم جديد في ', 'رقم جديد في ', 'New best in ')}${esc(pe ? exName(pe) : liftName(pr.name))}</span><span class="p">${esc(pr.w)} ${unitT(pr.name)}${pr.r ? ` × ${esc(pr.r)}` : ''} · ${L('كان ', 'كان ', 'was ')}${pr.was}</span></div></div></div>` : ''}
${up != null ? `<div class="card tight"><div class="row" style="gap:12px">${icon(up >= 0 ? 'up' : 'down', 20, 2.2)}<span class="grow" style="font-size:14px">${L('الحجم ', 'الحجم ', 'Volume ')}${up >= 0 ? '+' : ''}${up}% ${L('عن ', 'عن ', 'vs last ')}${esc(d.name)}${L(' اللي فات', ' السابق', '')}</span></div></div>` : ''}
${d.vol ? `<button type="button" class="p xs center volhow" data-a="volHow">${L('الرقم ده بيتحسب إزاي؟', 'كيف يُحسب هذا الرقم؟', 'How is this counted?')}</button>` : ''}<div class="spacer"></div>${btn(db.profile.gender === 'f' ? L('صوّري تمرينك وشاركيه', 'صوّري تمرينكِ وشاركيه', 'Snap your workout and share') : L('صوّر تمرينك وشاركه', 'صوّر تمرينك وشاركه', 'Snap your workout and share'), 'snapDone', '', 'camera')}${btn(L('شارك كارت التمرين', 'شارك بطاقة التمرين', 'Share workout card'), 'shareDone', 'ghost sm', 'share')}${btn(L('تمام', 'تم', 'Done'), 'go', '', '', 'data-v="today"')}`;
  }
});
act('snapDone', () => { if (V.done) openSnap('workout', workoutData(V.done)); });
act('shareDone', () => {
  const d = V.done; if (!d) return; const pr = d.prs[0], min = L('دقيقة', 'دقيقة', 'min');
  const text = `HMFit · ${d.name} · ${d.min} ${min}${d.vol ? ' · ' + fmt(d.vol) + ' ' + kgT() : ''}\nhttps://hm-fit.com/`;
  const stats = [[d.min, min], ...(d.vol ? [[fmt(d.vol), L('كجم حجم', 'كجم حجم', 'kg volume')]] : []), [d.sets, L('مجموعة', 'مجموعة', 'sets')]];
  cardSheet({ kicker: L('خلّصت تمريني', 'أنهيت تمريني', 'Workout done'), title: d.name, stats, note: pr ? `${L('رقم جديد: ', 'رقم جديد: ', 'New best: ')}${liftName(pr.name).replace(/ · .*/, '')} ${pr.w} ${unitT(pr.name)}` : '' }, text).catch(e => { report(e); shareText({ text }); });
});

// 1.1.0: delete a set during the workout. Swipe the row sideways (or long-press it), and "Undo" brings it back.
// lifting the finger after a long press can send a click to the sheet that just opened and close it: swallow that one
function eatClick() {
  const no = e => { e.stopPropagation(); e.preventDefault(); }, off = () => setTimeout(() => window.removeEventListener('click', no, true), 60);
  window.addEventListener('click', no, true); window.addEventListener('pointerup', off, { once: true, capture: true }); window.addEventListener('pointercancel', off, { once: true, capture: true });
}
function setSwipe(root) {
  root.querySelectorAll('.setrow').forEach(row => {
    const j = Number((row.querySelector('[data-j]') || {}).dataset ? row.querySelector('[data-j]').dataset.j : -1); if (j < 0) return;
    let st = null, lp = null;
    const reset = () => { clearTimeout(lp); lp = null; if (st && st.moving) { row.style.transition = 'transform .18s'; row.style.transform = ''; row.classList.remove('swdel'); } st = null; };
    row.addEventListener('pointerdown', e => {
      if (e.button > 0) return; st = { x: e.clientX, y: e.clientY, moving: false };
      if (!e.target.closest('input,button')) lp = setTimeout(() => { lp = null; if (st && !st.moving) { st = null; buzz(25); eatClick(); askDelSet(j); } }, 550);
    });
    row.addEventListener('pointermove', e => {
      if (!st) return; const dx = e.clientX - st.x, dy = e.clientY - st.y;
      if (!st.moving && Math.abs(dy) > 12) { reset(); return; }
      if (!st.moving && Math.abs(dx) > 14 && Math.abs(dx) > Math.abs(dy) * 1.5) { st.moving = true; clearTimeout(lp); lp = null; if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); }
      if (st.moving) { row.style.transition = 'none'; row.style.transform = `translateX(${dx}px)`; row.classList.toggle('swdel', Math.abs(dx) > 80); }
    });
    row.addEventListener('pointerup', e => { if (st && st.moving && Math.abs(e.clientX - st.x) > 80) { st = null; clearTimeout(lp); delSet(j); return; } reset(); });
    row.addEventListener('pointercancel', reset);
    row.addEventListener('touchmove', e => { if (st && st.moving) e.preventDefault(); }, { passive: false });
  });
}
function askDelSet(j) {
  const x = curEx(), s0 = x.sets[j]; if (!s0) return;
  confirmSheet(LF('تمسح المجموعة {0}؟', 'حذف المجموعة {0}؟', 'Delete set {0}?', [j + 1]), s0.done ? L('هتتشال من أوزانك المسجلة كمان.', 'ستُحذف من أوزانك المسجلة أيضًا.', 'It is removed from your logged weights too.') : L('تقدر ترجّعها على طول لو غيرت رأيك.', 'يمكنك إرجاعها فورًا إن غيرت رأيك.', 'You can bring it back right away.'), L('امسحها', 'احذفها', 'Delete'), L('لأ', 'لا', 'No'), () => delSet(j), true);
}
function delSet(j) {
  const lv = db.live; if (!lv) return; const i = Math.min(lv.i, lv.ex.length - 1), x = lv.ex[i], s0 = x.sets[j]; if (!s0) return;
  if (x.sets.length <= 1) { rerender(); toast(L('لازم تفضل مجموعة واحدة على الأقل', 'يجب أن تبقى مجموعة واحدة على الأقل', 'At least one set has to stay')); return; }
  if (s0.done) { wUndo(hKey(x), setKg(x, s0), s0.r); if (!exHist(hKey(x)).length) delete db.prs[hKey(x)]; }
  x.sets.splice(j, 1); buzz(20); save({ local: !s0.done }); rerender();
  undoBar(LF('المجموعة {0} اتمسحت', 'حُذفت المجموعة {0}', 'Set {0} deleted', [j + 1]), () => {
    const L1 = db.live; if (!L1 || L1.ex[i] !== x) return; x.sets.splice(Math.min(j, x.sets.length), 0, s0);
    if (s0.done) wAdd(hKey(x), setKg(x, s0), s0.r, s0.drop ? 'drop' : ''); save({ local: !s0.done }); rerender();
  });
}
function undoBar(text, onUndo) {
  document.querySelectorAll('.toast.undo').forEach(t => t.remove());
  const d = document.createElement('div'); d.className = 'toast undo'; d.setAttribute('role', 'status');
  d.innerHTML = `<span>${esc(text)}</span><button type="button">${L('رجّعها', 'تراجع', 'Undo')}</button>`;
  let used = false; d.querySelector('button').onclick = () => { if (used) return; used = true; d.remove(); onUndo(); };
  document.body.appendChild(d); setTimeout(() => d.remove(), 5000);
}

// 1.1.0: the total weight lifted, explained per exercise (people found 2.5 tonnes hard to believe; it is the real sum)
act('volHow', () => {
  const d = V.done; if (!d) return; const kg = L('كجم', 'كجم', 'kg');
  sheet(`<h2>${L('إجمالي اللي رفعته', 'إجمالي ما رفعته', 'Total weight lifted')}</h2><p class="p sm">${L('لكل مجموعة علّمت عليها: الوزن × العدّات، وبعدين بنجمعهم كلهم. يعني 4 مجموعات × 10 عدّات × 50 كيلو = 2,000 كيلو. الدمبل بيتحسب بالوزن اللي كتبته، وتمارين وزن الجسم والكارديو والتسخين والبلاطات مش بتتحسب.', 'لكل مجموعة أنجزتها: الوزن × التكرارات، ثم نجمعها كلها. مثلًا 4 مجموعات × 10 تكرارات × 50 كجم = 2,000 كجم. الدمبل يُحسب بالوزن الذي كتبته، ولا تُحسب تمارين وزن الجسم والكارديو والإحماء والبلاطات.', 'For each ticked set: weight × reps, then everything is added up. So 4 sets × 10 reps × 50 kg = 2,000 kg. Dumbbells count the weight you typed; bodyweight, cardio, warm-ups and plates are left out.')}</p>
<div class="card flat">${(d.br || []).map(([nm, sets, v]) => `<div class="item" style="gap:8px"><span class="col grow" style="gap:2px;min-width:0"><span style="font-weight:600">${esc(nm)}</span><span class="p xs ltr" style="text-align:start">${esc(sets)}</span></span><b class="num ltr">${fmt(v)} ${kg}</b></div>`).join('')}<div class="item"><b class="grow">${L('المجموع', 'المجموع', 'Total')}</b><b class="num ltr">${fmt(d.vol)} ${kg}</b></div></div>`);
});
