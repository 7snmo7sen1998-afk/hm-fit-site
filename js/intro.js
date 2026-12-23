/* Opening screen (2.4.0): dark screen, then the mascot, the HM + dumbbell logo and WORKOUT & NUTRITION appear at once and the bar fills
   while the app starts. It leaves when the app has drawn its first screen (app.js calls window.__hmIntroReady) and the bar had time to fill.
   Android app: full on every cold start. Website: full the first time, short later. None on a reload inside a session. Tap to skip. */
(function () {
  var el = document.getElementById('intro'); if (!el) return;
  var mode = 'full';
  try {
    if (sessionStorage.getItem('hmfit_intro')) mode = 'none';
    else if (localStorage.getItem('hmfit_intro_seen') && !(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform())) mode = 'quick';
    sessionStorage.setItem('hmfit_intro', '1'); localStorage.setItem('hmfit_intro_seen', '1');
  } catch (e) { }
  if (mode === 'none') { el.parentNode.removeChild(el); window.__hmIntroReady = function () { }; return; }
  var fit = function () { el.style.setProperty('--s', Math.min(1.25, window.innerWidth / 390, window.innerHeight / 844)); };
  fit(); window.addEventListener('resize', fit);
  el.className = 'on ' + mode;
  var done = false, ready = false, minTime = false;
  function end() { if (done) return; done = true; el.className += ' ready'; setTimeout(function () { el.className += ' out'; }, 220); setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); window.removeEventListener('resize', fit); }, 450); }
  function check() { if (ready && minTime) end(); }
  window.__hmIntroReady = function () { ready = true; check(); };
  el.addEventListener('click', end);
  setTimeout(function () { el.className += ' show'; }, mode === 'full' ? 150 : 0); // hidden first, then everything at once
  setTimeout(function () { minTime = true; check(); }, mode === 'full' ? 1700 : 550); // time for the bar to fill
  setTimeout(end, 5000); // never stay longer than this
})();
