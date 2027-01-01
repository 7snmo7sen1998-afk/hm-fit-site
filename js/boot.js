/* Runs before first paint: the saved direction and the font of the theme, so there is no flash. */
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
  // the look itself was already set by the small script at the top of index.html
  var t = document.documentElement.getAttribute('data-theme') || 'm1';
  try { var d = JSON.parse(localStorage.getItem('hmfit_v4') || 'null'); var l = d && d.profile && d.profile.lang; if (l && l !== 'eg' && l !== 'ar') { document.documentElement.lang = l; document.documentElement.dir = 'ltr'; } } catch (e) { }
  document.write('<link id="themeFont" rel="stylesheet" href="./fonts/' + t + '.css">');
})();
