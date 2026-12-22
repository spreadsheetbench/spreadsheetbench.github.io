import { getModelIcon } from '/static/model-icons/model-icons.js?v=6b626cf2';
import { getOrganizationIcon, getOrganizationInitials } from '/static/organization-icons/organization-icons.js?v=75d7057b';
import { verifiedModelName } from './verified-display.js?v=fc6ff3f1';
import { renderScoreCharts } from './score-charts.js?v=60002dda';
import { readLeaderboardData, loadEditionData } from './edition-data.js?v=bbebc8b7';

const byId = id => document.getElementById(id);
const query = byId('lb-query');
const harness = byId('lb-harness');
const effortFilter = byId('lb-effort-filter');
const effortOptions = byId('lb-effort');
const status = byId('lb-status');
const defaultQueryPlaceholder = query.placeholder;
const defaultQueryLabel = query.labels[0]?.textContent || defaultQueryPlaceholder;
const percent = value => value.toFixed(isVerifiedEdition ? 1 : 2) + '%';
const dateFormat = new Intl.DateTimeFormat('en-US', {
  month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC'
});
const monthFormat = new Intl.DateTimeFormat('en-US', { month: 'short', year: 'numeric', timeZone: 'UTC' });

const knownEditionFiles = new Map([
  ['v2-verified', ['leaderboard-v2-verified.json', 'leaderboard-v2-verified-additional.json']],
  ['v2-full', ['leaderboard-v2-full.json']],
  ['v1-verified', ['leaderboard-v1-verified.json']],
  ['v1-full', ['leaderboard-v1-full.json']],
]);

const downloadUrls = new Map();
let catalog = [];
let editionLinks = new Map();
let edition;
let entries = [];
let scoreKey = '';
let descending = true;
let isVerifiedEdition = false;
let updateVerifiedScores;
let showDate = false;
let activeRequest = 0;
let analysisModulesPromise = null;
let verifiedAnalysisBuilt = false;
let verifiedAnalysisPromise = null;
let searchSheets = null;
let sheetsBuilt = false;

function element(tag, content, className) {
  const item = document.createElement(tag);
  if (content !== undefined) item.textContent = content;
  if (className) item.className = className;
  return item;
}

function loadAnalysisModules() {
  if (!analysisModulesPromise) {
    analysisModulesPromise = Promise.all([
      import('./comparison-charts.js?v=96ee65b4'),
      import('./run-results.js?v=ffb44a45'),
      import('./efficiency-charts.js?v=5e4acaa4'),
      import('./efficiency-bars.js?v=39be655f')
    ]).then(([comparisons, runResults, efficiencyScatters, efficiencyBars]) => ({
      renderComparisons: comparisons.renderComparisons,
      renderRunResults: runResults.renderRunResults,
      renderEfficiencyScatters: efficiencyScatters.renderEfficiencyScatters,
      renderEfficiencyBars: efficiencyBars.renderEfficiencyBars
    })).catch(error => {
      analysisModulesPromise = null;
      throw error;
    });
  }
  return analysisModulesPromise;
}

function editionFromUrl() {
  const requested = new URLSearchParams(location.search).get('dataset');
  return catalog.find(item => item.id === requested) || catalog[0];
}

