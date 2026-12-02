import { initEfficiency } from './efficiency.js?v=bfc7f6b6';
import { initErrorAnalysis } from './error-analysis.js?v=e5df8e1c';

(function initSortableLeaderboard() {
  const table = document.getElementById('lb-table');
  if (!table) return;
  const tbody = table.querySelector('tbody');
  const buttons = Array.from(table.querySelectorAll('.sort-btn'));
  let activeKey = 'overall';
  let activeDir = 'desc';

  function applySort(key, dir) {
    activeKey = key;
    activeDir = dir;
    const rows = Array.from(tbody.querySelectorAll('tr'));
    rows.sort((a, b) => {
      const av = parseFloat(a.dataset[key]);
      const bv = parseFloat(b.dataset[key]);
      if (av !== bv) return dir === 'asc' ? av - bv : bv - av;
      return parseFloat(b.dataset.overall) - parseFloat(a.dataset.overall);
    });
    rows.forEach((row, idx) => {
      row.classList.toggle('top-row', idx === 0);
      row.querySelectorAll('td[data-col]').forEach(td => {
        td.classList.toggle('is-sorted-col', td.dataset.col === key);
      });
      tbody.appendChild(row);
    });
    buttons.forEach(btn => {
      const th = btn.closest('th');
      const icon = btn.querySelector('.sort-icon');
      const isMe = btn.dataset.sort === key;
      btn.setAttribute('aria-pressed', String(isMe));
      if (th) th.setAttribute('aria-sort', isMe ? (dir === 'asc' ? 'ascending' : 'descending') : 'none');
      if (icon) icon.textContent = isMe ? (dir === 'asc' ? '↑' : '↓') : '↕';
    });
  }

  buttons.forEach(btn => {
    btn.addEventListener('click', () => {
      const key = btn.dataset.sort;
      const defaultDir = btn.dataset.dir || 'desc';
      const nextDir = key === activeKey ? (activeDir === 'desc' ? 'asc' : 'desc') : defaultDir;
      applySort(key, nextDir);
    });
  });
})();

initEfficiency();
initErrorAnalysis();
