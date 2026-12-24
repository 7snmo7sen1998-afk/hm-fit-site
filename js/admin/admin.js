// HMFit admin (website only). Owner = ADMINS in config.js (full access). Assistants = staff/{email} {perms:[section keys]}.
// Everything here writes to Firestore; the app reads config/* on start, so no code change or app update is needed.
import { FB_CONFIG, ADMINS, APPCHECK_KEY, PRICE_DEFAULT, PRICE_V, VAPID_KEY } from '../config.js';
import { icon, esc, btn, tag, fmt, toast, sheet, closeSheet, confirmSheet, toggle } from '../ui.js';
const SECTIONS = [['home', 'home', 'الرئيسية'], ['chats', 'chat', 'المحادثات'], ['users', 'user', 'المشتركين'], ['pay', 'star', 'المدفوعات'], ['money', 'chart', 'الفلوس والتقارير'], ['notify', 'bell', 'الإشعارات'], ['offers', 'trophy', 'الأكواد والعروض'], ['control', 'gear', 'التحكم في التطبيق'], ['content', 'dumbbell', 'المحتوى'], ['texts', 'globe', 'النصوص واللغات'], ['marketing', 'spark', 'التسويق'], ['notes', 'send', 'الملاحظات'], ['health', 'info', 'صحة التطبيق'], ['audit', 'book', 'سجل اللي اتعمل'], ['settings', 'gear', 'الإعدادات']];
const S = { user: null, owner: false, perms: [], sec: (() => { try { return localStorage.getItem('hmadm_sec') || 'home'; } catch (e) { return 'home'; } })(), vc: {}, run: 0, light: (() => { try { return localStorage.getItem('hmadm_light') === '1'; } catch (e) { return false; } })(), users: null, chats: [], chat: null, unsub: null, lang: 'eg', base: {}, pack: null };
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
    app().innerHTML = `<main class="page adm-login"><img class="adm-mascot" src="./img/intro-mascot.webp" alt="" width="660" height="574"><img class="adm-mark" src="./img/hmfit-mark.svg" alt="HMFit"><h1>HMFit Admin</h1><p class="p">ادخل بحساب جوجل بتاع الإدارة.</p>${btn('دخول بجوجل', 'login', '', 'user')}</main>`;
    return;
  }
  if (!S.owner && !S.perms.length) { app().innerHTML = `<main class="page" style="max-width:420px;margin:0 auto"><h1>مش مسموح</h1><p class="p">الحساب ${esc(S.user.email)} مش في فريق HMFit Admin.</p>${btn('خروج', 'logout', 'ghost')}</main>`; return; }
  const unread = S.chats.filter(c => !isDone(c)).reduce((s, c) => s + (Number(c.unreadAdmin) || 0), 0), pend = S.pendN || 0;
  const badge = k => k === 'chats' && unread ? `<span class="badge">${unread}</span>` : k === 'pay' && pend ? `<span class="badge">${pend}</span>` : '';
  const nav = SECTIONS.filter(([k]) => can(k)).map(([k, ic, t]) => `<button class="${S.sec === k ? 'on' : ''}" data-a="sec" data-v="${k}">${icon(ic, 18)}<span>${t}</span>${badge(k)}</button>`).join('');
  const tabs = TABS.filter(k => k === 'more' || can(k)).map(k => { const s = SECTIONS.find(x => x[0] === k) || ['more', 'more', 'المزيد']; const on = k === 'more' ? !TABS.includes(S.sec) : S.sec === k; return `<button class="${on ? 'on' : ''}" data-a="${k === 'more' ? 'moreSheet' : 'sec'}" data-v="${k}" aria-label="${s[2]}">${icon(s[1], 22)}<span>${k === 'more' ? 'المزيد' : s[2]}</span>${badge(k)}</button>`; }).join('');
  if (!$('#main')) app().innerHTML = `<div class="adm"><nav><div class="adm-brand"><img src="./img/hmfit-mark.svg" alt="HMFit"><span>HMFit Admin</span></div><div id="navl"></div><div class="spacer"></div><span class="small" style="padding:0 8px">${esc(S.user.email)}</span><button data-a="logout">${icon('logout', 18)}<span>خروج</span></button></nav>
<div class="admw"><header class="atop"><img class="atop-l" src="./img/hmfit-mark.svg" alt="HMFit"><div class="asearch">${icon('search', 16)}<input id="gq" type="search" placeholder="دوّر على مشترك أو كود أو رسالة" enterkeyhint="search" autocomplete="off"></div><button class="ibtn clear" data-a="themeTog" aria-label="فاتح أو غامق">${icon('moon', 20)}</button></header><div class="main" id="main"></div></div><nav class="abot" id="abot"></nav></div>`;
  $('#navl').innerHTML = nav; $('#abot').innerHTML = tabs;
  const sec = S.sec, m = $('#main'), cached = S.vc[sec];
  m.dataset.sec = sec;
  if (cached) { m.innerHTML = cached; m.classList.add('stale'); } else if (m.dataset.shown !== sec) m.innerHTML = '<div class="skel" style="height:34px;width:40%"></div><div class="grid">' + '<div class="skel" style="height:96px"></div>'.repeat(4) + '</div><div class="skel" style="height:260px"></div>';
  m.dataset.shown = sec;
  const run = ++S.run;
  (VIEWS[sec] || VIEWS.home)().then(h => { if (run !== S.run || S.sec !== sec) return; S.vc[sec] = h; const mm = $('#main'); if (!mm) return; const keep = mm.contains(document.activeElement) && document.activeElement.matches('input,textarea,select') ? document.activeElement : null; if (keep && cached) { mm.classList.remove('stale'); return; } mm.innerHTML = h; mm.classList.remove('stale'); if (sec === 'chats') { const t = $('#thr'); if (t) t.scrollTop = t.scrollHeight; } })
    .catch(e => { if (run !== S.run) return; const mm = $('#main'); if (mm) { mm.classList.remove('stale'); mm.innerHTML = `<p class="err">حصلت مشكلة: ${esc(e && e.message)}</p>${btn('جرّب تاني', 'sec', 'soft sm', 'refresh', `data-v="${sec}" style="width:auto"`)}`; } });
}
const TABS = ['home', 'chats', 'users', 'pay', 'more'];
A.sec = el => { const v = el.dataset.v; if (S.sec !== v) window.scrollTo(0, 0); S.sec = v; try { localStorage.setItem('hmadm_sec', v); } catch (e) { } closeSheet(); render(); };
A.moreSheet = () => sheet(`<h2>كل الأقسام</h2><div class="amore">${SECTIONS.filter(([k]) => can(k) && !TABS.includes(k)).map(([k, ic, t]) => `<button data-a="sec" data-v="${k}" class="${S.sec === k ? 'on' : ''}">${icon(ic, 22)}<span>${t}</span></button>`).join('')}</div><button class="btn ghost" data-a="logout">${icon('logout', 18)}<span>خروج (${esc(S.user.email)})</span></button>`);
A.login = () => { const p = new firebase.auth.GoogleAuthProvider(); firebase.auth().signInWithPopup(p).catch(e => { if (/popup|operation-not-supported/i.test(e.code || '')) firebase.auth().signInWithRedirect(p); else toast('الدخول ما نفعش: ' + (e.code || e.message)); }); };
A.logout = () => { closeSheet(); firebase.auth().signOut(); };
A.themeTog = () => { S.light = !S.light; try { localStorage.setItem('hmadm_light', S.light ? '1' : ''); } catch (e) { } document.documentElement.dataset.admlight = S.light ? '1' : ''; document.querySelector('meta[name=theme-color]').content = S.light ? '#F4F6F3' : '#0F1211'; };
// ---------- users index (1.1.0 admin): kept on this device and refreshed with small "what changed" reads ----------
// The first open reads every user once (summary docs only); after that only users seen or changed by the store since the
// last refresh are read. Opening a section never waits for this: it shows the saved copy first.
const UKEY = 'hmadm_users_v1', UF = ['email', 'name', 'lang', 'food', 'region', 'gender', 'country', 'appV', 'plan', 'subUntil', 'blocked', 'lastSeen', 'firstSeen', 'storeEvent', 'storeEventAt', 'deleted', 'goal', 'weight', 'height', 'actNote'];
const slim = (id, d) => { const o = { _id: id }; UF.forEach(k => { if (d[k] != null && d[k] !== '') o[k] = d[k]; }); return o; };
function uSave() { try { localStorage.setItem(UKEY, JSON.stringify({ at: S.uAt, full: S.uFull, list: S.users })); } catch (e) { } }
function uLoadLocal() { if (S.users) return; try { const j = JSON.parse(localStorage.getItem(UKEY) || 'null'); if (j && j.list) { S.users = j.list; S.uAt = j.at || 0; S.uFull = j.full || 0; } } catch (e) { } }
async function uFull() {
  const out = []; let last = null;
  for (;;) { let q = fs.collection('users').orderBy(firebase.firestore.FieldPath.documentId()).limit(1000); if (last) q = q.startAfter(last); const s = await q.get(); s.docs.forEach(d => out.push(slim(d.id, d.data()))); if (s.size < 1000) break; last = s.docs[s.docs.length - 1]; }
  S.users = out; S.uAt = now(); S.uFull = now(); uSave(); return out;
}
async function uDelta() {
  const since = (S.uAt || 0) - 5 * 60000, map = {}; S.users.forEach(u => { map[u._id] = u; });
  const [a, b] = await Promise.all([fs.collection('users').where('lastSeen', '>', since).limit(2000).get(), fs.collection('users').where('storeEventAt', '>', since).limit(2000).get().catch(() => ({ docs: [] }))]);
  a.docs.concat(b.docs).forEach(d => { map[d.id] = slim(d.id, d.data()); });
  S.users = Object.values(map); S.uAt = now(); uSave();
}
let uBusy = null;
async function loadUsers(force) {
  uLoadLocal();
  if (!uBusy && (force || !S.users || !S.uFull || now() - S.uFull > 24 * 3600e3 || now() - (S.uAt || 0) > 60e3))
    uBusy = (!S.users || !S.uFull || now() - S.uFull > 24 * 3600e3 || force === 'full' ? uFull() : uDelta()).finally(() => { uBusy = null; });
  if (!S.users) await uBusy; else if (uBusy) uBusy.then(() => { if (['home', 'users', 'health', 'money'].includes(S.sec)) render(); }).catch(() => { });
  return (S.users || []).filter(u => !u.deleted);
}
const uPatch = (id, up) => { uLoadLocal(); const u = (S.users || []).find(x => x._id === id); if (u) Object.assign(u, up); uSave(); S.vc = {}; };
const uDrop = ids => { S.users = (S.users || []).filter(u => !ids.includes(u._id)); uSave(); S.vc = {}; };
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
// chats. A resolved chat opens again by itself when the subscriber writes something new
const isDone = c => !!c.resolved && !(Number(c.unreadAdmin) > 0);
function listenChats() {
  fs.collection('chats').orderBy('lastAt', 'desc').limit(200).onSnapshot(s => { S.chats = s.docs.map(d => Object.assign({ _id: d.id }, d.data())); if (S.sec === 'chats' || S.sec === 'home') render(); else { const b = document.querySelector('nav [data-v="chats"]'); if (b) render(); } }, () => { });
}
// 1.1.0: the subscriber's profile photo (small JPEG in chats/{uid}.avatar); tap to see it big
const avOk = c => c && typeof c.avatar === 'string' && /^data:image\/(jpeg|png|webp);base64,/.test(c.avatar);
const chatAv = (c, sz) => avOk(c) ? `<img src="${c.avatar}" alt="" width="${sz}" height="${sz}" style="width:${sz}px;height:${sz}px;border-radius:999px;object-fit:cover;flex-shrink:0">` : `<span style="width:${sz}px;height:${sz}px;border-radius:999px;background:var(--s2);display:inline-flex;align-items:center;justify-content:center;font-weight:700;flex-shrink:0">${esc(String(c.name || c.email || '?').trim().charAt(0))}</span>`;
A.avatarBig = el => { const c = S.chats.find(x => x._id === el.dataset.v); if (!avOk(c)) return; sheet(`<h2>${esc(c.name || c.email || '')}</h2><img src="${c.avatar}" alt="" style="width:100%;max-width:420px;border-radius:18px;display:block;margin:0 auto">`); };
VIEWS.chats = async () => {
  const list = S.chats.map(c => `<button class="item" data-a="openChat" data-v="${c._id}" style="gap:10px;${S.chat === c._id ? 'background:var(--s2);border-radius:10px;padding:6px 8px' : ''}">${chatAv(c, 36)}<span class="col grow" style="gap:1px"><b>${esc(c.name || c.email || c._id)}</b><span class="small">${esc(c.lastText || '')}</span></span>${Number(c.unreadAdmin) > 0 ? `<span class="tag acc">${Number(c.unreadAdmin)}</span>` : ''}</button>`).join('') || '<p class="p">مفيش محادثات لسه.</p>';
  let th = '<p class="p">اختار محادثة.</p>';
  if (S.chat) {
    const c = S.chats.find(x => x._id === S.chat) || {}; const msgs = S.msgs || [];
    const quick = ['أهلًا! تحت أمرك، قولّي تفاصيل أكتر.', 'تمام، عدّلتلك الروتين، شوفه في تبويب تمرين.', 'ممتاز، كمّل كده والأسبوع الجاي نزوّد الوزن.'];
    th = `<div class="row" style="gap:10px">${avOk(c) ? `<button type="button" data-a="avatarBig" data-v="${S.chat}" style="background:none;border:none;padding:0;cursor:zoom-in" aria-label="كبّر الصورة">${chatAv(c, 48)}</button>` : chatAv(c, 48)}<h2 class="grow">${esc(c.name || c.email || '')}</h2><button class="chip" data-a="userOpen" data-v="${S.chat}">بيانات المشترك</button></div><div class="thread" id="thr">${msgs.map(m => `<div class="bubble ${m.from === 'admin' ? 'me' : 'bot'}">${esc(m.text)}<div class="small">${day(m.at)}</div></div>`).join('')}</div>
<div class="row wrap" style="gap:6px">${quick.map(q => `<button class="chip" data-a="chatQuick" data-v="${esc(q)}">${esc(q.slice(0, 28))}…</button>`).join('')}</div>
<div class="row" style="gap:8px"><textarea id="rep" class="input" rows="2" placeholder="اكتب الرد" style="min-height:60px"></textarea>${btn('ابعت', 'chatSend', '', 'send', 'style="width:auto"')}</div>`;
  }
  return `<h1>المحادثات</h1><p class="small">الشات للمشتركين بفلوس بس (أي باقة). الرد بيوصل للمشترك جوه التطبيق.</p><div class="row top" style="gap:14px;align-items:stretch"><div class="card flat" style="width:300px;flex-shrink:0;max-height:70vh;overflow:auto">${list}</div><div class="card grow">${th}</div></div>`;
};
A.openChat = el => {
  S.chat = el.dataset.v; S.msgs = []; S.vc.chats = null; if (S.unsub) S.unsub();
  S.unsub = fs.collection('chats').doc(S.chat).collection('messages').orderBy('at').limitToLast(200).onSnapshot(s => { S.msgs = s.docs.map(d => d.data()); render(); setTimeout(() => { const t = $('#thr'); if (t) t.scrollTop = t.scrollHeight; }, 30); });
  const c0 = S.chats.find(x => x._id === S.chat) || {};
  fs.collection('chats').doc(S.chat).set(c0.resolved && !isDone(c0) ? { unreadAdmin: 0, resolved: false } : { unreadAdmin: 0 }, { merge: true });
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
  const keys = Object.keys(en.t).filter(Boolean); const q = (S.tq || '').toLowerCase(); const missingOnly = S.tmiss;
  const val = k => (over.t && over.t[k] != null) ? over.t[k] : (base.t && base.t[k] != null ? base.t[k] : '');
  const rows = keys.filter(k => (!q || k.toLowerCase().includes(q) || String(val(k)).toLowerCase().includes(q)) && (!missingOnly || !val(k))).slice(0, 250);
  const missing = keys.filter(k => !val(k)).length; const info = list.find(x => x.code === L) || {};
  const fem = L === 'eg' || L === 'ar'; const fval = k => (over.tfe && over.tfe[k] != null) ? over.tfe[k] : ((base.tf || {})[val(k)] || '');
  return `<h1>النصوص واللغات</h1><p class="small">كل نصوص التطبيق هنا. أي تعديل أو لغة جديدة بتظهر في التطبيق أول ما يتفتح، من غير كود ولا تحديث.</p>
<div class="row wrap" style="gap:8px">${list.map(x => `<button class="chip ${x.code === L ? 'on' : ''}" data-a="tLang" data-v="${esc(x.code)}">${esc(x.name)}${x.enabled === false ? ' (مخفية)' : ''}</button>`).join('')}${btn('لغة جديدة', 'tNew', 'soft xs', 'plus')}</div>
<div class="card tight"><div class="row wrap" style="gap:10px"><b>${esc(info.name || L)}</b><span class="small">${esc(L)} · ${info.dir === 'rtl' ? 'من اليمين' : 'من الشمال'} · ناقص ${missing} نص من ${keys.length}</span><span class="spacer"></span>${!['eg', 'ar', 'en'].includes(L) ? toggle(info.enabled !== false, 'tEnable', 'ظاهرة للناس', `data-v="${esc(L)}"`) + '<span class="small">ظاهرة للناس</span>' : ''}${btn('نزّل ملف للترجمة', 'tExport', 'ghost xs', 'down')}${btn('ارفع ترجمة', 'tImport', 'ghost xs', 'up')}</div></div>
<div class="row wrap" style="gap:8px"><input class="input" id="tq" placeholder="دوّر في النصوص" value="${esc(S.tq || '')}" style="max-width:300px">${btn('دوّر', 'tFind', 'soft xs', 'search')}<button class="chip ${missingOnly ? 'on' : ''}" data-a="tMiss">الناقص بس</button>${btn('احفظ التعديلات', 'tSave', 'sm', 'check', 'style="width:auto"')}</div>
<div class="card scroll" style="padding:6px"><table class="tbl"><thead><tr><th style="width:${fem ? 30 : 40}%">الأصل (إنجليزي)</th><th>${esc(info.name || L)}</th>${fem ? '<th>للبنات (صيغة المؤنث)</th>' : ''}</tr></thead><tbody>${rows.map(k => `<tr><td class="ltr small" dir="ltr">${esc(k)}</td><td><textarea rows="1" dir="${info.dir || 'ltr'}" data-key="${esc(k)}">${esc(val(k))}</textarea></td>${fem ? `<td><textarea rows="1" dir="rtl" data-fkey="${esc(k)}" placeholder="زي اللي جنبه">${esc(fval(k))}</textarea></td>` : ''}</tr>`).join('')}</tbody></table></div>${fem ? '<p class="small">خانة "للبنات" بتظهر للمشتركات اللي اختاروا تمرين البنات. لو فاضية، بيظهر النص العادي.</p>' : ''}<p class="small">بيظهر أول 250. دوّر عشان توصل لأي نص. أسماء التمارين والأكل للغة الجديدة: مفاتيح ex:e01 و food:rice_white و group:chest في ملف الترجمة.</p>`;
};
A.tLang = el => { S.tl = el.dataset.v; render(); };
A.tFind = () => { S.tq = $('#tq').value.trim(); render(); };
A.tMiss = () => { S.tmiss = !S.tmiss; render(); };
A.tSave = () => {
  const L = S.tl || 'eg'; const t = {};
  document.querySelectorAll('[data-key]').forEach(i => { const k = i.dataset.key; const b = S.base.t && S.base.t[k]; const o = S.over.t && S.over.t[k]; if (i.value !== (o != null ? o : (b || ''))) t[k] = i.value; });
  const tfe = {}; document.querySelectorAll('[data-fkey]').forEach(i => { const k = i.dataset.fkey; const v0 = (S.over.t && S.over.t[k] != null) ? S.over.t[k] : ((S.base.t || {})[k] || ''); const was = (S.over.tfe && S.over.tfe[k] != null) ? S.over.tfe[k] : ((S.base.tf || {})[v0] || ''); if (i.value !== was) tfe[k] = i.value; });
  const n = Object.keys(t).length + Object.keys(tfe).length; if (!n) return toast('مفيش تغيير');
  fs.collection('config').doc('lang_' + L).set(Object.keys(tfe).length ? { t, tfe } : { t }, { merge: true }).then(() => { toast('اتحفظ ' + n + ' نص'); render(); }).catch(e => toast(e.message));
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
// ---------------- HMFit messages (push to everyone who has the app) ----------------
// broadcasts/{id} = { msg: { eg: {t, b, tf, bf}, ar: {...}, en: {t, b} }, aud: { who, gender, uid }, route, sendAt, status, by, createdAt }
// The Cloud Function "broadcastSend" sends it (now, or at sendAt) and fills sent / failed / total / sentAt.
const NL = [['eg', 'مصري', 'rtl'], ['ar', 'عربي فصحى', 'rtl'], ['en', 'English', 'ltr']];
const WHO = [['all', 'الكل'], ['paid', 'كل المشتركين'], ['full', 'الباقة الكاملة'], ['workout', 'باقة التمارين'], ['free', 'المجاني']];
const GEN = [['', 'الكل'], ['m', 'الشباب'], ['f', 'البنات']];
const ROUTES_N = [['', 'صندوق الرسايل'], ['plans', 'الباقات'], ['train', 'التمرين'], ['food', 'الأكل'], ['body', 'جسمي'], ['coach', 'شات الكوتش'], ['today', 'الرئيسية']];
const ST = { queued: ['مستني', ''], sending: ['بيتبعت', 'acc'], sent: ['اتبعت', 'acc'], cancelled: ['اتلغى', ''], failed: ['ما اتبعتش', 'lock'] };
const nfBlank = () => ({ eg: { t: '', b: '', tf: '', bf: '' }, ar: { t: '', b: '', tf: '', bf: '' }, en: { t: '', b: '' }, who: 'all', gender: '', route: '', when: 'now', at: '' });
function nfMatch(b, me) { // same rules as js/push.js and the Cloud Function
  const a = b.aud || {}; if (a.uid) return me.uid === a.uid; if (a.uids) return a.uids.includes(me.uid);
  const m = b.msg && b.msg[me.lang]; if (!m || !(m.t || m.b)) return false;
  if (a.gender && a.gender !== me.gender) return false;
  const w = a.who || 'all'; if (w === 'paid' && me.plan === 'free') return false; if (w === 'free' && me.plan !== 'free') return false; if ((w === 'full' || w === 'workout') && me.plan !== w) return false;
  return true;
}
const audText = a => { const w = (WHO.find(x => x[0] === (a.who || 'all')) || [0, 'الكل'])[1], g = a.gender ? (GEN.find(x => x[0] === a.gender) || [0, ''])[1] : ''; return g ? ((a.who || 'all') === 'all' ? 'كل ' + g : `${w} من ${g}`) : (w === 'الكل' ? 'كل اللي عندهم التطبيق' : w); };
const nfFilled = l => { const m = (S.nf || nfBlank())[l]; return !!(m && m.t.trim() && m.b.trim()); };
function nfDoc(test) {
  const f = S.nf, msg = {};
  NL.forEach(([l]) => { if (!nfFilled(l)) return; const m = f[l]; msg[l] = { t: m.t.trim().slice(0, 80), b: m.b.trim().slice(0, 300) }; if (l !== 'en') { if (m.tf.trim()) msg[l].tf = m.tf.trim().slice(0, 80); if (m.bf.trim()) msg[l].bf = m.bf.trim().slice(0, 300); } });
  const at = f.when === 'later' && f.at ? new Date(f.at).getTime() : 0;
  return { msg, aud: test ? { uid: S.user.uid } : { who: f.who, gender: f.gender }, route: f.route, sendAt: test ? 0 : at, status: 'queued', by: S.user.email, createdAt: now() };
}
function nfPreview() {
  const l = S.nfl || 'eg', m = S.nf[l], dir = (NL.find(x => x[0] === l) || [])[2];
  const one = (t, b, cap) => `<div class="nfp"><span class="small">${cap}</span><div class="nfn" dir="${dir}"><img src="./img/hmfit-mark.svg" alt=""><div class="grow"><div class="row" style="gap:6px"><b>${esc(t || 'العنوان')}</b><span class="small" style="margin-inline-start:auto">HMFit · دلوقتي</span></div><span>${esc(b || 'نص الرسالة')}</span></div></div></div>`;
  return one(m.t, m.b, 'كده هتظهر على الموبايل') + (l !== 'en' && (m.tf || m.bf) ? one(m.tf || m.t, m.bf || m.b, 'وكده للبنات') : '');
}
VIEWS.notify = async () => {
  if (!S.nf) S.nf = nfBlank(); const f = S.nf, l = S.nfl || 'eg', m = f[l], dir = (NL.find(x => x[0] === l) || [])[2];
  const log = await fs.collection('broadcasts').orderBy('createdAt', 'desc').limit(30).get().catch(() => ({ docs: [] }));
  const chips = (list, key) => `<div class="row wrap" style="gap:8px">${list.map(([v, t]) => `<button class="chip ${f[key] === v ? 'on' : ''}" data-a="nfSet" data-k="${key}" data-v="${v}">${t}</button>`).join('')}</div>`;
  const fem = l === 'en' ? '' : `<details class="nfem" ${m.tf || m.bf ? 'open' : ''}><summary>صيغة البنات (اختياري)</summary><p class="small">لو سبتها فاضية البنات هيوصلهم نفس الكلام.</p><label class="field">العنوان للبنات<input class="input" dir="${dir}" maxlength="80" data-nf="tf" value="${esc(m.tf)}"></label><label class="field">الرسالة للبنات<textarea class="input" dir="${dir}" maxlength="300" rows="3" data-nf="bf">${esc(m.bf)}</textarea></label></details>`;
  const stale = log.docs.some(d => { const o = d.data(); return o.status === 'queued' && (o.sendAt || o.createdAt) < now() - 12 * 60000; });
  const rows = log.docs.map(d => { const o = d.data(), st = ST[o.status] || [o.status, ''], first = (o.msg && (o.msg.eg || o.msg.ar || o.msg.en)) || {};
    const aud = o.aud && o.aud.uid ? 'تجربة ليك' : `${audText(o.aud || {})} · ${Object.keys(o.msg || {}).map(k => (NL.find(x => x[0] === k) || [0, k])[1]).join('، ')}`;
    const when = o.status === 'sent' ? 'اتبعتت ' + day(o.sentAt) + ' ' + new Date(o.sentAt).toLocaleTimeString('ar-EG', { hour: 'numeric', minute: '2-digit' }) : o.sendAt ? 'ميعادها ' + day(o.sendAt) + ' ' + new Date(o.sendAt).toLocaleTimeString('ar-EG', { hour: 'numeric', minute: '2-digit' }) : 'دلوقتي';
    return `<div class="item" style="align-items:flex-start"><span class="grow"><b>${esc(first.t || '')}</b><br><span class="small">${esc(String(first.b || '').slice(0, 110))}</span><br><span class="small">${aud} · ${when}${o.status === 'sent' ? ` · وصلت لـ ${fmt(o.sent || 0)} جهاز${o.failed ? ` (${fmt(o.failed)} ما وصلتش)` : ''}` : ''}${o.error ? ' · ' + esc(o.error) : ''}</span></span>${tag(st[0], st[1])}<span class="row" style="gap:4px">${btn('كرّر', 'nfDup', 'ghost xs', '', `data-v="${d.id}"`)}${o.status === 'queued' ? btn('الغي', 'nfCancel', 'ghost xs', '', `data-v="${d.id}"`) : btn('امسح', 'nfDel', 'ghost xs', '', `data-v="${d.id}"`)}</span></div>`; }).join('');
  return `<h1>الإشعارات</h1><p class="p">رسالة توصل كإشعار لكل اللي عندهم التطبيق، حتى لو قافلينه، وبتتحفظ كمان في "رسايل HMFit" جوه التطبيق للي فاتته.</p>
${stale ? `<div class="card" style="border-color:var(--danger,#e5484d)"><b>فيه رسالة مستنية من أكتر من 10 دقايق.</b><p class="small">ده معناه إن فانكشن الإرسال لسه مش شغالة: اتأكد إن باقة Blaze متفعلة وإن الفانكشنز اترفعت (الخطوات في صفحة التحديث).</p></div>` : ''}
<div class="nfgrid"><div class="card"><h2>الرسالة</h2><div class="row wrap" style="gap:8px">${NL.map(([k, t]) => `<button class="chip ${l === k ? 'on' : ''}" data-a="nfLang" data-v="${k}">${t}${nfFilled(k) ? ' ✓' : ''}</button>`).join('')}</div>
<p class="small">اكتب بكل لغة عايزها توصل. اللغة اللي تسيبها فاضية، اللي مختارينها في التطبيق مش هيوصلهم حاجة.</p>
<label class="field">العنوان<input class="input" dir="${dir}" maxlength="80" data-nf="t" value="${esc(m.t)}" placeholder="${l === 'en' ? 'New: workout photos' : 'جديد: صوّر تمرينك وشاركه'}"></label>
<label class="field">الرسالة<textarea class="input" dir="${dir}" maxlength="300" rows="4" data-nf="b" placeholder="${l === 'en' ? 'Finish a workout and share it with your stats.' : 'خلّص تمرينك وشارك صورتك بأرقامك على انستجرام وواتساب.'}">${esc(m.b)}</textarea></label>${fem}
<h2>توصل لمين</h2>${chips(WHO, 'who')}${chips(GEN, 'gender')}
<h2>لما يدوس عليها تفتح على</h2><select class="input" data-nfs="route" style="width:auto">${ROUTES_N.map(([v, t]) => `<option value="${v}" ${f.route === v ? 'selected' : ''}>${t}</option>`).join('')}</select>
<h2>الميعاد</h2><div class="row wrap" style="gap:8px"><button class="chip ${f.when === 'now' ? 'on' : ''}" data-a="nfSet" data-k="when" data-v="now">دلوقتي</button><button class="chip ${f.when === 'later' ? 'on' : ''}" data-a="nfSet" data-k="when" data-v="later">في ميعاد</button>${f.when === 'later' ? `<input type="datetime-local" class="input ltr" data-nfs="at" value="${esc(f.at)}" style="width:auto">` : ''}</div>
${f.when === 'later' ? '<p class="small">بتتبعت في خلال 5 دقايق من الميعاد، بتوقيت جهازك.</p>' : ''}
<div class="row wrap" style="gap:8px;margin-top:6px">${btn('احسب هتوصل لكام', 'nfCount', 'ghost sm', 'chart', 'style="width:auto"')}${btn('ابعت تجربة ليا', 'nfTest', 'ghost sm', 'send', 'style="width:auto"')}${btn(f.when === 'later' ? 'حدد الميعاد' : 'ابعت', 'nfSend', 'sm', 'send', 'style="width:auto"')}</div><div id="nfCnt" class="small">${S.nfCnt || ''}</div></div>
<div class="card"><h2>المعاينة</h2><div id="nfPrev">${nfPreview()}</div><p class="small">الأندرويد بيعرض حوالي 40 حرف من العنوان وسطرين من الرسالة قبل ما يتفتح، فخلي أهم كلمة في الأول.</p></div></div>
<div class="card"><h2>اللي اتبعت</h2>${rows || '<p class="p">لسه مفيش رسايل.</p>'}</div>`;
};
document.addEventListener('input', e => { const el = e.target; if (!S.nf) return;
  if (el.dataset.nf) { S.nf[S.nfl || 'eg'][el.dataset.nf] = el.value; const p = $('#nfPrev'); if (p) p.innerHTML = nfPreview(); S.nfCnt = ''; }
  if (el.dataset.nfs) { S.nf[el.dataset.nfs] = el.value; } });
document.addEventListener('change', e => { const el = e.target; if (S.nf && el.dataset.nfs) S.nf[el.dataset.nfs] = el.value; });
A.nfLang = el => { S.nfl = el.dataset.v; render(); };
A.nfSet = el => { S.nf[el.dataset.k] = el.dataset.v; S.nfCnt = ''; render(); };
A.nfCount = async el => {
  el.disabled = true; const c = $('#nfCnt'); if (c) c.textContent = 'بحسب…';
  try {
    const [toks, us] = await Promise.all([fs.collection('pushTokens').limit(20000).get(), loadUsers()]);
    const um = {}; us.forEach(u => { um[u._id] = u; }); const b = nfDoc(false); let n = 0; const by = { android: 0, ios: 0, web: 0 }, miss = {};
    toks.docs.forEach(d => { const t = d.data(), u = t.uid && um[t.uid]; const me = { uid: t.uid || '', lang: ['eg', 'ar', 'en'].includes(t.lang) ? t.lang : 'en', gender: t.gender || '', plan: u && activeSub(u) ? (u.plan === 'workout' ? 'workout' : 'full') : 'free' };
      if (nfMatch(b, me)) { n++; by[t.plat] = (by[t.plat] || 0) + 1; } else if (!nfFilled(me.lang)) miss[me.lang] = (miss[me.lang] || 0) + 1; });
    const ms = Object.entries(miss).map(([k, v]) => `${fmt(v)} لغتهم ${(NL.find(x => x[0] === k) || [0, k])[1]} وانت ما كتبتش بيها`).join('، ');
    S.nfCnt = `هتوصل لحوالي <b>${fmt(n)}</b> جهاز (أندرويد ${fmt(by.android)}، آيفون ${fmt(by.ios)}، الموقع ${fmt(by.web)}) من ${fmt(toks.size)} جهاز مفعّل الإشعارات.${ms ? '<br>' + ms + '.' : ''}`;
  } catch (e) { S.nfCnt = 'ما قدرناش نحسب: ' + esc(e.message); }
  const c2 = $('#nfCnt'); if (c2) c2.innerHTML = S.nfCnt; el.disabled = false;
};
function nfCheck() {
  if (!NL.some(([k]) => nfFilled(k))) { toast('اكتب عنوان ورسالة بلغة واحدة على الأقل'); return false; }
  const half = NL.find(([k]) => { const m = S.nf[k]; return (m.t.trim() || m.b.trim()) && !nfFilled(k); }); if (half) { toast(`اكمل العنوان والرسالة بالـ${half[1]} أو امسحهم`); return false; }
  if (S.nf.when === 'later') { const t = S.nf.at ? new Date(S.nf.at).getTime() : 0; if (!t || t < now() + 60000) { toast('اختار ميعاد بعد دقيقة على الأقل'); return false; } }
  return true;
}
A.nfTest = () => { if (!nfCheck()) return; fs.collection('broadcasts').add(nfDoc(true)).then(() => { toast('اتبعتت تجربة لحسابك. بتوصل لو فاتح التطبيق على موبايلك بنفس الحساب ومشغّل الإشعارات.', 5000); render(); }).catch(e => toast(e.message)); };
A.nfSend = () => {
  if (!nfCheck()) return; const d = nfDoc(false), langs = Object.keys(d.msg).map(k => (NL.find(x => x[0] === k) || [0, k])[1]).join('، ');
  const who = audText(d.aud);
  confirmSheet(d.sendAt ? 'تحدد ميعاد الرسالة دي؟' : 'تبعت الرسالة دي دلوقتي؟', `هتوصل لـ: ${who}. اللغات: ${langs}.${S.nfCnt ? ' ' + S.nfCnt.replace(/<[^>]+>/g, '') : ''} الإشعار بعد ما يتبعت ما ينفعش يترجع.`, d.sendAt ? 'حدد الميعاد' : 'ابعت', 'لأ', () =>
    fs.collection('broadcasts').add(d).then(() => { log('broadcast', '', Object.values(d.msg)[0].t); toast(d.sendAt ? 'اتحدد الميعاد' : 'بتتبعت دلوقتي'); S.nf = nfBlank(); S.nfCnt = ''; render(); }).catch(e => toast('ما اتبعتتش: ' + e.message)));
};
A.nfDup = async el => { const o = (await fs.collection('broadcasts').doc(el.dataset.v).get()).data() || {}; const f = nfBlank();
  NL.forEach(([k]) => { const m = (o.msg || {})[k]; if (m) Object.assign(f[k], { t: m.t || '', b: m.b || '' }, k === 'en' ? {} : { tf: m.tf || '', bf: m.bf || '' }); });
  if (o.aud && !o.aud.uid) { f.who = o.aud.who || 'all'; f.gender = o.aud.gender || ''; } f.route = o.route || ''; S.nf = f; S.nfCnt = ''; render(); window.scrollTo({ top: 0, behavior: 'smooth' }); };
A.nfCancel = el => confirmSheet('تلغي الرسالة دي؟', 'مش هتتبعت.', 'الغي', 'لأ', () => fs.collection('broadcasts').doc(el.dataset.v).update({ status: 'cancelled' }).then(render).catch(e => toast(e.message)));
A.nfDel = el => confirmSheet('تمسحها من السجل؟', 'اللي وصلهم الإشعار مش هيتأثروا، بس هتختفي من رسايل HMFit جوه التطبيق مع أول تحديث للصندوق.', 'امسح', 'لأ', () => fs.collection('broadcasts').doc(el.dataset.v).delete().then(render).catch(e => toast(e.message)));
VIEWS.marketing = async () => {
  const an = await getDoc('annc'); const list = await loadLangList();
  const rv = await fs.collection('reviews').orderBy('ts', 'desc').limit(50).get().catch(() => ({ docs: [] }));
  const fb = await fs.collection('feedback').limit(50).get().catch(() => ({ docs: [] }));
  return `<h1>التسويق</h1><div class="card"><h2>بانر في الرئيسية</h2><p class="p">البانر والعروض اتنقلوا لقسم "التحكم في التطبيق" وبقى ليهم تاريخ بداية ونهاية وزرار.</p>${btn('افتح التحكم في التطبيق', 'sec', 'soft sm', 'gear', 'data-v="control" style="width:auto"')}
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
${pricesCard(f.prices && f.prices.v === PRICE_V ? f.prices : {}, !!(f.prices && f.prices.v !== PRICE_V))}
<div class="card"><h2>الثيمات</h2><p class="p">ليل وليمون ببلاش، ورمل وزيتون وحديد والهوية الحالية مع أي باقة.</p></div>
${S.owner ? `<div class="card"><h2>فريق الإدارة</h2><p class="small">ضيف إيميل مساعد واختار الأقسام اللي يشوفها. انت دايمًا ليك كل الصلاحيات.</p>
${staff.map(d => `<div class="item"><span class="grow ltr">${esc(d.id)}</span><span class="small">${esc((d.data().perms || []).map(p => (SECTIONS.find(s => s[0] === p) || [0, 0, p])[2]).join('، '))}</span>${btn('امسح', 'staffDel', 'ghost xs', '', `data-v="${esc(d.id)}"`)}</div>`).join('')}
<div class="row wrap" style="gap:8px"><input class="input ltr" id="stE" placeholder="email@gmail.com" style="max-width:260px">${SECTIONS.filter(s => s[0] !== 'settings').map(([k, , t]) => `<label class="chip"><input type="checkbox" data-perm="${k}" ${['chats', 'users'].includes(k) ? 'checked' : ''}> ${t}</label>`).join('')}${btn('ضيف', 'staffAdd', 'sm', 'plus', 'style="width:auto"')}</div></div>` : ''}`;
};
// list prices the app shows when the store price is not loaded (website). The store charges what is set in Play Console.
function pricesCard(cur, stale) {
  const cell = (c, pl, per) => { const v = cur[c] && cur[c][pl] && cur[c][pl][per]; const d = (PRICE_DEFAULT[c][pl] || {})[per];
    return `<td><input class="input ltr" style="width:90px;height:36px" inputmode="decimal" data-pr="${c}.${pl}.${per}" value="${esc(v != null ? v : (d != null ? d : ''))}" placeholder="—"></td>`; };
  const row = (c, pl, t, pers) => `<tr><td><b>${t}</b> <span class="small">${c === 'EGP' ? 'جنيه' : 'دولار'}</span></td>${['m', 'q', 'y'].map(per => pers.includes(per) ? cell(c, pl, per) : '<td class="small">—</td>').join('')}</tr>`;
  return `<div class="card"><h2>الأسعار</h2><p class="small">دي الأسعار اللي بتظهر في صفحة الباقات على الموقع، ولحد ما سعر المتجر يحمّل. المتجر بياخد السعر اللي انت حاطه في Google Play Console، فخلّيهم زي بعض. سيب الخانة فاضية عشان ما يظهرش سعر. الجنيه للي أكلهم أو لغتهم مصري، والدولار للباقي.</p>
${stale ? '<p class="small" style="color:var(--warn,#f5a524)">كان فيه أسعار متسجّلة قبل كده بالنظام القديم، والتطبيق مبقاش بياخدها. اللي قدامك دلوقتي هي الأسعار الجديدة. لو عاوز تغيّر حاجة غيّرها واحفظ.</p>' : ''}
<div class="scroll"><table class="tbl"><tr><th></th><th>شهري</th><th>3 شهور</th><th>سنوي</th></tr>${row('EGP', 'full', 'الكاملة', ['m', 'q', 'y'])}${row('EGP', 'workout', 'التمارين', ['m', 'q', 'y'])}${row('USD', 'full', 'الكاملة', ['m', 'q', 'y'])}${row('USD', 'workout', 'التمارين', ['m', 'q', 'y'])}</table></div>
${btn('احفظ الأسعار', 'pricesSave', 'sm', 'check', 'style="width:auto"')}</div>`;
}
A.pricesSave = () => {
  const out = { v: PRICE_V, EGP: { full: {}, workout: {} }, USD: { full: {}, workout: {} } };
  for (const el of document.querySelectorAll('[data-pr]')) { const [c, pl, per] = el.dataset.pr.split('.'); const t = el.value.trim().replace(/,/g, ''); if (t && !(Number(t) > 0)) return toast('رقم غلط: ' + t); out[c][pl][per] = t ? Number(t) : ''; }
  fs.collection('config').doc('features').set({ prices: out }, { merge: true }).then(() => { toast('الأسعار اتحفظت'); render(); }).catch(e => toast(e.message));
};
A.featTog = el => { const on = !el.classList.contains('on'); fs.collection('config').doc('features').set({ [el.dataset.v]: on }, { merge: true }).then(render); };
A.staffAdd = () => { const e = $('#stE').value.trim().toLowerCase(); if (!/^\S+@\S+\.\S+$/.test(e)) return toast('إيميل غلط'); const perms = [...document.querySelectorAll('[data-perm]:checked')].map(x => x.dataset.perm);
  fs.collection('staff').doc(e).set({ perms, by: S.user.email, at: now() }).then(render).catch(x => toast(x.message)); };
A.staffDel = el => confirmSheet('تشيل ' + el.dataset.v + '؟', 'مش هيقدر يدخل لوحة الإدارة.', 'شيله', 'لأ', () => fs.collection('staff').doc(el.dataset.v).delete().then(render), true);
// ================= HMFit Admin 1.1.0: faster, simpler, everything in one place =================
const log = (act, target = '', detail = '') => fs.collection('audit').add({ by: S.user.email, act, target: String(target).slice(0, 200), detail: String(detail).slice(0, 300), at: now() }).catch(() => { });
async function serverOn() { // the Cloud Functions write a heartbeat every 5 minutes once they are deployed (needs Blaze)
  if (S.srvAt && now() - S.srvAt < 120000) return S.srv;
  try { const d = await fs.collection('config').doc('server').get(); S.srv = !!(d.exists && d.data().alive > now() - 20 * 60000); } catch (e) { S.srv = false; }
  S.srvAt = now(); return S.srv;
}
const blazeNote = t => `<div class="blz">${icon('info', 16)}<span>${t || 'محتاج Blaze: هيشتغل لوحده أول ما تفعّل Blaze وClaude Code يرفع الفانكشنز.'}</span></div>`;
const money = (n, c) => (c === 'EGP' ? Math.round(n).toLocaleString('en-US') + ' ج' : '$' + (Math.round(n * 100) / 100).toLocaleString('en-US'));
const ago = t => { if (!t) return '—'; const m = Math.round((now() - t) / 60000); if (m < 1) return 'دلوقتي'; if (m < 60) return 'من ' + m + ' د'; const h = Math.round(m / 60); if (h < 24) return 'من ' + h + ' س'; const d = Math.round(h / 24); return d < 30 ? 'من ' + d + ' يوم' : day(t); };
const startOf = k => { const d = new Date(); d.setHours(0, 0, 0, 0); if (k === 'week') d.setDate(d.getDate() - ((d.getDay() + 1) % 7)); if (k === 'month') d.setDate(1); return d.getTime(); };
const planOf = u => u.blocked ? 'blocked' : activeSub(u) ? (u.plan === 'workout' ? 'workout' : 'full') : (u.subUntil ? 'expired' : 'free');
const PL = { full: ['الكاملة', 'acc'], workout: ['التمارين', 'acc'], free: ['مجاني', ''], expired: ['خلص', ''], blocked: ['موقوف', 'lock'] };
const LANGS = { eg: 'مصري', ar: 'عربي', en: 'English' }, FOODS = { eg: 'مصر', gulf: 'الخليج', intl: 'عالمي' };
const atRisk = us => us.filter(u => activeSub(u) && (u.lastSeen || 0) < now() - 7 * D);
function bars(vals, labels, h = 120, col = 'var(--acc)') { // small bar chart, no library
  const mx = Math.max(1, ...vals), w = 100 / vals.length;
  return `<svg viewBox="0 0 100 ${h / 3}" preserveAspectRatio="none" class="abars" role="img" aria-label="رسم">${vals.map((v, i) => `<rect x="${(i * w + w * 0.15).toFixed(2)}" y="${(h / 3 - (v / mx) * (h / 3 - 2)).toFixed(2)}" width="${(w * 0.7).toFixed(2)}" height="${((v / mx) * (h / 3 - 2)).toFixed(2)}" rx="0.8" fill="${col}"><title>${esc(labels[i])}: ${v}</title></rect>`).join('')}</svg><div class="row between small ltr"><span>${esc(labels[0])}</span><span>${esc(labels[labels.length - 1])}</span></div>`;
}
const dayKey = t => { const d = new Date(t); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); };
function perDay(items, getT, days = 30, getV = () => 1) { const out = [], lab = []; for (let i = days - 1; i >= 0; i--) { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - i); const a = d.getTime(), b = a + D; out.push(items.filter(x => { const t = getT(x); return t >= a && t < b; }).reduce((s, x) => s + getV(x), 0)); lab.push(d.getDate() + '/' + (d.getMonth() + 1)); } return [out, lab]; }
async function revenue(since) { const q = await fs.collection('revenue').where('at', '>=', since).limit(3000).get().catch(() => ({ docs: [] })); return q.docs.map(d => d.data()); }
const sumCur = (list, cur) => list.filter(r => r.cur === cur && r.amount > 0).reduce((s, r) => s + Number(r.amount || 0), 0);

