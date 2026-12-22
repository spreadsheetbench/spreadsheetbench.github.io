import { getModelIcon } from '/static/model-icons/model-icons.js?v=6b626cf2';
import { rankVerifiedModels, verifiedModelName } from './verified-display.js?v=fc6ff3f1';

const views = new WeakMap();
let chartId = 0;
let noMediumNote = '';

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = text;
  return node;
}

function percent(value) {
  return Number.isFinite(value) ? value.toFixed(1) + '%' : '—';
}

function scoreDescription(entry, metric, value, total) {
  if (!Number.isFinite(value)) return 'Not reported for this configuration';
  const exact = Number(value.toFixed(2)) === value ? value.toFixed(2) : String(value);
  const percentage = exact + '%';
  if (!Number.isInteger(total) || total <= 0) return percentage;
  let passed = metric ? entry.passed_by_category?.[metric] : entry.passed ?? entry.outcomes?.passed;
  if (passed == null && metric) {
    const candidate = Math.round(value * total / 100);
    // Use an inferred count only when its percentage reproduces the published score.
    if (Number((100 * candidate / total).toFixed(2)) === value) passed = candidate;
  }
  return Number.isInteger(passed) && passed >= 0 && passed <= total
    ? percentage + ' (' + passed + '/' + total + ' tasks passed)' : percentage;
}

function modelCell(entry, isChild = false) {
  const cell = element('th', isChild ? 'sc-label sc-sub-label' : 'sc-label');
  cell.scope = 'row';
  cell.setAttribute('role', 'rowheader');
  const label = element('span', 'sc-name');
  if (!isChild) {
    const source = getModelIcon(entry);
    if (source) {
      const icon = element('img');
      icon.alt = '';
      icon.width = icon.height = 20;
      icon.addEventListener('error', () => icon.remove(), { once: true });
      icon.src = source;
      label.append(icon);
    }
  }
  const name = element(isChild ? 'span' : 'strong', isChild ? 'sc-sub-name' : '', verifiedModelName(entry));
  if (entry.effort) {
    const effort = element('span', 'sc-model-effort', '(' + (entry.noMedium ? 'high†' : entry.effort) + ')');
    if (entry.noMedium && noMediumNote) effort.title = noMediumNote;
    name.append(' ', effort);
  }
  label.append(name);
  cell.append(label);
  return cell;
}

function contactRow(span) {
  const tr = element('tr', 'sc-row sc-contact');
  tr.setAttribute('role', 'row');
  const label = element('th', 'sc-label');
  label.scope = 'row';
  label.setAttribute('role', 'rowheader');
  const name = element('span', 'sc-name');
  name.append(element('span', 'sc-contact-mark', '+'), element('strong', '', 'Your foundation model'));
  label.append(name);
  const text = element('td', 'sc-contact-text');
  text.colSpan = span;
  const link = element('a', '', 'spreadsheetbench@aptura.ai');
  link.href = 'mailto:spreadsheetbench@aptura.ai';
  text.append('Not listed? Reach out at ', link);
  tr.append(element('td', 'sc-rank'), label, text);
  return tr;
}

function harnessCell(entry, notes, toggleControl = null) {
  const cell = element('td', 'sc-harness');
  cell.append(element('span', 'sc-mobile-label', 'Harness'));
  const value = element('span', 'sc-config-value', entry.scaffold || '—');
  const note = entry.comparison_baseline ? null : notes?.[entry.scaffold];
  if (note) value.title = note;
  if (toggleControl) {
    const group = element('div', 'sc-harness-group');
    group.append(value, toggleControl);
    cell.append(group);
  } else {
    cell.append(value);
  }
  return cell;
}

function resultCell(value, label, gap, description) {
  const cell = element('td', 'sc-result');
  cell.title = description;
  const line = element('div', 'sc-result-line');
  const score = element('strong', 'sc-score', value.toFixed(1));
  score.title = description;
  line.append(element('span', 'sc-mobile-label', label), score);
  const distance = element('span', 'sc-gap', gap === 0 ? '' : '−' + gap.toFixed(1));
  distance.title = 'Gap to the highest ' + label.toLowerCase() + ' score: ' + gap.toFixed(1) + ' percentage points';
  line.append(distance);
  const track = element('span', 'sc-track');
  track.setAttribute('aria-hidden', 'true');
  const fill = element('span', 'sc-fill');
  fill.style.width = value + '%';
  track.append(fill);
  cell.append(line, track);
  return cell;
}

