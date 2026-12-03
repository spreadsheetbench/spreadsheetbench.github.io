import { getModelIcon } from '/static/model-icons/model-icons.js?v=383f15be';

function initHeatmap() {
  const grid = document.getElementById('hm-grid');
  const tooltip = document.getElementById('hm-tooltip');
  const stage = grid ? grid.closest('.hm-stage') : null;
  if (!grid || !tooltip || !stage || grid.dataset.initialized) return;
  grid.dataset.initialized = 'true';

  const FAULT_COLS = [
    {"key": "f0", "short": "Index<br>Match", "full": "Incorrect Index Match", "n": 9},
    {"key": "f1", "short": "Rel. vs.<br>Abs.", "full": "Relative vs Absolute References", "n": 10},
    {"key": "f2", "short": "Sign", "full": "Incorrect Sign Conventions", "n": 10},
    {"key": "f3", "short": "Cross-<br>Sheet", "full": "Incorrect Cross Sheet References", "n": 10},
    {"key": "f4", "short": "Double<br>Count", "full": "Double Counting", "n": 10},
    {"key": "f5", "short": "Unit", "full": "Unit Mismatch", "n": 10},
    {"key": "f6", "short": "Average", "full": "Incorrect Average", "n": 10},
    {"key": "f7", "short": "Hard-<br>codes", "full": "Embedded Hardcodes", "n": 10},
    {"key": "f8", "short": "Errors", "full": "Errors", "n": 10},
    {"key": "f9", "short": "Color", "full": "Inconsistent Color Coding", "n": 10}
  ];

  const HM_ROWS = [
    {"name": "Fable 5.2", "effort": "max", "ov": 76, "c": {"f0": 9, "f1": 9, "f2": 9, "f3": 9, "f4": 8, "f5": 8, "f6": 9, "f7": 6, "f8": 6, "f9": 3}},
    {"name": "Sonnet 5.5", "effort": "max", "ov": 68, "c": {"f0": 8, "f1": 9, "f2": 8, "f3": 9, "f4": 9, "f5": 8, "f6": 7, "f7": 7, "f8": 1, "f9": 2}},
    {"name": "Opus 5.5", "effort": "max", "ov": 65, "c": {"f0": 8, "f1": 7, "f2": 7, "f3": 7, "f4": 8, "f5": 8, "f6": 5, "f7": 7, "f8": 6, "f9": 2}},
    {"name": "Gemini 4 Hydrogen", "effort": "xhigh", "ov": 43, "c": {"f0": 6, "f1": 4, "f2": 4, "f3": 4, "f4": 5, "f5": 6, "f6": 4, "f7": 5, "f8": 4, "f9": 1}},
    {"name": "Kimi K3.1 Pro", "effort": "max", "ov": 36, "c": {"f0": 5, "f1": 6, "f2": 4, "f3": 4, "f4": 5, "f5": 2, "f6": 6, "f7": 1, "f8": 1, "f9": 2}},
    {"name": "GPT-6.2 Astra", "effort": "max", "ov": 18, "c": {"f0": 3, "f1": 3, "f2": 1, "f3": 0, "f4": 2, "f5": 1, "f6": 1, "f7": 1, "f8": 5, "f9": 1}},
    {"name": "DeepSeek V4.1 Flash-1017", "effort": "max", "ov": 31, "c": {"f0": 4, "f1": 3, "f2": 3, "f3": 4, "f4": 4, "f5": 4, "f6": 3, "f7": 3, "f8": 1, "f9": 2}},
    {"name": "Grok 4.7", "effort": "xhigh", "ov": 13, "c": {"f0": 3, "f1": 2, "f2": 2, "f3": 1, "f4": 1, "f5": 0, "f6": 2, "f7": 2, "f8": 0, "f9": 0}}
  ];

  const colMeans = {};
  FAULT_COLS.forEach(col => {
    const sum = HM_ROWS.reduce((acc, r) => acc + (r.c[col.key] / col.n) * 100, 0);
    colMeans[col.key] = sum / HM_ROWS.length;
  });
  const totalPassed = HM_ROWS.reduce((acc, row) => acc + row.ov, 0);
  const totalAttempts = HM_ROWS.length * 99;
  const overallMean = totalPassed / totalAttempts * 100;

  function hmColor(pct) {
    const stops = [
      [0,  [247, 239, 234]],
      [15, [232, 242, 234]],
      [35, [182, 221, 195]],
      [55, [62,  148, 105]],
      [75, [24,  112, 77]],
      [100, [13,  77,  53]]
    ];
    let lo = stops[0], hi = stops[stops.length - 1];
    for (let i = 0; i < stops.length - 1; i++) {
      if (pct >= stops[i][0] && pct <= stops[i + 1][0]) {
        lo = stops[i]; hi = stops[i + 1]; break;
      }
    }
    const t = hi[0] === lo[0] ? 0 : (pct - lo[0]) / (hi[0] - lo[0]);
    const rgb = lo[1].map((v, idx) => Math.round(v + (hi[1][idx] - v) * t));
    const fg = pct === 0 ? '#8c6956' : pct >= 54 ? '#ffffff' : '#163024';
    return { bg: `rgb(${rgb[0]}, ${rgb[1]}, ${rgb[2]})`, fg };
  }

  const corner = document.createElement('div');
  corner.className = 'hm-corner';
  corner.textContent = 'Model';
  grid.appendChild(corner);

  const colHeads = [];
  FAULT_COLS.forEach((col, ci) => {
    const h = document.createElement('div');
    h.className = 'hm-col-head';
    h.dataset.col = String(ci);
    h.innerHTML = `<span>${col.short}</span><small>(${col.n})</small>`;
    grid.appendChild(h);
    colHeads.push(h);
  });

  const spHead = document.createElement('div');
  spHead.setAttribute('aria-hidden', 'true');
  grid.appendChild(spHead);

  const ovHead = document.createElement('div');
  ovHead.className = 'hm-col-head hm-col-overall';
  ovHead.dataset.col = 'ov';
  ovHead.innerHTML = `<span>Overall</span><small>(99)</small>`;
  grid.appendChild(ovHead);

  const rowLabels = [];
  const allCells = [];

  function positionTip(targetEl) {
    const sRect = stage.getBoundingClientRect();
    const tRect = targetEl.getBoundingClientRect();
    const tipW = tooltip.offsetWidth || 235;
    const tipH = tooltip.offsetHeight || 115;
    let left = (tRect.left - sRect.left) + tRect.width / 2 - tipW / 2;
    left = Math.max(6, Math.min(sRect.width - tipW - 6, left));
    let top = (tRect.top - sRect.top) - tipH - 10;
    if (top < 4) top = (tRect.bottom - sRect.top) + 10;
    tooltip.style.left = left.toFixed(1) + 'px';
    tooltip.style.top = top.toFixed(1) + 'px';
  }

  function clearHover() {
    grid.classList.remove('is-hovering');
    allCells.forEach(c => c.classList.remove('is-cross', 'is-active'));
    rowLabels.forEach(r => r.classList.remove('is-hot'));
    colHeads.forEach(h => h.classList.remove('is-hot'));
    ovHead.classList.remove('is-hot');
    tooltip.classList.remove('is-visible');
  }

  function activateCell(btn, ri, colKey, htmlContent) {
    grid.classList.add('is-hovering');
    allCells.forEach(c => {
      const sameRow = c.dataset.row === String(ri);
      const sameCol = c.dataset.col === colKey;
      c.classList.toggle('is-cross', sameRow || sameCol);
      c.classList.toggle('is-active', c === btn);
    });
    rowLabels.forEach((lbl, idx) => lbl.classList.toggle('is-hot', idx === ri));
    colHeads.forEach((h, idx) => h.classList.toggle('is-hot', String(idx) === colKey));
    ovHead.classList.toggle('is-hot', colKey === 'ov');
    tooltip.innerHTML = htmlContent;
    tooltip.classList.add('is-visible');
    positionTip(btn);
  }

  HM_ROWS.forEach((row, ri) => {
    const lbl = document.createElement('div');
    lbl.className = 'hm-row-label';
    const title = document.createElement('div');
    title.className = 'hm-model-title';
    const src = getModelIcon({ model: row.name });
    if (src) {
      const icon = document.createElement('img');
      icon.alt = '';
      icon.width = icon.height = 15;
      icon.addEventListener('error', () => icon.remove(), { once: true });
      icon.src = src;
      title.append(icon);
    }
    const name = document.createElement('span');
    name.className = 'hm-row-name';
    const effort = document.createElement('span');
    effort.className = 'hm-model-effort';
    effort.textContent = '(' + row.effort + ')';
    name.append(row.name + ' ', effort);
    title.append(name);
    lbl.append(title);
    grid.appendChild(lbl);
    rowLabels.push(lbl);

    const rowOvPct = (row.ov / 99) * 100;

    FAULT_COLS.forEach((col, ci) => {
      const passed = row.c[col.key];
      const pct = (passed / col.n) * 100;
      const delta = pct - colMeans[col.key];
      const deltaSign = delta >= 0 ? '+' : '';
      const deltaCls = delta >= 0 ? 'hm-tt-pos' : 'hm-tt-neg';
      const { bg, fg } = hmColor(pct);
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'hm-cell';
      btn.dataset.row = String(ri);
      btn.dataset.col = String(ci);
      btn.style.background = bg;
      btn.style.color = fg;
      btn.textContent = Math.round(pct) + '%';
      btn.setAttribute('aria-label', `${row.name} (${row.effort}) on ${col.full}: ${pct.toFixed(2)}% (${passed} of ${col.n})`);
      const tipHtml =
        `<strong>${row.name} (${row.effort})</strong>` +
        `<span class="hm-tt-sub">${col.full}</span>` +
        `<div class="hm-tt-grid">` +
        `<span>Pass rate</span><span>${pct.toFixed(2)}%</span>` +
        `<span>Tasks passed</span><span>${passed} / ${col.n}</span>` +
        `<span>vs. ${HM_ROWS.length}-model avg</span><span class="${deltaCls}">${deltaSign}${delta.toFixed(1)} pts</span>` +
        `<span>Model Debugging</span><span>${rowOvPct.toFixed(2)}% (${row.ov}/99)</span>` +
        `</div>`;
      const showCell = () => activateCell(btn, ri, String(ci), tipHtml);
      btn.addEventListener('mouseenter', showCell);
      btn.addEventListener('focus', showCell);
      btn.addEventListener('click', showCell);
      btn.addEventListener('mouseleave', clearHover);
      btn.addEventListener('blur', clearHover);
      grid.appendChild(btn);
      allCells.push(btn);
    });

    const sp = document.createElement('div');
    sp.setAttribute('aria-hidden', 'true');
    grid.appendChild(sp);

    const ovColor = hmColor(rowOvPct);
    const ovBtn = document.createElement('button');
    ovBtn.type = 'button';
    ovBtn.className = 'hm-cell hm-overall-cell';
    ovBtn.dataset.row = String(ri);
    ovBtn.dataset.col = 'ov';
    ovBtn.style.background = ovColor.bg;
    ovBtn.style.color = ovColor.fg;
    ovBtn.textContent = rowOvPct.toFixed(1) + '%';
    ovBtn.setAttribute('aria-label', `${row.name} (${row.effort}) overall Debugging: ${rowOvPct.toFixed(2)}% (${row.ov} of 99)`);
    const ovDelta = rowOvPct - overallMean;
    const ovTip =
      `<strong>${row.name} (${row.effort})</strong>` +
      `<span class="hm-tt-sub">All Debugging tasks</span>` +
      `<div class="hm-tt-grid">` +
      `<span>Pass rate</span><span>${rowOvPct.toFixed(2)}%</span>` +
      `<span>Tasks passed</span><span>${row.ov} / 99</span>` +
      `<span>vs. ${HM_ROWS.length}-model avg</span><span class="${ovDelta >= 0 ? 'hm-tt-pos' : 'hm-tt-neg'}">${ovDelta >= 0 ? '+' : ''}${ovDelta.toFixed(1)} pts</span>` +
      `</div>`;
    const showOverall = () => activateCell(ovBtn, ri, 'ov', ovTip);
    ovBtn.addEventListener('mouseenter', showOverall);
    ovBtn.addEventListener('focus', showOverall);
    ovBtn.addEventListener('click', showOverall);
    ovBtn.addEventListener('mouseleave', clearHover);
    ovBtn.addEventListener('blur', clearHover);
    grid.appendChild(ovBtn);
    allCells.push(ovBtn);
  });

  const divider = document.createElement('div');
  divider.className = 'hm-divider';
  grid.appendChild(divider);

  const avgLbl = document.createElement('div');
  avgLbl.className = 'hm-avg-label';
  avgLbl.textContent = HM_ROWS.length + '-model average';
  grid.appendChild(avgLbl);

  FAULT_COLS.forEach((col, ci) => {
    const totPassed = HM_ROWS.reduce((acc, r) => acc + r.c[col.key], 0);
    const totTasks = col.n * HM_ROWS.length;
    const mean = colMeans[col.key];
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'hm-avg-cell';
    btn.textContent = mean.toFixed(1) + '%';
    btn.setAttribute('aria-label', `${col.full}, eight-model average: ${mean.toFixed(2)}% (${totPassed} of ${totTasks})`);
    const tipHtml =
      `<strong>${col.full}</strong>` +
      `<span class="hm-tt-sub">Average across ${HM_ROWS.length} models</span>` +
      `<div class="hm-tt-grid">` +
      `<span>Mean pass rate</span><span>${mean.toFixed(2)}%</span>` +
      `<span>Total passed</span><span>${totPassed} / ${totTasks}</span>` +
      `<span>Tasks per run</span><span>${col.n}</span>` +
      `</div>`;
    const showAvg = () => {
      colHeads.forEach((h, idx) => h.classList.toggle('is-hot', idx === ci));
      tooltip.innerHTML = tipHtml;
      tooltip.classList.add('is-visible');
      positionTip(btn);
    };
    btn.addEventListener('mouseenter', showAvg);
    btn.addEventListener('focus', showAvg);
    btn.addEventListener('click', showAvg);
    btn.addEventListener('mouseleave', clearHover);
    btn.addEventListener('blur', clearHover);
    grid.appendChild(btn);
  });

  const spFoot = document.createElement('div');
  spFoot.setAttribute('aria-hidden', 'true');
  grid.appendChild(spFoot);

  const ovAvgBtn = document.createElement('button');
  ovAvgBtn.type = 'button';
  ovAvgBtn.className = 'hm-avg-cell hm-overall-avg';
  ovAvgBtn.textContent = overallMean.toFixed(1) + '%';
  ovAvgBtn.setAttribute('aria-label', `Overall Debugging, eight-model average: ${overallMean.toFixed(2)}% (${totalPassed} of ${totalAttempts})`);
  const ovAvgTip =
    `<strong>Overall Debugging</strong>` +
    `<span class="hm-tt-sub">Average across ${HM_ROWS.length} models</span>` +
    `<div class="hm-tt-grid">` +
    `<span>Mean pass rate</span><span>${overallMean.toFixed(2)}%</span>` +
    `<span>Total passed</span><span>${totalPassed} / ${totalAttempts}</span>` +
    `</div>`;
  const showOvAvg = () => {
    ovHead.classList.add('is-hot');
    tooltip.innerHTML = ovAvgTip;
    tooltip.classList.add('is-visible');
    positionTip(ovAvgBtn);
  };
  ovAvgBtn.addEventListener('mouseenter', showOvAvg);
  ovAvgBtn.addEventListener('focus', showOvAvg);
  ovAvgBtn.addEventListener('click', showOvAvg);
  ovAvgBtn.addEventListener('mouseleave', clearHover);
  ovAvgBtn.addEventListener('blur', clearHover);
  grid.appendChild(ovAvgBtn);
  grid.addEventListener('keydown', event => {
    if (event.key === 'Escape') clearHover();
  });
  document.addEventListener('pointerdown', event => {
    if (!grid.contains(event.target)) clearHover();
  });
}

