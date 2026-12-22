/* hm-fit.com/download: language switch + version and size from version.json */
(function () {
  var root = document.documentElement, lang = '';
  try { lang = localStorage.getItem('hmfit_dl_lang') || ''; if (!lang) { var d = JSON.parse(localStorage.getItem('hmfit_v4') || 'null'); lang = (d && d.profile && d.profile.lang) || ''; } } catch (e) { }
  if (!lang) lang = navigator.language || 'ar';
  function set(l) { root.lang = l; root.dir = l === 'ar' ? 'rtl' : 'ltr'; document.title = l === 'ar' ? 'حمّل تطبيق HMFit للأندرويد' : 'Get HMFit for Android'; }
  set(/^(ar|eg)/i.test(lang) ? 'ar' : 'en');
  document.addEventListener('DOMContentLoaded', function () {
    document.getElementById('lang').addEventListener('click', function () { var l = root.lang === 'ar' ? 'en' : 'ar'; set(l); try { localStorage.setItem('hmfit_dl_lang', l); } catch (e) { } });
    fetch('/version.json', { cache: 'no-cache' }).then(function (r) { return r.json(); }).then(function (v) {
      if (/^\d+\.\d+\.\d+$/.test(v.version)) document.getElementById('ver').textContent = v.version;
      if (v.size_mb > 0) document.getElementById('size').textContent = v.size_mb;
    }).catch(function () { });
  });
})();