// ---------- home ----------
VIEWS.home = async () => {
  const [us, pr, rev] = await Promise.all([loadUsers(), fs.collection('payreq').where('status', '==', 'pending').limit(100).get().catch(() => ({ size: 0 })), can('money') ? revenue(startOf('month')) : Promise.resolve([])]);
  S.pendN = pr.size || 0;
  const act = us.filter(activeSub), t0 = startOf('day'), newT = us.filter(u => (u.firstSeen || 0) >= t0).length, new7 = us.filter(u => (u.firstSeen || 0) >= now() - 7 * D).length;
  const unread = S.chats.filter(c => !isDone(c)).reduce((s, c) => s + (Number(c.unreadAdmin) || 0), 0), risk = atRisk(us).length, soon = act.filter(u => u.subUntil < now() + 7 * D).length;
  const card = (n, t, a, tone = '', sub = '') => `<button class="card kpi ${tone}" ${a ? (a[0] === '!' ? `data-a="${a.slice(1)}"` : `data-a="sec" data-v="${a}"`) : ''}><span class="num">${n}</span><span class="p">${t}</span>${sub ? `<span class="small">${sub}</span>` : ''}</button>`;
  const [sg, sl] = perDay(us, u => u.firstSeen || 0, 14);
  const srv = await serverOn();
  return `<h1>صباح الخير 👋</h1><p class="small">${S.uAt ? 'آخر تحديث ' + ago(S.uAt) : ''}${S.uFull ? ' · ' + fmt(us.length) + ' حساب' : ''}</p>
<div class="grid">${card(fmt(newT), 'جداد النهارده', 'users', newT ? 'good' : '', fmt(new7) + ' في 7 أيام')}${card(fmt(act.length), 'مشتركين فعّالين', 'users', '', fmt(act.filter(u => u.plan !== 'workout').length) + ' كاملة · ' + fmt(act.filter(u => u.plan === 'workout').length) + ' تمارين')}
${can('money') ? card(money(sumCur(rev, 'EGP'), 'EGP'), 'فلوس الشهر بالجنيه', 'money', 'good', money(sumCur(rev, 'USD'), 'USD') + ' بالدولار') : ''}${card(fmt(S.pendN), 'طلبات دفع مستنية', 'pay', S.pendN ? 'warn' : '')}${card(fmt(unread), 'رسايل كوتش جديدة', 'chats', unread ? 'warn' : '')}${card(fmt(risk), 'ممكن يلغوا', '!goRisk', risk ? 'warn' : '', 'مشتركين ما فتحوش من أسبوع')}${card(fmt(soon), 'اشتراكهم بيخلص خلال 7 أيام', '!goSoon')}${card(fmt(us.filter(u => (u.lastSeen || 0) > now() - 7 * D).length), 'فتحوا التطبيق آخر 7 أيام', 'users')}</div>
<div class="card"><h2>تسجيلات جديدة آخر 14 يوم</h2>${bars(sg, sl)}</div>
${srv ? '' : blazeNote('الإشعارات، ومسح الحسابات بالكامل، وتنبيهات الدفع والرسايل ليك، كلها هتشتغل لما تفعّل Blaze وClaude Code يرفع الفانكشنز.')}`;
};
A.goRisk = () => { S.uf = { risk: 1 }; S.up = 0; S.sec = 'users'; render(); };
A.goSoon = () => { S.uf = { soon: 1 }; S.up = 0; S.sec = 'users'; render(); };

