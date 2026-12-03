import { getModelIcon } from '/static/model-icons/model-icons.js?v=2d600557';

import { installCostLabels } from './cost-labels.js?v=9eb8f04e';

const svgNamespace = 'http://www.w3.org/2000/svg';
const money = value => '$' + value.toFixed(2);
const percent = value => value.toFixed(1) + '%';
const markerColors = new Map([
  ['Anthropic', '#d57b34'], ['Google', '#6c96ba'], ['OpenAI', '#44696f'],
  ['DeepSeek', '#9c8aae'], ['Tencent', '#dc6b70'], ['Moonshot AI', '#e4b540'],
  ['Thinking Machines', '#e1a0cc'], ['Zhipu.AI', '#97765f'], ['Meta', '#5fae6e'], ['xAI', '#93bdb1']
]);

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function addModelIcon(parent, entry) {
  const src = getModelIcon(entry);
  if (!src) return;
  const icon = element('img', 'cmp-model-icon');
  icon.alt = '';
  icon.width = icon.height = 18;
  icon.addEventListener('error', () => icon.remove(), { once: true });
  icon.src = src;
  parent.prepend(icon);
}

function section(id, title, description) {
  const block = element('section', 'cmp-section');
  block.id = id;
  const heading = element('h2', 'cmp-heading', title);
  heading.id = id + '-title';
  block.setAttribute('aria-labelledby', heading.id);
  const intro = element('p', 'cmp-intro');
  intro.append(element('strong', null, 'mini-swe-agent runs only.'), ' ' + description);
  block.append(heading, intro);
  return block;
}

function legend(items) {
  const list = element('ul', 'cmp-legend');
  list.setAttribute('aria-label', 'Chart legend');
  for (const [kind, label] of items) {
    const item = element('li');
    if (kind) {
      const key = element('i', 'cmp-key cmp-key-' + kind);
      key.setAttribute('aria-hidden', 'true');
      item.append(key);
    }
    item.append(document.createTextNode(label));
    list.append(item);
  }
  return list;
}

function axisTick(axis, major, label) {
  const tick = element('div', 'cmp-tick cmp-tick-' + axis);
  tick.style.setProperty('--at', major + '%');
  tick.append(element('span', null, label));
  tick.setAttribute('aria-hidden', 'true');
  return tick;
}

