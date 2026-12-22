/* Opening intro: his picture with the ring turning around it. Android app: full on every cold start. Website: full the first time, short later. None on a reload inside a session. Tap to skip. */
(function () {
  var el = document.getElementById('intro'); if (!el) return;
  var mode = 'full';
  try {
    if (sessionStorage.getItem('hmfit_intro')) mode = 'none';
    else if (localStorage.getItem('hmfit_intro_seen') && !(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform())) mode = 'quick';
    sessionStorage.setItem('hmfit_intro', '1'); localStorage.setItem('hmfit_intro_seen', '1');
  } catch (e) { }
  if (mode === 'full' && window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) mode = 'quick';
  if (mode === 'none') { el.parentNode.removeChild(el); return; }
  el.className = 'on ' + mode;
  var done = false;
  function end() { if (done) return; done = true; el.className += ' out'; setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 300); }
  el.addEventListener('click', end);
  setTimeout(end, mode === 'full' ? 1650 : 600);
})();
