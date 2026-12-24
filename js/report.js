// Automatic error reports: Firestore errors/{id} (create = signed-in user, read = admin only). boot.js collects from the first moment; this file sends.
// A report has the error text, the screen, the last button names and the phone/browser type. Never what the user typed or logged.
import { S } from './store.js';
import { VERSION_NAME as VERSION } from './config.js';
import { isNative } from './billing.js';
const KEY = 'hmfit_errs', SENT = 'hmfit_errs_sent', PER_DAY = 10, DAY = 864e5;
const get = (k, d) => { try { return JSON.parse(localStorage.getItem(k) || 'null') || d; } catch (e) { return d; } }, put = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } };
export const report = e => { if (window.__hmErr) window.__hmErr(e); setTimeout(flushErrors, 500); };
let busy = false;
export async function flushErrors() {
  if (busy || !S.user || !S.fbOK || !navigator.onLine) return; const q = get(KEY, []); if (!q.length) return;
  busy = true;
  try {
    const sent = get(SENT, []).filter(x => Date.now() - x.t < DAY); const fs = window.firebase.firestore();
    while (q.length) {
      const e = q[0], id = e.msg + e.view;
      if (sent.length < PER_DAY && !sent.some(x => x.id === id)) {
        const msg = (e.msg + (e.trail ? ' [' + e.trail + ']' : '')).slice(0, 300);
        await fs.collection('errors').add({ uid: S.user.uid, msg, src: e.src.slice(0, 200), line: e.line || 0, ua: navigator.userAgent.slice(0, 200), v: VERSION + (isNative() ? ' app' : ' web'), ts: e.ts, view: e.view.slice(0, 30) });
        sent.push({ id, t: Date.now() }); put(SENT, sent);
      }
      q.shift(); put(KEY, q);
    }
  } catch (e) { } // offline or refused: stays in the queue for next time
  busy = false;
}
addEventListener('online', flushErrors);
window.addEventListener('hmfit-error', () => setTimeout(flushErrors, 1500));
