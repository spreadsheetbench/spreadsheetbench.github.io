import { getModelIcon } from '/static/model-icons/model-icons.js?v=2d600557';

const measurements = [
  ['Median minutes', 'minutes_per_task'],
  ['Output tokens', 'output_tokens_per_task'],
  ['Model calls', 'calls_per_task'],
  ['Tool calls', 'tool_calls_per_task'],
  ['Failed commands', 'failed_commands_per_task'],
  ['Nonzero exits', 'nonzero_exits_per_task']
];

const outcomes = [
  ['Passed', 'passed'],
  ['Regression only', 'failed_regression_only'],
  ['Modification ≥90%', 'failed_modification_90_plus'],
  ['Modification 50–<90%', 'failed_modification_50_to_90'],
  ['Modification <50%', 'failed_modification_below_50']
];

const numberFormat = new Intl.NumberFormat('en-US', { maximumFractionDigits: 20 });

function modelHeading(entry) {
  const heading = document.createElement('th');
  heading.scope = 'row';
  heading.className = 'lb-model';
  const content = document.createElement('span');
  content.className = 'lb-model-content';
  const source = getModelIcon(entry);
  if (source) {
    const icon = document.createElement('img');
    icon.alt = '';
    icon.width = icon.height = 20;
    icon.addEventListener('error', () => icon.remove(), { once: true });
    icon.src = source;
    content.append(icon);
  }
  content.append(entry.model);
  heading.append(content);
  return heading;
}

function resultsSection(id, title, description, columns, entries, valuesFor) {
  const section = document.createElement('section');
  section.id = id;
  section.className = 'cmp-section';
  const heading = document.createElement('h2');
  heading.id = id + '-title';
  heading.className = 'cmp-heading';
  heading.textContent = title;
  section.setAttribute('aria-labelledby', heading.id);
  const intro = document.createElement('p');
  intro.id = id + '-description';
  intro.className = 'cmp-intro';
  const scope = document.createElement('strong');
  scope.textContent = 'mini-swe-agent runs only.';
  intro.append(scope, ' ' + description);
  const frame = document.createElement('div');
  frame.className = 'lb-table-frame cmp-sheet';
  frame.tabIndex = 0;
  frame.setAttribute('role', 'region');
  frame.setAttribute('aria-labelledby', heading.id);
  const table = document.createElement('table');
  table.className = 'lb-table';
  table.setAttribute('aria-labelledby', heading.id);
  table.setAttribute('aria-describedby', intro.id);
  const headers = table.createTHead().insertRow();
  for (const label of ['Model', ...columns.map(([label]) => label)]) {
    const cell = document.createElement('th');
    cell.scope = 'col';
    cell.textContent = label;
    if (label !== 'Model') cell.className = 'lb-number';
    headers.append(cell);
  }
  const body = table.createTBody();
  for (const entry of entries) {
    const row = body.insertRow();
    row.append(modelHeading(entry));
    const values = valuesFor(entry);
    for (const [, field] of columns) {
      const value = values?.[field];
      const cell = row.insertCell();
      cell.className = 'lb-number';
      cell.textContent = Number.isFinite(value) ? numberFormat.format(value) : '—';
    }
  }
  frame.append(table);
  section.append(heading, intro, frame);
  return section;
}

export function renderRunResults(parent, entries) {
  const sections = [
    resultsSection('per-task-measurements', 'Per-task measurements',
      'Runtime is the median number of minutes per task. Output tokens, calls, failed commands and nonzero exits are means per task.',
      measurements, entries, entry => entry),
    resultsSection('task-outcomes', 'Task outcomes',
      'Counts across 247 tasks. Failures are grouped by regression alone or by the percentage of requested cell changes completed correctly.',
      outcomes, entries, entry => entry.outcomes)
  ];
  for (const section of sections) {
    const previous = parent.querySelector(':scope > #' + section.id);
    if (previous) previous.replaceWith(section);
    else parent.append(section);
  }
}
