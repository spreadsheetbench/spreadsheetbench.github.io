import { readLeaderboardData, loadEditionData } from '../edition-data.js?v=bbebc8b7';
import { comparisonRows, renderTable } from './results.js?v=6e1b7b1c';
import { renderChart } from './chart.js?v=ae3e3db4';

const tabs = Array.from(document.querySelectorAll('[role="tab"]'));

function selectTab(selected) {
  for (const tab of tabs) {
    const active = tab === selected;
    tab.setAttribute('aria-selected', String(active));
    tab.tabIndex = active ? 0 : -1;
    document.getElementById(tab.getAttribute('aria-controls')).hidden = !active;
  }
}

tabs.forEach((tab, index) => {
  tab.addEventListener('click', () => selectTab(tab));
  tab.addEventListener('keydown', event => {
    let next;
    switch (event.key) {
      case 'ArrowRight': next = tabs[(index + 1) % tabs.length]; break;
      case 'ArrowLeft': next = tabs[(index + tabs.length - 1) % tabs.length]; break;
      case 'Home': next = tabs[0]; break;
      case 'End': next = tabs.at(-1); break;
      default: return;
    }
    event.preventDefault();
    selectTab(next);
    next.focus();
  });
});

async function load() {
  const status = document.getElementById('load-status');
  const analysis = document.getElementById('analysis');
  status.textContent = 'Loading results…';
  try {
    const catalog = await readLeaderboardData('leaderboards.json');
    const edition = catalog.find(item => item.id === 'v2-verified');
    const { baseline, entries } = await loadEditionData(edition);
    const rows = comparisonRows(entries, baseline, edition);
    if (!rows.length) {
      status.textContent = 'No Medium comparisons are available yet.';
      return;
    }
    document.getElementById('batch-size').textContent = rows.length + ' configurations · ' + edition.tasks + ' tasks';
    analysis.hidden = false;
    renderChart(document.getElementById('chart-panel'), rows);
    renderTable(document.getElementById('table-panel'), rows);
    status.hidden = true;
  } catch (error) {
    console.error(error);
    analysis.hidden = true;
    status.textContent = 'The comparison data could not be loaded. ';
    const retry = document.createElement('button');
    retry.type = 'button';
    retry.textContent = 'Try again';
    retry.addEventListener('click', load, { once: true });
    status.append(retry);
  }
}

load();