// ---------- users ----------
const UPP = 50;
function uFilter(us) {
  const f = S.uf || {}, q = String(S.uq || '').trim().toLowerCase();
  return us.filter(u => (!q || String(u.email || '').toLowerCase().includes(q) || String(u.name || '').toLowerCase().includes(q) || u._id === S.uq)
    && (!f.plan || (f.plan === 'paid' ? activeSub(u) : planOf(u) === f.plan)) && (!f.lang || (u.lang || u.region) === f.lang) && (!f.food || u.food === f.food) && (!f.gender || u.gender === f.gender)
    && (!f.country || u.country === f.country) && (!f.joined || (u.firstSeen || 0) >= now() - f.joined * D) && (!f.seen || (f.seen > 0 ? (u.lastSeen || 0) >= now() - f.seen * D : (u.lastSeen || 0) < now() + f.seen * D))
    && (!f.risk || ((u.lastSeen || 0) < now() - 7 * D && activeSub(u))) && (!f.soon || (activeSub(u) && u.subUntil < now() + 7 * D)))
    .sort((a, b) => (b.lastSeen || 0) - (a.lastSeen || 0));
}
VIEWS.users = async () => {
  const us = await loadUsers(), list = uFilter(us), f = S.uf || {}, page = Math.min(S.up || 0, Math.max(0, Math.ceil(list.length / UPP) - 1)), rows = list.slice(page * UPP, page * UPP + UPP), sel = S.usel || (S.usel = new Set());
  const ch = (k, v, t) => `<button class="chip ${f[k] === v ? 'on' : ''}" data-a="uF" data-k="${k}" data-v="${v}">${t}</button>`;
  const countries = [...new Set(us.map(u => u.country).filter(Boolean))].sort();
  const filters = `<details class="afil" ${Object.keys(f).length ? 'open' : ''}><summary>${icon('gear', 16)} فلاتر${Object.keys(f).length ? ' (' + Object.keys(f).length + ')' : ''}</summary>
<div class="frow"><b>الباقة</b>${ch('plan', 'paid', 'كل المشتركين')}${ch('plan', 'full', 'الكاملة')}${ch('plan', 'workout', 'التمارين')}${ch('plan', 'free', 'مجاني')}${ch('plan', 'expired', 'خلص')}${ch('plan', 'blocked', 'موقوف')}</div>
<div class="frow"><b>حالة</b>${ch('risk', 1, '⚠️ ممكن يلغوا')}${ch('soon', 1, 'بيخلص خلال 7 أيام')}</div>
<div class="frow"><b>اللغة</b>${Object.entries(LANGS).map(([k, t]) => ch('lang', k, t)).join('')}</div>
<div class="frow"><b>الأكل</b>${Object.entries(FOODS).map(([k, t]) => ch('food', k, t)).join('')}</div>
<div class="frow"><b>النوع</b>${ch('gender', 'm', 'شباب')}${ch('gender', 'f', 'بنات')}</div>
${countries.length ? `<div class="frow"><b>الدولة</b>${countries.slice(0, 14).map(c => ch('country', c, c)).join('')}</div>` : ''}
<div class="frow"><b>سجّل</b>${ch('joined', 1, 'النهارده')}${ch('joined', 7, '7 أيام')}${ch('joined', 30, '30 يوم')}</div>
<div class="frow"><b>آخر دخول</b>${ch('seen', 1, 'النهارده')}${ch('seen', 7, '7 أيام')}${ch('seen', -30, 'ما دخلش من 30 يوم')}</div>
${Object.keys(f).length ? btn('امسح الفلاتر', 'uFclear', 'ghost xs', 'x', 'style="width:auto"') : ''}</details>`;
  const bulk = sel.size ? `<div class="bulk"><b>${sel.size} محدد</b>${btn('اديهم اشتراك', 'bulkGive', 'soft xs', 'star', 'style="width:auto"')}${can('notify') ? btn('ابعتلهم إشعار', 'bulkPush', 'soft xs', 'bell', 'style="width:auto"') : ''}${S.owner ? btn('امسحهم', 'bulkDel', 'xs danger', 'trash', 'style="width:auto"') : ''}${btn('شيل التحديد', 'bulkClear', 'ghost xs', 'x', 'style="width:auto"')}</div>` : '';
  const row = u => { const p = PL[planOf(u)]; return `<div class="urow ${sel.has(u._id) ? 'sel' : ''}"><label class="ucb"><input type="checkbox" data-c="uSel" data-v="${u._id}" ${sel.has(u._id) ? 'checked' : ''} aria-label="حدد"></label><button class="ubody" data-a="userOpen" data-v="${u._id}"><span class="uav">${esc(String(u.name || u.email || '?').trim().charAt(0).toUpperCase())}</span><span class="col grow" style="gap:1px;min-width:0"><b class="ell">${esc(u.name || '—')}</b><span class="small ltr ell">${esc(u.email || u._id)}</span></span><span class="col" style="gap:3px;align-items:flex-end">${tag(p[0], p[1])}<span class="small">${ago(u.lastSeen)}</span></span></button></div>`; };
  const pages = Math.ceil(list.length / UPP);
  return `<div class="row"><h1 class="grow">المشتركين</h1>${btn('Excel', 'uExport', 'ghost xs', 'down', 'style="width:auto"')}${btn('', 'uRefresh', 'ghost xs', 'refresh', 'style="width:auto" aria-label="تحديث"')}</div>
<div class="asearch big">${icon('search', 16)}<input id="uq" type="search" placeholder="دوّر بالإيميل أو الاسم" value="${esc(S.uq || '')}" enterkeyhint="search"></div>${filters}${bulk}
${f.risk && list.length && can('notify') ? `<div class="card tight warnb"><b>${fmt(list.length)} مشترك ما فتحوش التطبيق من أسبوع</b><p class="small">ابعتلهم إشعار يرجّعهم، أو كلّمهم من الشات.</p>${btn('ابعتلهم إشعار يرجّعهم', 'winBack', 'sm', 'bell', 'style="width:auto"')}</div>` : ''}<p class="small">${fmt(list.length)} نتيجة${list.length !== us.length ? ' من ' + fmt(us.length) : ''} · مرتبين بآخر دخول${rows.length ? ` · <button class="lnk" data-a="uSelPage">حدد الصفحة</button>` : ''}</p>
<div class="card flat ulist">${rows.map(row).join('') || '<p class="p">مفيش نتايج.</p>'}</div>
${pages > 1 ? `<div class="row" style="gap:8px;justify-content:center">${btn('السابق', 'uPage', 'ghost xs', '', `data-v="${page - 1}" ${page ? '' : 'disabled'} style="width:auto"`)}<span class="small">صفحة ${page + 1} من ${pages}</span>${btn('التالي', 'uPage', 'ghost xs', '', `data-v="${page + 1}" ${page < pages - 1 ? '' : 'disabled'} style="width:auto"`)}</div>` : ''}`;
};
A.uF = el => { const k = el.dataset.k, v = isNaN(Number(el.dataset.v)) ? el.dataset.v : Number(el.dataset.v); const f = Object.assign({}, S.uf); if (f[k] === v) delete f[k]; else f[k] = v; S.uf = f; S.up = 0; render(); };
A.uFclear = () => { S.uf = {}; S.up = 0; render(); };
A.uPage = el => { S.up = Number(el.dataset.v); window.scrollTo(0, 0); render(); };
A.uRefresh = () => { toast('بحدّث كل المستخدمين…'); loadUsers('full').then(() => { S.vc = {}; render(); }); };
A.uSelPage = () => { const us = uFilter((S.users || []).filter(u => !u.deleted)); us.slice((S.up || 0) * UPP, (S.up || 0) * UPP + UPP).forEach(u => S.usel.add(u._id)); render(); };
A.bulkClear = () => { S.usel = new Set(); render(); };
A.uExport = async () => {
  const list = uFilter(await loadUsers()), cols = [['email', 'الإيميل'], ['name', 'الاسم'], ['plan', 'الباقة'], ['subUntil', 'لحد'], ['lang', 'اللغة'], ['food', 'الأكل'], ['gender', 'النوع'], ['country', 'الدولة'], ['appV', 'النسخة'], ['firstSeen', 'سجّل'], ['lastSeen', 'آخر دخول'], ['_id', 'UID']];
  const cell = (u, k) => { let v = k === 'plan' ? PL[planOf(u)][0] : ['subUntil', 'firstSeen', 'lastSeen'].includes(k) ? (u[k] ? new Date(u[k]).toISOString().slice(0, 10) : '') : (u[k] == null ? '' : u[k]); v = String(v); if (/^[=+\-@\t\r]/.test(v)) v = "'" + v; return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
  const csv = '\ufeff' + cols.map(c => c[1]).join(',') + '\n' + list.map(u => cols.map(c => cell(u, c[0])).join(',')).join('\n');
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' })); a.download = `hmfit-users-${new Date().toISOString().slice(0, 10)}.csv`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  log('export', list.length + ' users'); toast('اتنزل ملف Excel فيه ' + list.length + ' حساب');
};
document.addEventListener('change', e => { const el = e.target; if (el.dataset && el.dataset.c === 'uSel') { const s = S.usel || (S.usel = new Set()); el.checked ? s.add(el.dataset.v) : s.delete(el.dataset.v); render(); } });
let uqT; document.addEventListener('input', e => { if (e.target.id === 'uq') { clearTimeout(uqT); uqT = setTimeout(() => { S.uq = e.target.value; S.up = 0; S.vc.users = null; VIEWS.users().then(h => { const m = $('#main'); if (m && S.sec === 'users') { const pos = e.target.selectionStart; m.innerHTML = h; const i = $('#uq'); if (i) { i.focus(); try { i.setSelectionRange(pos, pos); } catch (x) { } } } }); }, 220); } });
// ---------- one user: everything in one place ----------
A.userOpen = async el => {
  const id = el.dataset.v; closeSheet();
  const [d, ch, pr] = await Promise.all([fs.collection('users').doc(id).get(), fs.collection('chats').doc(id).get().catch(() => null), fs.collection('payreq').doc(id).get().catch(() => null)]);
  const u = Object.assign({ _id: id }, d.data() || {}), c = ch && ch.exists ? ch.data() : null, p = PL[planOf(u)], srv = await serverOn();
  const fact = (k, v) => v ? `<div><span class="small">${k}</span><b>${v}</b></div>` : '';
  const s = sheet(`<div class="uhead">${c && avOk(c) ? `<img src="${c.avatar}" alt="" class="uavbig">` : `<span class="uav big">${esc(String(u.name || u.email || '?').trim().charAt(0).toUpperCase())}</span>`}<div class="col grow" style="gap:2px;min-width:0"><h2 class="ell">${esc(u.name || u.email || id)}</h2><span class="small ltr ell">${esc(u.email || '')}</span><div class="row wrap" style="gap:6px">${tag(p[0] + (activeSub(u) ? ' لحد ' + day(u.subUntil) : ''), p[1])}${u.storeEvent ? tag('المتجر: ' + esc(u.storeEvent)) : ''}${u.deleted ? tag('ممسوح', 'lock') : ''}</div></div></div>
<div class="facts">${fact('آخر دخول', ago(u.lastSeen))}${fact('سجّل', u.firstSeen ? day(u.firstSeen) : '')}${fact('النسخة', esc(u.appV || ''))}${fact('اللغة', LANGS[u.lang] || esc(u.lang || ''))}${fact('الأكل', FOODS[u.food] || esc(u.food || ''))}${fact('النوع', u.gender === 'f' ? 'بنت' : u.gender === 'm' ? 'شاب' : '')}${fact('الدولة', esc(u.country || ''))}${fact('الهدف', esc(u.goal || ''))}${fact('الوزن', u.weight ? esc(u.weight) + ' كجم' : '')}${fact('الطول', u.height ? esc(u.height) + ' سم' : '')}</div>
${pr && pr.exists ? `<div class="item small">آخر طلب دفع: ${esc(pr.data().price || '')} · ${esc(pr.data().status || '')} · ${day(pr.data().ts)}</div>` : ''}
<div class="giftc"><h3>🎁 إهداء اشتراك</h3><p class="small">ببلاش ومن غير Blaze. أول ما يفتح التطبيق يظهرله إن عنده اشتراك هدية، ويتسجل في السجل.</p><div class="row wrap" style="gap:8px"><select id="gPlan" class="input" style="width:auto"><option value="full">الكاملة</option><option value="workout">التمارين</option></select>${[7, 14, 30, 90].map(n => `<button class="chip ${n === 30 ? 'on' : ''}" data-gd="${n}">${n} يوم</button>`).join('')}</div><input id="gMsg" class="input" maxlength="120" placeholder="رسالة قصيرة معاها (اختياري)">${btn('اهديه الاشتراك', '', 'sm', 'spark', 'id="uGift" style="width:auto"')}</div>
<h3>الاشتراك</h3><div class="row wrap" style="gap:8px"><select id="uPlan" class="input" style="width:auto"><option value="full">الكاملة</option><option value="workout" ${u.plan === 'workout' ? 'selected' : ''}>التمارين</option></select>${[7, 30, 90, 365].map(n => `<button class="chip" data-add="${n}">+${n} يوم</button>`).join('')}</div>
<div class="row wrap" style="gap:8px">${btn('اقفل الاشتراك دلوقتي', '', 'ghost sm', '', 'id="uEnd" style="width:auto"')}${btn(u.blocked ? 'شيل الإيقاف' : 'وقّف الحساب', '', 'ghost sm', '', 'id="uBlock" style="width:auto"')}${c ? btn('افتح الشات', '', 'soft sm', 'chat', 'id="uChat" style="width:auto"') : ''}</div>
${can('notify') ? `<h3>ابعتله إشعار</h3><input id="uPt" class="input" maxlength="80" placeholder="العنوان"><textarea id="uPb" class="input" rows="2" maxlength="300" placeholder="الرسالة"></textarea>${btn('ابعت', '', 'soft sm', 'send', 'id="uPush" style="width:auto"')}${srv ? '' : blazeNote('الإشعار هيتبعت لما Blaze يتفعّل.')}` : ''}
<h3>ملاحظة داخلية</h3><textarea id="uNote" class="input" rows="2">${esc(u.adminNote || '')}</textarea>${btn('احفظ الملاحظة', '', 'ghost sm', '', 'id="uNoteSave" style="width:auto"')}
${S.owner ? `<div class="danger"><h3>مسح الحساب نهائيًا</h3><p class="small">بيمسح بياناته كلها (التمارين والأكل والشات والملاحظات وطلبات الدفع والإشعارات)${srv ? ' وتسجيل دخوله بجوجل كمان' : '. تسجيل الدخول بجوجل نفسه هيتمسح لوحده أول ما Blaze يشتغل'}. ما بيترجعش، واشتراك جوجل بلاي لو موجود بيتلغي من Play Console.</p>${btn('امسح الحساب ده', '', 'sm danger', 'trash', 'id="uDel" style="width:auto"')}</div>` : ''}
<p class="small ltr">${esc(id)}</p>`);
  const ref = fs.collection('users').doc(id); const done = (m, up) => { toast(m); if (up) uPatch(id, up); closeSheet(); render(); };
  s.querySelectorAll('[data-add]').forEach(b => b.onclick = () => { const n = Number(b.dataset.add), plan = s.querySelector('#uPlan').value, up = { subUntil: Math.max(now(), u.subUntil || 0) + n * D, plan, blocked: false, actNote: now(), actBy: S.user.email };
    ref.set(up, { merge: true }).then(() => { log('give', u.email || id, plan + ' +' + n + 'd'); done('اتفعل ' + n + ' يوم', up); }).catch(e => toast(e.message)); });
  let gd = 30; s.querySelectorAll('[data-gd]').forEach(b => b.onclick = () => { gd = Number(b.dataset.gd); s.querySelectorAll('[data-gd]').forEach(x => x.classList.toggle('on', x === b)); });
  s.querySelector('#uGift').onclick = () => { const plan = s.querySelector('#gPlan').value, msg = s.querySelector('#gMsg').value.trim().slice(0, 120);
    confirmSheet(`تهدي ${u.email || u.name || 'الحساب ده'} ${gd} يوم؟`, `الباقة ${planName(plan)}، وهيظهرله إنها هدية أول ما يفتح التطبيق.`, 'اهديه', 'لأ', () => giftTo([Object.assign({ _id: id }, u)], plan, gd, msg).then(() => { done('اتهدى ' + gd + ' يوم 🎁'); }).catch(e => toast(e.message))); };
  s.querySelector('#uEnd').onclick = () => ref.set({ subUntil: now() - 1000 }, { merge: true }).then(() => { log('stop', u.email || id); done('الاشتراك اتقفل', { subUntil: now() - 1000 }); }).catch(e => toast(e.message));
  s.querySelector('#uBlock').onclick = () => ref.set({ blocked: !u.blocked }, { merge: true }).then(() => { log(u.blocked ? 'unblock' : 'block', u.email || id); done(u.blocked ? 'الإيقاف اتشال' : 'الحساب اتوقف', { blocked: !u.blocked }); }).catch(e => toast(e.message));
  const oc = s.querySelector('#uChat'); if (oc) oc.onclick = () => { closeSheet(); S.sec = 'chats'; render(); A.openChat({ dataset: { v: id } }); };
  s.querySelector('#uNoteSave').onclick = () => ref.set({ adminNote: s.querySelector('#uNote').value.slice(0, 1000) }, { merge: true }).then(() => toast('اتحفظت')).catch(e => toast(e.message));
  const up = s.querySelector('#uPush'); if (up) up.onclick = () => { const t = s.querySelector('#uPt').value.trim(), b = s.querySelector('#uPb').value.trim(); if (!t || !b) return toast('اكتب العنوان والرسالة'); pushTo([id], t, b).then(() => { log('push', u.email || id, t); toast('اتبعت'); s.querySelector('#uPt').value = ''; s.querySelector('#uPb').value = ''; }).catch(e => toast(e.message)); };
  const del = s.querySelector('#uDel'); if (del) del.onclick = () => confirmSheet('تمسح ' + (u.email || id) + ' نهائيًا؟', 'كل بياناته هتتمسح ومش هترجع.', 'امسح نهائيًا', 'لأ', () => delUsers([{ _id: id, email: u.email }]).then(n => { closeSheet(); toast(n ? 'اتمسح' : 'ما اتمسحش'); render(); }), true);
};
// a private message to some users (the same Cloud Function as the notifications screen); written in Egyptian, Arabic and English the same
function pushTo(uids, t, b) {
  const m = { t: t.slice(0, 80), b: b.slice(0, 300) };
  return fs.collection('broadcasts').add({ msg: { eg: m, ar: m, en: m }, aud: uids.length === 1 ? { uid: uids[0] } : { uids: uids.slice(0, 500) }, route: '', sendAt: 0, status: 'queued', by: S.user.email, createdAt: now() });
}
// delete accounts: the data now from here; the Google sign-in by the Cloud Function (deleteQueue), now or when Blaze is on
async function delUsers(list) {
  let n = 0;
  for (const u of list) {
    const id = u._id;
    try {
      await fs.collection('deleteQueue').doc(id).set({ email: u.email || '', by: S.user.email, at: now() });
      const msgs = await fs.collection('chats').doc(id).collection('messages').get().catch(() => ({ docs: [] }));
      for (let i = 0; i < msgs.docs.length; i += 400) { const b = fs.batch(); msgs.docs.slice(i, i + 400).forEach(d => b.delete(d.ref)); await b.commit(); }
      await fs.collection('chats').doc(id).delete().catch(() => { });
      const fb = await fs.collection('feedback').where('uid', '==', id).get().catch(() => ({ docs: [] })); for (const d of fb.docs) await d.ref.delete().catch(() => { });
      await fs.collection('payreq').doc(id).delete().catch(() => { });
      const tk = await fs.collection('pushTokens').where('uid', '==', id).get().catch(() => ({ docs: [] })); for (const d of tk.docs) await d.ref.delete().catch(() => { });
      const ph = await fs.collection('users').doc(id).collection('photos').get().catch(() => ({ docs: [] })); for (const d of ph.docs) await d.ref.delete().catch(() => { });
      await fs.collection('users').doc(id).collection('data').doc('main').delete().catch(() => { });
      await fs.collection('users').doc(id).delete().catch(() => { });
      await fs.collection('delreq').doc(id).delete().catch(() => { });
      log('delete', u.email || id); n++;
    } catch (e) { toast('ما قدرناش نمسح ' + (u.email || id) + ': ' + e.message); }
  }
  uDrop(list.map(u => u._id)); S.usel = new Set(); return n;
}
A.bulkDel = () => { const ids = [...(S.usel || [])], us = (S.users || []).filter(u => ids.includes(u._id)), paid = us.filter(activeSub).length;
  confirmSheet(`تمسح ${ids.length} حساب نهائيًا؟`, `${us.slice(0, 6).map(u => u.email || u._id).join('، ')}${ids.length > 6 ? ' …' : ''}${paid ? ` · منهم ${paid} مشترك فعّال!` : ''}. بياناتهم كلها هتتمسح ومش هترجع.`, 'امسحهم', 'لأ', () => { toast('بمسح…', 4000); delUsers(us.length ? us : ids.map(i => ({ _id: i }))).then(n => { toast('اتمسح ' + n + ' حساب'); render(); }); }, true); };
A.bulkGive = () => { const ids = [...(S.usel || [])]; const s = sheet(`<h2>🎁 اشتراك هدية لـ ${ids.length} حساب</h2><p class="small">كل واحد هيظهرله إنها هدية أول ما يفتح التطبيق.</p><select id="bP" class="input"><option value="full">الكاملة</option><option value="workout">التمارين</option></select><input id="bM" class="input" maxlength="120" placeholder="رسالة قصيرة معاها (اختياري)"><div class="row wrap" style="gap:8px">${[7, 14, 30, 90, 365].map(n => `<button class="chip" data-add="${n}">${n} يوم</button>`).join('')}</div>`);
  s.querySelectorAll('[data-add]').forEach(b => b.onclick = async () => { const n = Number(b.dataset.add), plan = s.querySelector('#bP').value, msg = s.querySelector('#bM').value.trim().slice(0, 120); toast('بفعّل…', 3000); await giftTo(ids.map(id => Object.assign({ _id: id }, (S.users || []).find(x => x._id === id) || {})), plan, n, msg); closeSheet(); toast('اتهدى لـ ' + ids.length + ' 🎁'); S.usel = new Set(); render(); }); };
// 1.1.0: a gift subscription. Works on Spark (no Cloud Functions): the app sees users/{uid}.gift and shows a gift screen once.
async function giftTo(list, plan, days, msg) {
  for (const u of list) { const up = { subUntil: Math.max(now(), u.subUntil || 0) + days * D, plan, blocked: false, actNote: now(), actBy: S.user.email, gift: { plan, days, at: now(), msg: msg || '' } };
    await fs.collection('users').doc(u._id).set(up, { merge: true }); uPatch(u._id, up); }
  log('gift', list.length === 1 ? (list[0].email || list[0]._id) : list.length + ' users', planName(plan) + ' · ' + days + ' يوم' + (msg ? ' · ' + msg : ''));
  if (await serverOn()) pushTo(list.map(u => u._id), 'اشتراك هدية 🎁', `اتفعّلك ${days} يوم في الباقة ${planName(plan)} هدية من HMFit. افتح التطبيق واستمتع!`).catch(() => { });
}
A.bulkPush = () => { const ids = [...(S.usel || [])]; const s = sheet(`<h2>إشعار لـ ${ids.length} حساب</h2><input id="bT" class="input" maxlength="80" placeholder="العنوان"><textarea id="bB" class="input" rows="3" maxlength="300" placeholder="الرسالة"></textarea>${btn('ابعت', '', '', 'send', 'id="bS"')}`);
  s.querySelector('#bS').onclick = () => { const t = s.querySelector('#bT').value.trim(), b = s.querySelector('#bB').value.trim(); if (!t || !b) return toast('اكتب العنوان والرسالة'); pushTo(ids, t, b).then(() => { log('push', ids.length + ' users', t); closeSheet(); toast('اتبعت'); }).catch(e => toast(e.message)); }; };
A.winBack = () => { S.usel = new Set(atRisk((S.users || []).filter(u => !u.deleted)).map(u => u._id)); if (!S.usel.size) return toast('مفيش حد');
  A.bulkPush(); setTimeout(() => { const t = $('#bT'), b = $('#bB'); if (t) t.value = 'وحشتنا! 💪'; if (b) b.value = 'تمرينك مستنيك. ادخل كمّل الأسبوع ده، وكلّم الكوتش لو محتاج تعديل.'; }, 50); };
// ---------- payments (website, Vodafone Cash): approve in one tap ----------
VIEWS.pay = async () => {
  const q = await fs.collection('payreq').orderBy('ts', 'desc').limit(80).get().catch(() => fs.collection('payreq').limit(80).get());
  const rows = q.docs.map(d => Object.assign({ _id: d.id }, d.data())); S.pendN = rows.filter(o => o.status === 'pending').length; S.payRows = rows;
  const PN = { m: 'شهري', q: '3 شهور', y: 'سنوي' }, MT = { vf: 'فودافون كاش', ip: 'إنستاباي', pp: 'PayPal', manual: 'يدوي' };
  const proof = o => o.img || o.proof || o.shot;
  const card = o => `<div class="card pcard ${o.status === 'pending' ? 'pend' : ''}"><div class="row" style="gap:10px;align-items:flex-start">${proof(o) ? `<button class="pimg" data-a="payImg" data-v="${o._id}" aria-label="كبّر صورة التحويل"><img src="${esc(proof(o))}" alt=""></button>` : ''}<div class="col grow" style="gap:3px;min-width:0"><b class="ltr ell">${esc(o.email || o._id)}</b><span>${o.kind === 'workout' ? 'باقة التمارين' : 'الباقة الكاملة'} · ${PN[o.plan] || esc(o.plan || '')} · <b>${esc(o.price != null ? o.price : '')} ${o.region === 'eg' || o.cur === 'EGP' ? 'ج' : '$'}</b></span><span class="small">${MT[o.method] || esc(o.method || '')}${o.ref ? ' · رقم ' + esc(o.ref) : ''} · ${ago(o.ts)}</span>${o.reason ? `<span class="small">السبب: ${esc(o.reason)}</span>` : ''}</div>${o.status === 'pending' ? tag('مستني', 'acc') : o.status === 'done' ? tag('اتفعل', '') : tag('اترفض', 'lock')}</div>
${o.status === 'pending' ? `<div class="row" style="gap:8px">${btn('فعّل وبلّغه', 'payOk', 'sm', 'check', `data-v="${o._id}" style="flex:2;width:auto"`)}${btn('ارفض', 'payNo', 'ghost sm', '', `data-v="${o._id}" style="flex:1;width:auto"`)}</div>` : ''}</div>`;
  const pend = rows.filter(o => o.status === 'pending'), rest = rows.filter(o => o.status !== 'pending');
  return `<h1>المدفوعات</h1><p class="small">طلبات الدفع من الموقع (فودافون كاش). اشتراكات جوجل بلاي بتتفعّل لوحدها.</p>
<h2>مستنية (${pend.length})</h2>${pend.map(card).join('') || '<p class="p">مفيش طلبات مستنية 🎉</p>'}${rest.length ? `<h2>اللي اتعمل</h2>${rest.slice(0, 30).map(card).join('')}` : ''}`;
};
A.payImg = el => { const o = (S.payRows || []).find(x => x._id === el.dataset.v) || {}; const src = o.img || o.proof || o.shot; if (src) sheet(`<img src="${esc(src)}" alt="" style="width:100%;border-radius:14px;display:block">`); };
A.payOk = el => {
  const pid = el.dataset.v;
  fs.collection('payreq').doc(pid).get().then(d => { const o = d.data() || {}; const days = o.plan === 'y' ? 365 : o.plan === 'q' ? 90 : 30, plan = o.kind === 'workout' ? 'workout' : 'full';
    confirmSheet('تفعيل ' + (o.email || '') + '؟', `هيتضاف ${days} يوم على ${plan === 'workout' ? 'باقة التمارين' : 'الباقة الكاملة'}، ويوصله إشعار إن اشتراكه اتفعّل.`, 'فعّل وبلّغه', 'لأ', async () => {
      try {
        const uref = fs.collection('users').doc(pid); const u = (await uref.get()).data() || {}; const up = { subUntil: Math.max(now(), u.subUntil || 0) + days * D, plan, blocked: false, actNote: now(), actBy: S.user.email };
        await uref.set(up, { merge: true }); uPatch(pid, up);
        await fs.collection('payreq').doc(pid).set({ status: 'done', by: S.user.email, doneAt: now() }, { merge: true });
        const cur = o.cur || (o.region === 'eg' ? 'EGP' : 'USD'); fs.collection('revenue').add({ uid: pid, type: 'WEB_PAYMENT', amount: Number(o.price) || 0, cur, src: 'web', plan, at: now(), by: S.user.email }).catch(() => { });
        pushTo([pid], 'اشتراكك اتفعّل ✓', 'شكرًا! كل مميزات ' + (plan === 'workout' ? 'باقة التمارين' : 'الباقة الكاملة') + ' اتفتحت لك دلوقتي.').catch(() => { });
        log('pay-ok', o.email || pid, (o.price || '') + ' ' + cur); toast('اتفعل واتبعتله إشعار'); render();
      } catch (e) { toast(e.message); }
    }); });
};
A.payNo = el => { const s = sheet(`<h2>ترفض الطلب ده؟</h2><label class="field">السبب (بيظهر للمشترك)<input id="pnR" class="input" maxlength="200" placeholder="مثلا: رقم التحويل مش صح"></label><div class="row wrap" style="gap:6px">${['رقم التحويل مش صح', 'المبلغ ناقص', 'ما وصلناش تحويل'].map(t => `<button class="chip" data-r="${t}">${t}</button>`).join('')}</div>${btn('ارفض', '', 'danger', '', 'id="pnGo"')}`);
  s.querySelectorAll('[data-r]').forEach(b => b.onclick = () => { s.querySelector('#pnR').value = b.dataset.r; });
  s.querySelector('#pnGo').onclick = () => { const r = s.querySelector('#pnR').value.trim(); fs.collection('payreq').doc(el.dataset.v).set({ status: 'rejected', reason: r.slice(0, 200), by: S.user.email, doneAt: now() }, { merge: true }).then(() => { log('pay-no', el.dataset.v, r); closeSheet(); toast('اترفض'); render(); }); }; };

// ---------- money and reports ----------
VIEWS.money = async () => {
  const rev = await revenue(now() - 35 * D), us = await loadUsers();
  const sum = (since, cur) => sumCur(rev.filter(r => r.at >= since), cur), mStart = startOf('month');
  const col = (t, since) => `<div class="card kpi"><span class="small">${t}</span><span class="num">${money(sum(since, 'EGP'), 'EGP')}</span><span class="p">${money(sum(since, 'USD'), 'USD')}</span></div>`;
  const NEW = ['INITIAL_PURCHASE', 'WEB_PAYMENT'], CAN = ['CANCELLATION', 'EXPIRATION'];
  const subs = rev.filter(r => r.at >= mStart && NEW.includes(r.type)).length, cancels = rev.filter(r => r.at >= mStart && CAN.includes(r.type)).length, renew = rev.filter(r => r.at >= mStart && r.type === 'RENEWAL').length;
  const [vd, vl] = perDay(rev.filter(r => r.cur === 'EGP'), r => r.at, 30, r => Number(r.amount) || 0), [ud, ul] = perDay(rev.filter(r => r.cur === 'USD'), r => r.at, 30, r => Number(r.amount) || 0);
  const [gd, gl] = perDay(us.filter(activeSub), u => u.firstSeen || 0, 30);
  const srv = await serverOn();
  const TT = { INITIAL_PURCHASE: 'اشتراك جديد', RENEWAL: 'تجديد', WEB_PAYMENT: 'دفع من الموقع', CANCELLATION: 'لغى التجديد', EXPIRATION: 'خلص', PRODUCT_CHANGE: 'غيّر الباقة', BILLING_ISSUE: 'مشكلة دفع', UNCANCELLATION: 'رجع' };
  const last = rev.slice().sort((a, b) => b.at - a.at).slice(0, 25);
  return `<h1>الفلوس والتقارير</h1><div class="grid">${col('النهارده', startOf('day'))}${col('الأسبوع ده', startOf('week'))}${col('الشهر ده', mStart)}</div>
<div class="grid"><div class="card kpi good"><span class="num">${fmt(subs)}</span><span class="p">اشتراكات جديدة الشهر ده</span></div><div class="card kpi"><span class="num">${fmt(renew)}</span><span class="p">تجديدات</span></div><div class="card kpi ${cancels ? 'warn' : ''}"><span class="num">${fmt(cancels)}</span><span class="p">لغوا أو خلصوا</span></div><div class="card kpi"><span class="num">${fmt(us.filter(activeSub).length)}</span><span class="p">مشتركين دلوقتي</span></div></div>
<div class="card"><h2>الدخل بالجنيه آخر 30 يوم</h2>${bars(vd, vl)}</div><div class="card"><h2>الدخل بالدولار آخر 30 يوم</h2>${bars(ud, ul, 120, 'var(--acc2)')}</div><div class="card"><h2>مشتركين جداد (بيوم تسجيلهم)</h2>${bars(gd, gl)}</div>
<div class="card"><h2>آخر الحركات</h2>${last.map(r => `<div class="item"><span class="grow">${TT[r.type] || esc(r.type)} ${r.src === 'web' ? '· الموقع' : r.store ? '· ' + esc(r.store) : ''}</span><b class="ltr">${r.amount ? money(r.amount, r.cur) : ''}</b><span class="small">${ago(r.at)}</span></div>`).join('') || '<p class="p">لسه مفيش حركات.</p>'}</div>
<p class="small">فلوس جوجل بلاي بتتسجل هنا من RevenueCat أول ما الفانكشنز تشتغل (Blaze) والـ Webhook يتوصّل. الأرقام قبل عمولة المتجر (15%).</p>${srv ? '' : blazeNote()}`;
};

// ---------- coach chats: canned replies, resolved, photos ----------
const CANNED0 = ['أهلًا! تحت أمرك، قولّي تفاصيل أكتر.', 'تمام، عدّلتلك الروتين، شوفه في تبويب تمرين.', 'ممتاز، كمّل كده والأسبوع الجاي نزوّد الوزن.', 'صورتك وصلت 💪 شكلك بيتحسن، كمّل.'];
VIEWS.chats = async () => {
  if (!S.canned) { const c = await getDoc('admin').catch(() => ({})); S.canned = (c.canned && c.canned.length ? c.canned : CANNED0); }
  const tab = S.ctabc || 'open', all = S.chats.filter(c => tab === 'done' ? isDone(c) : !isDone(c));
  const list = all.map(c => `<button class="item" data-a="openChat" data-v="${c._id}" style="gap:10px;${S.chat === c._id ? 'background:var(--s2);border-radius:10px;padding:6px 8px' : ''}">${chatAv(c, 40)}<span class="col grow" style="gap:1px;min-width:0"><b class="ell">${esc(c.name || c.email || c._id)}</b><span class="small ell">${esc(c.lastText || '')}</span></span><span class="col" style="align-items:flex-end;gap:3px"><span class="small">${ago(c.lastAt)}</span>${Number(c.unreadAdmin) > 0 ? `<span class="tag acc">${Number(c.unreadAdmin)}</span>` : ''}</span></button>`).join('') || '<p class="p">مفيش محادثات هنا.</p>';
  let th = '';
  if (S.chat) {
    const c = S.chats.find(x => x._id === S.chat) || {}; const msgs = S.msgs || [];
    th = `<div class="card grow chatp"><div class="row" style="gap:10px"><button class="ibtn clear mob" data-a="chatBack" aria-label="رجوع">${icon('back', 20)}</button>${avOk(c) ? `<button type="button" data-a="avatarBig" data-v="${S.chat}" style="background:none;border:none;padding:0;cursor:zoom-in" aria-label="كبّر الصورة">${chatAv(c, 44)}</button>` : chatAv(c, 44)}<h2 class="grow ell">${esc(c.name || c.email || '')}</h2><button class="chip" data-a="userOpen" data-v="${S.chat}">بياناته</button><button class="chip ${c.resolved ? 'on' : ''}" data-a="chatDone" data-v="${S.chat}">${c.resolved ? '✓ اتحلت' : 'اتحلت'}</button></div>
<div class="thread" id="thr">${msgs.map((m, i) => `<div class="bubble ${m.from === 'admin' ? 'me' : 'bot'}">${m.img && /^data:image\/(jpeg|png|webp);base64,/.test(m.img) ? `<img class="cimg" src="${m.img}" alt="" data-a="msgImg" data-v="${i}">` : ''}${m.img && m.text === '📷' ? '' : esc(m.text)}<div class="small">${ago(m.at)}${m.by && m.from === 'admin' ? ' · ' + esc(String(m.by).split('@')[0]) : ''}</div></div>`).join('')}</div>
<div class="canned">${S.canned.map((q, i) => `<button class="chip" data-a="chatQuick" data-v="${i}">${esc(q.length > 34 ? q.slice(0, 34) + '…' : q)}</button>`).join('')}<button class="chip" data-a="cannedEdit" aria-label="عدّل الردود الجاهزة">${icon('edit', 14)}</button></div>
<div class="row" style="gap:8px"><textarea id="rep" class="input" rows="2" placeholder="اكتب الرد" style="min-height:56px"></textarea>${btn('', 'chatSend', '', 'send', 'style="width:56px" aria-label="ابعت"')}</div></div>`;
  }
  return `<h1>المحادثات</h1><div class="row" style="gap:6px">${[['open', 'مفتوحة'], ['done', 'اتحلت']].map(([k, t]) => `<button class="chip ${tab === k ? 'on' : ''}" data-a="chatTab" data-v="${k}">${t} (${S.chats.filter(c => k === 'done' ? isDone(c) : !isDone(c)).length})</button>`).join('')}</div><div class="chatw ${S.chat ? 'has' : ''}"><div class="card flat chatl">${list}</div>${th}</div>`;
};
A.chatTab = el => { S.ctabc = el.dataset.v; render(); };
A.chatBack = () => { S.chat = null; if (S.unsub) S.unsub(); S.unsub = null; render(); };
A.chatDone = el => { const c = S.chats.find(x => x._id === el.dataset.v) || {}; fs.collection('chats').doc(el.dataset.v).set({ resolved: !c.resolved, unreadAdmin: 0 }, { merge: true }).then(() => { log(c.resolved ? 'chat-reopen' : 'chat-done', c.email || el.dataset.v); }); };
A.chatQuick = el => { const r = $('#rep'); if (r) { r.value = S.canned[Number(el.dataset.v)] || ''; r.focus(); } };
A.msgImg = el => { const m = (S.msgs || [])[Number(el.dataset.v)]; if (m && m.img) sheet(`<img src="${m.img}" alt="" style="width:100%;border-radius:14px;display:block">`); };
A.cannedEdit = () => { const s = sheet(`<h2>الردود الجاهزة</h2><p class="small">كل سطر رد. بتظهر تحت الشات وتبعتها بلمسة.</p><textarea id="cnT" class="input" rows="8">${esc(S.canned.join('\n'))}</textarea>${btn('احفظ', '', '', 'check', 'id="cnS"')}`);
  s.querySelector('#cnS').onclick = () => { const list = s.querySelector('#cnT').value.split('\n').map(x => x.trim()).filter(Boolean).slice(0, 20); fs.collection('config').doc('admin').set({ canned: list }, { merge: true }).then(() => { S.canned = list; closeSheet(); render(); toast('اتحفظت'); }).catch(e => toast(e.message)); }; };
// ---------- codes ----------
VIEWS.offers = async () => {
  const q = await fs.collection('giftCodes').limit(300).get(); const rows = q.docs.map(d => Object.assign({ _id: d.id }, d.data())).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0)); S.codes = rows;
  const srv = await serverOn(); const um = {}; ((S.users || [])).forEach(u => { um[u._id] = u.email || u.name; });
  const left = g => Math.max(0, (g.maxUses || 1) - (g.used || (g.usedBy ? 1 : 0)));
  return `<h1>الأكواد والعروض</h1>${srv ? '' : blazeNote('المشترك بيكتب الكود في التطبيق، وده بيشتغل لما Blaze يتفعّل.')}
<div class="card"><h2>كود جديد</h2><div class="row wrap" style="gap:8px"><input class="input ltr" id="gCode" placeholder="GYM-ALEX" style="max-width:200px">${btn('اعمله لوحده', 'giftGen', 'ghost xs', 'refresh', 'style="width:auto"')}</div>
<div class="row wrap" style="gap:8px"><label class="field">الباقة<select id="gPlan" class="input"><option value="full">الكاملة</option><option value="workout">التمارين</option></select></label><label class="field">بيدّي كام يوم<select id="gDays" class="input"><option>7</option><option selected>30</option><option>90</option><option>365</option></select></label><label class="field">لكام شخص<input class="input" id="gUses" type="number" value="1" min="1" max="10000"></label><label class="field">ينتهي يوم (اختياري)<input class="input ltr" id="gExp" type="date"></label></div>${btn('اعمل الكود', 'giftNew', 'sm', 'plus', 'style="width:auto"')}</div>
<div class="card flat">${rows.map(g => { const exp = g.expiresAt && g.expiresAt < now(); return `<div class="item" style="align-items:flex-start"><span class="col grow" style="gap:3px"><b class="ltr">${esc(g._id)}</b><span class="small">${planName(g.plan)} · ${esc(g.days)} يوم · اتستخدم ${esc(g.used || (g.usedBy ? 1 : 0))} من ${esc(g.maxUses || 1)}${g.expiresAt ? ' · ينتهي ' + day(g.expiresAt) : ''}</span>${(g.usedList || []).length ? `<span class="small ltr">${(g.usedList || []).slice(0, 8).map(u => esc(um[u] || u.slice(0, 8))).join(', ')}${g.usedList.length > 8 ? ' …' : ''}</span>` : ''}</span>${exp ? tag('انتهى', 'lock') : left(g) ? tag('شغال', 'acc') : tag('خلص', '')}<button class="ibtn clear sm" data-a="giftCopy" data-v="${esc(g._id)}" aria-label="انسخ">${icon('share', 16)}</button>${btn('امسح', 'giftDel', 'ghost xs', '', `data-v="${esc(g._id)}"`)}</div>`; }).join('') || '<p class="p">مفيش أكواد.</p>'}</div>
<div class="card"><h2>أسعار وعروض المتجر</h2><p class="p">خصومات جوجل بلاي بتتعمل من Play Console (Monetize > Subscriptions > Offers) وبتظهر في التطبيق لوحدها. الأسعار اللي بتظهر في الموقع من الإعدادات > الأسعار.</p></div>`;
};
A.giftGen = () => { const a = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; let c = 'HM-'; for (let i = 0; i < 6; i++) c += a[Math.floor(Math.random() * a.length)]; $('#gCode').value = c; };
A.giftNew = () => { const code = $('#gCode').value.trim().toUpperCase().replace(/[^A-Z0-9-]/g, ''); if (code.length < 4) return toast('الكود قصير'); const ex = $('#gExp').value;
  fs.collection('giftCodes').doc(code).set({ days: Number($('#gDays').value), plan: $('#gPlan').value, maxUses: Math.max(1, Number($('#gUses').value) || 1), used: 0, usedBy: null, createdAt: now(), by: S.user.email, expiresAt: ex ? new Date(ex + 'T23:59:59').getTime() : 0 }).then(() => { log('code-new', code); toast('اتعمل'); render(); }).catch(e => toast(e.message)); };
