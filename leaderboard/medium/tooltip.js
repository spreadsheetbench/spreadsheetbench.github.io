const usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 6 });
let tooltipCount = 0;

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = text;
  return node;
}

function fillTooltip(tip, { row, onFrontier }) {
  const stats = element('dl', 'cmp-tip-stats');
  function add(name, value) {
    stats.append(element('dt', '', name), element('dd', '', value));
  }
  add('Pass rate', row.score.toFixed(2) + '%');
  add('Mean cost / task', usd.format(row.cost));
  if (Number.isFinite(row.medianMinutes)) add('Median time / task', row.medianMinutes + ' min');
  if (Number.isFinite(row.medianSteps)) add('Median agent steps / task', String(row.medianSteps));
  const config = [row.harness, row.fixedEffort ? 'fixed setup' : row.noMedium ? 'high effort†' : 'medium effort'].filter(Boolean).join(' · ');
  tip.replaceChildren(element('strong', 'cmp-tip-name', row.model), element('p', 'cmp-tip-meta', config), stats);
  if (row.noMedium && row.noMediumNote) tip.append(element('p', 'cmp-tip-meta', '† ' + row.noMediumNote));
  if (onFrontier) tip.append(element('p', 'cmp-tip-frontier', 'On the Pareto frontier'));
}

function overlapFraction(x, y, w, h, rect) {
  const dx = Math.max(0, Math.min(x + w, rect.right) - Math.max(x, rect.left));
  const dy = Math.max(0, Math.min(y + h, rect.bottom) - Math.max(y, rect.top));
  return dx * dy / Math.max(1, rect.width * rect.height);
}

export function installMediumTooltip(sheet, frame, markers) {
  const tip = element('div', 'cmp-tooltip');
  tip.id = ++tooltipCount === 1 ? 'medium-run-tooltip' : 'medium-run-tooltip-' + tooltipCount;
  tip.setAttribute('role', 'tooltip');
  tip.setAttribute('aria-hidden', 'true');
  sheet.append(tip);
  const byPoint = new Map(markers.map(marker => [marker.point, marker]));
  const events = new AbortController();
  const opts = { signal: events.signal };
  let active, anchor, timer, raf;

  function hide() {
    clearTimeout(timer);
    if (active) {
      active.point.classList.remove('is-active');
      active.point.removeAttribute('aria-describedby');
    }
    active = anchor = null;
    tip.classList.remove('is-visible');
    tip.setAttribute('aria-hidden', 'true');
  }

  function position() {
    if (!active) return;
    const rect = anchor.getBoundingClientRect();
    const outer = sheet.getBoundingClientRect(), plot = frame.getBoundingClientRect();
    const left = Math.max(0, outer.left) + 8, right = Math.min(document.documentElement.clientWidth, outer.right) - 8;
    const top = Math.max(0, outer.top) + 8, bottom = Math.min(window.innerHeight, outer.bottom) - 8;
    if (!rect.width || rect.right < Math.max(0, plot.left) || rect.left > Math.min(innerWidth, plot.right) ||
        rect.bottom < 0 || rect.top > innerHeight || right <= left || bottom <= top) {
      hide();
      return;
    }
    tip.style.maxHeight = (bottom - top) + 'px';
    tip.style.maxWidth = (right - left) + 'px';
    tip.style.overflowY = 'auto';
    const w = tip.offsetWidth, h = tip.offsetHeight;
    const centerX = (rect.left + rect.right - w) / 2, centerY = (rect.top + rect.bottom - h) / 2;
    const west = rect.left - w - 8, east = rect.right + 8, north = rect.top - h - 8, south = rect.bottom + 8;
    const obstacles = markers.flatMap(({ point }) => [point, point.querySelector('.cmp-point-label')]
      .filter(Boolean).map(node => ({ box: node.getBoundingClientRect(), weight: point === active.point ? 100 : 1 })));
    let bestCost = Infinity, bestX, bestY;
    for (const [x, y] of [[centerX, north], [centerX, south], [west, centerY], [east, centerY],
      [west, north], [east, north], [west, south], [east, south]]) {
      const tx = Math.max(left, Math.min(x, right - w)), ty = Math.max(top, Math.min(y, bottom - h));
      let cost = Math.hypot(tx - x, ty - y) * .001;
      for (const { box, weight } of obstacles) cost += weight * overlapFraction(tx, ty, w, h, box);
      if (cost < bestCost) { bestCost = cost; bestX = tx; bestY = ty; }
    }
    tip.style.left = (bestX - outer.left - sheet.clientLeft) + 'px';
    tip.style.top = (bestY - outer.top - sheet.clientTop) + 'px';
  }

  function schedulePosition() {
    if (!active || raf) return;
    raf = requestAnimationFrame(() => { raf = 0; position(); });
  }

  function show(event) {
    if (event.type === 'pointerover' && event.pointerType === 'touch') return;
    if (tip.contains(event.target)) { clearTimeout(timer); return; }
    const marker = byPoint.get(event.target.closest('.cmp-point'));
    if (!marker) return;
    clearTimeout(timer);
    const target = event.target.closest('.cmp-point-label') || marker.point;
    if (active === marker && anchor === target) return;
    if (active !== marker) {
      hide();
      active = marker;
      fillTooltip(tip, marker);
      marker.point.classList.add('is-active');
      marker.point.setAttribute('aria-describedby', tip.id);
    }
    anchor = target;
    position();
    if (active) {
      tip.classList.add('is-visible');
      tip.setAttribute('aria-hidden', 'false');
    }
  }

  sheet.addEventListener('pointerover', show, opts);
  sheet.addEventListener('focusin', show, opts);
  sheet.addEventListener('click', show, opts);
  sheet.addEventListener('pointerout', event => {
    if (!active || event.pointerType === 'touch' || tip.contains(event.relatedTarget) ||
        active.point.contains(event.relatedTarget)) return;
    clearTimeout(timer);
    timer = setTimeout(hide, 180);
  }, opts);
  sheet.addEventListener('focusout', event => { if (active?.point === event.target) hide(); }, opts);
  document.addEventListener('pointerdown', event => {
    if (active && !active.point.contains(event.target) && !tip.contains(event.target)) hide();
  }, opts);
  document.addEventListener('keydown', event => { if (event.key === 'Escape') hide(); }, opts);
  window.addEventListener('resize', schedulePosition, opts);
  // Capture includes horizontal scrolls inside the chart as well as page scrolls.
  window.addEventListener('scroll', schedulePosition, { capture: true, passive: true, signal: events.signal });
  const observer = new ResizeObserver(schedulePosition);
  observer.observe(frame);
  return () => {
    hide();
    events.abort();
    observer.disconnect();
    cancelAnimationFrame(raf);
    tip.remove();
  };
}
