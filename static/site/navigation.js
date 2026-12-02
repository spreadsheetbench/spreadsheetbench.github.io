(() => {
  const connection = navigator.connection;
  if (connection?.saveData || connection?.effectiveType?.includes('2g')) return;

  const prefetched = new Set();

  function prefetchPage(event) {
    const link = event.target.closest('.spb-nav a');
    if (!link) return;
    const target = new URL(link.href, location.href);
    if (target.origin !== location.origin || target.pathname === location.pathname || prefetched.has(target.href)) return;
    prefetched.add(target.href);
    const hint = document.createElement('link');
    hint.rel = 'prefetch';
    hint.as = 'document';
    hint.href = target.href;
    document.head.append(hint);
  }

  document.addEventListener('pointerover', prefetchPage, { passive: true });
  document.addEventListener('focusin', prefetchPage);
})();
