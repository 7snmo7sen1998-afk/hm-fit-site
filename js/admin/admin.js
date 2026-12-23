// HMFit admin (website only). Owner = ADMINS in config.js (full access). Assistants = staff/{email} {perms:[section keys]}.
// Everything here writes to Firestore; the app reads config/* on start, so no code change or app update is needed.
import { FB_CONFIG, ADMINS, APPCHECK_KEY, PRICE_DEFAULT } from '../config.js';
import { icon, esc, btn, tag, fmt, toast, sheet, closeSheet, confirmSheet, toggle } from '../ui.js';
const SECTIONS = [['home', 'home', 'الرئيسية'], ['chats', 'chat', 'المحادثات'], ['users', 'user', 'المشتركين'], ['pay', 'star', 'المدفوعات'], ['offers', 'trophy', 'العروض والأكواد'], ['content', 'dumbbell', 'المحتوى'], ['texts', 'globe', 'النصوص واللغات'], ['marketing', 'bell', 'التسويق'], ['notes', 'send', 'الملاحظات'], ['errors', 'info', 'الأعطال'], ['settings', 'gear', 'الإعدادات']];
const S = { user: null, owner: false, perms: [], sec: 'home', users: null, chats: [], chat: null, unsub: null, lang: 'eg', base: {}, pack: null };
const $ = s => document.querySelector(s); const app = () => $('#adm');
let fs;
const D = 86400000, now = () => Date.now();
const day = t => t ? new Date(t).toLocaleDateString('ar-EG', { day: 'numeric', month: 'short', year: 'numeric' }) : '—';
const planName = p => ({ full: 'الكاملة', workout: 'التمارين' })[p] || 'الكاملة';
const activeSub = u => u.subUntil && u.subUntil > now() && !u.blocked;
const can = k => S.owner || S.perms.includes(k);
const A = {};
document.addEventListener('click', e => { const el = e.target.closest('[data-a]'); if (el && A[el.dataset.a]) { e.preventDefault(); A[el.dataset.a](el, e); } });
function render() {
  if (!S.user) {
    app().innerHTML = `<main class="page adm-login"><img class="adm-mascot" src="./img/intro-mascot.webp" alt="" width="660" height="574"><img class="adm-mark" src="./img/hmfit-mark.svg" alt="HMFit"><h1>لوحة الإدارة</h1><p class="p">ادخل بحساب الأدمن.</p>${btn('ادخل بجوجل', 'login', '', 'user')}<a class="btn ghost" href="./">ارجع للتطبيق</a></main>`; return;
  }
  if (!S.owner && !S.perms.length) { app().innerHTML = `<main class="page" style="max-width:420px;margin:0 auto"><h1>مش مسموح</h1><p class="p">الحساب ${esc(S.user.email)} مش أدمن.</p>${btn('خروج', 'logout', 'ghost')}</main>`; return; }
  const unread = S.chats.reduce((s, c) => s + (Number(c.unreadAdmin) || 0), 0);
  const nav = SECTIONS.filter(([k]) => can(k)).map(([k, ic, t]) => `<button class="${S.sec === k ? 'on' : ''}" data-a="sec" data-v="${k}">${icon(ic, 18)}<span>${t}</span>${k === 'chats' && unread ? `<span class="badge">${unread}</span>` : ''}</button>`).join('');
  app().innerHTML = `<div class="adm"><nav><div class="adm-brand"><img src="./img/hmfit-mark.svg" alt="HMFit"><span>لوحة الإدارة</span></div>${nav}<div class="spacer"></div><span class="small" style="padding:0 8px">${esc(S.user.email)}</span><button data-a="logout">${icon('logout', 18)}<span>خروج</span></button></nav><div class="main" id="main"><div class="skel" style="height:200px"></div></div></div>`;
  (VIEWS[S.sec] || VIEWS.home)().then(h => { const m = $('#main'); if (m) m.innerHTML = h; }).catch(e => { $('#main').innerHTML = `<p class="err">حصلت مشكلة: ${esc(e && e.message)}</p>`; });
}
A.sec = el => { S.sec = el.dataset.v; render(); };
A.login = () => { const p = new firebase.auth.GoogleAuthProvider(); firebase.auth().signInWithPopup(p).catch(e => toast('الدخول ما نفعش: ' + (e.code || e.message))); };
A.logout = () => firebase.auth().signOut();
async function loadUsers(force) {
  if (S.users && !force) return S.users;
  const q = await fs.collection('users').limit(5000).get(); S.users = q.docs.map(d => Object.assign({ _id: d.id }, d.data())); return S.users;
}
// ---------------- views ----------------
const VIEWS = {};
VIEWS.home = async () => {
  const [us, pr] = await Promise.all([loadUsers(true), fs.collection('payreq').where('status', '==', 'pending').limit(100).get()]);
  const act = us.filter(activeSub); const full = act.filter(u => u.plan !== 'workout').length;
  const soon = act.filter(u => u.subUntil < now() + 7 * D).length; const seen7 = us.filter(u => (u.lastSeen || 0) > now() - 7 * D).length;
  const unread = S.chats.reduce((s, c) => s + (Number(c.unreadAdmin) || 0), 0);
  const card = (n, t, a) => `<button class="card" ${a ? `data-a="sec" data-v="${a}"` : ''} style="cursor:${a ? 'pointer' : 'default'};color:var(--text);text-align:start"><span class="num" style="font-size:34px">${fmt(n)}</span><span class="p">${t}</span></button>`;
  return `<h1>الرئيسية</h1><div class="grid">${card(us.length, 'كل الحسابات', 'users')}${card(act.length, 'مشتركين فعّالين', 'users')}${card(full, 'الباقة الكاملة')}${card(act.length - full, 'باقة التمارين')}${card(soon, 'بيخلصوا خلال 7 أيام', 'users')}${card(seen7, 'فتحوا التطبيق آخر 7 أيام')}${card(pr.size, 'طلبات دفع مستنية', 'pay')}${card(unread, 'رسايل مش مقروءة', 'chats')}</div>
<p class="small">الأرقام من حسابات Firebase. فلوس جوجل بلاي وآب ستور بتظهر في Play Console وRevenueCat.</p>`;
};
// chats
function listenChats() {
  fs.collection('chats').orderBy('lastAt', 'desc').limit(200).onSnapshot(s => { S.chats = s.docs.map(d => Object.assign({ _id: d.id }, d.data())); if (S.sec === 'chats' || S.sec === 'home') render(); else { const b = document.querySelector('nav [data-v="chats"]'); if (b) render(); } }, () => { });
}
VIEWS.chats = async () => {
  const list = S.chats.map(c => `<button class="item" data-a="openChat" data-v="${c._id}" style="${S.chat === c._id ? 'background:var(--s2);border-radius:10px;padding:6px 8px' : ''}"><span class="col grow" style="gap:1px"><b>${esc(c.name || c.email || c._id)}</b><span class="small">${esc(c.lastText || '')}</span></span>${Number(c.unreadAdmin) > 0 ? `<span class="tag acc">${Number(c.unreadAdmin)}</span>` : ''}</button>`).join('') || '<p class="p">مفيش محادثات لسه.</p>';
  let th = '<p class="p">اختار محادثة.</p>';
  if (S.chat) {
    const c = S.chats.find(x => x._id === S.chat) || {}; const msgs = S.msgs || [];
    const quick = ['أهلًا! تحت أمرك، قولّي تفاصيل أكتر.', 'تمام، عدّلتلك الروتين، شوفه في تبويب تمرين.', 'ممتاز، كمّل كده والأسبوع الجاي نزوّد الوزن.'];
    th = `<div class="row"><h2 class="grow">${esc(c.name || c.email || '')}</h2><button class="chip" data-a="userOpen" data-v="${S.chat}">بيانات المشترك</button></div><div class="thread" id="thr">${msgs.map(m => `<div class="bubble ${m.from === 'admin' ? 'me' : 'bot'}">${esc(m.text)}<div class="small">${day(m.at)}</div></div>`).join('')}</div>
<div class="row wrap" style="gap:6px">${quick.map(q => `<button class="chip" data-a="chatQuick" data-v="${esc(q)}">${esc(q.slice(0, 28))}…</button>`).join('')}</div>
<div class="row" style="gap:8px"><textarea id="rep" class="input" rows="2" placeholder="اكتب الرد" style="min-height:60px"></textarea>${btn('ابعت', 'chatSend', '', 'send', 'style="width:auto"')}</div>`;
  }
  return `<h1>المحادثات</h1><p class="small">الشات للمشتركين بفلوس بس (أي باقة). الرد بيوصل للمشترك جوه التطبيق.</p><div class="row top" style="gap:14px;align-items:stretch"><div class="card flat" style="width:300px;flex-shrink:0;max-height:70vh;overflow:auto">${list}</div><div class="card grow">${th}</div></div>`;
};
A.openChat = el => {
  S.chat = el.dataset.v; S.msgs = []; if (S.unsub) S.unsub();
  S.unsub = fs.collection('chats').doc(S.chat).collection('messages').orderBy('at').limitToLast(200).onSnapshot(s => { S.msgs = s.docs.map(d => d.data()); render(); setTimeout(() => { const t = $('#thr'); if (t) t.scrollTop = t.scrollHeight; }, 30); });
  fs.collection('chats').doc(S.chat).set({ unreadAdmin: 0 }, { merge: true });
};
async function chatSend(text) {
  text = String(text || '').trim().slice(0, 2000); if (!text || !S.chat) return;
  const c = fs.collection('chats').doc(S.chat), t = now();
  await c.collection('messages').add({ from: 'admin', text, at: t, by: S.user.email });
  await c.set({ lastAt: t, lastText: text.slice(0, 120), unreadUser: firebase.firestore.FieldValue.increment(1), unreadAdmin: 0 }, { merge: true });
}
A.chatSend = () => { const r = $('#rep'); chatSend(r.value).then(() => { r.value = ''; }).catch(e => toast('ما اتبعتش: ' + e.message)); };
A.chatQuick = el => { const r = $('#rep'); if (r) r.value = el.dataset.v; };
// users
VIEWS.users = async () => {
  const us = await loadUsers(); const q = (S.uq || '').toLowerCase(); const f = S.uf || 'all';
  const filt = us.filter(u => (!q || String(u.email || '').toLowerCase().includes(q) || String(u.name || '').toLowerCase().includes(q)) &&
    (f === 'all' || (f === 'active' && activeSub(u)) || (f === 'soon' && activeSub(u) && u.subUntil < now() + 7 * D) || (f === 'expired' && u.subUntil && u.subUntil < now()) || (f === 'blocked' && u.blocked) || (f === 'free' && !activeSub(u))))
    .sort((a, b) => (b.lastSeen || 0) - (a.lastSeen || 0)).slice(0, 300);
  const fl = [['all', 'الكل'], ['active', 'مشتركين'], ['soon', 'بيخلصوا قريب'], ['expired', 'خلصوا'], ['free', 'مجاني'], ['blocked', 'موقوفين']];
  return `<div class="row"><h1 class="grow">المشتركين</h1>${btn('تحديث', 'usersReload', 'ghost xs', 'refresh')}</div>
<div class="row wrap" style="gap:8px"><input class="input" id="uq" placeholder="دوّر بالإيميل أو الاسم" value="${esc(S.uq || '')}" style="max-width:340px">${btn('دوّر', 'usersFind', 'soft xs', 'search')}${fl.map(([k, t]) => `<button class="chip ${f === k ? 'on' : ''}" data-a="usersFilter" data-v="${k}">${t}</button>`).join('')}</div>
<div class="card scroll" style="padding:6px"><table class="tbl"><thead><tr><th>الاسم والإيميل</th><th>الباقة</th><th>لحد</th><th>اللغة/الأكل</th><th>آخر ظهور</th><th></th></tr></thead><tbody>
${filt.map(u => `<tr><td><b>${esc(u.name || '—')}</b><div class="small ltr">${esc(u.email || u._id)}</div></td><td>${u.blocked ? tag('موقوف', 'lock') : activeSub(u) ? tag(planName(u.plan), 'acc') : tag('مجاني')}</td><td>${day(u.subUntil)}</td><td class="small">${esc(u.lang || u.region || '')} / ${esc(u.food || '')}</td><td class="small">${day(u.lastSeen)}</td><td>${btn('افتح', 'userOpen', 'soft xs', '', `data-v="${u._id}"`)}</td></tr>`).join('')}</tbody></table></div><p class="small">بيظهر أول 300 نتيجة.</p>`;
};
A.usersReload = () => { S.users = null; render(); };
A.usersFind = () => { S.uq = $('#uq').value.trim(); render(); };
A.usersFilter = el => { S.uf = el.dataset.v; render(); };
A.userOpen = async el => {
  const id = el.dataset.v; const d = await fs.collection('users').doc(id).get(); const u = Object.assign({ _id: id }, d.data() || {});
  const s = sheet(`<h2>${esc(u.name || u.email || id)}</h2><p class="small ltr">${esc(u.email || '')} · ${esc(id)}</p>
<div class="card tight"><div class="row wrap" style="gap:8px">${u.blocked ? tag('موقوف', 'lock') : activeSub(u) ? tag(planName(u.plan) + ' لحد ' + day(u.subUntil), 'acc') : tag('مجاني')}${u.storeEvent ? tag('المتجر: ' + esc(u.storeEvent)) : ''}</div><p class="small">الوزن ${esc(u.weight || '—')} · الطول ${esc(u.height || '—')} · الهدف ${esc(u.goal || '—')} · آخر ظهور ${day(u.lastSeen)}</p></div>
<h2>اديله اشتراك</h2><div class="row wrap" style="gap:8px"><select id="uPlan" class="input" style="width:auto"><option value="full">الكاملة</option><option value="workout" ${u.plan === 'workout' ? 'selected' : ''}>التمارين</option></select>${[7, 30, 90, 365].map(n => `<button class="chip" data-add="${n}">+${n} يوم</button>`).join('')}</div>
<div class="row wrap" style="gap:8px">${btn('اقفل الاشتراك دلوقتي', '', 'ghost sm', '', 'id="uEnd" style="width:auto"')}${btn(u.blocked ? 'شيل الإيقاف' : 'وقّف الحساب', '', 'ghost sm', '', 'id="uBlock" style="width:auto"')}</div>
<label class="field">ملاحظة داخلية<textarea id="uNote" class="input">${esc(u.adminNote || '')}</textarea></label>${btn('احفظ الملاحظة', '', 'soft sm', '', 'id="uNoteSave"')}
<p class="small">اشتراكات المتجر بتتجدد لوحدها من جوجل بلاي. اللي بتديه هنا بيتحسب فوق أي اشتراك.</p>`);
  const ref = fs.collection('users').doc(id); const done = m => { toast(m); S.users = null; closeSheet(); render(); };
  s.querySelectorAll('[data-add]').forEach(b => b.onclick = () => { const n = Number(b.dataset.add); const plan = s.querySelector('#uPlan').value;
    ref.set({ subUntil: Math.max(now(), u.subUntil || 0) + n * D, plan, blocked: false, actNote: now(), actBy: S.user.email }, { merge: true }).then(() => done('اتفعل ' + n + ' يوم')).catch(e => toast(e.message)); });
  s.querySelector('#uEnd').onclick = () => ref.set({ subUntil: now() - 1000 }, { merge: true }).then(() => done('الاشتراك اتقفل')).catch(e => toast(e.message));
  s.querySelector('#uBlock').onclick = () => ref.set({ blocked: !u.blocked }, { merge: true }).then(() => done(u.blocked ? 'الإيقاف اتشال' : 'الحساب اتوقف')).catch(e => toast(e.message));
  s.querySelector('#uNoteSave').onclick = () => ref.set({ adminNote: s.querySelector('#uNote').value.slice(0, 1000) }, { merge: true }).then(() => toast('اتحفظت')).catch(e => toast(e.message));
};
// manual payments (website, Egypt) — the store apps never show these
VIEWS.pay = async () => {
  const q = await fs.collection('payreq').orderBy('ts', 'desc').limit(80).get().catch(() => fs.collection('payreq').limit(80).get());
  const rows = q.docs.map(d => Object.assign({ _id: d.id }, d.data()));
  const PN = { m: 'شهري', q: '3 شهور', y: 'سنوي' }; const MT = { vf: 'فودافون كاش', ip: 'إنستاباي', pp: 'PayPal', manual: 'يدوي' };
  return `<h1>المدفوعات</h1><p class="small">طلبات الدفع اليدوي القديمة من الموقع (فودافون كاش). اشتراكات جوجل بلاي بتتفعّل لوحدها ومش محتاجة موافقة.</p>
<div class="card scroll" style="padding:6px"><table class="tbl"><thead><tr><th>المشترك</th><th>الباقة</th><th>المبلغ</th><th>الطريقة والمرجع</th><th>التاريخ</th><th>الحالة</th><th></th></tr></thead><tbody>
${rows.map(o => `<tr><td class="ltr">${esc(o.email || o._id)}</td><td>${PN[o.plan] || esc(o.plan || '')}</td><td>${esc(o.price != null ? o.price : '')} ${o.region === 'eg' ? 'ج' : '$'}</td><td class="small">${MT[o.method] || esc(o.method || '')} · ${esc(o.ref || '')}</td><td class="small">${day(o.ts)}</td><td>${o.status === 'pending' ? tag('مستني', 'acc') : o.status === 'done' ? tag('اتفعل') : tag(esc(o.status || ''), 'lock')}</td>
<td>${o.status === 'pending' ? `<div class="row" style="gap:6px">${btn('فعّل', 'payOk', 'xs', '', `data-v="${o._id}"`)}${btn('ارفض', 'payNo', 'ghost xs', '', `data-v="${o._id}"`)}</div>` : ''}</td></tr>`).join('') || '<tr><td colspan="7">مفيش طلبات.</td></tr>'}</tbody></table></div>`;
};
A.payOk = el => {
  const pid = el.dataset.v;
  fs.collection('payreq').doc(pid).get().then(d => { const o = d.data() || {}; const days = o.plan === 'y' ? 365 : o.plan === 'q' ? 90 : 30;
    confirmSheet('تفعيل ' + (o.email || '') + '؟', `هيتضاف ${days} يوم على الباقة الكاملة.`, 'فعّل', 'لأ', async () => {
      const uref = fs.collection('users').doc(pid); const u = (await uref.get()).data() || {};
      await uref.set({ subUntil: Math.max(now(), u.subUntil || 0) + days * D, plan: 'full', blocked: false, actNote: now(), actBy: S.user.email }, { merge: true });
      await fs.collection('payreq').doc(pid).set({ status: 'done', by: S.user.email, doneAt: now() }, { merge: true }); toast('اتفعل'); render(); }); });
};
A.payNo = el => { const r = prompt('سبب الرفض (بيظهر للمشترك)') || ''; fs.collection('payreq').doc(el.dataset.v).set({ status: 'rejected', reason: r.slice(0, 200), by: S.user.email, doneAt: now() }, { merge: true }).then(() => { toast('اترفض'); render(); }); };
// gift codes + store offers note
VIEWS.offers = async () => {
  const q = await fs.collection('giftCodes').limit(200).get(); const rows = q.docs.map(d => Object.assign({ _id: d.id }, d.data()));
  return `<h1>العروض والأكواد</h1>
<div class="card"><h2>أسعار وعروض المتجر</h2><p class="p">السعر والخصومات والعروض الموسمية بتتعمل من Google Play Console (Monetize > Subscriptions > Offers) ومن App Store Connect، وبتظهر في التطبيق لوحدها بعملة كل بلد. التطبيق مش فيه أسعار مكتوبة.</p></div>
<div class="card"><h2>كود هدية جديد</h2><p class="small">المشترك بيكتبه في التطبيق وبيتضافله الأيام (بيشتغل بعد رفع Cloud Functions).</p><div class="row wrap" style="gap:8px"><input class="input" id="gCode" placeholder="مثلا GYM-ALEX-01" style="max-width:220px" class="ltr"><select id="gDays" class="input" style="width:auto"><option>7</option><option selected>30</option><option>90</option><option>365</option></select><select id="gPlan" class="input" style="width:auto"><option value="full">الكاملة</option><option value="workout">التمارين</option></select><input class="input" id="gUses" type="number" value="1" min="1" style="width:90px" title="عدد مرات الاستخدام">${btn('اعمل الكود', 'giftNew', 'sm', 'plus', 'style="width:auto"')}</div></div>
<div class="card scroll" style="padding:6px"><table class="tbl"><thead><tr><th>الكود</th><th>الأيام</th><th>الباقة</th><th>اتستخدم</th><th></th></tr></thead><tbody>${rows.map(g => `<tr><td class="ltr"><b>${esc(g._id)}</b></td><td>${esc(g.days)}</td><td>${planName(g.plan)}</td><td>${esc(g.used || (g.usedBy ? 1 : 0))} / ${esc(g.maxUses || 1)}</td><td>${btn('امسح', 'giftDel', 'ghost xs', '', `data-v="${esc(g._id)}"`)}</td></tr>`).join('') || '<tr><td colspan="5">مفيش أكواد.</td></tr>'}</tbody></table></div>`;
};
A.giftNew = () => { const code = $('#gCode').value.trim().toUpperCase().replace(/[^A-Z0-9-]/g, ''); if (code.length < 4) return toast('الكود قصير');
  fs.collection('giftCodes').doc(code).set({ days: Number($('#gDays').value), plan: $('#gPlan').value, maxUses: Math.max(1, Number($('#gUses').value) || 1), used: 0, usedBy: null, createdAt: now(), by: S.user.email }).then(() => { toast('اتعمل'); render(); }).catch(e => toast(e.message)); };