A.giftCopy = el => navigator.clipboard.writeText(el.dataset.v).then(() => toast('اتنسخ ' + el.dataset.v));
A.giftDel = el => confirmSheet('تمسح الكود؟', el.dataset.v, 'امسح', 'لأ', () => fs.collection('giftCodes').doc(el.dataset.v).delete().then(() => { log('code-del', el.dataset.v); render(); }), true);

// ---------- control the app without an update ----------
VIEWS.control = async () => {
  const [f, an, list] = await Promise.all([getDoc('features'), getDoc('annc'), loadLangList()]); const mt = f.maint || {};
  const sw = (k, t, d, def) => `<div class="item"><span class="col grow" style="gap:1px"><b>${t}</b><span class="small">${d}</span></span>${toggle(f[k] != null ? !!f[k] : def, 'featTog', t, `data-v="${k}"`)}</div>`;
  const dt = t => t ? new Date(t - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16) : '';
  return `<h1>التحكم في التطبيق</h1><p class="small">كل حاجة هنا بتوصل للتطبيق عند الناس أول ما يفتحوه، من غير تحديث.</p>
<div class="card flat"><h2 style="padding:8px 8px 0">الأقسام</h2>${sw('coachChat', 'شات الكوتش', 'المشتركين يكلّموك من التطبيق', true)}${sw('photo', 'تصوير الأكل بالذكاء الاصطناعي', 'محتاج خدمة الذكاء الاصطناعي تتوصل الأول', true)}${sw('barcode', 'الباركود', 'من Open Food Facts', true)}</div>
<div class="card ${mt.on ? 'warnb' : ''}"><div class="row"><h2 class="grow">وضع الصيانة</h2>${toggle(!!mt.on, 'maintTog', 'صيانة')}</div><p class="small">لما يبقى شغال، التطبيق بيقفل للكل ويظهر الرسالة دي (إنت كأدمن بتدخل عادي).</p>${list.map(x => `<label class="field">${esc(x.name)}<textarea class="input" dir="${x.dir}" data-mt="${esc(x.code)}" rows="2">${esc((mt.text || {})[x.code] || '')}</textarea></label>`).join('')}${btn('احفظ الرسالة', 'maintSave', 'soft sm', 'check', 'style="width:auto"')}</div>
<div class="card"><h2>بانر عرض في الرئيسية</h2><p class="small">بيظهر فوق في الرئيسية بلغة كل واحد، من تاريخ لتاريخ، وممكن زرار يفتح الباقات أو أي قسم.</p>${list.map(x => `<label class="field">${esc(x.name)}<textarea class="input" dir="${x.dir}" data-an="${esc(x.code)}" rows="2">${esc((an.text || {})[x.code] || '')}</textarea></label>`).join('')}
<div class="row wrap" style="gap:8px"><label class="field">من<input type="datetime-local" class="input ltr" id="anFrom" value="${dt(an.from)}"></label><label class="field">لحد<input type="datetime-local" class="input ltr" id="anUntil" value="${dt(an.until)}"></label><label class="field">الزرار يفتح<select id="anRoute" class="input"><option value="">من غير زرار</option>${[['plans', 'الباقات'], ['train', 'التمرين'], ['food', 'الأكل'], ['coach', 'الكوتش'], ['inbox', 'الرسايل']].map(([v, t]) => `<option value="${v}" ${an.route === v ? 'selected' : ''}>${t}</option>`).join('')}</select></label></div>
<div class="row wrap" style="gap:10px;align-items:center">${toggle(!!an.active, 'anTog', 'شغّال')}<span class="small">شغّال</span>${btn('احفظ البانر', 'anSave2', 'sm', 'check', 'style="width:auto"')}</div></div>`;
};
A.maintTog = el => { const on = !el.classList.contains('on'); confirmSheet(on ? 'تقفل التطبيق للصيانة؟' : 'تفتح التطبيق تاني؟', on ? 'كل الناس هتشوف رسالة الصيانة لحد ما تقفلها.' : 'التطبيق هيرجع يشتغل عادي.', on ? 'اقفل للصيانة' : 'افتح', 'لأ', () => getDoc('features').then(f => fs.collection('config').doc('features').set({ maint: Object.assign({}, f.maint || {}, { on, at: now() }) }, { merge: true })).then(() => { log(on ? 'maint-on' : 'maint-off'); S.vc = {}; render(); }), on); };
A.maintSave = () => { const text = {}; document.querySelectorAll('[data-mt]').forEach(t => { if (t.value.trim()) text[t.dataset.mt] = t.value.trim().slice(0, 400); }); getDoc('features').then(f => fs.collection('config').doc('features').set({ maint: Object.assign({}, f.maint || {}, { text }) }, { merge: true })).then(() => toast('اتحفظت')).catch(e => toast(e.message)); };
A.anSave2 = () => { const text = {}; document.querySelectorAll('[data-an]').forEach(t => { if (t.value.trim()) text[t.dataset.an] = t.value.trim().slice(0, 400); }); const fr = $('#anFrom').value, un = $('#anUntil').value;
  fs.collection('config').doc('annc').set({ active: document.querySelector('[data-a="anTog"]').classList.contains('on'), text, from: fr ? new Date(fr).getTime() : 0, until: un ? new Date(un).getTime() : 0, route: $('#anRoute').value, at: now() }).then(() => { log('banner', '', Object.values(text)[0] || ''); toast('اتحفظ'); }).catch(e => toast(e.message)); };

