// Settings the admin changes without a code change: Firestore config/features, config/content, config/annc.
// Cached on the device so the app opens the same way offline.
import { applyContent } from './data.js';
const lsGet = k => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } };
let F = lsGet('hmfit_features') || {}, A = lsGet('hmfit_annc') || null;
export const feat = (k, def) => (F && F[k] != null ? F[k] : def);
export const annc = () => A;
export async function refreshRemote(onChange) {
  try {
    const fs = window.firebase.firestore(); const col = fs.collection('config');
    const [f, c, a] = await Promise.all(['features', 'content', 'annc'].map(d => col.doc(d).get().catch(() => null)));
    const before = JSON.stringify([F, A, lsGet('hmfit_content')]);
    if (f && f.exists) { F = f.data(); localStorage.setItem('hmfit_features', JSON.stringify(F)); }
    if (c && c.exists) { const cd = c.data(); localStorage.setItem('hmfit_content', JSON.stringify(cd)); applyContent(cd); }
    if (a && a.exists) { A = a.data(); localStorage.setItem('hmfit_annc', JSON.stringify(A)); }
    if (JSON.stringify([F, A, lsGet('hmfit_content')]) !== before) onChange && onChange();
  } catch (e) { }
}