A.giftDel = el => confirmSheet('تمسح الكود؟', el.dataset.v, 'امسح', 'لأ', () => fs.collection('giftCodes').doc(el.dataset.v).delete().then(render), true);
// content: exercises (hide, names, descriptions, media status) and foods (values, hide)
async function getDoc(id) { const d = await fs.collection('config').doc(id).get(); return d.exists ? d.data() : {}; }
VIEWS.content = async () => {
  const [ex, foods, content, manifest] = await Promise.all([fetch('./data/exercises.json').then(r => r.json()), fetch('./data/foods.json').then(r => r.json()), getDoc('content'), fetch('./media/manifest.json').then(r => r.ok ? r.json() : []).catch(() => [])]);
  S.ex = ex; S.foods = foods; S.content = content; const man = {}; (Array.isArray(manifest) ? manifest : manifest.items || []).forEach(m => { man[m.id] = m; });
  const hid = new Set(content.exHidden || []), fh = new Set(content.foodsHidden || []), fo = content.foods || {};
  const t = S.ctab || 'ex';
  const exRows = ex.items.filter(e => !S.cq || (e.n.eg + e.n.ar + e.n.en + e.id).toLowerCase().includes(S.cq.toLowerCase())).map(e => { const m = man[e.id];
    return `<tr><td class="ltr">${e.id}</td><td><b>${esc(e.n.eg)}</b><div class="small">${esc(e.n.en)}</div></td><td>${m ? tag(m.kind === 'video' ? 'فيديو' : 'صورة', 'acc') + (m.v ? ` <span class="small">${esc(m.v)}</span>` : '') : tag('مفيش', 'lock')}</td><td>${toggle(!hid.has(e.id), 'exHide', 'ظاهر', `data-v="${e.id}"`)}</td><td>${btn('عدّل الشرح', 'exEdit', 'soft xs', '', `data-v="${e.id}"`)}</td></tr>`; }).join('');
  const foodRows = foods.filter(f => !S.cq || (f.n.eg + f.n.en + f.id).toLowerCase().includes(S.cq.toLowerCase())).map(f => { const v = Object.assign({}, f, fo[f.id] || {});
    return `<tr><td><b>${esc(f.n.eg)}</b><div class="small">${esc(f.n.en)} · ${esc(f.ed.join(', '))}</div></td><td>${esc(f.g)}</td>${['k', 'p', 'c', 'f'].map(k => `<td><input type="number" step="0.1" value="${v[k]}" data-food="${f.id}" data-k="${k}" style="width:76px"></td>`).join('')}<td class="small">${esc(f.src || '')}</td><td>${toggle(!fh.has(f.id), 'foodHide', 'ظاهر', `data-v="${f.id}"`)}</td></tr>`; }).join('');
  return `<h1>المحتوى</h1><div class="row wrap" style="gap:8px"><button class="chip ${t === 'ex' ? 'on' : ''}" data-a="ctab" data-v="ex">التمارين (${ex.items.length})</button><button class="chip ${t === 'food' ? 'on' : ''}" data-a="ctab" data-v="food">الأكل (${foods.length})</button><input class="input" id="cq" placeholder="دوّر" value="${esc(S.cq || '')}" style="max-width:240px">${btn('دوّر', 'cFind', 'soft xs', 'search')}</div>
${t === 'ex' ? `<p class="small">الفيديو بيتغيّر بالبرومت بتاع "بدّل فيديوهات" على اللاب. هنا تخفي تمرين أو تعدّل شرحه بأي لغة.</p><div class="card scroll" style="padding:6px"><table class="tbl"><thead><tr><th>الرقم</th><th>التمرين</th><th>الميديا</th><th>ظاهر</th><th></th></tr></thead><tbody>${exRows}</tbody></table></div>`
      : `<p class="small">القيم لكل 100 جم. اللي فيه "estimate" تقديري ومحتاج مراجعة. التعديل بيوصل للتطبيق لما يفتح.</p>${btn('احفظ قيم الأكل', 'foodSave', 'sm', 'check', 'style="width:auto"')}<div class="card scroll" style="padding:6px"><table class="tbl"><thead><tr><th>الصنف</th><th>المجموعة</th><th>سعرات</th><th>بروتين</th><th>كارب</th><th>دهون</th><th>المصدر</th><th>ظاهر</th></tr></thead><tbody>${foodRows}</tbody></table></div>`}`;
};
A.ctab = el => { S.ctab = el.dataset.v; render(); };
A.cFind = () => { S.cq = $('#cq').value.trim(); render(); };
const setContent = up => fs.collection('config').doc('content').set(up, { merge: true }).then(() => toast('اتحفظ')).catch(e => toast(e.message));
A.exHide = el => { const id = el.dataset.v; const on = el.classList.contains('on'); setContent({ exHidden: on ? firebase.firestore.FieldValue.arrayUnion(id) : firebase.firestore.FieldValue.arrayRemove(id) }).then(render); };
A.foodHide = el => { const id = el.dataset.v; const on = el.classList.contains('on'); setContent({ foodsHidden: on ? firebase.firestore.FieldValue.arrayUnion(id) : firebase.firestore.FieldValue.arrayRemove(id) }).then(render); };
A.foodSave = () => { const up = {}; document.querySelectorAll('[data-food]').forEach(i => { const f = S.foods.find(x => x.id === i.dataset.food); const v = Number(i.value); if (f && isFinite(v) && v !== f[i.dataset.k]) { (up[f.id] = up[f.id] || {})[i.dataset.k] = v; } }); setContent({ foods: up }); };
A.exEdit = async el => {
  const id = el.dataset.v; const L = S.lang || 'eg'; const base = await fetch(`./data/ex-desc-${L}.json`).then(r => r.ok ? r.json() : {}).catch(() => ({}));
  const over = ((S.content.desc || {})[L] || {})[id]; const d = Object.assign({ equip: '', setup: '', move: '', cues: [], avoid: [] }, base[id] || {}, over || {});
  const e = S.ex.items.find(x => x.id === id);
  const s = sheet(`<h2>${esc(e.n.eg)} <span class="small ltr">${id}</span></h2><div class="row wrap" style="gap:6px">${['eg', 'ar', 'en'].concat((S.langList || []).map(x => x.code).filter(c => !['eg', 'ar', 'en'].includes(c))).map(c => `<button class="chip ${c === L ? 'on' : ''}" data-l="${c}">${c}</button>`).join('')}</div>
${[['equip', 'الأدوات'], ['setup', 'وضع البداية'], ['move', 'الحركة']].map(([k, t]) => `<label class="field">${t}<textarea class="input" data-k="${k}">${esc(d[k])}</textarea></label>`).join('')}
<label class="field">اعمل كده (كل سطر نقطة)<textarea class="input" data-k="cues">${esc((d.cues || []).join('\n'))}</textarea></label><label class="field">ابعد عن (كل سطر نقطة)<textarea class="input" data-k="avoid">${esc((d.avoid || []).join('\n'))}</textarea></label>${btn('احفظ', '', '', 'check', 'id="exSave"')}`);
  s.querySelectorAll('[data-l]').forEach(b => b.onclick = () => { S.lang = b.dataset.l; A.exEdit(el); });
  s.querySelector('#exSave').onclick = () => { const g = k => s.querySelector(`[data-k="${k}"]`).value; const v = { equip: g('equip'), setup: g('setup'), move: g('move'), cues: g('cues').split('\n').map(x => x.trim()).filter(Boolean), avoid: g('avoid').split('\n').map(x => x.trim()).filter(Boolean) };
    setContent({ desc: { [L]: { [id]: v } } }).then(() => { closeSheet(); }); };
};
// texts & languages
async function loadLangList() { const d = await getDoc('langs'); const base = [{ code: 'en', name: 'English', dir: 'ltr' }, { code: 'ar', name: 'العربية', dir: 'rtl' }, { code: 'eg', name: 'المصري', dir: 'rtl' }]; const list = base.concat((d.list || []).filter(x => !base.find(b => b.code === x.code))); (d.list || []).forEach(x => { const b = list.find(y => y.code === x.code); Object.assign(b, x); }); S.langList = list; return list; }
VIEWS.texts = async () => {
  const list = await loadLangList(); const L = S.tl || 'eg';
  const en = await fetch('./lang/en.json').then(r => r.json()); const base = L === 'en' ? en : await fetch(`./lang/${L}.json`).then(r => r.ok ? r.json() : { t: {} }).catch(() => ({ t: {} }));
  const over = await getDoc('lang_' + L); S.base = base; S.over = over;
  const keys = Object.keys(en.t); const q = (S.tq || '').toLowerCase(); const missingOnly = S.tmiss;
  const val = k => (over.t && over.t[k] != null) ? over.t[k] : (base.t && base.t[k] != null ? base.t[k] : '');
  const rows = keys.filter(k => (!q || k.toLowerCase().includes(q) || String(val(k)).toLowerCase().includes(q)) && (!missingOnly || !val(k))).slice(0, 250);
  const missing = keys.filter(k => !val(k)).length; const info = list.find(x => x.code === L) || {};
  return `<h1>النصوص واللغات</h1><p class="small">كل نصوص التطبيق هنا. أي تعديل أو لغة جديدة بتظهر في التطبيق أول ما يتفتح، من غير كود ولا تحديث.</p>
<div class="row wrap" style="gap:8px">${list.map(x => `<button class="chip ${x.code === L ? 'on' : ''}" data-a="tLang" data-v="${esc(x.code)}">${esc(x.name)}${x.enabled === false ? ' (مخفية)' : ''}</button>`).join('')}${btn('لغة جديدة', 'tNew', 'soft xs', 'plus')}</div>
<div class="card tight"><div class="row wrap" style="gap:10px"><b>${esc(info.name || L)}</b><span class="small">${esc(L)} · ${info.dir === 'rtl' ? 'من اليمين' : 'من الشمال'} · ناقص ${missing} نص من ${keys.length}</span><span class="spacer"></span>${!['eg', 'ar', 'en'].includes(L) ? toggle(info.enabled !== false, 'tEnable', 'ظاهرة للناس', `data-v="${esc(L)}"`) + '<span class="small">ظاهرة للناس</span>' : ''}${btn('نزّل ملف للترجمة', 'tExport', 'ghost xs', 'down')}${btn('ارفع ترجمة', 'tImport', 'ghost xs', 'up')}</div></div>
<div class="row wrap" style="gap:8px"><input class="input" id="tq" placeholder="دوّر في النصوص" value="${esc(S.tq || '')}" style="max-width:300px">${btn('دوّر', 'tFind', 'soft xs', 'search')}<button class="chip ${missingOnly ? 'on' : ''}" data-a="tMiss">الناقص بس</button>${btn('احفظ التعديلات', 'tSave', 'sm', 'check', 'style="width:auto"')}</div>
<div class="card scroll" style="padding:6px"><table class="tbl"><thead><tr><th style="width:40%">الأصل (إنجليزي)</th><th>${esc(info.name || L)}</th></tr></thead><tbody>${rows.map(k => `<tr><td class="ltr small" dir="ltr">${esc(k)}</td><td><textarea rows="1" dir="${info.dir || 'ltr'}" data-key="${esc(k)}">${esc(val(k))}</textarea></td></tr>`).join('')}</tbody></table></div><p class="small">بيظهر أول 250. دوّر عشان توصل لأي نص. أسماء التمارين والأكل للغة الجديدة: مفاتيح ex:e01 و food:rice_white و group:chest في ملف الترجمة.</p>`;
};
A.tLang = el => { S.tl = el.dataset.v; render(); };
A.tFind = () => { S.tq = $('#tq').value.trim(); render(); };
A.tMiss = () => { S.tmiss = !S.tmiss; render(); };
A.tSave = () => {
  const L = S.tl || 'eg'; const t = {};
  document.querySelectorAll('[data-key]').forEach(i => { const k = i.dataset.key; const b = S.base.t && S.base.t[k]; const o = S.over.t && S.over.t[k]; if (i.value !== (o != null ? o : (b || ''))) t[k] = i.value; });
  if (!Object.keys(t).length) return toast('مفيش تغيير');
  fs.collection('config').doc('lang_' + L).set({ t }, { merge: true }).then(() => { toast('اتحفظ ' + Object.keys(t).length + ' نص'); render(); }).catch(e => toast(e.message));
};
A.tNew = () => {
  const s = sheet(`<h2>لغة جديدة</h2><p class="p">اكتب كود اللغة (fr فرنساوي، es إسباني، pt برتغالي، tr تركي، hi هندي، id إندونيسي، de ألماني، ru روسي) واسمها بلغتها.</p>
<div class="row" style="gap:8px"><label class="field grow">الكود<input class="input ltr" id="nlC" placeholder="fr"></label><label class="field grow">الاسم بلغتها<input class="input" id="nlN" placeholder="Français"></label></div>
<label class="field">الاتجاه<select class="input" id="nlD"><option value="ltr">من الشمال لليمين</option><option value="rtl">من اليمين للشمال</option></select></label><p class="small">اللغة بتفضل مخفية لحد ما ترفع ترجمتها وتظهرها.</p>${btn('ضيف', '', '', 'plus', 'id="nlOk"')}`);
  s.querySelector('#nlOk').onclick = async () => { const code = s.querySelector('#nlC').value.trim().toLowerCase().replace(/[^a-z-]/g, ''); const name = s.querySelector('#nlN').value.trim(); if (!code || !name) return toast('اكتب الكود والاسم');
    const cur = await getDoc('langs'); const list = (cur.list || []).filter(x => x.code !== code).concat({ code, name, dir: s.querySelector('#nlD').value, locale: code, enabled: false });
    await fs.collection('config').doc('langs').set({ list }, { merge: true }); await fs.collection('config').doc('lang_' + code).set({ name, dir: s.querySelector('#nlD').value, locale: code }, { merge: true });
    closeSheet(); S.tl = code; render(); };
};
A.tEnable = async el => { const code = el.dataset.v; const cur = await getDoc('langs'); const list = (cur.list || []).map(x => x.code === code ? Object.assign({}, x, { enabled: !el.classList.contains('on') }) : x); await fs.collection('config').doc('langs').set({ list }, { merge: true }); render(); };
A.tExport = async () => {
  const L = S.tl || 'eg'; const en = await fetch('./lang/en.json').then(r => r.json()); const ex = await fetch('./data/exercises.json').then(r => r.json()); const foods = await fetch('./data/foods.json').then(r => r.json());
  const t = {}; Object.keys(en.t).forEach(k => { t[k] = (S.over.t && S.over.t[k]) || (S.base.t && S.base.t[k]) || ''; });
  if (!['eg', 'ar', 'en'].includes(L)) { ex.items.forEach(e => { t['ex:' + e.id] = (S.over.t && S.over.t['ex:' + e.id]) || ''; }); foods.forEach(f => { t['food:' + f.id] = (S.over.t && S.over.t['food:' + f.id]) || ''; }); ex.groups.forEach(g => { t['group:' + g.key] = (S.over.t && S.over.t['group:' + g.key]) || ''; }); }
  const src = { note: 'Translate every value into ' + L + '. Keys are the English source; "English|Arabic" keys share one English word with different meanings. ex:/food:/group: keys are exercise, food and muscle names (English names in _source). Keep {0} placeholders.', _source: Object.fromEntries(ex.items.map(e => ['ex:' + e.id, e.n.en]).concat(foods.map(f => ['food:' + f.id, f.n.en]), ex.groups.map(g => ['group:' + g.key, g.n.en]))), t };
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(src, null, 1)], { type: 'application/json' })); a.download = `hmfit-${L}.json`; a.click();
};
A.tImport = () => {
  const s = sheet(`<h2>ارفع ترجمة</h2><p class="p">اختار ملف JSON فيه {"t": {...}} زي اللي بينزل من "نزّل ملف للترجمة".</p><input type="file" accept=".json,application/json" id="tf" class="input">${btn('ارفع', '', '', 'up', 'id="tfOk"')}`);
  s.querySelector('#tfOk').onclick = async () => { const f = s.querySelector('#tf').files[0]; if (!f) return; try { const j = JSON.parse(await f.text()); const t = j.t || j; const clean = {}; Object.entries(t).forEach(([k, v]) => { if (typeof v === 'string' && v.trim()) clean[k] = v.slice(0, 2000); });
    await fs.collection('config').doc('lang_' + (S.tl || 'eg')).set({ t: clean }, { merge: true }); closeSheet(); toast('اترفع ' + Object.keys(clean).length + ' نص'); render(); } catch (e) { toast('الملف مش مظبوط: ' + e.message); } };
};
// errors: automatic reports from the app (js/report.js), the same fault from many people shown once
const phone = ua => { const a = /Android ([\d.]+)(?:; ([^;)]+))?/.exec(ua || ''); if (a) return 'أندرويد ' + a[1] + (a[2] && a[2] !== 'K' ? ' · ' + a[2].replace(/ Build.*/, '') : ''); const i = /OS (\d+[_\d]*) like Mac/.exec(ua || ''); return i ? 'آيفون ' + i[1].replace(/_/g, '.') : /Windows/.test(ua || '') ? 'ويندوز' : /Mac/.test(ua || '') ? 'ماك' : 'جهاز تاني'; };
VIEWS.errors = async () => {
  const q = await fs.collection('errors').orderBy('ts', 'desc').limit(500).get(); const us = await loadUsers().catch(() => []); const mail = {}; us.forEach(u => { mail[u._id] = u.email || u.name || u._id; });
  const G = {}; q.docs.forEach(d => { const o = d.data(); const [, msg, trail] = /^(.*?)(?: \[(.*)\]?)?$/s.exec(String(o.msg || '')); const k = msg + '|' + (o.src || '') + '|' + (o.line || ''); const g = G[k] = G[k] || { msg, trail: '', o, ids: [], who: new Set(), ph: new Set() }; if (!g.trail && trail) g.trail = trail.replace(/\]$/, ''); g.ids.push(d.id); if (o.uid) g.who.add(o.uid); g.ph.add(phone(o.ua)); });
  S.errG = Object.values(G); const bugs = await fs.collection('feedback').limit(300).get().catch(() => ({ docs: [] })); const nb = bugs.docs.map(d => Object.assign({ _id: d.id }, d.data())).filter(o => o.type === 'bug' && o.status !== 'done').sort((a, b) => (b.ts || 0) - (a.ts || 0)).slice(0, 50);
  return `<h1>الأعطال</h1><p class="small">الأعطال بتوصل لوحدها من موبايل أي مشترك مسجّل دخول. فيها نص العطل والشاشة ونوع الجهاز بس.</p>
<div class="card"><h2>مشاكل كتبها المشتركين (${nb.length})</h2>${nb.map(o => `<div class="item"><span class="col grow" style="gap:2px"><span>${esc(o.text || '')}</span><span class="small">${esc(o.name || '')} · ${esc(o.email || '')} · ${day(o.ts)} · ${esc(o.v || '')} · ${esc(phone(o.ua))}</span></span>${btn('اتحلت', 'bugDone', 'soft xs', 'check', `data-v="${esc(o._id)}"`)}</div>`).join('') || '<p class="p">مفيش مشاكل جديدة.</p>'}</div>
<div class="card"><h2>أعطال أوتوماتيك (${S.errG.length})</h2>${S.errG.map((g, i) => `<div class="item"><span class="col grow" style="gap:3px;min-width:0"><b class="ltr" style="word-break:break-word">${esc(g.msg)}</b><span class="small">${g.ids.length} مرة · ${g.who.size} مشترك · آخر مرة ${day(g.o.ts)} · نسخة ${esc(g.o.v || '؟')} · شاشة ${esc(g.o.view || '؟')}</span><span class="small">${esc([...g.ph].slice(0, 4).join('، '))}</span><span class="small ltr" style="word-break:break-word">${esc(g.o.src || '')}${g.o.line ? ':' + g.o.line : ''}${g.trail ? ' · ' + esc(g.trail) : ''}</span><span class="small ltr" style="word-break:break-word">${esc([...g.who].slice(0, 5).map(u => mail[u] || u).join(', '))}</span></span>${btn('انسخ', 'errCopy', 'ghost xs', '', `data-v="${i}"`)}${btn('اتحل، امسحه', 'errDel', 'soft xs', 'check', `data-v="${i}"`)}</div>`).join('') || '<p class="p">مفيش أعطال. تمام كده.</p>'}</div>`;
};
A.bugDone = el => fs.collection('feedback').doc(el.dataset.v).update({ status: 'done' }).then(render).catch(e => toast(e.message));
A.errCopy = el => { const g = S.errG[el.dataset.v]; navigator.clipboard.writeText(`${g.msg}\n${g.o.src}:${g.o.line}\nscreen: ${g.o.view} | ${g.o.v} | x${g.ids.length}\nsteps: ${g.trail}\n${[...g.ph].join(', ')}`).then(() => toast('اتنسخ')); };
A.errDel = el => { const g = S.errG[el.dataset.v]; confirmSheet('العطل ده اتحل؟', 'هيتمسح من القائمة، ولو حصل تاني هيرجع يظهر.', 'امسحه', 'لأ', async () => { for (let i = 0; i < g.ids.length; i += 400) { const b = fs.batch(); g.ids.slice(i, i + 400).forEach(id => b.delete(fs.collection('errors').doc(id))); await b.commit(); } render(); }, true); };
// notes: everything people sent from "Send a note" (with app version, phone and screen) + account deletion requests
VIEWS.notes = async () => {
  const q = await fs.collection('feedback').limit(300).get().catch(() => ({ docs: [] }));
  const all = q.docs.map(d => Object.assign({ _id: d.id }, d.data())).sort((a, b) => (b.ts || 0) - (a.ts || 0));
  const open = all.filter(o => o.status !== 'done'), done = all.filter(o => o.status === 'done').slice(0, 30);
  const dr = S.owner ? await fs.collection('delreq').limit(100).get().catch(() => ({ docs: [] })) : { docs: [] };
  const row = o => `<div class="item"><span class="col grow" style="gap:2px"><span>${o.type === 'bug' ? '🐞 ' : '💡 '}${esc(o.text || o.msg || '')}</span><span class="small">${esc(o.name || '')} · ${esc(o.email || '')} · ${day(o.ts)} · نسخة ${esc(o.v || '؟')} · ${esc(phone(o.ua))}${o.screen ? ' · شاشة ' + esc(o.screen) : ''}</span></span>${o.status !== 'done' ? btn('اتعملت', 'bugDone', 'soft xs', 'check', `data-v="${esc(o._id)}"`) : ''}</div>`;
  return `<h1>الملاحظات</h1><p class="small">اللي المشتركين بعتوه من "ابعت ملاحظة أو مشكلة". مع كل رسالة نسخة التطبيق ونوع الموبايل والشاشة اللي كان فيها.</p>
<div class="card"><h2>جديدة (${open.length})</h2>${open.map(row).join('') || '<p class="p">مفيش ملاحظات جديدة.</p>'}</div>
${done.length ? `<div class="card"><h2>اتعملت</h2>${done.map(row).join('')}</div>` : ''}
${S.owner ? `<div class="card"><h2>طلبات حذف الحساب (${dr.docs.length})</h2><p class="small">التطبيق مسح البيانات والحساب بنفسه. هنا بتمسح الباقي (محادثة الكوتش والملاحظات)، ولو الإيميل لسه ظاهر في Firebase Console > Authentication امسحه من هناك.</p>${dr.docs.map(d => { const o = d.data(); return `<div class="item"><span class="grow small ltr">${esc(o.email || d.id)} · ${day(o.ts)}</span>${btn('امسح الباقي', 'delPurge', 'soft xs', 'trash', `data-v="${esc(d.id)}"`)}</div>`; }).join('') || '<p class="p">مفيش طلبات.</p>'}</div>` : ''}`;
};
A.delPurge = el => { const uid = el.dataset.v; confirmSheet('تمسح باقي بيانات الحساب ده؟', 'محادثة الكوتش وملاحظاته وطلب الحذف. مش بيترجع.', 'امسح', 'لأ', async () => {
  try {
    const msgs = await fs.collection('chats').doc(uid).collection('messages').get(); for (let i = 0; i < msgs.docs.length; i += 400) { const b = fs.batch(); msgs.docs.slice(i, i + 400).forEach(d => b.delete(d.ref)); await b.commit(); }
    await fs.collection('chats').doc(uid).delete().catch(() => { });
    const fb = await fs.collection('feedback').where('uid', '==', uid).get().catch(() => ({ docs: [] })); for (const d of fb.docs) await d.ref.delete().catch(() => { });
    await fs.collection('users').doc(uid).delete().catch(() => { });
    await fs.collection('delreq').doc(uid).delete(); toast('اتمسح'); render();
  } catch (e) { toast(e.message); }
}, true); };
// marketing: announcement + reviews + feedback
VIEWS.marketing = async () => {
  const an = await getDoc('annc'); const list = await loadLangList();
  const rv = await fs.collection('reviews').orderBy('ts', 'desc').limit(50).get().catch(() => ({ docs: [] }));
  const fb = await fs.collection('feedback').limit(50).get().catch(() => ({ docs: [] }));
  return `<h1>التسويق</h1><div class="card"><h2>إعلان في شاشة النهارده</h2><p class="small">بيظهر فوق في التطبيق للكل، بلغة كل واحد.</p>${list.map(x => `<label class="field">${esc(x.name)}<textarea class="input" dir="${x.dir}" data-an="${esc(x.code)}">${esc((an.text || {})[x.code] || '')}</textarea></label>`).join('')}
<div class="row wrap" style="gap:10px">${toggle(!!an.active, 'anTog', 'شغّال')}<span class="small">شغّال</span><label class="field" style="flex-direction:row;align-items:center;gap:8px">لحد<input type="date" class="input" id="anUntil" value="${an.until ? new Date(an.until).toISOString().slice(0, 10) : ''}" style="width:auto"></label>${btn('احفظ الإعلان', 'anSave', 'sm', 'check', 'style="width:auto"')}</div></div>
<div class="card"><h2>آراء المشتركين</h2>${rv.docs.map(d => { const o = d.data(); return `<div class="item"><span class="grow"><b>${esc(o.name || '')}</b> <span class="small">${esc(String(o.text || '').slice(0, 140))}</span></span>${toggle(o.show !== false, 'rvTog', 'ظاهر', `data-v="${d.id}"`)}</div>`; }).join('') || '<p class="p">مفيش.</p>'}</div>
<div class="card"><h2>آراء ومشاكل اتبعتت</h2>${fb.docs.map(d => { const o = d.data(); return `<div class="item"><span class="grow small">${esc(o.email || '')} · ${esc(String(o.text || o.msg || '').slice(0, 200))}</span></div>`; }).join('') || '<p class="p">مفيش.</p>'}</div>
<div class="card"><h2>بوسترات الجيم بكود</h2><p class="p">لكل جيم كود هدية من "العروض والأكواد" (مثلا GYM-ALEX)، والبوستر عليه الكود ولينك التطبيق. البوستر نفسه بنعمله سوا لما نجهز الإطلاق.</p></div>`;
};
A.anTog = el => { el.classList.toggle('on'); };
A.anSave = () => { const text = {}; document.querySelectorAll('[data-an]').forEach(t => { if (t.value.trim()) text[t.dataset.an] = t.value.trim().slice(0, 400); }); const u = $('#anUntil').value;
  fs.collection('config').doc('annc').set({ active: document.querySelector('[data-a="anTog"]').classList.contains('on'), text, until: u ? new Date(u + 'T23:59:59').getTime() : 0, at: now() }).then(() => toast('اتحفظ')).catch(e => toast(e.message)); };