function initCasesExplorer() {
  const root = document.getElementById('cases-explorer');
  if (!root || root.dataset.initialized) return;
  root.dataset.initialized = 'true';
  const tabs = Array.from(root.querySelectorAll('.case-tab'));
  const panels = Array.from(root.querySelectorAll('.case-panel'));
  const modeBtns = Array.from(root.querySelectorAll('.cases-mode-btn'));
  const counter = document.getElementById('cases-counter');
  const prevBtn = document.getElementById('case-prev');
  const nextBtn = document.getElementById('case-next');
  let active = 0;

  function setActive(index) {
    active = (index + panels.length) % panels.length;
    tabs.forEach((t, i) => {
      const on = i === active;
      t.classList.toggle('is-active', on);
      t.setAttribute('aria-selected', String(on));
      t.tabIndex = on ? 0 : -1;
    });
    panels.forEach((p, i) => p.classList.toggle('is-active', i === active));
    if (counter) counter.textContent = `Case ${active + 1} of ${panels.length}`;
  }

  tabs.forEach((tab, i) => {
    tab.id = 'failure-case-tab-' + i;
    panels[i].id = 'failure-case-panel-' + i;
    panels[i].setAttribute('role', 'tabpanel');
    panels[i].setAttribute('aria-labelledby', tab.id);
    tab.setAttribute('aria-controls', panels[i].id);
    tab.addEventListener('click', () => setActive(i));
    tab.addEventListener('keydown', event => {
      const destinations = { ArrowLeft: i - 1, ArrowRight: i + 1, Home: 0, End: tabs.length - 1 };
      if (!Object.hasOwn(destinations, event.key)) return;
      event.preventDefault();
      setActive(destinations[event.key]);
      tabs[active].focus();
    });
  });
  setActive(0);
  if (prevBtn) prevBtn.addEventListener('click', () => setActive(active - 1));
  if (nextBtn) nextBtn.addEventListener('click', () => setActive(active + 1));

  modeBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      const expandAll = btn.dataset.mode === 'all';
      root.classList.toggle('is-all', expandAll);
      modeBtns.forEach(b => {
        const on = b === btn;
        b.classList.toggle('is-active', on);
        b.setAttribute('aria-pressed', String(on));
      });
    });
  });
}

export function initErrorAnalysis() {
  initHeatmap();
  initCasesExplorer();
}
