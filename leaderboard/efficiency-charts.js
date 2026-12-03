import { renderScatterChart } from './comparison-charts.js?v=47259d19';

function releaseTimestamp(row) {
  if (typeof row.release_date !== 'string' || !/^\d{4}-\d{2}(?:-\d{2})?$/.test(row.release_date)) return NaN;
  const [year, month, day = 15] = row.release_date.split('-').map(Number);
  return Date.UTC(year, month - 1, day);
}

function releaseChart(entries) {
  const dated = entries.filter(row => Number.isFinite(releaseTimestamp(row)));
  if (!dated.length) return null;
  const timestamps = dated.map(releaseTimestamp);
  const first = new Date(Math.min(...timestamps));
  const last = new Date(Math.max(...timestamps));
  const start = Date.UTC(first.getUTCFullYear(), first.getUTCMonth(), 1);
  const end = Date.UTC(last.getUTCFullYear(), last.getUTCMonth() + 1, 1);
  const months = Math.round((end - start) / (30.44 * 864e5));
  const step = Math.max(1, Math.ceil(months / 5));
  const ticks = [];
  for (let offset = 0; offset <= months; offset += step) {
    const date = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + offset, 1));
    ticks.push([date.getTime(), date.toLocaleDateString('en-US', {
      month: 'short',
      year: offset === 0 || date.getUTCMonth() === 0 ? 'numeric' : undefined,
      timeZone: 'UTC'
    })]);
  }
  return renderScatterChart(dated, {
    id: 'pass-rate-by-release-date', title: 'Pass rate by release date',
    note: 'The dashed line tracks the best pass rate achieved by each model release date.',
    field: 'release_date', value: releaseTimestamp,
    position: timestamp => 100 * (timestamp - start) / (end - start),
    ticks, progress: true, valueLabel: 'Model release',
    formatValue: (timestamp, row) => new Date(timestamp).toLocaleDateString('en-US', {
      year: 'numeric', month: 'short', day: row.release_date.length === 10 ? 'numeric' : undefined,
      timeZone: 'UTC'
    }),
    axisTitle: 'Model release date',
    caption: 'The chart includes models with published release dates. Month-only dates are placed at the middle of their month.'
  });
}

export function renderEfficiencyScatters(parent, entries) {
  const charts = [
    renderScatterChart(entries, {
      id: 'pass-rate-against-time', title: 'Pass rate against time',
      note: 'Median minutes per task on a logarithmic scale. The dashed frontier connects runs with a higher pass rate than every faster run.',
      field: 'minutes_per_task', value: row => row.minutes_per_task,
      position: minutes => 100 * Math.log(minutes / 3) / Math.log(40 / 3),
      ticks: [3, 5, 10, 20, 40].map(value => [value, value + ' min']),
      valueLabel: 'Median time / task', formatValue: minutes => minutes.toFixed(1) + ' min',
      axisTitle: 'Median runtime per task (minutes, log scale)',
      caption: 'Runtime is the median across tasks, as recorded in the supplied mini-swe-agent evaluation.'
    }),
    releaseChart(entries),
    renderScatterChart(entries, {
      id: 'pass-rate-against-output-tokens', title: 'Pass rate against output tokens',
      note: 'Mean output tokens per task on a logarithmic scale. The frontier connects runs with a higher pass rate than every run using fewer output tokens.',
      field: 'output_tokens_per_task', value: row => row.output_tokens_per_task,
      position: tokens => 100 * Math.log(tokens / 15000) / Math.log(250000 / 15000),
      ticks: [15000, 30000, 60000, 120000, 250000].map(value => [value, value / 1000 + 'k']),
      valueLabel: 'Mean output / task', formatValue: tokens => tokens.toLocaleString('en-US') + ' tokens',
      axisTitle: 'Mean output tokens per task (log scale)',
      caption: 'Each value is the mean output-token count per task for the same 247-task run.'
    })
  ].filter(Boolean);
  parent.append(...charts);
}
