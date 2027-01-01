// Email and password accounts (Firebase Auth): sign up, sign in, reset the password, confirm the email.
// The provider has to be on in Firebase Console > Authentication > Sign-in method > Email/Password.
import { L, isEN, isArabic, lang } from './i18n.js';
export const PASS_MIN = 8;
const auth = () => { const a = window.firebase.auth(); try { a.languageCode = isArabic() ? 'ar' : lang(); } catch (e) { } return a; }; // the language of the emails Firebase sends
export const cleanMail = v => String(v || '').trim().toLowerCase();
export const goodMail = v => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleanMail(v));
// what is wrong with the form before anything is sent ('' = fine)
export function formError(mode, mail, pass) {
  if (!goodMail(mail)) return 'auth/invalid-email';
  if (mode === 'in' && !pass) return 'auth/missing-password';
  if (mode === 'up' && String(pass || '').length < PASS_MIN) return 'auth/weak-password';
  return '';
}
export const mailSignIn = (mail, pass) => auth().signInWithEmailAndPassword(cleanMail(mail), pass);
export async function mailSignUp(mail, pass) { // the account counts even when the confirmation email fails: it can be sent again from More
  const r = await auth().createUserWithEmailAndPassword(cleanMail(mail), pass); let sent = true;
  try { await r.user.sendEmailVerification(); } catch (e) { sent = false; }
  return { user: r.user, sent };
}
// says the same thing whether the account exists or not, so nobody can use it to find out who has an account
export const mailReset = mail => auth().sendPasswordResetEmail(cleanMail(mail)).catch(e => { if (e && e.code === 'auth/user-not-found') return; throw e; });
export const hasPassword = u => !!(u && (u.providerData || []).some(p => p && p.providerId === 'password'));
export const needsVerify = u => hasPassword(u) && !u.emailVerified;
export async function verifySend() { const u = auth().currentUser; if (!u) throw { code: 'auth/no-current-user' }; await u.sendEmailVerification(); }
export async function verifyCheck() { // after the link is opened, ask the server again and refresh the token the database rules read
  const u = auth().currentUser; if (!u) return false; await u.reload(); if (u.emailVerified) await u.getIdToken(true); return !!auth().currentUser.emailVerified;
}
export const passAgain = pass => { const u = auth().currentUser; return u.reauthenticateWithCredential(window.firebase.auth.EmailAuthProvider.credential(u.email, pass)); };
export const isCancel = e => /cancel|closed-by-user/i.test(String((e && (e.code || e.message)) || ''));
export function authText(e) {
  const c = String((e && (e.code || e.message)) || e || '').replace(/^auth\//, '');
  if (c === 'invalid-email' || c === 'missing-email') return L('اكتب إيميل صح', 'اكتب بريدًا صحيحًا', 'Enter a valid email');
  if (c === 'missing-password') return L('اكتب كلمة السر', 'اكتب كلمة المرور', 'Enter your password');
  if (/^weak-password|password-does-not-meet/.test(c)) return L('كلمة السر لازم تكون 8 حروف أو أرقام على الأقل', 'يجب ألا تقل كلمة المرور عن 8 أحرف أو أرقام', 'Use at least 8 letters or numbers for the password');
  if (/^(invalid-credential|invalid-login-credentials|wrong-password|user-not-found|user-mismatch)$/.test(c)) return L('الإيميل أو كلمة السر غلط. لو حسابك بجوجل، ادخل من زرار جوجل.', 'البريد أو كلمة المرور غير صحيحة. إن كان حسابك عبر جوجل، فادخل من زر جوجل.', 'Wrong email or password. If you signed up with Google, use the Google button.');
  if (/^(email-already-in-use|account-exists-with-different-credential|credential-already-in-use)$/.test(c)) return L('الإيميل ده عليه حساب. ادخل بكلمة السر، أو من زرار جوجل لو اشتركت بيه.', 'هذا البريد لديه حساب. ادخل بكلمة المرور، أو من زر جوجل إن سجّلت به.', 'This email already has an account. Sign in with your password, or with Google if you used it.');
  if (c === 'too-many-requests') return L('محاولات كتير. استنى شوية وجرّب تاني، أو غيّر كلمة السر.', 'محاولات كثيرة. انتظر قليلًا ثم حاول مجددًا، أو غيّر كلمة المرور.', 'Too many tries. Wait a little and try again, or reset your password.');
  if (c === 'network-request-failed') return L('مفيش نت. شوف الاتصال وجرّب تاني.', 'لا يوجد اتصال. تحقق من الإنترنت وحاول مجددًا.', 'No internet. Check your connection and try again.');
  if (c === 'operation-not-allowed') return L('الدخول بالإيميل مش شغال دلوقتي. ادخل بجوجل.', 'الدخول بالبريد غير متاح الآن. ادخل عبر جوجل.', 'Email sign-in is not on right now. Use Google.');
  if (c === 'user-disabled') return L('الحساب ده موقوف.', 'هذا الحساب موقوف.', 'This account is disabled.');
  return L('الدخول ما نفعش. جرّب تاني.', 'تعذّر الدخول. حاول مجددًا.', 'Sign-in did not work. Try again.') + (c ? ' (' + c.slice(0, 40) + ')' : '');
}