function enableScatterTooltip(sheet, frame, plane, markers, config) {
  const tip = element('div', 'cmp-tooltip');
  tip.id = config.id + '-tooltip';
  tip.setAttribute('role', 'tooltip');
  tip.setAttribute('aria-hidden', 'true');
  sheet.append(tip);

  let active = null;
  let anchor = null;
  let dismissed = null;
  let hideTimer;

  function keepOpen() {
    clearTimeout(hideTimer);
    hideTimer = null;
  }

  function hide() {
    keepOpen();
    if (!active) return;
    active.point.classList.remove('is-active');
    active.point.removeAttribute('aria-describedby');
    tip.classList.remove('is-visible');
    tip.setAttribute('aria-hidden', 'true');
    active = anchor = null;
    document.removeEventListener('keydown', onKey);
    document.removeEventListener('pointerdown', outside);
    window.removeEventListener('resize', position);
  }

  function later() {
    if (active && !hideTimer) hideTimer = setTimeout(hide, 160);
  }

  function onKey(event) {
    if (event.key === 'Escape') {
      dismissed = active;
      hide();
    }
  }

  function outside(event) {
    if (!event.target.closest('.cmp-point') && !overTooltip(event)) hide();
  }

  function overTooltip(event) {
    if (!active) return false;
    const box = tip.getBoundingClientRect();
    return event.clientX >= box.left && event.clientX <= box.right &&
      event.clientY >= box.top && event.clientY <= box.bottom;
  }

  function position() {
    if (!anchor) return;
    const rect = anchor.getBoundingClientRect();
    const bounds = sheet.getBoundingClientRect();
    const visible = frame.getBoundingClientRect();
    if (rect.right < visible.left || rect.left > visible.right) {
      hide();
      return;
    }
    const inset = 8;
    const leftEdge = Math.max(0, bounds.left) + inset;
    const rightEdge = Math.min(document.documentElement.clientWidth, bounds.right) - inset;
    const topEdge = Math.max(0, bounds.top) + inset;
    const bottomEdge = Math.min(window.innerHeight, bounds.bottom) - inset;
    const width = tip.offsetWidth, height = tip.offsetHeight;
    const west = rect.left - width - inset, east = rect.right + inset;
    const north = rect.top - height - inset, south = rect.bottom + inset;
    const midX = rect.left + (rect.width - width) / 2, midY = rect.top + (rect.height - height) / 2;
    const obstacles = markers.flatMap(({ point }) => [
      point.getBoundingClientRect(), point.querySelector('.cmp-point-label').getBoundingClientRect()
    ]);
    // Anchor the card in the least crowded nearby area, keeping it inside the visible sheet.
    let best, least = Infinity;
    for (const [x, y] of [[midX, north], [midX, south], [east, midY], [west, midY],
      [west, north], [east, north], [west, south], [east, south]]) {
      const left = Math.max(leftEdge, Math.min(x, rightEdge - width));
      const top = Math.max(topEdge, Math.min(y, bottomEdge - height));
      let cost = Math.hypot(left - x, top - y) / 1000;
      for (const box of obstacles) {
        const w = Math.min(left + width, box.right) - Math.max(left, box.left);
        const h = Math.min(top + height, box.bottom) - Math.max(top, box.top);
        if (w > 0 && h > 0) cost += 1 + w * h / (box.width * box.height);
      }
      if (cost < least) { least = cost; best = { left, top }; }
    }
    tip.style.left = (best.left - bounds.left - sheet.clientLeft) + 'px';
    tip.style.top = (best.top - bounds.top - sheet.clientTop) + 'px';
  }

  function show(marker, target) {
    keepOpen();
    if (marker === dismissed) return;
    dismissed = null;
    if (marker === active && target === anchor) return;
    anchor = target;
    if (active !== marker) {
      active?.point.classList.remove('is-active');
      active?.point.removeAttribute('aria-describedby');
      active = marker;
      const { row, point } = marker;
      point.classList.add('is-active');
      point.setAttribute('aria-describedby', tip.id);
      const stats = element('dl', 'cmp-tip-stats');
      const values = [
        ['Pass rate', row.score.toFixed(2) + '%'],
        [config.valueLabel, config.formatValue(config.value(row), row)]
      ];
      if (config.field !== 'cost_per_task' && Number.isFinite(row.cost_per_task)) {
        values.push(['Mean cost / task', '$' + row.cost_per_task.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 6 })]);
      }
      if (config.field !== 'minutes_per_task' && Number.isFinite(row.minutes_per_task)) values.push(['Median time / task', row.minutes_per_task + ' min']);
      if (Number.isFinite(row.calls_per_task)) values.push(['Mean calls / task', String(row.calls_per_task)]);
      for (const [key, value] of values) stats.append(element('dt', '', key), element('dd', '', value));
      tip.replaceChildren(element('strong', 'cmp-tip-name', row.model),
        element('p', 'cmp-tip-meta', [row.scaffold, row.effort].filter(Boolean).join(' · ')), stats);
      if (marker.onFrontier) tip.append(element('p', 'cmp-tip-frontier', config.progress ? 'Best pass rate at release' : 'On the Pareto frontier'));
    }
    position();
    if (!active) return;
    tip.setAttribute('aria-hidden', 'false');
    tip.classList.add('is-visible');
    document.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', outside);
    window.addEventListener('resize', position);
  }

  function inspectPointer(event) {
    if (event.type !== 'click' && event.pointerType === 'touch') return;
    const label = event.target.closest('.cmp-point-label');
    const button = event.target.closest('.cmp-point');
    if (label || (button && event.type === 'click' && event.detail === 0)) {
      show(markers.find(marker => marker.point === button), label || button);
      return;
    }
    // The invisible hit areas of two nearby runs can overlap. Use their actual coordinates.
    const rect = plane.getBoundingClientRect();
    let nearest = null;
    let distance = 13;
    for (const marker of markers) {
      const dx = event.clientX - rect.left - plane.clientLeft - plane.clientWidth * marker.x / 100;
      const dy = event.clientY - rect.top - plane.clientTop - plane.clientHeight * marker.y / 100;
      const d = Math.hypot(dx, dy);
      if (d < distance) { nearest = marker; distance = d; }
    }
    if (nearest) show(nearest, nearest.point);
    else if (overTooltip(event)) keepOpen();
    else { dismissed = null; later(); }
  }

  for (const type of ['pointerover', 'pointermove', 'click']) sheet.addEventListener(type, inspectPointer);
  sheet.addEventListener('pointerleave', () => { dismissed = null; later(); });
  for (const marker of markers) {
    marker.point.addEventListener('focus', () => { dismissed = null; show(marker, marker.point); });
    marker.point.addEventListener('blur', later);
  }
  frame.addEventListener('scroll', position, { passive: true });
}

