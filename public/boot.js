/* Runs before first paint: decide whether the page moves, and skip the opening when the page is not starting from the top. */
(function (root) {
  var wants = false;
  try { wants = localStorage.getItem('motion') === 'on'; } catch (e) {}
  if (wants || !matchMedia('(prefers-reduced-motion: reduce)').matches) root.classList.add('moves');
  var y = 0, nav;
  try {
    nav = performance.getEntriesByType('navigation')[0];
    if (nav && nav.type !== 'navigate') y = +sessionStorage.getItem('y');
    addEventListener('pagehide', function () { try { sessionStorage.setItem('y', scrollY); } catch (e) {} });
  } catch (e) {}
  if (location.hash.length > 1 || y > 80) root.classList.add('seen');
})(document.documentElement);
