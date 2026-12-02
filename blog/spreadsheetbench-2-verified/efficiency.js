import { installCostLabels } from '/leaderboard/cost-labels.js?v=9eb8f04e';

const metrics = {
  calls: {
    title: 'Median model calls per task', description: 'Median model calls per task across 247 Verified tasks',
    min: 10, max: 98, ticks: [20, 30, 40, 50, 60, 70, 80, 90]
  },
  minutes: {
    title: 'Median wall-clock time per task (minutes)', description: 'Median wall-clock minutes per task',
    min: 0, max: 39, ticks: [5, 10, 15, 20, 25, 30, 35]
  },
  output: {
    title: 'Output tokens per task (thousands, log scale)', description: 'Mean output tokens per task, in thousands, on a logarithmic scale',
    min: 15, max: 260, ticks: [20, 30, 50, 80, 120, 200], log: true
  }
};

function node(tag, className, content) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (content !== undefined) element.textContent = content;
  return element;
}

function pointMetrics(row) {
  const [identity, passRate, calls, minutes, output, past50] = row.cells;
  return {
    name: identity.querySelector('.model-name').textContent.trim(),
    effort: identity.querySelector('.meta-effort').textContent.trim(),
    icon: identity.querySelector('img').getAttribute('src'),
    score: parseFloat(passRate.textContent), calls: Number(calls.textContent), minutes: Number(minutes.textContent),
    output: Number(output.dataset.value), past50: Number(past50.dataset.value)
  };
}

function tick(axis, at, text) {
  const gridline = node('span', 'eff-tick eff-tick-' + axis);
  gridline.style[axis === 'x' ? 'left' : 'top'] = at + '%';
  gridline.setAttribute('aria-hidden', 'true');
  gridline.append(node('span', '', text));
  return gridline;
}

export function initEfficiency() {
  const figure = document.getElementById('efficiency-figure');
  const table = document.getElementById('efficiency-data');
  if (!figure || !table || figure.dataset.initialized) return;
  figure.dataset.initialized = 'true';
  const plane = figure.querySelector('.eff-plane');
  const panel = figure.querySelector('[role="tabpanel"]');
  const tooltip = figure.querySelector('.eff-tooltip');
  const tabs = [...figure.querySelectorAll('[role="tab"]')];
  const data = [...table.tBodies[0].rows].map(pointMetrics);
  let active = null;
  let disconnectLayout;

  function hide() {
    active?.classList.remove('is-active');
    active?.removeAttribute('aria-describedby');
    active = null;
    tooltip.hidden = true;
    tooltip.classList.remove('is-visible');
  }

  function positionTooltip() {
    if (!active) return;
    const bounds = panel.getBoundingClientRect();
    const anchor = active.getBoundingClientRect();
    const x = anchor.right - bounds.left + 5;
    const y = anchor.top - bounds.top - tooltip.offsetHeight - 5;
    const right = bounds.width - tooltip.offsetWidth - 4;
    const above = y >= 0 ? y : anchor.bottom - bounds.top + 5;
    tooltip.style.left = Math.max(4, Math.min(x, right)) + 'px';
    tooltip.style.top = Math.max(4, Math.min(above, bounds.height - tooltip.offsetHeight - 4)) + 'px';
  }

  function show(point, run) {
    hide();
    active = point;
    point.classList.add('is-active');
    point.setAttribute('aria-describedby', tooltip.id);
    const stats = node('div', 'tt-grid');
    for (const [name, value] of [
      ['Pass rate', run.score.toFixed(2) + '%'], ['Median calls', run.calls], ['Median minutes', run.minutes.toFixed(1)],
      ['Output tokens', run.output.toFixed(1) + 'k'], ['Past 50 calls', run.past50.toFixed(1) + '%']
    ]) stats.append(node('span', '', name), node('span', '', value));
    tooltip.replaceChildren(node('strong', '', run.name), node('span', 'tt-sub', 'mini-swe-agent · ' + run.effort), stats);
    tooltip.hidden = false;
    positionTooltip();
    tooltip.classList.add('is-visible');
  }

  function draw(tab) {
    hide();
    disconnectLayout?.();
    const key = tab.dataset.metric;
    const metric = metrics[key];
    const scale = metric.log ? Math.log10 : value => value;
    const x = value => 100 * (scale(value) - scale(metric.min)) / (scale(metric.max) - scale(metric.min));
    const y = value => 100 * (75 - value) / 48;
    for (const button of tabs) {
      const selected = button === tab;
      button.classList.toggle('is-active', selected);
      button.tabIndex = selected ? 0 : -1;
      button.setAttribute('aria-selected', String(selected));
    }
    panel.setAttribute('aria-labelledby', tab.id);
    figure.querySelector('#efficiency-metric-description').textContent = metric.description;
    figure.querySelector('.eff-x-axis').textContent = metric.title;
    plane.replaceChildren();
    for (const rate of [30, 40, 50, 60, 70]) plane.append(tick('y', y(rate), rate + '%'));
    for (const value of metric.ticks) plane.append(tick('x', x(value), value + (metric.log ? 'k' : '')));
    const lines = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    lines.setAttribute('class', 'eff-leads');
    lines.setAttribute('aria-hidden', 'true');
    plane.append(lines);
    const points = data.map(run => {
      const point = node('button', 'eff-point');
      point.type = 'button';
      point.style.left = x(run[key]) + '%';
      point.style.top = y(run.score) + '%';
      point.setAttribute('aria-label', run.name + ' · ' + run.effort + ' · ' + run.score.toFixed(2) + '% pass rate');
      const icon = node('img');
      icon.alt = '';
      icon.addEventListener('error', () => icon.remove(), { once: true });
      icon.src = run.icon;
      point.append(icon, node('span', 'cmp-point-label eff-point-label', run.name));
      point.addEventListener('pointerenter', event => { if (event.pointerType !== 'touch') show(point, run); });
      point.addEventListener('pointerleave', () => { if (active === point && document.activeElement !== point) hide(); });
      point.addEventListener('focus', () => show(point, run));
      point.addEventListener('blur', () => { if (active === point) hide(); });
      point.addEventListener('click', () => show(point, run));
      plane.append(point);
      return point;
    });
    disconnectLayout = installCostLabels(plane, points, lines);
  }

  tabs.forEach((tab, index) => {
    tab.addEventListener('click', () => draw(tab));
    tab.addEventListener('keydown', event => {
      const positions = { ArrowLeft: (index + tabs.length - 1) % tabs.length, ArrowRight: (index + 1) % tabs.length, Home: 0, End: tabs.length - 1 };
      if (!(event.key in positions)) return;
      event.preventDefault();
      tabs[positions[event.key]].focus();
      draw(tabs[positions[event.key]]);
    });
  });
  document.addEventListener('keydown', event => { if (active && event.key === 'Escape') hide(); });
  document.addEventListener('pointerdown', event => { if (active && !active.contains(event.target)) hide(); });
  figure.querySelector('.eff-scroll').addEventListener('scroll', positionTooltip, { passive: true });
  window.addEventListener('resize', hide, { passive: true });
  draw(tabs[0]);
}
