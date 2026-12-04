import { installCostLabels } from '../cost-labels.js?v=9eb8f04e';
import { installMediumTooltip } from './tooltip.js?v=084bb230';
import { formatCost, prependModelIcon } from './results.js?v=6e1b7b1c';

const chartCleanups = new WeakMap();
const svgNS = 'http://www.w3.org/2000/svg';

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function svg(tag, attributes) {
  const node = document.createElementNS(svgNS, tag);
  for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
  return node;
}

function paretoFrontier(rows) {
  const frontier = [];
  const ordered = [...rows].sort((a, b) => a.cost - b.cost || b.score - a.score);
  for (const row of ordered) {
    if (!frontier.length || row.score > frontier.at(-1).score) frontier.push(row);
  }
  return frontier;
}

function costScale(values) {
  const minimum = Math.min(...values), maximum = Math.max(...values);
  const candidates = [];
  for (let power = Math.floor(Math.log10(minimum)) - 1; power <= Math.ceil(Math.log10(maximum)) + 1; power++) {
    for (const multiple of [1, 2, 5]) candidates.push(multiple * 10 ** power);
  }
  const first = candidates.findLastIndex(tick => tick <= minimum);
  const last = Math.max(first + 1, candidates.findIndex(tick => tick >= maximum));
  const ticks = candidates.slice(first, last + 1);
  const low = Math.log(ticks[0]), span = Math.log(ticks.at(-1)) - low;
  return { ticks, position: value => 100 * (Math.log(value) - low) / span };
}

export function renderChart(parent, rows) {
  chartCleanups.get(parent)?.();
  chartCleanups.delete(parent);
  const runs = rows.filter(row => Number.isFinite(row.cost) && row.cost > 0 && Number.isFinite(row.score));
  if (!runs.length) {
    parent.replaceChildren(el('p', 'mp-hint', 'No runs have both a reported cost and a pass rate.'));
    return;
  }

  const scale = costScale(runs.map(row => row.cost));
  const scores = runs.map(row => row.score);
  const low = Math.floor(Math.min(...scores) / 5) * 5;
  const high = Math.max(low + 5, Math.ceil(Math.max(...scores) / 5) * 5);
  const scorePosition = score => (high - score) * 100 / (high - low);

  const chart = el('div', 'cmp-section mp-chart');
  const sheet = el('div', 'cmp-sheet cmp-scatter-sheet');
  const legend = el('ul', 'cmp-legend');
  legend.setAttribute('aria-label', 'Chart legend');
  const key = el('i', 'cmp-key cmp-key-line');
  key.setAttribute('aria-hidden', 'true');
  const legendItem = el('li');
  legendItem.append(key, 'Pareto frontier');
  legend.append(legendItem);

  const frame = el('div', 'cmp-frame');
  frame.tabIndex = 0;
  frame.setAttribute('role', 'region');
  frame.setAttribute('aria-label', 'Scrollable cost and pass-rate chart');
  const graph = el('div', 'cmp-graph');
  const plane = el('div', 'cmp-plane mp-plane');
  plane.setAttribute('role', 'group');
  plane.setAttribute('aria-label', 'Medium runs by mean cost per task and pass rate. Hover over or focus a model for details.');

  function tick(axis, position, text) {
    const line = el('div', 'cmp-tick cmp-tick-' + axis);
    line.style.setProperty('--at', position + '%');
    line.setAttribute('aria-hidden', 'true');
    line.append(el('span', '', text));
    plane.append(line);
  }
  const step = high - low <= 50 ? 5 : 10;
  for (let value = low; value < high; value += step) tick('y', scorePosition(value), value + '%');
  tick('y', 0, high + '%');
  for (const value of scale.ticks) {
    const label = value >= .01 && value < 1 ? value.toFixed(2) : String(Number(value.toPrecision(3)));
    tick('x', scale.position(value), '$' + label);
  }

  const lines = svg('svg', { class: 'cmp-frontier', viewBox: '0 0 100 100', preserveAspectRatio: 'none', 'aria-hidden': 'true' });
  const path = svg('polyline', { class: 'mp-frontier', 'vector-effect': 'non-scaling-stroke' });
  const frontier = paretoFrontier(runs);
  path.setAttribute('points', frontier.map(row => scale.position(row.cost) + ',' + scorePosition(row.score)).join(' '));
  lines.append(path);
  const leaders = svg('svg', { class: 'cmp-label-leaders', 'aria-hidden': 'true' });
  plane.append(lines, leaders);

  const markers = runs.map(row => {
    const point = el('button', 'cmp-point mp-point');
    point.type = 'button';
    point.style.left = scale.position(row.cost) + '%';
    point.style.top = scorePosition(row.score) + '%';
    point.style.setProperty('--mark', row.color);
    point.setAttribute('aria-label', [row.model, row.harness, row.score.toFixed(2) + '% pass rate', formatCost(row.cost) + ' per task'].join(', '));
    prependModelIcon(point, row);
    point.querySelector('img')?.classList.add('cmp-model-icon');
    point.append(el('span', 'cmp-point-label mp-point-name', row.model));
    plane.append(point);
    return { point, row, onFrontier: frontier.includes(row) };
  });

  graph.append(el('p', 'cmp-y-title', 'Pass rate'), plane, el('p', 'cmp-x-title', 'Mean API cost per task (USD, log scale)'));
  frame.append(graph);
  sheet.append(legend, frame);
  chart.append(sheet);
  parent.replaceChildren(chart);
  const clearLabels = installCostLabels(plane, markers.map(marker => marker.point), leaders);
  const clearTooltip = installMediumTooltip(sheet, frame, markers);
  chartCleanups.set(parent, () => { clearTooltip(); clearLabels(); });
}
