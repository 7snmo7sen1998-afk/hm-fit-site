/* Runs before first paint: apply the saved theme and direction so there is no flash. */
(function () {
  // keep errors (even before the app has loaded) for js/report.js
  var trail = []; window.__hmStep = function (a) { trail.push(a); if (trail.length > 4) trail.shift(); };
  window.__hmErr = function (e, file, line) {
    try {
      var m = String((e && (e.message || e)) || 'error').replace(/[^\s@]+@[^\s@]+/g, '<mail>').replace(/https?:\/\/\S+/g, function (u) { return u.split('?')[0]; }).slice(0, 220);
      if (/ResizeObserver|^Script error|Failed to fetch|NetworkError|Load failed|network-request-failed|client is offline|unavailable|AbortError|NotAllowedError|play\(\) request/i.test(m + ' ' + (e && e.name))) return; // not faults of the app
      var st = String((e && e.stack) || ''), at = /([\w./-]+\.js)[^:\s]*:(\d+)/.exec(st) || [];
      var q = JSON.parse(localStorage.getItem('hmfit_errs') || '[]'); var view = (location.hash || '').replace(/^#\/?/, '').split('?')[0].slice(0, 30);
      if (q.length >= 20 || q.some(function (x) { return x.msg === m && x.view === view; })) return;
      q.push({ msg: m, src: at[1] || String(file || '').split('?')[0], line: Number(at[2] || line || 0), view: view, trail: trail.join(' > '), ts: Date.now() });
      localStorage.setItem('hmfit_errs', JSON.stringify(q)); dispatchEvent(new Event('hmfit-error'));
    } catch (x) { }
  };
  addEventListener('error', function (e) { if (e.message) window.__hmErr(e.error || e.message, e.filename, e.lineno); });
  addEventListener('unhandledrejection', function (e) { window.__hmErr(e.reason); });
  var t = 'night_lime';
  try { t = localStorage.getItem('hmfit_theme') || t; var d = JSON.parse(localStorage.getItem('hmfit_v4') || 'null'); if (d && d.profile && d.profile.lang === 'en') { document.documentElement.lang = 'en'; document.documentElement.dir = 'ltr'; } } catch (e) { }
  if (!/^(night_lime|sand_olive|iron|classic|girl_rose|girl_velvet|girl_peach)$/.test(t)) t = 'night_lime';
  document.documentElement.setAttribute('data-theme', t); if (/^girl_/.test(t)) document.documentElement.setAttribute('data-girl', '1');
  document.write('<link id="themeFont" rel="stylesheet" href="./fonts/' + t + '.css">');
})();
