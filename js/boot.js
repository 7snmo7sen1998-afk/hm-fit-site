/* Runs before first paint: apply the saved theme and direction so there is no flash. */
(function () {
  var t = 'night_lime';
  try { t = localStorage.getItem('hmfit_theme') || t; var d = JSON.parse(localStorage.getItem('hmfit_v4') || 'null'); if (d && d.profile && d.profile.lang === 'en') { document.documentElement.lang = 'en'; document.documentElement.dir = 'ltr'; } } catch (e) { }
  if (!/^(night_lime|sand_olive|iron|classic)$/.test(t)) t = 'night_lime';
  document.documentElement.setAttribute('data-theme', t);
  document.write('<link id="themeFont" rel="stylesheet" href="./fonts/' + t + '.css">');
})();
