// Runs before the first paint, so a visitor with dark mode never sees a white flash.
(function () {
  var saved = null;
  try { saved = localStorage.getItem('baari-theme'); } catch { /* storage is switched off */ }
  var dark = saved ? saved === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
})();