function column(label, className) {
  const head = element('th', className, label);
  head.scope = 'col';
  head.setAttribute('role', 'columnheader');
  return head;
}

export function renderScoreCharts(parent, entries, categories, edition = {}, selectedHarness = '', effortFilter = null) {
  const metrics = new Map([['', 'Overall'], ...Object.entries(categories)]);
  noMediumNote = edition.noMediumNote || '';
  const state = views.get(parent) || { metric: '', ascending: false, expanded: new Set() };
  views.set(parent, state);
  if (!metrics.has(state.metric)) state.metric = '';
  const id = parent.id || ('score-chart-' + ++chartId);
  const section = element('section', 'sc-section');
  const heading = element('h2', '', 'Rankings in Excel');
  heading.id = id + '-heading';
  section.setAttribute('aria-labelledby', heading.id);
  const header = element('header', 'sc-header');
  const title = element('div', 'sc-title');
  const summary = element('p', 'sc-summary');
  summary.setAttribute('role', 'status');
  title.append(heading, summary);
  const controls = element('div', 'sc-controls');
  const picker = element('label', 'sc-picker');
  const select = element('select');
  for (const [key, name] of metrics) {
    const option = element('option', '', name);
    option.value = key;
    select.append(option);
  }
  select.value = state.metric;
  picker.append(element('span', '', 'Metric'), select);
  const sort = element('button', 'sc-sort');
  sort.type = 'button';
  if (effortFilter) controls.append(effortFilter);
  controls.append(picker, sort);
  header.append(title, controls);

  const table = element('table', 'sc-table');
  table.setAttribute('role', 'table');
  const caption = element('caption', 'lb-sr');
  const head = element('thead');
  const body = element('tbody');
  head.setAttribute('role', 'rowgroup');
  body.setAttribute('role', 'rowgroup');
  table.append(caption, head, body);
  section.append(header, table);
  if (noMediumNote && entries.some(entry => entry.noMedium)) section.append(element('p', 'sc-footnote is-shown', '† ' + noMediumNote));
  parent.replaceChildren(section);

  function draw() {
    const active = metrics.get(state.metric);
    const groups = rankVerifiedModels(entries, state.metric);
    const top = groups[0]?.best.score;
    if (state.ascending) groups.sort((a, b) => a.best.score - b.best.score || b.rank - a.rank);

    const tasks = state.metric ? edition.categoryTasks?.[state.metric] : edition.tasks;
    const limits = edition.harnessNotes?.[selectedHarness] ||
      (entries.some(entry => entry.scaffold === 'mini-swe-agent') ? edition.chartNotes?.taskLimits : '');
    const summaryText = groups.length
      ? [tasks && tasks + ' tasks', 'Best score per model', limits].filter(Boolean).join(' · ')
      : 'No models match this view.';
    const summaryParts = summaryText.split(/(\b\d+ hours?\b)/);
    summary.replaceChildren(...summaryParts.map((part, i) => i % 2 ? element('strong', '', part) : part));
    caption.textContent = 'V2 Verified model rankings by ' + active.toLowerCase() +
      ' pass rate, ranked by each model’s highest score.';
    sort.textContent = state.ascending ? 'Lowest first' : 'Highest first';
    sort.setAttribute('aria-label', sort.textContent + '. Sort ' + active.toLowerCase() + ' pass rate ' +
      (state.ascending ? 'highest' : 'lowest') + ' first.');
    table.hidden = groups.length === 0;

    const others = Array.from(metrics, ([key, label]) => ({
      key, label, value: entry => key ? entry.subscores?.[key] : entry.score
    })).filter(metric => metric.key !== state.metric);
    const headerRow = element('tr', 'sc-axis');
    headerRow.setAttribute('role', 'row');
    const main = column(active, 'sc-result-heading');
    main.setAttribute('aria-sort', state.ascending ? 'ascending' : 'descending');
    const scale = element('div', 'sc-scale');
    scale.setAttribute('aria-label', 'Pass rate scale from 0 to 100 percent');
    for (const tick of ['0%', '50%', '100%']) scale.append(element('span', '', tick));
    main.append(scale);
    headerRow.append(column('Rank', 'sc-rank-heading'), column('Model', 'sc-model-heading'),
      column('Harness', 'sc-harness-heading'), main);
    for (const metric of others) headerRow.append(column(metric.label, 'sc-secondary-heading'));
    head.replaceChildren(headerRow);

    function buildRow({ entry, score }, { rank = '', isChild = false, className = 'sc-row', toggleControl = null } = {}) {
      const tr = element('tr', className);
      tr.setAttribute('role', 'row');
      const description = scoreDescription(entry, state.metric, score, tasks);
      tr.append(
        element('td', 'sc-rank', rank),
        modelCell(entry, isChild),
        harnessCell(entry, edition.harnessNotes, toggleControl),
        resultCell(score, active, top - score, description)
      );
      for (const metric of others) {
        const cell = element('td', 'sc-secondary');
        cell.dataset.metric = metric.label;
        const label = element('span', 'sc-mobile-label', metric.label);
        const value = metric.value(entry);
        const total = metric.key === '' ? edition.tasks : edition.categoryTasks?.[metric.key];
        cell.title = scoreDescription(entry, metric.key, value, total);
        const number = element('span', 'sc-value', percent(value));
        number.title = cell.title;
        cell.append(label, number);
        tr.append(cell);
      }
      for (const cell of tr.querySelectorAll('td')) cell.setAttribute('role', 'cell');
      return tr;
    }

    const rows = document.createDocumentFragment();
    groups.forEach((group, groupIndex) => {
      const { model, best, extra, rank } = group;
      const isLastGroup = groupIndex === groups.length - 1;
      const hasExtra = extra.length > 0;
      const isExpanded = hasExtra && state.expanded.has(model);

      let toggleButton = null;
      const subrows = [];
      if (hasExtra) {
        const childIds = [];
        extra.forEach((runData, subIndex) => {
          const subClass = subIndex === extra.length - 1
            ? 'sc-row sc-subrow sc-subrow-last'
            : 'sc-row sc-subrow';
          const subrow = buildRow(runData, { isChild: true, className: subClass });
          subrow.id = id + '-sub-' + groupIndex + '-' + subIndex;
          subrow.hidden = !isExpanded;
          childIds.push(subrow.id);
          subrows.push(subrow);
        });

        toggleButton = element('button', 'sc-toggle');
        toggleButton.type = 'button';
        toggleButton.setAttribute('aria-controls', childIds.join(' '));
        toggleButton.append(
          element('span', 'sc-toggle-count', '+' + extra.length),
          element('span', 'sc-toggle-chevron')
        );
        toggleButton.lastElementChild.setAttribute('aria-hidden', 'true');
      }

      const classes = ['sc-row'];
      if (rank === 1) classes.push('sc-leader');
      if (hasExtra) classes.push('sc-group-parent');
      if (isExpanded) classes.push('is-expanded');
      if (isLastGroup) classes.push('is-last-group');

      const parentRow = buildRow(best, {
        rank,
        className: classes.join(' '),
        toggleControl: toggleButton
      });

      if (hasExtra) {
        const noun = extra.length === 1 ? 'other run' : 'other runs';
        const syncExpanded = expanded => {
          toggleButton.setAttribute('aria-expanded', String(expanded));
          const action = (expanded ? 'Hide ' : 'Show ') + extra.length + ' ' + noun + ' for ' + model;
          toggleButton.setAttribute('aria-label', action);
          toggleButton.title = action;
          parentRow.classList.toggle('is-expanded', expanded);
          for (const subrow of subrows) subrow.hidden = !expanded;
        };
        const toggle = () => {
          const next = !state.expanded.has(model);
          if (next) state.expanded.add(model);
          else state.expanded.delete(model);
          syncExpanded(next);
        };
        syncExpanded(isExpanded);
        toggleButton.addEventListener('click', toggle);
        parentRow.addEventListener('click', event => {
          if (event.target.closest('button, a')) return;
          if (window.getSelection?.().toString()) return;
          toggle();
        });
      }

      rows.append(parentRow, ...subrows);
    });
    rows.append(contactRow(3 + others.length));
    body.replaceChildren(rows);
  }

  select.addEventListener('change', () => {
    state.metric = select.value;
    state.ascending = false;
    draw();
  });
  sort.addEventListener('click', () => {
    state.ascending = !state.ascending;
    draw();
  });
  draw();
  return filteredEntries => {
    entries = filteredEntries;
    draw();
  };
}