export function renderScatterChart(entries, config) {
  const block = section(config.id, config.title, config.note);
  const runs = entries.filter(row => Number.isFinite(config.value(row)) && Number.isFinite(row.score))
    .slice().sort((a, b) => config.value(a) - config.value(b) || b.score - a.score);
  if (!runs.length) {
    block.append(element('p', 'cmp-caption', 'No measurements are available.'));
    return block;
  }
  const x = config.position;
  const y = score => 100 * (80 - score) / 50;
  const frame = element('div', 'cmp-frame');
  frame.setAttribute('role', 'region');
  frame.setAttribute('aria-label', 'Scrollable ' + config.title.toLowerCase() + ' chart');
  frame.tabIndex = 0;
  const graph = element('div', 'cmp-graph');
  const plane = element('div', 'cmp-plane');
  plane.setAttribute('role', 'group');
  plane.setAttribute('aria-label', 'Hover over or focus a model to inspect its run');
  if (config.region) {
    const region = element('div', 'cmp-value-region');
    region.style.width = x(config.region.value) + '%';
    region.style.height = y(config.region.score) + '%';
    plane.append(region);
  }
  for (const score of [80, 70, 60, 50, 40, 30]) plane.append(axisTick('y', y(score), score + '%'));
  for (const [value, label] of config.ticks) plane.append(axisTick('x', x(value), label));

  const frontier = [];
  for (const run of runs) {
    if (!frontier.length || run.score > frontier[frontier.length - 1].score) frontier.push(run);
  }
  const vertices = [];
  for (let i = 0; i < frontier.length; i++) {
    const run = frontier[i];
    const px = x(config.value(run)).toFixed(2);
    if (config.progress && i) vertices.push(px + ',' + y(frontier[i - 1].score).toFixed(2));
    vertices.push(px + ',' + y(run.score).toFixed(2));
  }
  if (config.progress) vertices.push('100,' + y(frontier[frontier.length - 1].score).toFixed(2));
  const lineLayer = document.createElementNS(svgNamespace, 'svg');
  lineLayer.setAttribute('viewBox', '0 0 100 100');
  lineLayer.setAttribute('preserveAspectRatio', 'none');
  lineLayer.setAttribute('aria-hidden', 'true');
  lineLayer.setAttribute('class', 'cmp-frontier');
  const line = document.createElementNS(svgNamespace, 'polyline');
  line.setAttribute('points', vertices.join(' '));
  line.setAttribute('vector-effect', 'non-scaling-stroke');
  lineLayer.append(line);
  plane.append(lineLayer);

  const leaders = document.createElementNS(svgNamespace, 'svg');
  leaders.setAttribute('class', 'cmp-label-leaders');
  leaders.setAttribute('aria-hidden', 'true');
  plane.append(leaders);
  const markers = runs.map(row => {
    const point = element('button', 'cmp-point');
    point.type = 'button';
    const px = x(config.value(row));
    const py = y(row.score);
    point.style.left = px + '%';
    point.style.top = py + '%';
    point.style.setProperty('--mark', markerColors.get(row.organization) || '#52745e');
    point.setAttribute('aria-label', [row.model, row.scaffold, row.effort, percent(row.score),
      config.valueLabel + ' ' + config.formatValue(config.value(row), row)].filter(Boolean).join(' · '));
    const label = element('span', 'cmp-point-label', row.model);
    label.setAttribute('aria-hidden', 'true');
    point.append(label);
    addModelIcon(point, row);
    plane.append(point);
    return { point, row, x: px, y: py, onFrontier: frontier.includes(row) };
  });

  graph.append(element('p', 'cmp-y-title', 'Pass rate'), plane, element('p', 'cmp-x-title', config.axisTitle));
  frame.append(graph);
  const sheet = element('div', 'cmp-sheet cmp-scatter-sheet');
  const keys = [['line', config.progress ? 'Best score to date' : 'Pareto frontier']];
  if (config.region) keys.push(['shade', config.region.label]);
  sheet.append(legend(keys), frame);
  block.append(sheet, element('p', 'cmp-caption', config.caption));
  installCostLabels(plane, markers.map(marker => marker.point), leaders);
  enableScatterTooltip(sheet, frame, plane, markers, config);
  return block;
}

