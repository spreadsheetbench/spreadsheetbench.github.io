// Shared behaviour for every page: mobile menu, and "you are here" marks in section sub-navigation.
(function () {
  var root = document.documentElement;
  root.classList.add('js');

  var toggle = document.getElementById('menu-toggle');
  var header = document.querySelector('.site-header');
  if (toggle && header) {
    toggle.addEventListener('click', function () {
      var open = header.classList.toggle('nav-open');
      toggle.setAttribute('aria-expanded', String(open));
    });
  }

  // Section tabs: a [data-tabs] nav whose links point at sections. One section shows at a time, the address keeps
  // the choice (#example), and without JavaScript every section simply stays visible.
  var tabNav = document.querySelector('[data-tabs]');
  if (tabNav) {
    var tabLinks = Array.prototype.slice.call(tabNav.querySelectorAll('a[href^="#"]'));
    var ids = tabLinks.map(function (a) { return a.getAttribute('href').slice(1); });
    var panes = ids.map(function (id) { return document.getElementById(id); });
    var show = function (id, scroll) {
      if (ids.indexOf(id) < 0) id = ids[0];
      panes.forEach(function (p, i) { if (p) p.hidden = ids[i] !== id; });
      tabLinks.forEach(function (a, i) { if (ids[i] === id) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); });
      if (scroll) { var y = tabNav.getBoundingClientRect().top + window.scrollY - (header ? header.offsetHeight : 0); if (window.scrollY > y) window.scrollTo(0, y); }
    };
    tabLinks.forEach(function (a, i) {
      a.addEventListener('click', function (e) { e.preventDefault(); history.replaceState(null, '', '#' + ids[i]); show(ids[i], true); });
    });
    window.addEventListener('hashchange', function () { show(location.hash.slice(1), true); });
    show(location.hash.slice(1), false);
  }

  // Worked examples: when a section holds several .example blocks, show one at a time with a row of buttons.
  Array.prototype.slice.call(document.querySelectorAll('section')).forEach(function (sec) {
    var ex = Array.prototype.slice.call(sec.querySelectorAll('.example'));
    if (ex.length < 2) return;
    var bar = document.createElement('div');
    bar.className = 'pill-row';
    bar.setAttribute('role', 'group');
    bar.setAttribute('aria-label', 'Examples');
    var pick = function (n) {
      ex.forEach(function (el, i) { el.hidden = i !== n; });
      Array.prototype.slice.call(bar.children).forEach(function (b, i) { b.setAttribute('aria-pressed', String(i === n)); });
    };
    ex.forEach(function (el, i) {
      var h = el.querySelector('h3');
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'pill'; b.textContent = h ? h.textContent : 'Example ' + (i + 1);
      b.addEventListener('click', function () { pick(i); });
      bar.appendChild(b);
    });
    ex[0].parentNode.insertBefore(bar, ex[0]);
    pick(0);
  });

  // Sub-navigation and report contents: mark the link of the section in view.
  var links = Array.prototype.slice.call(document.querySelectorAll('[data-spy] a[href^="#"]'));
  if (!links.length || !('IntersectionObserver' in window)) return;
  var byId = {};
  links.forEach(function (a) { byId[a.getAttribute('href').slice(1)] = a; });
  var targets = Object.keys(byId).map(function (id) { return document.getElementById(id); }).filter(Boolean);
  var current = null;
  function mark(id) {
    if (id === current) return;
    current = id;
    links.forEach(function (a) { a.removeAttribute('aria-current'); });
    if (byId[id]) byId[id].setAttribute('aria-current', 'true');
  }
  var seen = {};
  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (e) { seen[e.target.id] = e.isIntersecting; });
    for (var i = 0; i < targets.length; i++) {
      if (seen[targets[i].id]) { mark(targets[i].id); return; }
    }
  }, { rootMargin: '-20% 0px -65% 0px' });
  targets.forEach(function (t) { io.observe(t); });
  if (targets[0]) mark(targets[0].id);
})();