// ---------- app health: versions in use + errors grouped ----------
const errorsView = VIEWS.errors;
VIEWS.health = async () => {
  const us = await loadUsers(), act7 = us.filter(u => (u.lastSeen || 0) > now() - 30 * D), V = {};
  act7.forEach(u => { const k = u.appV || 'قبل 1.1.0'; V[k] = (V[k] || 0) + 1; });
  const vs = Object.entries(V).sort((a, b) => b[1] - a[1]), tot = act7.length || 1;
  const vh = `<div class="card"><h2>النسخ اللي الناس شغالة بيها (آخر 30 يوم)</h2>${vs.map(([k, n]) => `<div class="vrow"><span class="ltr">${esc(k)}</span><div class="vbar"><i style="width:${(n / tot * 100).toFixed(1)}%"></i></div><b>${fmt(n)}</b></div>`).join('') || '<p class="p">لسه مفيش بيانات.</p>'}</div>`;
  return '<h1>صحة التطبيق</h1>' + vh + (await errorsView()).replace('<h1>الأعطال</h1>', '<h2 style="margin-top:6px">الأعطال</h2>');
};

// ---------- audit log ----------
VIEWS.audit = async () => {
  const q = await fs.collection('audit').orderBy('at', 'desc').limit(200).get().catch(() => ({ docs: [] })); const rows = q.docs.map(d => d.data()), who = [...new Set(rows.map(r => r.by))];
  const W = { gift: 'هدى اشتراك 🎁', give: 'ادّى اشتراك', stop: 'قفل اشتراك', block: 'وقّف حساب', unblock: 'شال الإيقاف', delete: 'مسح حساب', push: 'بعت إشعار', 'pay-ok': 'فعّل دفع', 'pay-no': 'رفض دفع', 'code-new': 'عمل كود', 'code-del': 'مسح كود', export: 'نزّل Excel', banner: 'غيّر البانر', 'maint-on': 'قفل التطبيق للصيانة', 'maint-off': 'فتح التطبيق', prices: 'غيّر الأسعار', staff: 'غيّر الفريق', 'chat-done': 'قفل محادثة', 'chat-reopen': 'فتح محادثة', broadcast: 'بعت رسالة للكل' };
  const f = S.auf || '';
  return `<h1>سجل اللي اتعمل</h1><p class="small">كل حاجة الفريق بيعملها هنا بتتسجل: مين وإمتى وعلى مين.</p><div class="row wrap" style="gap:6px"><button class="chip ${!f ? 'on' : ''}" data-a="auF" data-v="">الكل</button>${who.map(w => `<button class="chip ${f === w ? 'on' : ''}" data-a="auF" data-v="${esc(w)}">${esc(String(w).split('@')[0])}</button>`).join('')}</div>
<div class="card flat">${rows.filter(r => !f || r.by === f).map(r => `<div class="item"><span class="col grow" style="gap:1px"><b>${W[r.act] || esc(r.act)}</b><span class="small"><span class="ltr">${esc(r.target || '')}</span>${r.detail ? ' · ' + esc(r.detail) : ''}</span></span><span class="col" style="align-items:flex-end"><span class="small">${esc(String(r.by).split('@')[0])}</span><span class="small">${ago(r.at)}</span></span></div>`).join('') || '<p class="p">لسه مفيش حاجة.</p>'}</div>`;
};
A.auF = el => { S.auf = el.dataset.v; render(); };
// ---------- settings: team roles, my alerts ----------
const ROLES = [['كوتش', ['chats', 'users']], ['محاسب', ['home', 'pay', 'money']], ['دعم', ['home', 'users', 'chats', 'notes', 'health']], ['محتوى وتسويق', ['content', 'texts', 'marketing', 'notify', 'offers']]];
const settingsBase = VIEWS.settings;
VIEWS.settings = async () => {
  let h = await settingsBase();
  h = h.replace(/<div class="card flat">\$?[\s\S]*?<\/div>\n/, '').replace('<div class="card"><h2>الثيمات</h2><p class="p">ليل وليمون ببلاش، ورمل وزيتون وحديد والهوية الحالية مع أي باقة.</p></div>', '');
  h = h.replace('<div class="row wrap" style="gap:8px"><input class="input ltr" id="stE"', `<div class="row wrap" style="gap:6px"><span class="small">اختيار سريع:</span>${ROLES.map(([t, p], i) => `<button class="chip" data-a="rolePick" data-v="${i}">${t}</button>`).join('')}</div><div class="row wrap" style="gap:8px"><input class="input ltr" id="stE"`);
  const srv = await serverOn(), mine = localStorage.getItem('hmadm_push') === '1';
  return h.replace('<h1>الإعدادات</h1>', `<h1>الإعدادات</h1><div class="card"><h2>تنبيهات ليك على الموبايل</h2><p class="small">يوصلك إشعار لما ييجي طلب دفع جديد، أو رسالة للكوتش، أو عطل جديد في التطبيق. على الآيفون لازم تكون فاتح HMFit Admin من الشاشة الرئيسية.</p>${mine ? `<div class="row" style="gap:8px">${tag('شغالة على الجهاز ده', 'acc')}${btn('اقفلها', 'myPushOff', 'ghost xs', '', 'style="width:auto"')}</div>` : btn('شغّل التنبيهات على الجهاز ده', 'myPushOn', 'sm', 'bell', 'style="width:auto"')}${srv ? '' : blazeNote()}</div>`);
};
A.rolePick = el => { const p = ROLES[Number(el.dataset.v)][1]; document.querySelectorAll('[data-perm]').forEach(c => { c.checked = p.includes(c.dataset.perm); }); toast('اختار ' + ROLES[Number(el.dataset.v)][0] + '، اكتب الإيميل ودوس ضيف'); };
let fmLoad = null;
const loadFM = () => fmLoad || (fmLoad = new Promise(ok => { if (firebase.messaging) return ok(true); const s = document.createElement('script'); s.src = './vendor/firebase-messaging-compat.js'; s.onload = () => ok(!!firebase.messaging); s.onerror = () => ok(false); document.head.appendChild(s); }));
A.myPushOn = async el => {
  el.disabled = true;
  try {
    if (!VAPID_KEY) throw new Error('مفتاح إشعارات الموقع (VAPID) لسه ما اتحطش في الإعدادات.');
    if (!('Notification' in window) || !('serviceWorker' in navigator)) throw new Error(/iphone|ipad/i.test(navigator.userAgent) ? 'افتح HMFit Admin من الأيقونة على الشاشة الرئيسية الأول.' : 'المتصفح ده مش بيدعم الإشعارات.');
    if (await Notification.requestPermission() !== 'granted') throw new Error('الإشعارات مقفولة. افتحها من الإعدادات.');
    if (!await loadFM()) throw new Error('ملف الإشعارات مش موجود (vendor).');
    const reg = await navigator.serviceWorker.ready, token = await firebase.messaging().getToken({ vapidKey: VAPID_KEY, serviceWorkerRegistration: reg });
    const id = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token)))).map(x => x.toString(16).padStart(2, '0')).join('').slice(0, 40);
    await fs.collection('adminTokens').doc(id).set({ token, email: S.user.email, at: now(), ua: navigator.userAgent.slice(0, 120) }); localStorage.setItem('hmadm_push', '1'); localStorage.setItem('hmadm_pushid', id); toast('تمام، التنبيهات هتوصلك'); render();
  } catch (e) { el.disabled = false; toast(e.message, 4500); }
};
A.myPushOff = async () => { const id = localStorage.getItem('hmadm_pushid'); if (id) await fs.collection('adminTokens').doc(id).delete().catch(() => { }); localStorage.removeItem('hmadm_push'); render(); };