A.rvTog = el => fs.collection('reviews').doc(el.dataset.v).set({ show: !el.classList.contains('on') }, { merge: true }).then(render);
// settings: feature switches + team
VIEWS.settings = async () => {
  const f = await getDoc('features'); const staff = S.owner ? (await fs.collection('staff').get().catch(() => ({ docs: [] }))).docs : [];
  const sw = (k, t, d, def) => `<div class="item"><span class="col grow" style="gap:1px"><b>${t}</b><span class="small">${d}</span></span>${toggle(f[k] != null ? !!f[k] : def, 'featTog', t, `data-v="${k}"`)}</div>`;
  return `<h1>الإعدادات</h1><div class="card flat">${sw('coachChat', 'شات الكوتش', 'المشتركين بفلوس يكلّموك من التطبيق', true)}${sw('photo', 'تصوير الأكل', 'محتاج خدمة الذكاء الاصطناعي تتوصل الأول', true)}${sw('barcode', 'الباركود', 'من Open Food Facts', true)}</div>
${pricesCard(f.prices || {})}
<div class="card"><h2>الثيمات</h2><p class="p">ليل وليمون ببلاش، ورمل وزيتون وحديد والهوية الحالية مع أي باقة.</p></div>
${S.owner ? `<div class="card"><h2>فريق الإدارة</h2><p class="small">ضيف إيميل مساعد واختار الأقسام اللي يشوفها. انت دايمًا ليك كل الصلاحيات.</p>
${staff.map(d => `<div class="item"><span class="grow ltr">${esc(d.id)}</span><span class="small">${esc((d.data().perms || []).map(p => (SECTIONS.find(s => s[0] === p) || [0, 0, p])[2]).join('، '))}</span>${btn('امسح', 'staffDel', 'ghost xs', '', `data-v="${esc(d.id)}"`)}</div>`).join('')}
<div class="row wrap" style="gap:8px"><input class="input ltr" id="stE" placeholder="email@gmail.com" style="max-width:260px">${SECTIONS.filter(s => s[0] !== 'settings').map(([k, , t]) => `<label class="chip"><input type="checkbox" data-perm="${k}" ${['chats', 'users'].includes(k) ? 'checked' : ''}> ${t}</label>`).join('')}${btn('ضيف', 'staffAdd', 'sm', 'plus', 'style="width:auto"')}</div></div>` : ''}`;
};
// list prices the app shows when the store price is not loaded (website). The store charges what is set in Play Console.
function pricesCard(cur) {
  const cell = (c, pl, per) => { const v = cur[c] && cur[c][pl] && cur[c][pl][per]; const d = (PRICE_DEFAULT[c][pl] || {})[per];
    return `<td><input class="input ltr" style="width:90px;height:36px" inputmode="decimal" data-pr="${c}.${pl}.${per}" value="${esc(v != null ? v : (d != null ? d : ''))}" placeholder="—"></td>`; };
  const row = (c, pl, t, pers) => `<tr><td><b>${t}</b> <span class="small">${c === 'EGP' ? 'جنيه' : 'دولار'}</span></td>${['m', 'q', 'y'].map(per => pers.includes(per) ? cell(c, pl, per) : '<td class="small">—</td>').join('')}</tr>`;
  return `<div class="card"><h2>الأسعار</h2><p class="small">دي الأسعار اللي بتظهر في صفحة الباقات على الموقع، ولحد ما سعر المتجر يحمّل. المتجر بياخد السعر اللي انت حاطه في Google Play Console، فخلّيهم زي بعض. سيب الخانة فاضية عشان ما يظهرش سعر. الجنيه للي أكلهم أو لغتهم مصري، والدولار للباقي.</p>
<div class="scroll"><table class="tbl"><tr><th></th><th>شهري</th><th>3 شهور</th><th>سنوي</th></tr>${row('EGP', 'full', 'الكاملة', ['m', 'q', 'y'])}${row('EGP', 'workout', 'التمارين', ['m', 'y'])}${row('USD', 'full', 'الكاملة', ['m', 'q', 'y'])}${row('USD', 'workout', 'التمارين', ['m', 'y'])}</table></div>
${btn('احفظ الأسعار', 'pricesSave', 'sm', 'check', 'style="width:auto"')}</div>`;
}
A.pricesSave = () => {
  const out = { EGP: { full: {}, workout: {} }, USD: { full: {}, workout: {} } };
  for (const el of document.querySelectorAll('[data-pr]')) { const [c, pl, per] = el.dataset.pr.split('.'); const t = el.value.trim().replace(/,/g, ''); if (t && !(Number(t) > 0)) return toast('رقم غلط: ' + t); out[c][pl][per] = t ? Number(t) : ''; }
  fs.collection('config').doc('features').set({ prices: out }, { merge: true }).then(() => { toast('الأسعار اتحفظت'); render(); }).catch(e => toast(e.message));
};
A.featTog = el => { const on = !el.classList.contains('on'); fs.collection('config').doc('features').set({ [el.dataset.v]: on }, { merge: true }).then(render); };
A.staffAdd = () => { const e = $('#stE').value.trim().toLowerCase(); if (!/^\S+@\S+\.\S+$/.test(e)) return toast('إيميل غلط'); const perms = [...document.querySelectorAll('[data-perm]:checked')].map(x => x.dataset.perm);
  fs.collection('staff').doc(e).set({ perms, by: S.user.email, at: now() }).then(render).catch(x => toast(x.message)); };