function costChart(entries, note) {
  const ticks = [0.01, 0.03, 0.1, 0.3, 1, 3, 10, 30];
  const minCost = ticks[0];
  const logRange = Math.log10(ticks.at(-1) / minCost);
  return renderScatterChart(entries, {
    id: 'cost-vs-pass-rate', title: 'Pass rate against cost', note,
    field: 'cost_per_task', value: row => row.cost_per_task,
    position: cost => 100 * Math.log10(cost / minCost) / logRange,
    ticks: ticks.map(cost => [cost, cost < 1 ? money(cost) : '$' + cost]),
    valueLabel: 'Mean cost / task',
    formatValue: cost => '$' + cost.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 6 }),
    axisTitle: 'Mean API cost per task (USD, log scale)',
    region: { value: 3, score: 60, label: 'Below $3 and above 60%' },
    caption: 'The frontier connects runs with a higher pass rate than every cheaper run.'
  });
}

function hasComparison(record) {
  return Number.isFinite(record?.original_score) && Number.isFinite(record.score_at_50_calls) && Number.isFinite(record.score);
}

function gainRow(record, name, entry, tag) {
  const original = record.original_score;
  const capped = record.score_at_50_calls;
  const full = record.score;
  const change = capped - original;
  const gain = (change < 0 ? '−' : '+') + Math.round(Math.abs(change));
  const extended = full - capped > 0.05;
  const row = element(tag, 'cmp-gain-row');
  const identity = element('div', 'cmp-identity');
  const label = element('strong', null, name);
  if (entry) {
    addModelIcon(label, entry);
    identity.append(label, element('span', null, [entry.scaffold, entry.effort].filter(Boolean).join(' · ')));
  } else {
    identity.append(label);
  }
  const track = element('div', 'cmp-gain-track');
  track.setAttribute('aria-hidden', 'true');
  const segment = element('span', change < 0 ? 'cmp-segment cmp-loss' : 'cmp-segment');
  segment.style.left = Math.min(original, capped) + '%';
  segment.style.width = Math.abs(change) + '%';
  const endpoints = element('div', 'cmp-mobile-axis');
  endpoints.append(element('span', null, '0%'), element('span', null, '100%'));
  track.append(segment, endpoints);
  if (extended) {
    const extension = element('span', 'cmp-segment cmp-extension');
    extension.style.left = capped + '%';
    extension.style.width = (full - capped) + '%';
    track.append(extension);
  }
  row.append(identity, track);
  for (const [kind, stage, score] of [
    ['before', 'Original', original], ['after', '50 calls', capped], ['full', 'No limit', full]
  ]) {
    // The source merges capped/full markers when their separation is at most 0.05 points.
    if (kind !== 'full' || extended) {
      const dot = element('span', 'cmp-gain-dot cmp-' + kind);
      dot.style.left = score + '%';
      track.append(dot);
    }
    const value = element('div', 'cmp-value cmp-value-' + kind);
    value.title = stage + ' · ' + score.toFixed(4) + '%';
    value.append(element('span', 'cmp-value-label', stage), element('strong', null, Math.round(score) + '%'));
    row.append(value);
  }
  const delta = element('div', change < 0 ? 'cmp-delta cmp-loss' : 'cmp-delta');
  delta.title = 'Change at 50 calls · ' + (change >= 0 ? '+' : '') + change.toFixed(4) + ' percentage points';
  delta.append(element('span', 'cmp-value-label', '50-call gain'), element('strong', null, gain + ' pp'));
  row.append(delta);
  return row;
}

