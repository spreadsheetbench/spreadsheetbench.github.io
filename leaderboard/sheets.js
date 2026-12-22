// Google Sheets on the V2 Verified leaderboard: the overview cards, the two cost charts and the Sheets board.
import { getModelIcon } from '/static/model-icons/model-icons.js?v=6b626cf2';
import { verifiedModelName } from './verified-display.js?v=fc6ff3f1';
import { installCostLabels } from './cost-labels.js?v=9eb8f04e';

// The site's organization colours (comparison-charts.js), extended to every provider on the board.
const PROVIDER = { Anthropic: '#d57b34', Google: '#6c96ba', OpenAI: '#44696f', DeepSeek: '#9c8aae', Tencent: '#dc6b70', 'Moonshot AI': '#e4b540',
  'Thinking Machines': '#e1a0cc', 'Zhipu.AI': '#97765f', Meta: '#5fae6e', xAI: '#93bdb1', MiniMax: '#b8527a', Xiaomi: '#7f8c3a',
  'Mistral AI': '#a8431f', Alibaba: '#5b5fb0', Amazon: '#2f3e4e', 'Reflection AI': '#3aa6b5', Subquadratic: '#8a8f98' };
const MEDIUM_TIP = 'Medium effort: a setting people more commonly use for day-to-day work. Each model runs in a coding agent such as Claude Code, Codex or Antigravity.';
const MAX_TIP = 'Max effort: each model at its highest reasoning effort in mini-swe-agent, with up to 3 hours per task.';
const SETTINGS = [['max', 'Excel* · Max effort'], ['xm', 'Excel* · Medium effort'], ['g', 'Google Sheets · Medium effort']];
const EXCEL_NOTE = '* Excel workbooks (.xlsx), edited in a sandbox and recalculated with LibreOffice 26.8.1 for grading. Google Sheets results are graded on the values Sheets computes.';

const $ = (tag, attrs = {}, ...kids) => {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === false || v == null) continue;
    if (k === 'class') el.className = v; else if (k.startsWith('on')) el.addEventListener(k.slice(2), v); else el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...kids.flat().filter(k => k != null && k !== false));
  return el;
};
const S = (tag, attrs = {}, ...kids) => {
  const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [k, v] of Object.entries(attrs)) if (v != null && v !== false) el.setAttribute(k, v);
  el.append(...kids.flat(Infinity).filter(Boolean));
  return el;
};
const fmt = v => v.toFixed(1);
const fmtCost = v => '$' + (v < 0.1 ? v.toFixed(3) : v.toFixed(2));
const colour = run => PROVIDER[run.org] || '#8a8f98';
const score = (run, metric = '') => metric ? run.sub[metric] : run.s;
const isAddon = run => run.kind === 'addon';
// An add-on is listed under the model it runs: "Fable 5.2 add-on" in charts, the add-on's name in tables.
// An add-on with a name of its own (Gemini agent) goes by that name instead of "add-on".
const ownName = run => isAddon(run) && !/ add-on$/.test(run.h);
const shortName = run => !isAddon(run) ? run.m : ownName(run) ? run.model + ' · ' + run.h : run.model + ' add-on';
// A bar label on two lines: the agent after the dot goes on the second line, otherwise the name breaks at the space nearest its middle.
const twoLines = name => {
  const agent = name.indexOf(' · ');
  if (agent > 0) return [name.slice(0, agent), name.slice(agent + 3)];
  if (name.length < 11) return [name];
  const spaces = [...name.matchAll(/ /g)].map(m => m.index);
  if (!spaces.length) return [name];
  const at = spaces.reduce((a, b) => Math.abs(b - name.length / 2) < Math.abs(a - name.length / 2) ? b : a);
  return [name.slice(0, at), name.slice(at + 1)];
};
const agentName = run => !isAddon(run) || ownName(run) ? run.h : 'In-app add-on';