A.staffDel = el => confirmSheet('تشيل ' + el.dataset.v + '؟', 'مش هيقدر يدخل لوحة الإدارة.', 'شيله', 'لأ', () => fs.collection('staff').doc(el.dataset.v).delete().then(render), true);
// ---------------- start ----------------
function start() {
  if (!window.firebase) { app().innerHTML = '<main class="page"><p class="err">ملفات Firebase مش موجودة (vendor/).</p></main>'; return; }
  if (!firebase.apps.length) firebase.initializeApp(FB_CONFIG);
  try { if (APPCHECK_KEY && firebase.appCheck) firebase.appCheck().activate(new firebase.appCheck.ReCaptchaEnterpriseProvider(APPCHECK_KEY), true); } catch (e) { }
  fs = firebase.firestore();
  firebase.auth().onAuthStateChanged(async u => {
    S.user = u; S.owner = !!(u && ADMINS.includes(String(u.email || '').toLowerCase())); S.perms = [];
    if (u && !S.owner) { try { const d = await fs.collection('staff').doc(String(u.email).toLowerCase()).get(); if (d.exists) S.perms = d.data().perms || []; } catch (e) { } }
    if (u && (S.owner || S.perms.length)) { if (!can(S.sec)) S.sec = SECTIONS.find(s => can(s[0]))[0]; if (can('chats')) listenChats(); }
    render();
  });
}
start();