function updateActiveEditionLink(active) {
  for (const [id, link] of editionLinks) {
    if (id === active.id) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
}

function showEditions(items) {
  catalog = items;
  editionLinks = new Map();
  const nav = byId('lb-editions');
  nav.replaceChildren();
  for (const item of catalog) {
    const link = element('a');
    link.href = '/leaderboard/?dataset=' + encodeURIComponent(item.id);
    link.append(element('strong', item.label), element('span', item.tasks + ' tasks'));
    const prefetch = () => {
      loadEditionData(item).catch(() => {});
      if (item.id === 'v2-verified') loadAnalysisModules().catch(() => {});
    };
    link.addEventListener('pointerover', prefetch, { passive: true, once: true });
    link.addEventListener('focusin', prefetch, { once: true });
    link.addEventListener('click', event => {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      if (edition === item && !location.hash) return;
      selectEdition(item, { push: true });
    });
    editionLinks.set(item.id, link);
    nav.append(link);
  }
}

function addColumnHeader(row, title, className) {
  const header = element('th', title, className);
  header.scope = 'col';
  row.append(header);
  return header;
}

function buildTableHeader() {
  const row = element('tr');
  addColumnHeader(row, 'Rank', 'lb-rank');
  addColumnHeader(row, 'Model');
  for (const [key, label] of [['', 'Overall'], ...Object.entries(edition.categories)]) {
    const header = addColumnHeader(row, undefined, 'lb-number');
    const button = element('button', label);
    button.type = 'button';
    button.dataset.sort = key;
    button.addEventListener('click', () => {
      descending = scoreKey === key ? !descending : true;
      scoreKey = key;
      renderRows();
    });
    header.append(button);
  }
  if (showDate) addColumnHeader(row, 'Date');
  byId('lb-head').replaceChildren(row);
}

function applySortState() {
  for (const button of byId('lb-head').querySelectorAll('button')) {
    const active = button.dataset.sort === scoreKey;
    const header = button.closest('th');
    if (active) header.setAttribute('aria-sort', descending ? 'descending' : 'ascending');
    else header.removeAttribute('aria-sort');
  }
}

function modelCell(entry) {
  const cell = element('th', undefined, 'lb-model');
  cell.scope = 'row';
  const content = element('div', undefined, 'lb-model-content');
  const source = getOrganizationIcon(entry.organization) || getModelIcon(entry);
  const badge = element('span', undefined, 'lb-model-badge');
  badge.setAttribute('aria-hidden', 'true');
  if (source) {
    const icon = element('img');
    icon.alt = '';
    icon.width = icon.height = 24;
    icon.addEventListener('error', () => badge.replaceChildren(getOrganizationInitials(entry.organization)), { once: true });
    icon.src = source;
    badge.append(icon);
  } else {
    badge.textContent = getOrganizationInitials(entry.organization);
  }
  if (badge.hasChildNodes()) content.append(badge);
  const text = element('div');
  text.append(element('span', entry.model));
  content.append(text);
  cell.append(content);
  const details = element('small');
  if (entry.organization) {
    const org = element(entry.url ? 'a' : 'span', entry.organization);
    if (entry.url) org.href = entry.url;
    details.append(org);
  }
  const configuration = [entry.scaffold, entry.noMedium ? 'high†' : entry.effort].filter(Boolean).join(' · ');
  if (configuration) {
    if (details.hasChildNodes()) details.append(' / ');
    details.append(configuration);
  }
  if (details.hasChildNodes()) text.append(details);
  return cell;
}

function scoreCell(value, active) {
  const cell = element('td', undefined, active ? 'lb-number lb-selected' : 'lb-number');
  if (!Number.isFinite(value)) {
    cell.textContent = '—';
    return cell;
  }
  cell.append(element('span', percent(value), 'lb-score-value'));
  if (active) {
    const track = element('span', undefined, 'lb-score-track');
    const fill = element('span');
    track.setAttribute('aria-hidden', 'true');
    fill.style.width = value + '%';
    track.append(fill);
    cell.append(track);
  }
  return cell;
}

const verified = entry => entry.verified ?? edition.defaultVerified;
const metric = entry => scoreKey ? entry.subscores[scoreKey] : entry.score;

function verifiedDisplayRuns(entries, edition) {
  const fixedModels = new Set(edition.fixedEffortModels || []);
  const noMediumModels = new Set(edition.noMediumModels || []);
  if (!fixedModels.size && !noMediumModels.size) return entries;
  return entries.map(entry => {
    const model = verifiedModelName(entry);
    if (fixedModels.has(model)) return { ...entry, model, effort: null, fixedEffort: true };
    // A model without a medium level: the run asked for medium (marked medium* with the edition's note).
    if (noMediumModels.has(model) && entry.effort === 'medium') return { ...entry, noMedium: true };
    return entry;
  });
}

function configureEffortOptions() {
  const available = new Set(entries.map(entry => entry.effort).filter(Boolean));
  const values = ['low', 'medium', 'high', 'xhigh', 'max'];
  const ordered = [...new Set([...values, ...available])].filter(value => available.has(value));
  const labels = { '': 'All', low: 'Low', medium: 'Medium', high: 'High', xhigh: 'xHigh', max: 'Max' };
  const choices = ['', ...ordered].map(value => {
    const label = element('label', undefined, 'sc-effort-option');
    const input = element('input');
    input.type = 'radio';
    input.name = 'reasoning-effort';
    input.value = value;
    input.checked = value === '';
    label.append(input, element('span', labels[value] ?? value));
    return label;
  });
  effortOptions.replaceChildren(...choices);
}

function matches(entry, selectedEffort) {
  if (status.value && String(verified(entry)) !== status.value) return false;
  if (harness.value && entry.scaffold !== harness.value) return false;
  if (selectedEffort && !entry.fixedEffort && entry.effort !== selectedEffort) return false;
  const fields = [entry.model, entry.scaffold, entry.effort];
  if (!isVerifiedEdition) fields.push(entry.organization);
  const searchable = fields.join(' ').toLowerCase();
  return searchable.includes(query.value.trim().toLowerCase());
}

function renderRows() {
  const selectedEffort = isVerifiedEdition && effortOptions.querySelector('input:checked')?.value;
  const visible = entries.filter(entry => matches(entry, selectedEffort));
  const resultCount = visible.length;
  byId('lb-empty').hidden = resultCount > 0;
  byId('lb-empty-message').textContent = entries.length ? 'No matching results.' : 'No results have been added yet.';
  byId('lb-reset').hidden = entries.length === 0;
  if (isVerifiedEdition) {
    const totalModels = new Set(entries.map(verifiedModelName)).size;
    const visibleModels = new Set(visible.map(verifiedModelName)).size;
    const runsLabel = resultCount + ' run' + (resultCount === 1 ? '' : 's');
    byId('lb-count').textContent = resultCount === entries.length
      ? totalModels + ' model' + (totalModels === 1 ? '' : 's') + ' · ' + runsLabel
      : visibleModels + ' of ' + totalModels + ' models' + (resultCount ? ' · ' + runsLabel : '');
    if (updateVerifiedScores) updateVerifiedScores(visible);
    else updateVerifiedScores = renderScoreCharts(byId('scores'), visible, edition.categories, edition, harness.value, effortFilter);
    return;
  }
  const total = entries.length + ' result' + (entries.length === 1 ? '' : 's');
  byId('lb-count').textContent = resultCount === entries.length
    ? total
    : resultCount + ' of ' + total;

  applySortState();
  const ranked = entries.slice().sort((a, b) =>
    metric(b) - metric(a) || b.score - a.score ||
    (a.date || '').localeCompare(b.date || '') || a.model.localeCompare(b.model));
  const fragment = document.createDocumentFragment();
  let rank = 0;
  let lastScore;
  ranked.forEach((entry, index) => {
    const value = metric(entry);
    if (value !== lastScore) rank = index + 1;
    lastScore = value;
    if (!matches(entry)) return;
    const row = element('tr');
    const pos = element('td', String(rank).padStart(2, '0'), 'lb-rank');
    row.append(pos, modelCell(entry), scoreCell(entry.score, scoreKey === ''));
    for (const key of Object.keys(edition.categories)) {
      row.append(scoreCell(entry.subscores[key], key === scoreKey));
    }
    if (showDate) {
      const cell = element('td', undefined, 'lb-date');
      if (entry.date) {
        const monthOnly = entry.date.length === 7;
        const isoDate = monthOnly ? entry.date + '-01' : entry.date;
        const date = element('time', (monthOnly ? monthFormat : dateFormat).format(new Date(isoDate + 'T00:00:00Z')));
        date.dateTime = entry.date;
        cell.append(date);
      } else cell.textContent = '—';
      row.append(cell);
    }
    if (descending) fragment.append(row);
    else fragment.prepend(row);
  });
  byId('lb-body').replaceChildren(fragment);
}

function ensureVerifiedAnalysis(analysisEntries, activeEdition) {
  if (verifiedAnalysisBuilt) return Promise.resolve();
  if (verifiedAnalysisPromise) return verifiedAnalysisPromise;
  verifiedAnalysisPromise = loadAnalysisModules().then(modules => {
    const comparisons = byId('comparisons');
    modules.renderComparisons(comparisons, analysisEntries, activeEdition);
    const runResults = document.createDocumentFragment();
    modules.renderEfficiencyScatters(runResults, analysisEntries);
    const barCharts = element('div', undefined, 'eb-panels');
    modules.renderEfficiencyBars(barCharts, analysisEntries);
    runResults.append(barCharts);
    modules.renderRunResults(runResults, analysisEntries);
    comparisons.insertBefore(runResults, byId('original-vs-verified'));
    verifiedAnalysisBuilt = true;
  }).catch(error => {
    verifiedAnalysisPromise = null;
    console.error(error);
  });
  return verifiedAnalysisPromise;
}

// Google Sheets results sit beside the Excel ones: overview and cost cards above the search, a second board below the Excel rankings.
async function showSheets(activeEdition, editionEntries, token) {
  if (!activeEdition.sheetsFile || sheetsBuilt) return;
  const [{ renderSheets }, sheetsEntries] = await Promise.all([import('./sheets.js?v=3b95f2b7'), readLeaderboardData(activeEdition.sheetsFile)]);
  if (token !== activeRequest || sheetsBuilt) return;
  sheetsBuilt = true;
  searchSheets = renderSheets({ top: byId('gs-apps'), board: byId('gs-sheets') }, editionEntries, sheetsEntries, activeEdition, {
    excelBoard: byId('scores'),
    showExcel(effort) {
      const option = effortOptions.querySelector('input[value="' + effort + '"]');
      if (option && !option.checked) { option.checked = true; renderRows(); }
    }
  });
  searchSheets(query.value);
}

function configureVerifiedLayout() {
  const ranking = byId('ranking');
  const scores = byId('scores');
  const comparisons = byId('comparisons');
  // Older markup keeps the score chart and table in separate view containers.
  ranking.prepend(byId('gs-apps'), byId('lb-tools'), scores, byId('gs-sheets'));
  ranking.after(comparisons);
  byId('gs-apps').hidden = byId('gs-sheets').hidden = false;
  ranking.querySelector('.lb-table-frame').hidden = true;
  scores.hidden = comparisons.hidden = false;
  query.placeholder = 'Search models or configurations';
  if (query.labels[0]) query.labels[0].textContent = query.placeholder;
  byId('lb-empty-message').hidden = true;
}

function configureTableLayout() {
  const ranking = byId('ranking');
  const scores = byId('scores');
  const comparisons = byId('comparisons');
  ranking.before(byId('lb-tools'), scores);
  byId('gs-apps').hidden = byId('gs-sheets').hidden = true;
  ranking.querySelector('.lb-table-frame').hidden = false;
  scores.hidden = comparisons.hidden = true;
  query.placeholder = defaultQueryPlaceholder;
  if (query.labels[0]) query.labels[0].textContent = defaultQueryLabel;
  byId('lb-empty-message').hidden = false;
  buildTableHeader();
}

function configureResults(sourceEntries) {
  updateVerifiedScores = null;
  scoreKey = '';
  descending = true;
  query.value = '';
  searchSheets?.('');
  harness.value = '';
  status.value = '';

  const heading = edition.label + ' results';
  const title = byId('lb-title');
  title.textContent = edition.label;
  title.hidden = false;
  byId('lb-caption').textContent = heading + ' on ' + edition.tasks + ' tasks';
  const reference = byId('lb-reference');
  reference.textContent = edition.referenceLabel;
  reference.href = edition.reference;
  reference.hidden = false;
  const download = byId('lb-download');
  if (edition.additionalFile) {
    let url = downloadUrls.get(edition.id);
    if (!url) {
      const json = new Blob([JSON.stringify(sourceEntries, null, 2), '\n'], { type: 'application/json' });
      url = URL.createObjectURL(json);
      downloadUrls.set(edition.id, url);
    }
    download.href = url;
    download.download = 'leaderboard-' + edition.id + '-all-harnesses.json';
  } else {
    download.href = '/data/' + edition.file;
    download.setAttribute('download', '');
  }
  isVerifiedEdition = edition.id === 'v2-verified';
  byId('lb-medium-link').hidden = !isVerifiedEdition;
  showDate = entries.some(entry => entry.date);
  if (isVerifiedEdition) configureEffortOptions();
  effortFilter.hidden = !isVerifiedEdition;
  const hasStatusOptions = !isVerifiedEdition && new Set(entries.map(verified)).size > 1;
  byId('lb-status-filter').hidden = !hasStatusOptions;
  harness.replaceChildren();
  const harnesses = [...new Set(entries.map(entry => entry.scaffold).filter(Boolean))].sort();
  if (!isVerifiedEdition && harnesses.length > 1) {
    harness.add(new Option('All harnesses', ''));
    harnesses.forEach(name => harness.add(new Option(name, name)));
    byId('lb-harness-filter').hidden = false;
  } else {
    byId('lb-harness-filter').hidden = true;
  }
  byId('lb-note').hidden = isVerifiedEdition;
  if (!isVerifiedEdition) byId('lb-note').textContent = 'Scores are percentages. Equal scores on the selected metric share a rank.';
  if (isVerifiedEdition) configureVerifiedLayout();
  else configureTableLayout();
  renderRows();
  byId('lb-results').hidden = false;
  byId('lb-load').hidden = true;
}

function showLoadError(onRetry) {
  const retry = element('button', 'Try again');
  retry.type = 'button';
  retry.addEventListener('click', onRetry);
  const statusEl = byId('lb-load');
  statusEl.replaceChildren('The rankings could not be loaded. ', retry);
  statusEl.hidden = false;
}

async function selectEdition(nextEdition, { push = false, scrollAnchor = '' } = {}) {
  const token = ++activeRequest;
  updateActiveEditionLink(nextEdition);
  if (push) {
    const nextUrl = '/leaderboard/?dataset=' + encodeURIComponent(nextEdition.id);
    if (location.pathname + location.search + location.hash !== nextUrl) {
      history.pushState({ dataset: nextEdition.id }, '', nextUrl);
    }
  }
  const loadEl = byId('lb-load');
  const loadTimer = setTimeout(() => {
    if (token === activeRequest && byId('lb-results').hidden) {
      loadEl.textContent = 'Loading rankings…';
      loadEl.hidden = false;
    }
  }, 150);
  try {
    const { baseline, entries: editionEntries } = await loadEditionData(nextEdition);
    clearTimeout(loadTimer);
    if (token !== activeRequest) return;
    edition = nextEdition;
    entries = verifiedDisplayRuns(editionEntries, edition);
    configureResults(editionEntries);
    if (isVerifiedEdition) {
      const sheetsReady = showSheets(nextEdition, editionEntries, token).catch(error => console.error(error));
      if (scrollAnchor === 'gs-sheets' || scrollAnchor === 'gs-cost') {
        await sheetsReady;
        if (token !== activeRequest) return;
        byId(scrollAnchor)?.scrollIntoView();
        scrollAnchor = '';
      }
      if (scrollAnchor && scrollAnchor !== 'ranking') {
        await ensureVerifiedAnalysis(baseline, nextEdition);
        if (token !== activeRequest) return;
        const target = byId(scrollAnchor);
        if (target && byId('lb-results').contains(target)) target.scrollIntoView();
      } else {
        if (scrollAnchor === 'ranking') byId('ranking')?.scrollIntoView();
        if (!verifiedAnalysisBuilt) {
          loadAnalysisModules().catch(() => {});
          requestAnimationFrame(() => {
            if (isVerifiedEdition) ensureVerifiedAnalysis(baseline, nextEdition);
          });
        }
      }
    }
  } catch (error) {
    clearTimeout(loadTimer);
    if (token !== activeRequest) return;
    console.error(error);
    showLoadError(() => selectEdition(nextEdition, { push: false, scrollAnchor }));
  }
}

function preloadOtherEditions() {
  const run = () => {
    for (const item of catalog) {
      if (item !== edition) loadEditionData(item).catch(() => {});
    }
    loadAnalysisModules().catch(() => {});
  };
  if (typeof requestIdleCallback === 'function') requestIdleCallback(run, { timeout: 600 });
  else setTimeout(run, 60);
}

async function load() {
  const url = new URL(location.href);
  if (!url.searchParams.get('dataset')) {
    url.searchParams.set('dataset', 'v2-verified');
    history.replaceState(history.state, '', url);
  }
  const requested = url.searchParams.get('dataset');
  const catalogPromise = readLeaderboardData('leaderboards.json');
  for (const file of knownEditionFiles.get(requested) || []) {
    readLeaderboardData(file).catch(() => {});
  }
  if (requested === 'v2-verified' && location.hash && location.hash !== '#ranking') {
    loadAnalysisModules().catch(() => {});
  }

  const loadTimer = setTimeout(() => {
    if (byId('lb-results').hidden) {
      byId('lb-load').textContent = 'Loading rankings…';
      byId('lb-load').hidden = false;
    }
  }, 150);

  try {
    const items = await catalogPromise;
    clearTimeout(loadTimer);
    showEditions(items);
    const initial = editionFromUrl();
    await selectEdition(initial, { push: false, scrollAnchor: location.hash.slice(1) });
    preloadOtherEditions();
  } catch (error) {
    clearTimeout(loadTimer);
    console.error(error);
    showLoadError(() => load());
  }
}

window.addEventListener('popstate', () => {
  if (!catalog.length) return;
  const target = editionFromUrl();
  if (target && target !== edition) {
    selectEdition(target, { push: false, scrollAnchor: location.hash.slice(1) });
  }
});

query.addEventListener('input', () => { renderRows(); if (isVerifiedEdition) searchSheets?.(query.value); });
harness.addEventListener('change', renderRows);
effortOptions.addEventListener('change', renderRows);
status.addEventListener('change', renderRows);
byId('lb-reset').addEventListener('click', () => {
  query.value = harness.value = status.value = '';
  if (isVerifiedEdition) searchSheets?.('');
  if (isVerifiedEdition) effortOptions.querySelector('input[value=""]').checked = true;
  renderRows();
  query.focus();
});
load();