// Runs grouped by model (not by agent or add-on), each group best first, groups ranked by their best run.
function rankByModel(runs, metric = '') {
  const groups = new Map();
  for (const run of runs) (groups.get(run.model) || groups.set(run.model, []).get(run.model)).push(run);
  const list = [...groups.values()].map(g => g.sort((a, b) => score(b, metric) - score(a, metric) || b.s - a.s || a.h.localeCompare(b.h)));
  return list.sort((a, b) => score(b[0], metric) - score(a[0], metric) || b[0].s - a[0].s || a[0].model.localeCompare(b[0].model));
}

function rank(runs, metric = '') {
  const groups = new Map();
  for (const run of runs) (groups.get(run.m) || groups.set(run.m, []).get(run.m)).push(run);
  const list = [...groups.values()].map(g => g.sort((a, b) => score(b, metric) - score(a, metric) || b.s - a.s));
  return list.sort((a, b) => score(b[0], metric) - score(a[0], metric) || b[0].s - a[0].s || a[0].m.localeCompare(b[0].m));
}

/**
 * top: element for the overview and cost cards. board: element for the Google Sheets rankings.
 * hooks.showExcel(effort) filters the Excel rankings to an effort ('' for all) before the page scrolls to them.
 * Returns search(text), which filters the Sheets board.
 */
