// Loads the web fonts without blocking first paint (an inline onload handler would be blocked by our CSP).
(function () {
  const l = document.createElement('link');
  l.rel = 'stylesheet';
  l.href =
    'https://fonts.googleapis.com/css2?family=Outfit:wght@200;300;500;600;700&family=Inter:wght@400;500;600;700&display=swap';
  document.head.appendChild(l);
})();
