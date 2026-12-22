import { getModelIcon } from '/static/model-icons/model-icons.js?v=6b626cf2';
import { verifiedModelName } from '../verified-display.js?v=fc6ff3f1';

// Match the organization colors used by the Verified cost chart.
const markerColors = new Map([
  ['Anthropic', '#d57b34'], ['Google', '#6c96ba'], ['OpenAI', '#44696f'],
  ['DeepSeek', '#9c8aae'], ['Tencent', '#dc6b70'], ['Moonshot AI', '#e4b540'],
  ['Thinking Machines', '#e1a0cc'], ['Zhipu.AI', '#97765f'], ['Meta', '#5fae6e'], ['xAI', '#93bdb1']
]);

const finite = value => Number.isFinite(value) ? value : null;
export function formatCost(value) {
  if (!Number.isFinite(value)) return '—';
  const digits = value > 0 && value < .1 ? 3 : 2;
  return '$' + value.toFixed(digits);
}

export function prependModelIcon(parent, row) {
  const src = getModelIcon(row);
  if (!src) return;
  const icon = document.createElement('img');
  icon.alt = '';
  icon.width = icon.height = 18;
  icon.draggable = false;
  icon.addEventListener('error', () => icon.remove(), { once: true });
  icon.src = src;
  parent.prepend(icon);
}

function meanCost(total, count) {
  return Number.isFinite(total) && total >= 0 && Number.isInteger(count) && count > 0 ? total / count : null;
}

export function comparisonRows(entries, baseline, edition) {
  const referenceRuns = new Map(baseline.filter(run => run.scaffold === 'mini-swe-agent')
    .map(run => [verifiedModelName(run), run]));
  const fixedModels = new Set(edition.fixedEffortModels);
  const noMediumModels = new Set(edition.noMediumModels || []);
  const rows = [];
  for (const run of entries) {
    const reported = run.comparison_baseline;
    const model = verifiedModelName(run);
    const fixedEffort = fixedModels.has(model);
    if (!reported || (run.effort !== 'medium' && !fixedEffort)) continue;

    const reference = referenceRuns.get(model);
    const tasks = run.tasks ?? edition.tasks ?? null;
    const score = finite(run.score);
    const baselineScore = finite(reference?.score);
    const publishedCount = reference?.passed ?? reference?.outcomes?.passed;
    // The dataset has historically published some scores without the underlying counts.
    const baselineMatches = Number.isInteger(reported.passed) && tasks > 0 && baselineScore !== null &&
      (Number.isInteger(publishedCount) ? publishedCount === reported.passed :
        Math.abs(baselineScore - 100 * reported.passed / tasks) <= .005);
    const delta = baselineMatches && score !== null
      ? (Number.isInteger(run.passed) ? 100 * (run.passed - reported.passed) / tasks : score - baselineScore)
      : null;
    rows.push({
      model, color: markerColors.get(run.organization || reference?.organization) || '#52745e',
      harness: run.scaffold, score, cost: meanCost(run.total_cost_usd, run.cost_tasks_reported),
      medianMinutes: finite(run.median_duration_minutes), medianSteps: finite(run.median_agent_steps),
      baselineScore, baselineCost: baselineMatches ? meanCost(reported.total_cost_usd, tasks) : null,
      baselineEffort: fixedEffort ? null : reference?.effort ?? null, fixedEffort,
      noMedium: !fixedEffort && noMediumModels.has(model), noMediumNote: edition.noMediumNote || '',
      delta
    });
  }
  return rows;
}

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = text;
  return node;
}

function heading(text, scope = 'col') {
  const cell = element('th', '', text);
  cell.scope = scope;
  return cell;
}

function metricCell(label, text, detail) {
  const cell = element('td');
  cell.append(element('span', 'paired-mobile-label', label), element('span', 'paired-number', text));
  if (detail) cell.append(element('small', 'paired-detail', detail));
  return cell;
}

const percent = value => Number.isFinite(value) ? value.toFixed(2) + '%' : '—';

function modelRow(row) {
  const tr = element('tr', 'paired-model-row');
  const name = element('th', 'paired-model');
  name.scope = 'row';
  const model = element('span', 'paired-model-name', row.model);
  prependModelIcon(model, row);
  name.append(model);
  const detail = element('small', 'paired-detail', row.harness + (row.fixedEffort ? ' · fixed' : (row.noMedium ? ' · high†' : ' · medium')));
  if (row.noMedium) detail.title = row.noMediumNote;
  name.append(detail);
  const diff = Number.isFinite(row.delta) ? (row.delta > 0 ? '+' : '') + row.delta.toFixed(2) + ' pp' : '—';
  const change = metricCell('Change (pp)', diff);
  if (row.delta > 0) change.className = 'paired-gain';
  else if (row.delta < 0) change.className = 'paired-loss';
  tr.append(name, metricCell('Harness pass rate', percent(row.score)),
    metricCell('Baseline pass rate', percent(row.baselineScore), row.fixedEffort ? 'fixed' : row.baselineEffort),
    change, metricCell('Harness cost/task', formatCost(row.cost)), metricCell('Baseline cost/task', formatCost(row.baselineCost)));
  return tr;
}

let tableId = 0;

export function renderTable(parent, rows) {
  if (!rows.length) {
    parent.replaceChildren(element('p', '', 'No paired results available.'));
    return;
  }
  const ranked = [...rows].sort((a, b) => Number(a.delta == null) - Number(b.delta == null) ||
    b.delta - a.delta || a.model.localeCompare(b.model));
  const table = element('table', 'paired-results');
  table.id = 'paired-results-' + ++tableId;
  table.setAttribute('aria-label', 'Model comparisons by pass-rate change, highest first');
  const thead = element('thead');
  const groups = element('tr');
  const model = heading('Model and harness');
  model.rowSpan = 2;
  const rates = heading('Pass rate', 'colgroup');
  rates.colSpan = 3;
  const costs = heading('Mean cost per task', 'colgroup');
  costs.colSpan = 2;
  groups.append(model, rates, costs);
  const labels = element('tr');
  const changeHeading = heading('Change (pp)');
  changeHeading.title = 'Tested harness minus mini-swe-agent, in percentage points';
  changeHeading.setAttribute('aria-label', 'Pass-rate change in percentage points');
  labels.append(heading('Tested harness'), heading('mini-swe-agent'), changeHeading,
    heading('Tested harness'), heading('mini-swe-agent'));
  thead.append(groups, labels);
  const tbody = element('tbody');
  table.append(thead, tbody);
  const button = element('button', 'paired-toggle');
  button.type = 'button';
  button.setAttribute('aria-controls', table.id);
  let expanded = false;
  function draw() {
    const fragment = document.createDocumentFragment();
    for (const row of expanded ? ranked : ranked.slice(0, 5)) {
      fragment.append(modelRow(row));
    }
    tbody.replaceChildren(fragment);
    button.setAttribute('aria-expanded', String(expanded));
    button.textContent = expanded ? 'Show fewer' : 'Show all ' + ranked.length;
  }
  button.addEventListener('click', () => { expanded = !expanded; draw(); });
  draw();
  parent.replaceChildren(table);
  if (ranked.length > 5) parent.append(button);
}
