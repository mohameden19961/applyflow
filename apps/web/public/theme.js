// Runs before the page paints, so a dark-mode user never sees a white flash.
// src/lib/theme.ts takes over once the app has loaded.
(function () {
  var choice = null;
  try {
    choice = localStorage.getItem('applyflow-theme');
  } catch {
    // Storage can be blocked; fall back to the system setting.
  }
  var dark =
    choice === 'dark' || (choice !== 'light' && matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
})();
