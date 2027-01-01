// The AI coach: chat with a daily limit, quick questions answered with buttons, and suggestions the user applies or not.
// The chat is kept on this phone only (last 30 messages of this account).
import { act, go, V, rerender } from '../core.js';
import { db, S } from '../store.js';
import { L, LF } from '../i18n.js';
import { icon, esc, btn, toast, num } from '../ui.js';
import { AI, COACH_PER_DAY, COACH_CHARS } from '../config.js';
import { D, exName, partTag } from '../data.js';
import { ask, leftOf, errText, context, questions, answer, propose, nextPick, apply, undo, canUndo, train, eat } from '../ai.js';
import { injSheet } from './injury.js';
const key = () => 'hmfit_ai_' + S.user.uid;
function chat() {
  const uid = S.user.uid; if (!V.ai || V.ai.uid !== uid) { let list = []; try { list = JSON.parse(localStorage.getItem(key()) || '[]'); } catch (e) { } V.ai = { uid, list: Array.isArray(list) ? list : [], busy: false, draft: '' }; }
  return V.ai;
}
const keep = () => { const c = V.ai; if (!c || !S.user || c.uid !== S.user.uid) return; c.list = c.list.slice(-30); try { localStorage.setItem(key(), JSON.stringify(c.list)); } catch (e) { } };
// ---------- one suggestion: what changes, then apply / undo. Shared with the body check ----------
const reg = () => V.sug || (V.sug = {});
export function sugCard(s, id) {
  if (s.no) return `<p class="p sm">${esc(s.no)}</p>`; reg()[id] = s;
  const rows = (s.ids || []).map((x, i) => { const e = D.byId[x]; return e ? `<div class="row" style="gap:8px"><span class="col grow" style="gap:0"><span style="font-size:14px">${esc(exName(e))}</span><span class="p xs">${esc(partTag(e))}</span></span>${s.done || s.pool.length <= s.ids.length ? '' : `<button type="button" class="chip" data-a="sugSwap" data-v="${esc(id)}" data-i="${i}">${icon('swap', 14)} ${L('بدّل', 'بدّل', 'Swap')}</button>`}</div>` : ''; }).join('');
  const foot = s.done ? `<div class="row" style="gap:8px"><span class="p sm grow" style="color:var(--accT)">${icon('check', 14)} ${L('اتطبّق', 'تم التطبيق', 'Applied')}</span>${canUndo(id) ? `<button type="button" class="chip" data-a="sugUndo" data-v="${esc(id)}">${L('رجّع زي ما كان', 'أعد كما كان', 'Undo')}</button>` : ''}</div>` : btn(L('طبّق', 'طبّق', 'Apply'), 'sugApply', 'sm', 'check', `data-v="${esc(id)}"`);
  return `<div class="card tight" style="gap:8px;border:1.5px solid var(--acc)"><b style="font-size:14px">${esc(s.title)}</b><p class="p xs">${esc(s.note || '')}${s.long ? ' ' + L('الأيام دي هتبقى طويلة.', 'ستكون هذه الأيام طويلة.', 'These will be long days.') : ''}</p>${rows}${foot}</div>`;
}
act('sugSwap', el => { const s = reg()[el.dataset.v]; if (s && !s.done && nextPick(s, Number(el.dataset.i))) { keep(); rerender(); } });
act('sugApply', el => {
  const id = el.dataset.v, s = reg()[id]; if (!s || s.done) return; const now = propose(s); // things may have changed since it was suggested
  if (!now || now.no || (s.ids && !s.ids.every(i => now.pool.includes(i)))) return toast(L('ده ما بقاش مناسب دلوقتي. اسأل الكوتش تاني.', 'لم يعد هذا مناسبًا الآن. اسأل المدرب مجددًا.', 'This no longer fits. Ask the coach again.'), 2800);
  const r = apply(s, id); if (r === 'live') return toast(L('خلّص التمرين الشغال الأول', 'أنهِ التمرين الجاري أولًا', 'Finish the running workout first')); if (r !== 'ok') return toast(L('ما قدرناش نطبّقه', 'تعذر التطبيق', 'Could not apply it'));
  s.done = 1; V.selDay = null; V.planDay = null; keep(); toast(L('اتطبّق', 'تم التطبيق', 'Applied')); rerender();
});
act('sugUndo', el => { const id = el.dataset.v, s = reg()[id]; if (!s) return; if (!undo(id)) return toast(L('غيّرت حاجة بعدها، فمش هينفع نرجّعه من هنا.', 'أجريت تغييرًا بعده، فلا يمكن التراجع من هنا.', 'You changed something since, so it cannot be undone here.'), 2800); s.done = 0; V.selDay = null; V.planDay = null; keep(); toast(L('رجع زي ما كان', 'عاد كما كان', 'Undone')); rerender(); });
// ---------- the chat ----------
const quick = () => [train() && L('هتمرن 5 أيام الأسبوع ده', 'سأتمرن 5 أيام هذا الأسبوع', 'I will train 5 days this week'), train() && L('عاوز أركز على الكتف الجانبي', 'أريد التركيز على الكتف الجانبي', 'I want to focus on side delts'), eat() && L('عاوز أقلل عدد الوجبات', 'أريد تقليل عدد الوجبات', 'I want fewer meals a day')].filter(Boolean);
export function coachView() {
  const c = chat(), left = leftOf('coach', COACH_PER_DAY), q = questions(), last = c.list.length - 1;
  const ask1 = q.length ? `<div class="card tight" style="gap:12px"><b style="font-size:14px">${L('كام سؤال سريع عشان الرد يبقى عليك', 'أسئلة سريعة ليكون الرد مناسبًا لك', 'A few quick questions so answers fit you')}</b>${q.map(x => `<div class="col" style="gap:8px"><span class="p sm">${x.t}</span><div class="row wrap" style="gap:8px">${x.o.map(([v, t]) => `<button type="button" class="chip" data-a="aiAnswer" data-k="${x.k}" data-v="${v}">${t}</button>`).join('')}</div></div>`).join('')}<p class="p xs">${L('مش بتتحسب من الرسايل.', 'لا تُحتسب من الرسائل.', 'These do not count as messages.')}</p></div>` : '';
  const list = c.list.map((m, i) => `<div class="bubble ${m.me ? 'me' : 'bot'}${i === last && m.fresh ? ' fly' : ''}">${esc(m.t)}</div>${(m.acts || []).map((s, k) => sugCard(s, m.at + ':' + k)).join('')}`).join('');
  return `<div class="col" id="chatBox" style="gap:12px">${ask1}${list || (q.length ? '' : `<p class="p center">${L('اكتب اللي محتاجه، والكوتش يقترح وانت تقرر.', 'اكتب ما تحتاجه، والمدرب يقترح وأنت تقرر.', 'Write what you need. The coach suggests, you decide.')}</p>`)}${c.busy ? '<div class="bubble bot typing" aria-label="…"><i></i><i></i><i></i></div>' : ''}</div>
${c.list.length || c.busy ? '' : `<div class="row wrap" style="gap:8px">${quick().map(t => `<button type="button" class="chip" data-a="aiQuick" data-v="${esc(t)}">${esc(t)}</button>`).join('')}</div>`}
<div class="spacer"></div><p class="p xs center">${left ? LF('فاضلك {0} من {1} رسايل النهارده.', 'متبقٍ لك {0} من {1} رسائل اليوم.', '{0} of {1} messages left today.', [left, COACH_PER_DAY]) : errText('day')} ${L('ذكاء اصطناعي وممكن يغلط، ومش بديل للدكتور.', 'ذكاء اصطناعي وقد يخطئ، وليس بديلًا عن الطبيب.', 'It is AI, it can be wrong, and it does not replace a doctor.')}</p>
<div class="row" style="gap:8px;background:var(--s1);border:1px solid var(--line);border-radius:var(--r-btn);padding:8px"><input id="aiIn" data-i="aiType" maxlength="${COACH_CHARS}" value="${esc(c.draft)}" ${left && !c.busy ? '' : 'disabled'} placeholder="${L('اكتب للكوتش…', 'اكتب للمدرب…', 'Message the coach…')}" style="flex:1;min-width:0;background:none;border:none;color:var(--text);padding:0 12px;height:40px;outline:none"><span class="p xs num" id="aiN">${c.draft.length}/${COACH_CHARS}</span><button type="button" class="ibtn" data-a="aiSend" ${left && !c.busy ? '' : 'disabled'} aria-label="${L('ابعت', 'إرسال', 'Send')}" style="background:var(--acc);color:var(--accInk)">${icon('send', 18)}</button></div>`;
}
export function coachMount() { const b = document.getElementById('chatBox'); if (b && chat().list.length && b.lastElementChild) b.lastElementChild.scrollIntoView({ block: 'end' }); }
act('aiType', el => { chat().draft = el.value; const n = document.getElementById('aiN'); if (n) n.textContent = el.value.length + '/' + COACH_CHARS; });
act('aiAnswer', el => { const open = answer(el.dataset.k, el.dataset.v); if (open === 'inj') injSheet(); else if (open === 'all') go('allergy'); else rerender(); });
act('aiQuick', el => { chat().draft = el.dataset.v; rerender(); const i = document.getElementById('aiIn'); if (i) i.focus(); }); // fills the box; nothing is sent (or counted) before "send"
act('aiSend', async () => {
  const c = chat(), text = c.draft.trim().slice(0, COACH_CHARS); if (!text || c.busy) return;
  const past = c.list.slice(-4).map(m => ({ me: !!m.me, t: m.t })); c.list.forEach(m => { delete m.fresh; }); c.list.push({ me: 1, t: text, at: Date.now(), fresh: 1 }); c.draft = ''; c.busy = true; rerender();
  try { const r = await ask('coach', { text, past, ctx: context() }, AI.coachEndpoint); const seen = new Set();
    const acts = (Array.isArray(r.actions) ? r.actions : []).map(propose).filter(s => s && !seen.has(s.type + s.key) && seen.add(s.type + s.key)).slice(0, 3); c.list.push({ t: String(r.reply || ''), at: Date.now(), acts, fresh: 1 });
  } catch (e) { c.list.pop(); c.draft = text; toast(errText(e.code), 3200); } // the text comes back to the box
  c.busy = false; if (V.ai === c) keep(); if (location.hash.startsWith('#/smart')) rerender();
});