// ---------- search everything ----------
async function gsearch(q) {
  q = q.trim(); if (q.length < 2) return; const ql = q.toLowerCase();
  const us = (await loadUsers()).filter(u => String(u.email || '').toLowerCase().includes(ql) || String(u.name || '').toLowerCase().includes(ql) || u._id === q).slice(0, 12);
  const codes = can('offers') ? await fs.collection('giftCodes').doc(q.toUpperCase()).get().then(d => d.exists ? [d.id] : []).catch(() => []) : [];
  const chats = S.chats.filter(c => String(c.name || '').toLowerCase().includes(ql) || String(c.email || '').toLowerCase().includes(ql) || String(c.lastText || '').toLowerCase().includes(ql)).slice(0, 8);
  sheet(`<h2>نتايج "${esc(q)}"</h2>${us.length ? `<h3>مشتركين</h3>${us.map(u => `<button class="item" data-a="userOpen" data-v="${u._id}"><span class="col grow" style="gap:1px;text-align:start"><b>${esc(u.name || '—')}</b><span class="small ltr">${esc(u.email || u._id)}</span></span>${tag(PL[planOf(u)][0], PL[planOf(u)][1])}</button>`).join('')}` : ''}
${chats.length ? `<h3>محادثات</h3>${chats.map(c => `<button class="item" data-a="openChatGo" data-v="${c._id}"><span class="col grow" style="gap:1px;text-align:start"><b>${esc(c.name || c.email)}</b><span class="small">${esc(c.lastText || '')}</span></span></button>`).join('')}` : ''}
${codes.length ? `<h3>أكواد</h3>${codes.map(c => `<button class="item" data-a="sec" data-v="offers"><b class="ltr">${esc(c)}</b></button>`).join('')}` : ''}${!us.length && !chats.length && !codes.length ? '<p class="p">مفيش نتايج.</p>' : ''}`);
}
A.openChatGo = el => { closeSheet(); S.sec = 'chats'; render(); A.openChat(el); };
document.addEventListener('keydown', e => { if (e.target.id === 'gq' && e.key === 'Enter') { e.preventDefault(); gsearch(e.target.value); } });