function comparisonChart(entries, note) {
  const block = section('original-vs-verified', 'Original and Verified pass rates', note);
  const sheet = element('div', 'cmp-sheet cmp-paired-sheet');
  const categories = ['Financial model', 'Template', 'Debugging'].filter(category =>
    entries.some(entry => hasComparison(entry.before_after_by_category?.[category])));
  const controls = element('div', 'cmp-gain-controls');
  controls.setAttribute('role', 'group');
  controls.setAttribute('aria-label', 'Comparison category');
  const header = element('div', 'cmp-gain-header');
  header.setAttribute('aria-hidden', 'true');
  const axis = element('div', 'cmp-gain-axis');
  for (const tick of [0, 25, 50, 75, 100]) {
    const label = element('span', null, tick + '%');
    label.style.left = tick + '%';
    axis.append(label);
  }
  header.append(element('span', null, 'Model'), axis);
  for (const title of ['Original', '50 calls', 'No limit', '50-call gain']) header.append(element('span', null, title));
  const rows = element('ol', 'cmp-gains');
  rows.setAttribute('role', 'list');
  const caption = element('p', 'cmp-caption');
  const buttons = new Map();

  function show(category) {
    for (const [key, button] of buttons) button.setAttribute('aria-pressed', String(key === category));
    const results = entries.map(entry => ({ entry, record: category ? entry.before_after_by_category?.[category] : entry }))
      .filter(result => hasComparison(result.record))
      .sort((a, b) => b.record.score_at_50_calls - a.record.score_at_50_calls || b.record.score - a.record.score);
    rows.replaceChildren();
    for (const { entry, record } of results) {
      const item = element('li');
      if (!category && categories.length && entry.before_after_by_category) {
        const details = element('details', 'cmp-gain-details');
        const summary = gainRow(record, entry.model, entry, 'summary');
        const breakdown = element('div', 'cmp-gain-breakdown');
        for (const key of categories) {
          const data = entry.before_after_by_category[key];
          if (hasComparison(data)) breakdown.append(gainRow(data, key, null, 'div'));
        }
        details.append(summary, breakdown);
        item.append(details);
      } else {
        item.append(gainRow(record, entry.model, entry, 'div'));
      }
      rows.append(item);
    }
    if (!results.length) {
      caption.textContent = 'No paired runs for this category.';
      return;
    }
    const changes = results.map(({ record }) => record.score_at_50_calls - record.original_score);
    const min = Math.round(Math.min(...changes));
    const max = Math.round(Math.max(...changes));
    const fullMax = Math.round(Math.max(...results.map(({ record }) => record.score - record.original_score)));
    const range = min < 0 ? 'between −' + Math.abs(min) + ' and +' + max : 'from +' + min + ' to +' + max;
    caption.textContent = 'At 50 calls, changes range ' + range + ' percentage points. Without a call limit, the largest gain is ' + fullMax + ' points.';
  }

  for (const key of ['', ...categories]) {
    const button = element('button', null, key || 'Overall');
    button.type = 'button';
    button.addEventListener('click', () => show(key));
    buttons.set(key, button);
    controls.append(button);
  }
  sheet.append(controls, legend([['original', 'Original release'], ['filled', 'Verified at 50 calls'], ['full', 'Verified without a call limit']]), header, rows);
  block.append(sheet, caption);
  show('');
  return block;
}

export function renderComparisons(parent, entries, edition) {
  const withCost = entries.filter(row => Number.isFinite(row.cost_per_task) && row.cost_per_task > 0 && Number.isFinite(row.score));
  const withOriginal = entries.filter(hasComparison);
  const sections = [];
  if (withCost.length) sections.push(costChart(withCost, edition?.chartNotes?.cost || 'Mean API cost per task at list prices.'));
  if (withOriginal.length) sections.push(comparisonChart(withOriginal, edition?.chartNotes?.comparison || 'Pass rates on the same tasks before and after verification.'));
  parent.replaceChildren(...sections);
}
