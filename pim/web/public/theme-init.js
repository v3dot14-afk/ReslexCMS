// Тема применяется до отрисовки страницы — без мигания светлой темы.
(function () {
  var t = localStorage.getItem('reslex.theme') || 'system';
  if (t === 'system') t = matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  document.documentElement.setAttribute('data-theme', t);
})();
