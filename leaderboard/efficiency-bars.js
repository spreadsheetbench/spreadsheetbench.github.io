import { getModelIcon } from '/static/model-icons/model-icons.js?v=2d600557';

const outcomeBands = [
  ['passed', 'Passed'],
  ['failed_regression_only', 'Regression only'],
  ['failed_modification_90_plus', 'Modification ≥90%'],
  ['failed_modification_50_to_90', 'Modification 50–<90%'],
  ['failed_modification_below_50', 'Modification <50%']
];

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function model(entry) {
  const name = element('span', 'eb-model');
  const src = getModelIcon(entry);
  if (src) {
    const icon = element('img', 'cmp-model-icon');
    icon.alt = '';
    icon.width = icon.height = 18;
    icon.addEventListener('error', () => icon.remove(), { once: true });
    icon.src = src;
    name.append(icon);
  }
  name.append(entry.model);
  return name;
}

function panel(id, title, description, keys, axisMax, valueHeaders) {
  const section = element('section', 'cmp-section eb-panel');
  section.id = id;
  const heading = element('h2', 'cmp-heading', title);
  heading.id = id + '-title';
  section.setAttribute('aria-labelledby', heading.id);
  const intro = element('p', 'cmp-intro');
  intro.append(element('strong', '', 'mini-swe-agent runs only.'), ' ' + description);

  const sheet = element('div', 'cmp-sheet eb-sheet');
  const legend = element('ul', 'eb-legend');
  legend.setAttribute('aria-label', 'Chart legend');
  for (const [field, label] of keys) {
    const item = element('li');
    const swatch = element('span', 'eb-swatch');
    swatch.dataset.field = field;
    item.append(swatch, label);
    legend.append(item);
  }

  const axis = element('div', 'eb-row eb-axis');
  axis.setAttribute('aria-hidden', 'true');
  const scale = element('div', 'eb-scale');
  scale.append(element('span', '', '0'), element('span', '', axisMax));
  axis.append(element('span', '', 'Model'), scale);
  for (const label of valueHeaders) axis.append(element('span', 'eb-numeric', label));
  const list = element('ol', 'eb-list');
  list.setAttribute('role', 'list');
  list.setAttribute('aria-labelledby', heading.id);
  sheet.append(legend, axis, list);
  section.append(heading, intro, sheet);
  return { section, list };
}

function turnsChart(entries) {
  const sorted = entries.filter(e => Number.isFinite(e.calls_per_task))
    .sort((a, b) => b.calls_per_task - a.calls_per_task);
  const maximum = sorted[0]?.calls_per_task ?? 0;
  const { section, list } = panel('turns-and-errors', 'Turns and errors per task',
    'Mean model calls per task. The dark overlay shows commands ending in an error, on the same scale.',
    [['calls', 'Model calls'], ['errors', 'Failed commands']], maximum, ['Calls', 'Errors']);

  for (const entry of sorted) {
    const item = element('li', 'eb-row');
    const calls = entry.calls_per_task, errors = entry.failed_commands_per_task;
    const hasErrors = Number.isFinite(errors);
    const callsText = String(calls), errorsText = hasErrors ? String(errors) : '—';
    const track = element('span', 'eb-track');
    const errorInfo = hasErrors ? errorsText + ' failed commands per task' : 'failed-command count unavailable';
    const info = entry.model + ': ' + callsText + ' model calls per task, ' + errorInfo;
    track.setAttribute('role', 'img');
    track.setAttribute('aria-label', info);
    item.title = info;
    const bar = element('span', 'eb-turns');
    bar.style.width = (maximum ? calls / maximum * 100 : 0) + '%';
    track.append(bar);
    if (hasErrors) {
      const overlay = element('span', 'eb-errors');
      overlay.style.width = (maximum ? errors / maximum * 100 : 0) + '%';
      track.append(overlay);
    }
    const callValue = element('span', 'eb-numeric', callsText);
    const errorValue = element('span', 'eb-numeric', errorsText);
    callValue.append(element('span', 'eb-mobile-unit', ' calls'));
    errorValue.append(element('span', 'eb-mobile-unit', ' errors'));
    item.append(model(entry), track, callValue, errorValue);
    list.append(item);
  }
  return section;
}

function failuresChart(entries) {
  const sorted = entries.filter(e => outcomeBands.every(([field]) => Number.isFinite(e.outcomes?.[field])))
    .sort((a, b) => b.outcomes.passed - a.outcomes.passed);
  const { section, list } = panel('failure-proximity', 'How close the failures are',
    'Each bar covers all 247 tasks. Failures are grouped by regression alone or by the share of requested edits completed correctly. Expand a model for task counts.',
    outcomeBands, '247 tasks', ['Modification']);

  for (const entry of sorted) {
    const counts = entry.outcomes;
    const total = outcomeBands.reduce((sum, [field]) => sum + counts[field], 0);
    const item = element('li');
    const details = element('details', 'eb-details');
    const row = element('summary', 'eb-row');
    const stack = element('span', 'eb-track eb-stack');
    stack.setAttribute('role', 'img');
    const values = element('dl', 'eb-values');
    const descriptions = [];
    for (const [field, label] of outcomeBands) {
      const count = counts[field];
      const segment = element('span', 'eb-segment');
      segment.dataset.field = field;
      segment.style.width = (total ? 100 * count / total : 0) + '%';
      segment.title = label + ': ' + count + ' tasks';
      stack.append(segment);
      descriptions.push(label + ' ' + count);

      const pair = element('div');
      const term = element('dt', '', label);
      const swatch = element('span', 'eb-swatch');
      swatch.dataset.field = field;
      term.prepend(swatch);
      pair.append(term, element('dd', '', String(count)));
      values.append(pair);
    }
    stack.setAttribute('aria-label', descriptions.join(', '));
    const reported = Number.isFinite(entry.modification);
    const modification = element('span', 'eb-numeric eb-modification',
      reported ? entry.modification.toFixed(1) + '%' : '—');
    modification.title = reported ? 'Mean modification: ' + entry.modification + '%' : 'Modification was not reported';
    modification.append(element('span', 'eb-mobile-unit', ' modification'));
    row.append(model(entry), stack, modification);
    details.append(row, values);
    item.append(details);
    list.append(item);
  }
  return section;
}

export function renderEfficiencyBars(parent, entries) {
  const runs = entries.filter(entry => entry.scaffold === 'mini-swe-agent');
  for (const section of [turnsChart(runs), failuresChart(runs)]) {
    const previous = parent.querySelector(':scope > #' + section.id);
    if (previous) previous.replaceWith(section);
    else parent.append(section);
  }
}