// ---------------- start ----------------
function start() {
  document.documentElement.dataset.admlight = S.light ? '1' : '';
  const hs = location.hash.replace('#', ''); if (hs && SECTIONS.some(x => x[0] === hs)) S.sec = hs;
  if ('serviceWorker' in navigator) navigator.serviceWorker.addEventListener('message', e => { const u = e.data && e.data.hmAdmin; if (u) { const k = String(u).split('#')[1]; if (k && SECTIONS.some(x => x[0] === k)) { S.sec = k; render(); } } });
  if (!window.firebase) { app().innerHTML = '<main class="page"><p class="err">ملفات Firebase مش موجودة (vendor/).</p></main>'; return; }
  if (!firebase.apps.length) firebase.initializeApp(FB_CONFIG);
  try { if (APPCHECK_KEY && firebase.appCheck) firebase.appCheck().activate(new firebase.appCheck.ReCaptchaEnterpriseProvider(APPCHECK_KEY), true); } catch (e) { }
  fs = firebase.firestore();
  try { fs.enablePersistence({ synchronizeTabs: true }).catch(() => { }); } catch (e) { } // opens fast with a weak connection: Firestore keeps a copy on this device
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => { });
  firebase.auth().getRedirectResult().catch(() => { });
  firebase.auth().onAuthStateChanged(async u => {
    S.user = u; S.owner = !!(u && ADMINS.includes(String(u.email || '').toLowerCase())); S.perms = []; S.vc = {};
    if (u && !S.owner) { try { const d = await fs.collection('staff').doc(String(u.email).toLowerCase()).get(); if (d.exists) S.perms = d.data().perms || []; } catch (e) { } }
    if (u && (S.owner || S.perms.length)) { if (!can(S.sec)) S.sec = SECTIONS.find(s => can(s[0]))[0]; if (can('chats')) listenChats(); if (can('pay')) fs.collection('payreq').where('status', '==', 'pending').onSnapshot(q => { const n = q.size; if (n !== S.pendN) { S.pendN = n; if (S.user) render(); } }, () => { }); }
    render();
  });
}
start();