export function renderSheets({ top, board }, excelEntries, sheetsEntries, edition, hooks = {}) {
  const cats = Object.keys(edition.categories);
  const TASKS = { '': edition.tasks, ...edition.categoryTasks };
  const orgs = new Map(excelEntries.filter(e => e.organization).map(e => [verifiedModelName(e), e.organization]));
  const noMedium = new Set(edition.noMediumModels || []);
  const NM_NOTE = edition.noMediumNote || 'No medium reasoning level: ran at high.';
  const toRun = (e, extra) => {
    const model = verifiedModelName(e);
    return { m: model, model, h: e.scaffold, e: e.effort, nm: e.effort === 'medium' && noMedium.has(model), s: e.score, sub: e.subscores, icon: getModelIcon({ model }),
      c: e.cost_per_task ?? (e.total_cost_usd ? e.total_cost_usd / edition.tasks : null),
      t: e.minutes_per_task ?? e.median_duration_minutes, org: e.organization || orgs.get(model) || 'Other', ...extra };
  };
  const excel = excelEntries.map(e => toRun(e));
  const sheets = sheetsEntries.map(e => toRun(e, e.addon ? { kind: 'addon', m: e.scaffold + ' · ' + e.model } : { kind: 'model' }));
  const state = { metric: '', desc: true, q: '', show: 'all', xcost: 'max', expanded: new Set() };
  const tip = (run, metric = '') => {
    const value = score(run, metric);
    return value.toFixed(2) + '% (' + Math.round(value * TASKS[metric] / 100) + '/' + TASKS[metric] + ' tasks passed)';
  };
  const matches = run => !state.q || (run.m + ' ' + run.h + ' ' + run.e + (isAddon(run) ? ' in-app add-on' : '')).toLowerCase().includes(state.q);
  const settingRuns = id => id === 'g' ? sheets : rank(excel.filter(r => id === 'max' ? r.h === 'mini-swe-agent' : r.e === 'medium')).map(g => g[0]);
  // For a Sheets run: the medium Excel run of the same model made with the same agent, if there is one.
  const excelSame = new Map();
  for (const g of sheets) {
    const same = excel.find(r => r.model === g.model && r.e === 'medium' && r.h === g.h);
    if (same) excelSame.set(g, same);
  }

  const segmented = (legend, key, options, redraw) => $('fieldset', { class: 'sc-effort' }, $('legend', {}, legend),
    $('div', { class: 'sc-effort-options' }, options.map(([value, label]) => $('label', { class: 'sc-effort-option' },
      $('input', { type: 'radio', name: 'gs-' + key, value, checked: state[key] === value, onchange: () => { state[key] = value; redraw(); } }), $('span', {}, label)))));
  const note = (...kids) => $('p', { class: 'sc-footnote gs-note' }, ...kids);
  const hero = (title, text, ...content) => $('section', { class: 'gs-hero' },
    $('div', { class: 'gs-hero-head' }, $('div', {}, $('h2', {}, title), $('p', {}, text))), content);
  const icon = (run, size) => run.icon && $('img', { alt: '', width: size, height: size, src: run.icon });

  /* Overview: one bar chart per setting, sharing one scale. */
  function barCard(id, title, sub, runs, max) {
    const plain = title.replace('*', '');
    return $('div', { class: 'gs-card gs-card-' + id, title: id === 'max' ? MAX_TIP : MEDIUM_TIP }, $('h3', {}, title, id === 'g' && $('span', { class: 'gs-new' }, 'New')), $('p', {}, sub),
      $('div', { class: 'gs-scrollwrap' + (runs.length > 10 ? ' is-scroll' : '') },
        $('div', { class: 'gs-plot gs-plot-grid', 'aria-hidden': 'true' }, [20, 40, 60].map(v => $('span', { class: 'gs-grid', style: 'bottom:' + v / max * 100 + '%' }, v + '%'))),
        $('div', { class: 'gs-scroll', role: 'group', 'aria-label': plain + ' chart', onscroll: e => e.currentTarget.classList.toggle('is-scrolled', e.currentTarget.scrollLeft > 0) }, $('div', { class: 'gs-scroll-inner', style: '--n:' + runs.length },
          $('div', { class: 'gs-plot' }, $('div', { class: 'gs-bars', role: 'list' }, runs.map(run => {
            const label = run.m + (run.via ? ' (' + run.via + ')' : '') + ', ' + plain + ', pass rate ' + fmt(run.s) + '%' + (run.nm ? '. ' + NM_NOTE : '');
            return $('div', { class: 'gs-col' + (isAddon(run) ? ' is-addin' : ''), role: 'listitem', title: label, 'aria-label': label },
              $('span', { class: 'gs-val' }, fmt(run.s)),
              $('div', { class: 'gs-bar', style: 'height:' + run.s / max * 100 + '%;background-color:' + colour(run) }));
          }))),
          $('div', { class: 'gs-names', 'aria-hidden': 'true' }, runs.map(run => $('div', { class: 'gs-name' + (isAddon(run) ? ' is-addin' : '') },
            icon(run, 15), $('span', { class: twoLines(shortName(run)).length > 1 ? 'is-two' : '' }, twoLines(shortName(run) + (run.nm ? '†' : '')).flatMap((line, i) => i ? [$('br'), line] : [line])))))))),
      $('button', { type: 'button', class: 'gs-card-open', onclick: () => {
        if (id !== 'g') hooks.showExcel?.(id === 'xm' ? 'medium' : '');
        (id === 'g' ? board : hooks.excelBoard || board).scrollIntoView({ behavior: 'smooth' });
      } }, id === 'g' ? 'See the Sheets board ↓' : 'See all models ↓'));
  }
  function overview() {
    // One bar per model: its best run in the setting, whichever agent or add-on made it. Ten fit, the rest are a swipe away.
    const perModel = runs => rankByModel(runs).map(g => ({ ...g[0], m: g[0].model, kind: 'model', via: g[0].h }));
    const sets = SETTINGS.map(([id]) => perModel(settingRuns(id)));
    const subs = { max: 'mini-swe-agent · each model’s highest reasoning effort', xm: 'A coding agent, such as Claude Code or Codex', g: 'A coding agent, or the in-app add-on' };
    const best = id => settingRuns(id).reduce((a, b) => b.s > a.s ? b : a);
    const agent = r => isAddon(r) && !ownName(r) ? 'the ' + r.h : r.h;
    const [bMax, bXm, bG] = ['max', 'xm', 'g'].map(best);
    const top = [bMax, bXm, bG].reduce((a, b) => b.s > a.s ? b : a);   // the highest score in any setting
    const sheetsLine = (top === bG ? 'The best result overall is ' + bG.model + ' in Google Sheets' : bG.model + ' is best in Google Sheets')
      + ' at ' + fmt(bG.s) + '% (' + agent(bG) + ', medium effort).';
    const excelLine = bMax.m + ' is best in Excel at ' + fmt(bMax.s) + '% (max effort), with ' + bXm.model + ' leading the medium-effort Excel runs at ' + fmt(bXm.s) + '%.';
    const finding = [sheetsLine, $('br'), excelLine, $('br'), $('br'), 'Medium effort is the setting most commonly used for day-to-day work and in enterprises.'];
    return hero('Overview', finding,
      $('div', { class: 'gs-cards' }, SETTINGS.map(([id, label], i) => barCard(id, label, subs[id], sets[i], 80))),
      $('p', { class: 'gs-hero-note' }, EXCEL_NOTE, sets.some(runs => runs.some(r => r.nm)) && [$('br'), '† ' + NM_NOTE]),
      source());
  }
  // How the benchmark was built: the release report, who made it, and where the tasks and code live.
  function source() {
    const org = (file, name) => $('span', {}, $('img', { src: '/static/organization-icons/' + file, width: 22, height: 22, alt: '' }), name);
    const link = (href, file, label) => $('a', { href }, $('img', { src: '/static/site/' + file, width: 18, height: 18, alt: '' }), label);
    return $('aside', { class: 'gs-source', 'aria-label': 'About SpreadsheetBench 2 Verified' },
      $('a', { class: 'gs-source-report', href: '/blog/spreadsheetbench-2-verified/' },
        $('span', { class: 'gs-source-meta' }, $('span', {}, 'Release report'), $('time', { datetime: '2026-12-03' }, 'Dec 3, 2026')),
        $('strong', {}, 'Introducing SpreadsheetBench 2 ', $('em', {}, 'Verified')),
        $('span', { class: 'gs-source-text' }, 'How a task-by-task review and a revised grader shaped the new 247-task release.'),
        $('span', { class: 'gs-source-read' }, 'Read the report')),
      $('div', { class: 'gs-source-side' },
        $('p', { class: 'gs-source-label' }, 'Built by'),
        $('p', { class: 'gs-source-orgs' }, org('renmin-university.png', 'Renmin University of China'), org('ant-group.svg', 'LingFin, Ant Group'), org('aptura-ai.svg', 'Aptura AI')),
        $('nav', { class: 'gs-source-links', 'aria-label': 'SpreadsheetBench 2 Verified resources' },
          link('https://github.com/RUCKBReasoning/SpreadsheetBench-2', 'github.svg', 'GitHub'),
          link('https://huggingface.co/datasets/KAKA22/SpreadsheetBench-v2', 'huggingface.svg', 'Dataset'))));
  }

  /* Pass rate against cost: Excel (max or medium effort) beside Google Sheets. */
  let disposeLabels = [];
  function costScatter(app) {
    const ticks = [0.01, 0.03, 0.1, 0.3, 1, 3, 10, 30], hi = 80, lo = 10;
    const x = c => 100 * Math.log10(c / ticks[0]) / Math.log10(ticks.at(-1) / ticks[0]), y = s => 100 * (hi - s) / (hi - lo);
    const setting = app === 'excel' ? state.xcost : 'g';
    const runs = settingRuns(setting).filter(r => r.c).sort((a, b) => a.c - b.c || b.s - a.s);
    const bestOf = new Map(); for (const r of runs) if (!bestOf.has(r.m) || r.s > bestOf.get(r.m).s) bestOf.set(r.m, r);
    const frontier = []; for (const r of runs) if (!frontier.length || r.s > frontier.at(-1).s) frontier.push(r);
    // Only the frontier and the highest-scoring models carry a name; the rest are named on hover.
    const named = new Set([...frontier, ...[...bestOf.values()].sort((a, b) => b.s - a.s).slice(0, 6)]);
    const tick = (axis, at, label) => $('div', { class: 'cmp-tick cmp-tick-' + axis, style: '--at:' + at + '%', 'aria-hidden': 'true' }, $('span', {}, label));
    const where = r => (setting === 'g' ? 'Google Sheets' : 'Excel') + ' · ' + agentName(r) + ' · ' + (r.nm ? 'high† effort (no medium level)' : r.e + ' effort');
    const points = runs.map(r => $('button', { type: 'button', class: 'cmp-point' + (named.has(r) ? '' : ' gs-pt-quiet'), style: 'left:' + x(r.c) + '%;top:' + y(r.s) + '%;--mark:' + colour(r),
        'aria-label': r.m + ' · ' + where(r) + ' · ' + fmt(r.s) + '% · ' + fmtCost(r.c) + ' per task' },
      r.icon && $('img', { class: 'cmp-model-icon', alt: '', width: 18, height: 18, src: r.icon }),
      $('span', { class: 'cmp-point-label', 'aria-hidden': 'true' }, r.m)));
    const card = $('div', { class: 'gs-tip', 'aria-hidden': 'true' });
    points.forEach((p, i) => {
      const r = runs[i];
      const show = () => {
        card.replaceChildren($('strong', {}, icon(r, 14), r.m), $('span', {}, where(r)),
          $('dl', {}, $('dt', {}, 'Pass rate'), $('dd', {}, fmt(r.s) + '%'), $('dt', {}, 'Cost per task'), $('dd', {}, fmtCost(r.c)),
            r.t ? [$('dt', {}, 'Time per task'), $('dd', {}, (Math.round(r.t * 10) / 10) + ' min')] : null));
        card.style.left = x(r.c) + '%'; card.style.top = y(r.s) + '%';
        card.className = 'gs-tip is-on' + (x(r.c) > 55 ? ' is-left' : '') + (y(r.s) > 60 ? ' is-up' : '');
      };
      const hide = () => card.classList.remove('is-on');
      p.addEventListener('mouseenter', show); p.addEventListener('focus', show); p.addEventListener('mouseleave', hide); p.addEventListener('blur', hide);
    });
    const leaders = S('svg', { class: 'cmp-label-leaders', 'aria-hidden': 'true' });
    const plane = $('div', { class: 'cmp-plane', role: 'group', 'aria-label': 'Pass rate against cost per task' },
      $('div', { class: 'cmp-value-region', style: 'width:' + x(3) + '%;height:' + y(60) + '%' }),
      [80, 70, 60, 50, 40, 30, 20, 10].map(v => tick('y', y(v), v + '%')), ticks.map(v => tick('x', x(v), '$' + v)),
      S('svg', { class: 'cmp-frontier', viewBox: '0 0 100 100', preserveAspectRatio: 'none', 'aria-hidden': 'true' },
        S('polyline', { 'vector-effect': 'non-scaling-stroke', points: frontier.map(r => x(r.c).toFixed(2) + ',' + y(r.s).toFixed(2)).join(' ') })),
      leaders, points, card);
    // Add-ons run on a subscription, so they have no cost to plot: they sit in their own column beside the chart, at their pass rate.
    const addons = setting === 'g' ? sheets.filter(r => isAddon(r) && !r.c).sort((a, b) => b.s - a.s) : [];
    let last = -99;
    const side = addons.length ? $('div', { class: 'gs-noprice', role: 'group', 'aria-label': 'In-app add-ons, no API price' },
      $('p', { class: 'gs-noprice-title' }, 'In-app add-ons', $('span', {}, 'subscription, no API price')),
      addons.flatMap(r => {
        const at = y(r.s), lab = last = Math.max(at, last + 5.2);
        return [$('i', { class: 'gs-noprice-dot', style: 'top:' + at + '%', 'aria-hidden': 'true' }, icon(r, 11)),
          $('span', { class: 'gs-noprice-label', style: 'top:' + lab + '%', title: r.m + ' · ' + fmt(r.s) + '% · subscription, no API price' }, r.model, $('b', {}, fmt(r.s) + '%'))];
      })) : null;
    const sub = { max: 'Each model at its highest reasoning effort in mini-swe-agent.', xm: 'Preferred coding agents at medium effort.', g: 'Coding agents, and add-ons with an API cost, at medium effort.' };
    const graph = $('div', { class: 'cmp-frame', role: 'region', 'aria-label': 'Scrollable pass rate against cost chart', tabindex: 0 },
      $('div', { class: 'cmp-graph' }, $('p', { class: 'cmp-y-title' }, 'Pass rate'), side ? $('div', { class: 'gs-plane-row' }, plane, side) : plane, $('p', { class: 'cmp-x-title' }, 'Mean API cost per task (USD, log scale)')));
    const block = $('div', { class: 'gs-cost-panel cmp-section gs-g' + (app === 'sheets' ? ' is-sheets' : '') },
      $('div', { class: 'gs-cost-panel-head' }, $('h3', {}, app === 'excel' ? 'Excel' : 'Google Sheets', app === 'sheets' && $('span', { class: 'gs-new' }, 'New')),
        app === 'excel' ? segmented('Setting', 'xcost', [['max', 'Max effort'], ['xm', 'Medium effort']], drawCost) : $('span', { class: 'gs-cost-fixed' }, 'Medium effort')),
      $('p', { class: 'gs-cost-panel-sub' }, sub[setting]),
      $('div', { class: 'cmp-sheet cmp-scatter-sheet' }, graph));
    return { block, labels: () => disposeLabels.push(installCostLabels(plane, points, leaders)) };
  }
  const costCard = $('section', { class: 'gs-hero', id: 'gs-cost' });
  function drawCost() {
    const refocus = costCard.contains(document.activeElement) && document.activeElement.name === 'gs-xcost';
    disposeLabels.forEach(dispose => dispose?.()); disposeLabels = [];
    const xl = costScatter('excel'), gs = costScatter('sheets');
    const key = (cls, text) => $('li', {}, $('i', { class: 'cmp-key ' + cls, 'aria-hidden': 'true' }), text);
    costCard.replaceChildren(...hero('Pass rate against cost', 'Pass rate against the mean API cost per task, in Excel and in Google Sheets. Up and to the left is better.',
      $('div', { class: 'cmp-section gs-g gs-cost-legend' }, $('ul', { class: 'cmp-legend', 'aria-label': 'Chart legend' }, key('cmp-key-line', 'Pareto frontier'), key('cmp-key-shade', 'Below $3 and above 60%'))),
      $('div', { class: 'gs-cost-pair' }, xl.block, gs.block),
      $('p', { class: 'gs-hero-note' }, 'The frontier and the six highest-scoring models are named; hover any point for its name and run. The frontier connects runs with a higher pass rate than every cheaper run.')).childNodes);
    xl.labels(); gs.labels();   // label placement measures the chart, so it runs once the card is in the page
    if (refocus) costCard.querySelector('input[name="gs-xcost"]:checked')?.focus({ preventScroll: true });
  }

  /* Rankings in Google Sheets: models and add-ons in one ranked list, each with its Excel score marked. */
  function drawBoard() {
    const metric = state.metric;
    // One row per model: its best run for the metric, the others (another agent, or an add-on) behind a +N toggle.
    const groups = rankByModel(sheets.filter(r => state.show === 'all' || r.kind === state.show), metric);
    const top = Math.max(0, ...groups.map(g => score(g[0], metric)));
    const shown = groups.map(g => g.filter(matches)).filter(g => g.length);   // a search keeps a model when any of its runs matches
    if (!state.desc) shown.reverse();
    const body = $('tbody');
    const row = (run, { rank = '', child = false, cls = '', toggle = null } = {}) => {
      const ref = excelSame.get(run);
      const meta = [run.c && fmtCost(run.c) + ' per task', run.t && Math.round(run.t) + ' min'].filter(Boolean).join(' · ');
      return $('tr', { class: 'sc-row' + cls + (isAddon(run) ? ' gs-addin-row' : '') },
        $('td', { class: 'sc-rank' }, rank),
        $('th', { class: 'sc-label' + (child ? ' sc-sub-label' : ''), scope: 'row' }, $('span', { class: 'sc-name' }, !child && icon(run, 20),
          child ? $('span', { class: 'sc-sub-name' }, run.model) : $('strong', {}, run.model), run.nm && [' ', $('span', { class: 'sc-model-effort', title: NM_NOTE }, '(high†)')])),
        $('td', { class: 'sc-harness' }, $('span', { class: 'sc-mobile-label' }, 'Agent'), $('div', { class: 'sc-harness-group' },
          $('span', { class: 'sc-config-value' }, run.h), toggle),
          $('small', { class: 'gs-run-meta' }, isAddon(run) && !run.c ? [meta, 'no API price'].filter(Boolean).join(' · ') : meta)),
        $('td', { class: 'sc-result gs-sheets', title: tip(run, metric) },
          $('div', { class: 'sc-result-line' }, $('span', { class: 'sc-mobile-label' }, metric || 'Overall'), $('strong', { class: 'sc-score' }, fmt(score(run, metric))),
            ref ? $('span', { class: 'sc-gap', title: 'Same model and agent in Excel at medium effort (' + ref.h + ')' }, 'Excel ' + fmt(score(ref, metric))) : $('span', { class: 'sc-gap' })),
          $('span', { class: 'sc-track', 'aria-hidden': 'true' }, $('span', { class: 'sc-fill', style: 'width:' + score(run, metric) + '%' }),
            ref && $('span', { class: 'gs-ref', style: 'left:' + score(ref, metric) + '%' }))),
        cats.map(c => $('td', { class: 'sc-secondary', title: tip(run, c) }, $('span', { class: 'sc-mobile-label' }, edition.categories[c]), $('span', { class: 'sc-value' }, fmt(run.sub[c]) + '%'))));
    };
    shown.forEach((group, gi) => {
      const [best, ...extra] = group, model = best.model;
      const rank = String(1 + groups.findIndex(g => g[0] === best));   // numbered in order, as in the Excel rankings; a search does not renumber
      const open = extra.length > 0 && state.expanded.has(model);
      const kids = extra.map((run, i) => { const r = row(run, { child: true, cls: ' sc-subrow' + (i === extra.length - 1 ? ' sc-subrow-last' : '') }); r.hidden = !open; return r; });
      const toggle = extra.length ? $('button', { type: 'button', class: 'sc-toggle' }, $('span', { class: 'sc-toggle-count' }, '+' + extra.length), $('span', { class: 'sc-toggle-chevron', 'aria-hidden': 'true' })) : null;
      const parent = row(best, { rank, toggle, cls: (score(best, metric) === top ? ' sc-leader' : '') + (extra.length ? ' sc-group-parent' : ' gs-plain') + (gi === shown.length - 1 ? ' is-last-group' : '') });
      if (toggle) {
        const sync = on => {
          const action = (on ? 'Hide ' : 'Show ') + extra.length + (extra.length === 1 ? ' other run' : ' other runs') + ' for ' + model;
          toggle.setAttribute('aria-expanded', String(on)); toggle.setAttribute('aria-label', action); toggle.title = action;
          parent.classList.toggle('is-expanded', on);
          kids.forEach(k => { k.hidden = !on; });
        };
        const flip = () => { const on = !state.expanded.has(model); on ? state.expanded.add(model) : state.expanded.delete(model); sync(on); };
        sync(open);
        toggle.addEventListener('click', flip);
        parent.addEventListener('click', e => { if (e.target.closest('button, a') || window.getSelection?.().toString()) return; flip(); });
      }
      body.append(parent, ...kids);
    });
    if (!shown.length) body.append($('tr', { class: 'gs-empty' }, $('td', { colspan: 4 + cats.length }, state.q ? 'Nothing in Google Sheets matches “' + state.q + '”.' : 'No results.')));
    const table = $('table', { class: 'sc-table gs-board-sheets' }, $('thead', {}, $('tr', { class: 'sc-axis' },
      $('th', { class: 'sc-rank-heading' }, 'Rank'), $('th', { class: 'sc-model-heading' }, 'Model'), $('th', { class: 'sc-harness-heading' }, 'Agent · cost · time'),
      $('th', { class: 'sc-result-heading' }, metric ? edition.categories[metric] : 'Overall', $('div', { class: 'sc-scale' }, $('span', {}, '0%'), $('span', {}, '50%'), $('span', {}, '100%'))),
      cats.map(c => $('th', { class: 'sc-secondary-heading' }, edition.categories[c])))), body);
    const paired = sheets.filter(r => excelSame.has(r)).map(r => r.s - excelSame.get(r).s);
    const mean = paired.reduce((a, b) => a + b, 0) / paired.length, sign = v => (v < 0 ? '−' : '+') + fmt(Math.abs(v));
    const versus = paired.length ? ' Across ' + paired.length + ' runs with an Excel run by the same agent, the Google Sheets score is on average ' + fmt(Math.abs(mean)) + ' points ' + (mean < 0 ? 'below' : 'above') +
      ' the Excel score (from ' + sign(Math.min(...paired)) + ' to ' + sign(Math.max(...paired)) + ').' : '';
    const select = $('select', { onchange: e => { state.metric = e.target.value; redrawBoard(); } }, $('option', { value: '' }, 'Overall'), cats.map(c => $('option', { value: c }, edition.categories[c])));
    select.value = metric;
    const addons = sheets.filter(isAddon).length, models = new Set(sheets.filter(r => !isAddon(r)).map(r => r.m)).size;
    board.replaceChildren($('section', { class: 'sc-section' },
      $('header', { class: 'sc-header' }, $('div', { class: 'sc-title' }, $('h2', {}, 'Rankings in Google Sheets'),
          $('p', { class: 'sc-summary' }, 'The same ' + edition.tasks + ' tasks, converted to Google Sheets, at ', $('strong', {}, 'medium'), ' effort · ' + models + ' models · ' + addons + ' add-ons.' + versus + ' Add-ons are the model inside its vendor’s own Sheets add-on: Claude, ChatGPT and Gemini agent.')),
        $('div', { class: 'sc-controls' }, segmented('Show', 'show', [['all', 'All'], ['model', 'Models'], ['addon', 'Add-ons']], redrawBoard),
          $('label', { class: 'sc-picker' }, $('span', {}, 'Metric'), select),
          $('button', { class: 'sc-sort', type: 'button', onclick: () => { state.desc = !state.desc; redrawBoard(); } }, state.desc ? 'Highest first' : 'Lowest first'))),
      $('div', { class: 'gs-band' }, 'Google Sheets', $('span', { class: 'gs-band-key' }, $('span', { class: 'gs-ref-key' }), 'Same model and agent in Excel at medium effort')),
      table,
      note('The Excel mark on a bar is the same model’s medium-effort Excel run with the same agent; runs without one have no mark. Add-ons ran the named model at Medium effort, as selected in the add-on’s own settings.',
        sheets.some(r => r.nm) && [$('br'), '† ' + NM_NOTE])));
  }
  // Redrawing replaces the controls, so focus returns to the one that was used.
  function redrawBoard() {
    const active = document.activeElement, held = board.contains(active) && [active.tagName, active.name || '', active.tagName === 'INPUT' ? active.value : ''].join('|');
    drawBoard();
    if (held) [...board.querySelectorAll('button, input, select')].find(el => [el.tagName, el.name || '', el.tagName === 'INPUT' ? el.value : ''].join('|') === held)?.focus({ preventScroll: true });
  }

  top.replaceChildren(overview(), costCard);
  drawCost();
  drawBoard();
  return text => { state.q = text.trim().toLowerCase(); drawBoard(); };
}
