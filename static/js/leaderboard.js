// Leaderboard page. Scores come from data/*.json; this file only decides how they are shown.
// A board is picked with ?board=v2-verified | v2 | v1-verified | v1, so every board has its own link.
(function () {
  'use strict';

  var SWE = 'SWE-agent';
  var BOARDS = [
    { id: 'v2-verified', label: 'V2 Verified', sub: '247 tasks', dec: 1, file: 'data/leaderboard-v2-verified.json',
      note: 'Percent of the 247 verified tasks passed, one attempt each. Differences of about 3 points are within run-to-run noise.',
      intro: '247 tasks, one attempt each, max effort. Updated {updated}.',
      title: 'How reliably can AI models do real end\u2011to\u2011end <em>spreadsheet work?</em>',
      authors: 'Renmin University of China, Ant Group, and Aptura AI',
      links: [['Release report', 'v2-verified/'], ['GitHub', 'https://github.com/RUCKBReasoning/SpreadsheetBench-2'], ['Dataset', 'https://huggingface.co/datasets/KAKA22/SpreadsheetBench-v2']],
      cats: ['Financial model', 'Template', 'Debugging'],
      filters: [['Organisation', 'organization']],
      method: '247 of the 321 V2 tasks, one attempt each. A task passes when modification is 100% (every cell it asked to change is right, numbers within 1%) and regression is at least 99.8% (the other graded cells are unchanged). Runs are Aptura\'s sweep of 1 Dec 2026 in mini-swe-agent at max effort (Gemini 4 Neon at xhigh), with no call limit and 3 hours per task. Opus 5.5 was run three times (63.6, 63.6 and 62.3); the first run is shown. Differences of about 3 points are run-to-run noise. Costs are at list prices.' },
    { id: 'v2', label: 'V2 Full', sub: '321 tasks', dec: 2, file: 'data/leaderboard-v2-full.json',
      note: '321 expert-curated business workflow tasks.',
      intro: '321 business workflow tasks. Updated {updated}.',
      title: 'How reliably can AI models do real end\u2011to\u2011end <em>spreadsheet work?</em>',
      authors: 'Renmin University of China, Aptura.AI, AfterQuery, and Shortcut.AI',
      links: [['Overview', 'v2/'], ['Paper', 'https://arxiv.org/abs/2606.29955'], ['GitHub', 'https://github.com/RUCKBReasoning/SpreadsheetBench-2'], ['Dataset', 'https://huggingface.co/datasets/KAKA22/SpreadsheetBench-v2']],
      cats: ['Template', 'Fin.Model', 'Debug', 'Visualization'],
      catLabels: { 'Fin.Model': 'Financial model' },
      filters: [['Scaffold', 'scaffoldKind']],
      method: '321 tasks across financial modeling and templates, debugging, and visualization. A spreadsheet task is correct only when every required cell change is right and every other cell is unchanged. Visualization tasks are checked by a vision model against a list of assertions; a score above 70 counts as correct.' },
    { id: 'v1-verified', label: 'V1 Verified', sub: '400 tasks', dec: 2, file: 'data/leaderboard-v1-verified.json',
      note: 'The 400-task verified subset of V1.',
      intro: 'The 400-task verified subset of V1. Updated {updated}.',
      title: 'Towards challenging real\u2011world <em>spreadsheet manipulation</em>',
      authors: 'Renmin University of China, Tsinghua University, and Zhipu.AI',
      links: [['Overview', 'v1/'], ['Paper', 'https://openreview.net/pdf?id=KYxzmRLF6i'], ['GitHub', 'https://github.com/RUCKBReasoning/SpreadsheetBench'], ['Dataset', 'https://huggingface.co/datasets/KAKA22/SpreadsheetBench']],
      cats: [], filters: [],
      method: 'The 400-task verified subset of V1, scored the same way as V1 Full: each instruction is checked online-judge style against several test-case spreadsheets, and the score is overall Pass@1.' },
    { id: 'v1', label: 'V1 Full', sub: '912 tasks', dec: 2, file: 'data/leaderboard-v1-full.json',
      note: '912 real-world questions, overall Pass@1.',
      intro: '912 real-world questions, overall Pass@1. Updated {updated}.',
      title: 'Towards challenging real\u2011world <em>spreadsheet manipulation</em>',
      authors: 'Renmin University of China, Tsinghua University, and Zhipu.AI',
      links: [['Overview', 'v1/'], ['Paper', 'https://openreview.net/pdf?id=KYxzmRLF6i'], ['GitHub', 'https://github.com/RUCKBReasoning/SpreadsheetBench'], ['Dataset', 'https://huggingface.co/datasets/KAKA22/SpreadsheetBench']],
      cats: [], filters: [['Status', 'status']],
      method: '912 real-world questions over 2,729 spreadsheets. Each instruction is checked online-judge style against several test-case spreadsheets, and the score is overall Pass@1.' }
  ];
  var ALIAS = { v2v: 'v2-verified', verified: 'v1-verified', full: 'v1' };
  var MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  // colour families as [strong, light]; a lab's runs step from strong to light
  var FAM = {
    orange: ['#D57B34', '#F5C29F'], blue: ['#6C96BA', '#BCD0D6'], teal: ['#44696F', '#8AB4B4'], purple: ['#9C8AAE', '#CBC8D9'],
    red: ['#DC6B70', '#E4A9A8'], yellow: ['#E4B540', '#EAD4A1'], pink: ['#E1A0CC', '#ECC9DD'], brown: ['#97765F', '#D5C1B0'],
    green: ['#5FAE6E', '#C6E2B5'], mint: ['#93D4C0', '#C5EFDB']
  };
  var PINNED = { 'Anthropic': 'orange', 'Google': 'blue', 'OpenAI': 'teal', 'DeepSeek': 'purple', 'Kingsoft Office': 'yellow', 'Microsoft': 'red' };
  var SPARE = ['red', 'yellow', 'pink', 'brown', 'purple', 'teal', 'blue', 'orange', 'green', 'mint'];
  var SHORT = { 'Claude Code': 'CC', 'mini-swe-agent': 'mini' };
  var LOGOS = window.SSB_LOGOS || {};
  var LABEL_POS = {
    r: 'transform:translate(16px,-50%)', l: 'transform:translate(calc(-100% - 16px),-50%)',
    t: 'transform:translate(-50%,calc(-100% - 16px))', bl: 'transform:translate(calc(-100% + 6px),16px)',
    b: 'transform:translate(-50%,16px)', tl: 'transform:translate(calc(-100% - 6px),calc(-100% - 8px))'
  };

  var root = document.getElementById('board-root');
  var byline = document.getElementById('board-byline');
  var heroLinks = document.getElementById('board-links');
  if (!root) return;

  var cache = {};
  var state = { board: null, sel: {}, metric: -1, q: '', open: null };

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function day(d) { var p = d.split('-'); return (p[2] ? Number(p[2]) + ' ' : '') + MONTHS[Number(p[1]) - 1] + ' ' + p[0]; }
  function initials(org) {
    var w = org.split(/[\s.&]+/).filter(Boolean);
    return w.length > 1 ? (w[0][0] + w[1][0]).toUpperCase() : org.slice(0, 1).toUpperCase() + org.slice(1, 2).toLowerCase();
  }
  function rgb(hex) { return [1, 3, 5].map(function (p) { return parseInt(hex.slice(p, p + 2), 16); }); }
  function boardFromUrl() {
    var id = new URLSearchParams(location.search).get('board') || '';
    id = ALIAS[id] || id;
    return BOARDS.filter(function (b) { return b.id === id; })[0] || BOARDS[0];
  }
  function normalise(cfg, rows) {
    return rows.map(function (r) {
      var o = Object.assign({}, r);
      o.scaffold = r.scaffold || '';
      o.verified = r.verified !== false;
      o.scaffoldKind = o.scaffold === SWE ? SWE : 'Own product';
      o.status = o.verified ? 'Verified' : 'Unverified';
      o.cats = cfg.cats.map(function (c) { return r.subscores ? Number(r.subscores[c]) : null; });
      return o;
    });
  }
  function load(cfg) {
    if (cache[cfg.id]) return Promise.resolve(cache[cfg.id]);
    return fetch(cfg.file, { cache: 'no-cache' })
      .then(function (res) { if (!res.ok) throw new Error(res.status); return res.json(); })
      .then(function (rows) { cache[cfg.id] = normalise(cfg, rows); return cache[cfg.id]; });
  }

  function dot(lab, cls) {
    var inner = lab.logo ? '<img src="' + lab.logo + '" alt="">' : esc(lab.ini);
    return '<span class="lab-dot' + (cls ? ' ' + cls : '') + '" title="' + esc(lab.org) + '" style="border-color:' + lab.c + '">' + inner + '</span>';
  }

  function view(cfg, all) {
    var metric = cfg.cats.length ? state.metric : -1;
    var val = function (r) { return metric < 0 ? r.score : r.cats[metric]; };
    var fmt = function (n) { return Number(n).toFixed(cfg.dec); };
    // one colour family per lab
    var labFam = {};
    var taken = all.map(function (r) { return PINNED[r.organization]; }).filter(Boolean);
    var spare = SPARE.filter(function (f) { return taken.indexOf(f) < 0; }).map(function (f) { return FAM[f]; });
    var free = 0;
    all.forEach(function (r) {
      if (labFam[r.organization]) return;
      if (PINNED[r.organization]) { labFam[r.organization] = FAM[PINNED[r.organization]]; return; }
      var f = spare[free % spare.length];
      labFam[r.organization] = free < spare.length ? f : [f[1], f[1]];
      free++;
    });
    var lab = function (r) { return { org: r.organization, c: labFam[r.organization][0], ini: initials(r.organization), logo: LOGOS[r.organization] || '' }; };
    var grad = function (r) {
      var fam = all.filter(function (x) { return x.organization === r.organization; }).sort(function (x, y) { return y.score - x.score; });
      var k = fam.length > 1 ? fam.indexOf(r) / (fam.length - 1) : 0;
      var s = rgb(labFam[r.organization][0]), e = rgb(labFam[r.organization][1]);
      return 'rgb(' + s.map(function (c, i) { return Math.round(c + (e[i] - c) * k); }).join(',') + ')';
    };
    var filters = cfg.filters.map(function (f) {
      var seen = [];
      all.forEach(function (r) { if (seen.indexOf(r[f[1]]) < 0) seen.push(r[f[1]]); });
      if (f[1] === 'scaffoldKind') seen = [SWE, 'Own product'];
      if (f[1] === 'status') seen = ['Verified', 'Unverified'];
      return { label: f[0], key: f[1], opts: ['All'].concat(seen) };
    });
    var needle = state.q.trim().toLowerCase();
    var sorted = all.filter(function (r) {
      return filters.every(function (f) { var pick = state.sel[f.key] || 'All'; return pick === 'All' || r[f.key] === pick; });
    }).filter(function (r) {
      return !needle || (r.model + ' ' + r.organization + ' ' + r.scaffold).toLowerCase().indexOf(needle) >= 0;
    }).sort(function (a, b) { return (val(b) - val(a)) || (new Date(a.date) - new Date(b.date)) || a.model.localeCompare(b.model); });
    return { cfg: cfg, all: all, sorted: sorted, metric: metric, val: val, fmt: fmt, lab: lab, grad: grad, filters: filters, labFam: labFam };
  }

  // ---------- pieces ----------
  function tabsHtml(cfg) {
    return '<div class="board-top" id="board"><nav class="board-tabs" aria-label="Benchmark version">' + BOARDS.map(function (b) {
      return '<a class="board-tab" href="?board=' + b.id + '" data-board="' + b.id + '"' + (b.id === cfg.id ? ' aria-current="true"' : '') + '>' +
        esc(b.label) + ' <span>· ' + esc(b.sub) + '</span></a>';
    }).join('') + '</nav></div>';
  }
  function titleOf(v) {
    return v.metric < 0 ? 'Overall score' : ((v.cfg.catLabels || {})[v.cfg.cats[v.metric]] || v.cfg.cats[v.metric]) + ' score';
  }
  function countOf(v) { return v.sorted.length + ' of ' + v.all.length + ' entries'; }
  function filtersHtml(v) {
    var groups = v.filters.map(function (f) {
      return { id: 'f:' + f.key, label: f.label, current: state.sel[f.key] || 'All', opts: f.opts.map(function (o) { return { label: o, value: 'sel:' + f.key + ':' + o, on: (state.sel[f.key] || 'All') === o }; }) };
    });
    if (v.cfg.cats.length) {
      var labels = ['Overall'].concat(v.cfg.cats.map(function (c) { return (v.cfg.catLabels || {})[c] || c; }));
      groups.push({ id: 'rank', label: 'Rank by', current: labels[v.metric + 1], opts: labels.map(function (l, i) { return { label: l, value: 'metric:' + (i - 1), on: v.metric === i - 1 }; }) });
    }
    return '<section class="filters" aria-label="Filters">' +
      '<div class="board-title"><h2>' + esc(titleOf(v)) + '</h2><span class="count" id="board-count">' + countOf(v) + '</span></div>' +
      '<input type="search" id="board-q" aria-label="Search models and organisations" placeholder="Search" value="' + esc(state.q) + '">' +
      groups.map(function (g) {
        var open = state.open === g.id;
        return '<div class="menu"><button class="menu-btn" type="button" data-menu="' + esc(g.id) + '" aria-haspopup="true" aria-expanded="' + open + '">' +
          '<span class="k">' + esc(g.label) + '</span><span class="v">' + esc(g.current) + '</span>' +
          '<svg aria-hidden="true" width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M3 5.5l4 4 4-4"></path></svg></button>' +
          (open ? '<div class="menu-list">' + g.opts.map(function (o) { return '<button type="button" data-pick="' + esc(o.value) + '" aria-pressed="' + o.on + '">' + esc(o.label) + '</button>'; }).join('') + '</div>' : '') +
          '</div>';
      }).join('') + '</section>';
  }
  function chartHtml(v) {
    var cfg = v.cfg, sorted = v.sorted;
    var top = v.val(sorted[0]);
    var scale = Math.max(10, Math.ceil(top / 10) * 10);
    var updated = day(v.all.map(function (r) { return r.date; }).sort().pop());
    var labs = sorted.filter(function (r, i) { return sorted.findIndex(function (x) { return x.organization === r.organization; }) === i; });
    return '<section class="chart">' +
      '<div class="legend">' + labs.map(function (r) {
        return '<div class="legend-item">' + dot(v.lab(r)) + '<b>' + esc(r.organization) + '</b><span class="quiet num">best ' + v.fmt(v.val(r)) + '</span></div>';
      }).join('') + '</div>' +
      '<div class="scroll-x"><div class="bars" role="img" aria-label="Bar chart of every entry in this view, highest first" style="min-width:' + (sorted.length * 58) + 'px">' +
      sorted.map(function (r) {
        return '<div class="bar"><div class="bar-col"><span class="v num">' + v.fmt(v.val(r)) + '</span><i style="height:' + Math.round((v.val(r) / scale) * 215) + 'px;background:' + v.grad(r) + '"></i></div>' +
          '<div class="bar-label">' + dot(v.lab(r)) + esc(r.model) + (cfg.id === 'v2-verified' ? '' : '<span>' + esc(r.organization) + '</span>') + '</div></div>';
      }).join('') + '</div></div>' +
      '<p class="lede">' + esc(cfg.intro.replace('{updated}', updated)) + '</p></section>' +
      (cfg.id === 'v2-verified' ? '<a class="report-callout" href="v2-verified/"><span><strong>Introducing SpreadsheetBench 2 Verified.</strong> A more reliable benchmark for end\u2011to\u2011end, real\u2011world spreadsheet work.</span><span class="go">Read the release report →</span></a>' : '');
  }
  // ---------- small charts: cost, time, release date, tokens, calls ----------
  // Label layout for the scatter charts: runs on the rendered plot, with real sizes. Each label tries eight
  // places around its point, near then far, and takes the first that covers no point and no earlier label.
  function layoutLabels() {
    Array.prototype.slice.call(root.querySelectorAll('.mini .scatter-plot')).forEach(function (plot) {
      var W = plot.clientWidth, H = plot.clientHeight;
      if (!W || !H) return;
      var pts = Array.prototype.slice.call(plot.querySelectorAll('.pt'));
      var labs = Array.prototype.slice.call(plot.querySelectorAll('.pl'));
      var P = pts.map(function (el) { return { x: parseFloat(el.style.left) / 100 * W, y: parseFloat(el.style.top) / 100 * H }; });
      var taken = P.map(function (p) { return [p.x - 12, p.y - 12, 24, 24]; });
      var hit = function (a, b) { return a[0] < b[0] + b[2] && b[0] < a[0] + a[2] && a[1] < b[1] + b[3] && b[1] < a[1] + a[3]; };
      var area = function (a, b) { return Math.max(0, Math.min(a[0] + a[2], b[0] + b[2]) - Math.max(a[0], b[0])) * Math.max(0, Math.min(a[1] + a[3], b[1] + b[3]) - Math.max(a[1], b[1])); };
      // crowded points first, so the hard cases get the free places
      var order = P.map(function (p, i) { return i; }).sort(function (a, b) {
        var n = function (k) { return P.filter(function (q) { return Math.abs(q.x - P[k].x) < 110 && Math.abs(q.y - P[k].y) < 34; }).length; };
        return n(b) - n(a);
      });
      order.forEach(function (i) {
        var el = labs[i], p = P[i];
        if (!el) return;
        el.style.transform = 'none';
        var w = el.offsetWidth, h = el.offsetHeight, best = null, bestCost = Infinity;
        [15, 30, 46].some(function (g, ring) {
          var d = g * 0.72;
          var cands = [[p.x + g, p.y - h / 2], [p.x - g - w, p.y - h / 2], [p.x - w / 2, p.y - g - h], [p.x - w / 2, p.y + g],
            [p.x + d, p.y - d - h], [p.x + d, p.y + d], [p.x - d - w, p.y - d - h], [p.x - d - w, p.y + d]];
          return cands.some(function (c, k) {
            var box = [c[0] - 2, c[1] - 1, w + 4, h + 2];
            if (box[0] < 2 || box[1] < -16 || box[1] + box[3] > H + 2 || box[0] + box[2] > W + 100) return false;
            var cost = taken.reduce(function (n, b, t) { return n + (t === i ? 0 : area(box, b)); }, 0) + ring * 40 + k;
            if (cost < bestCost) { bestCost = cost; best = c; }
            return !taken.some(function (b, t) { return t !== i && hit(box, b); }) && ((best = c), true);
          });
        });
        if (!best) best = [p.x + 15, p.y - h / 2];
        el.style.left = best[0] + 'px';
        el.style.top = best[1] + 'px';
        taken.push([best[0] - 2, best[1] - 1, w + 4, h + 2]);
      });
    });
  }
  function miniScatter(v, o) {
    var py = function (sc) { return ((80 - sc) / 50) * 100; };
    var yT = [80, 70, 60, 50, 40, 30];
    var pts = o.rows.map(function (r) { return { x: o.x(r), y: py(r.score), name: r.model, side: o.side ? o.side(r) : null, r: r }; });
    return '<div class="mini wide"><h3>' + esc(o.title) + '</h3><p>' + esc(o.note) + '</p>' +
      '<div class="scatter"><div class="scatter-y num">' + yT.map(function (t) { return '<span style="top:' + py(t) + '%">' + t + '%</span>'; }).join('') + '</div>' +
      '<div class="scatter-main"><div class="scatter-plot" role="img" aria-label="' + esc(o.title) + '">' +
      (o.zone ? '<div class="zone" style="' + o.zone + '">' + (o.zoneLabel ? '<span>' + esc(o.zoneLabel) + '</span>' : '') + '</div>' : '') +
      yT.map(function (t) { return '<div class="gy" style="top:' + py(t) + '%"></div>'; }).join('') +
      o.ticks.map(function (t) { return '<div class="gx" style="left:' + t[0] + '%"></div>'; }).join('') +
      (o.line ? '<svg aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="none"><polyline points="' + o.line(py) + '" fill="none" stroke="#192d25" stroke-width="1.5" stroke-dasharray="5 4" vector-effect="non-scaling-stroke"></polyline></svg>' : '') +
      pts.map(function (p, i) {
        var l = v.lab(p.r);
        return '<span class="pt" title="' + esc(p.r.model + ': ' + p.r.score.toFixed(1) + '%, ' + o.tip(p.r)) + '" style="left:' + p.x + '%;top:' + p.y + '%;border-color:' + l.c + '">' + (l.logo ? '<img src="' + l.logo + '" alt="">' : '') + '</span>' +
          '<span class="pl" style="left:' + p.x + '%;top:' + p.y + '%;' + LABEL_POS.r + '">' + esc(p.r.model) + '</span>';
      }).join('') + '</div>' +
      '<div class="scatter-x num">' + o.ticks.map(function (t) { return '<span style="left:' + t[0] + '%">' + t[1] + '</span>'; }).join('') + '</div>' +
      '</div></div></div>';
  }
  function miniBars(v, o) {
    var rows = o.rows.slice().sort(function (a, b) { return o.val(b) - o.val(a); });
    var max = Math.max.apply(null, rows.map(o.val));
    return '<div class="mini"><h3>' + esc(o.title) + '</h3><p>' + esc(o.note) + '</p><div class="mini-bars">' + rows.map(function (r) {
      return '<div class="cat-row"><span class="n">' + esc(r.model) + '</span><div class="t"><i style="width:' + (o.val(r) / max * 100) + '%;background:' + v.grad(r) + '"></i>' +
        (o.over ? '<i class="over" style="width:' + (o.over(r) / max * 100) + '%"></i>' : '') + '</div><span class="v num">' + o.fmt(r) + '</span></div>';
    }).join('') + '</div></div>';
  }
  function glanceHtml(v) {
    var A = v.all, out = [];
    var has = function (k) { return A.filter(function (r) { return r[k] != null; }); };
    var frontier = function (rows, key, px) {
      return function (py) {
        var best = -1;
        return rows.slice().sort(function (a, b) { return a[key] - b[key]; })
          .filter(function (r) { if (r.score > best) { best = r.score; return true; } return false; })
          .map(function (r) { return px(r[key]).toFixed(2) + ',' + py(r.score).toFixed(2); }).join(' ');
      };
    };
    var C = has('cost_per_task');
    if (C.length) {
      var pc = function (c) { return (Math.log10(c / 0.03) / 3) * 100; };
      out.push(miniScatter(v, { title: 'Pass rate against cost', note: 'Mean API cost per task (USD, log scale). Dashed: no cheaper run scores higher. Shaded: efficient, above 60% for under $3 a task.', rows: C,
        x: function (r) { return pc(r.cost_per_task); }, tip: function (r) { return '$' + r.cost_per_task.toFixed(2) + ' a task'; },
        zone: 'left:0;top:0;width:' + pc(3) + '%;height:40%', zoneLabel: 'Efficient',
        ticks: [[pc(0.03), '$0.03'], [pc(0.1), '$0.10'], [pc(0.3), '$0.30'], [pc(1), '$1'], [pc(3), '$3'], [pc(10), '$10'], [pc(30), '$30']], line: frontier(C, 'cost_per_task', pc) }));
    }
    var T = has('minutes_per_task');
    if (T.length) {
      var pt = function (m) { return (Math.log(m / 3) / Math.log(40 / 3)) * 100; };
      out.push(miniScatter(v, { title: 'Pass rate against time', note: 'Median minutes per task (log scale). Dashed: no faster run scores higher.', rows: T,
        x: function (r) { return pt(r.minutes_per_task); }, tip: function (r) { return r.minutes_per_task.toFixed(1) + ' min a task'; },
        ticks: [[pt(3), '3 min'], [pt(5), '5'], [pt(10), '10'], [pt(20), '20'], [pt(40), '40']], line: frontier(T, 'minutes_per_task', pt) }));
    }
    var D = has('release_date');
    if (D.length > 1) {
      var ms = function (d) { var p = d.split('-'); return Date.UTC(Number(p[0]), Number(p[1]) - 1, Number(p[2] || 15)); };
      var lo = Math.min.apply(null, D.map(function (r) { return ms(r.release_date); })), hi = Math.max.apply(null, D.map(function (r) { return ms(r.release_date); }));
      var first = new Date(lo), start = Date.UTC(first.getUTCFullYear(), first.getUTCMonth(), 1);
      var last = new Date(hi), end = Date.UTC(last.getUTCFullYear(), last.getUTCMonth() + 1, 1);
      var pd = function (t) { return (t - start) / (end - start) * 100; };
      var ticks = [], months = Math.round((end - start) / (30.44 * 864e5)), step = Math.max(1, Math.ceil(months / 5));
      for (var m = 0; m <= months; m += step) { var dt = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + m, 1)); ticks.push([pd(dt.getTime()), MONTHS[dt.getUTCMonth()] + (m === 0 || dt.getUTCMonth() === 0 ? ' ' + dt.getUTCFullYear() : '')]); }
      out.push(miniScatter(v, { title: 'Pass rate by release date', note: 'When each model was released. Dashed: the best score to date.', rows: D,
        x: function (r) { return pd(ms(r.release_date)); }, tip: function (r) { return 'released ' + day(r.release_date); }, ticks: ticks,
        line: function (py) {
          var best = -1, pts = [];
          D.slice().sort(function (a, b) { return ms(a.release_date) - ms(b.release_date); }).forEach(function (r) {
            if (r.score > best) { if (best >= 0) pts.push(pd(ms(r.release_date)).toFixed(2) + ',' + py(best).toFixed(2)); best = r.score; pts.push(pd(ms(r.release_date)).toFixed(2) + ',' + py(best).toFixed(2)); }
          });
          pts.push('100,' + py(best).toFixed(2));
          return pts.join(' ');
        } }));
    }
    var K = has('output_tokens_per_task');
    if (K.length) {
      var pk = function (n) { return (Math.log(n / 15000) / Math.log(250000 / 15000)) * 100; };
      out.push(miniScatter(v, { title: 'Pass rate against output tokens', note: 'Mean output tokens per task (log scale). Dashed: no run that writes less scores higher.', rows: K,
        x: function (r) { return pk(r.output_tokens_per_task); }, tip: function (r) { return Math.round(r.output_tokens_per_task / 1000) + 'k output tokens a task'; },
        ticks: [[pk(15000), '15k'], [pk(30000), '30k'], [pk(60000), '60k'], [pk(120000), '120k'], [pk(250000), '250k']], line: frontier(K, 'output_tokens_per_task', pk) }));
    }
    var N = has('calls_per_task');
    if (N.length) out.push(miniBars(v, { title: 'Turns and errors per task', note: 'Mean model turns per task; each turn is one tool call. Dark: commands that ended in an error message.', rows: N,
      val: function (r) { return r.calls_per_task; }, over: function (r) { return r.failed_commands_per_task || 0; },
      fmt: function (r) { return Math.round(r.calls_per_task) + ' · ' + Number(r.failed_commands_per_task || 0).toFixed(1); } }));
    var O = has('outcomes');
    if (O.length) {
      var seg = [['passed', 'Passed', '#166749'], ['failed_regression_only', 'Failed on regression only', '#b56537'],
        ['failed_modification_90_plus', 'Failed, modification 90%+', '#7fb295'], ['failed_modification_50_to_90', 'Failed, modification 50 to 90%', '#cfe3d4'],
        ['failed_modification_below_50', 'Failed, modification under 50%', '#e8ece9']];
      out.push('<div class="mini"><h3>How close the failures are</h3><p>All 247 tasks per model. Modification: the share of cells the task asked to change that are right. Regression: the share of other graded cells left unchanged.</p>' +
        '<div class="key">' + seg.map(function (g) { return '<span><span class="dot" style="background:' + g[2] + '"></span>' + g[1] + '</span>'; }).join('') + '</div><div class="mini-bars">' +
        O.slice().sort(function (a, b) { return b.outcomes.passed - a.outcomes.passed; }).map(function (r) {
          var tot = seg.reduce(function (n, g) { return n + r.outcomes[g[0]]; }, 0);
          return '<div class="cat-row"><span class="n">' + esc(r.model) + '</span><div class="t stack">' + seg.map(function (g) {
            return '<i title="' + esc(g[1] + ': ' + r.outcomes[g[0]] + ' tasks') + '" style="width:' + (r.outcomes[g[0]] / tot * 100) + '%;background:' + g[2] + '"></i>';
          }).join('') + '</div><span class="v num">' + (r.modification != null ? Number(r.modification).toFixed(1) + '%' : '') + '</span></div>';
        }).join('') + '</div><p class="foot">Right: mean modification over the 247 tasks, as in the ranking.</p></div>');
    }
    if (!out.length) return '';
    return '<section class="section"><h2>Cost, speed and progress</h2><div class="mini-grid">' + out.join('') + '</div></section>';
  }
  // One group of bars per model, in leaderboard order, one bar per category: a model's strengths and
  // weaknesses sit side by side (a low Debugging bar next to two high ones, for example).
  var CAT_COLORS = ['#b56537', '#166749', '#6C96BA', '#9C8AAE'];
  var CAT_COLOR = { 'Debugging': '#b56537', 'Financial model': '#166749', 'Template': '#6C96BA' };
  function catsHtml(v) {
    var cfg = v.cfg, rows = v.sorted, H = 150;
    var label = function (c) { return (cfg.catLabels || {})[c] || c; };
    return '<section class="section"><h2>By category</h2><p class="lede">One chart per category, models in leaderboard order. The top three in each category are in full colour.</p>' +
      cfg.cats.map(function (c, k) {
        var vals = rows.map(function (r) { return r.cats[k]; }).sort(function (a, b) { return b - a; });
        var cut = vals[Math.min(2, vals.length - 1)], scale = Math.max(10, Math.ceil(vals[0] / 10) * 10), col = CAT_COLOR[c] || CAT_COLORS[k % CAT_COLORS.length];
        return '<div class="cat-card"><div class="cat-head"><h3><i style="background:' + col + '"></i>' + esc(label(c)) + '</h3></div>' +
          '<div class="scroll-x"><div class="bars short" role="img" aria-label="' + esc(label(c)) + ' score for every entry, in leaderboard order" style="min-width:' + (rows.length * 58) + 'px">' +
          rows.map(function (r) {
            var on = r.cats[k] >= cut;
            return '<div class="bar' + (on ? ' is-top' : '') + '"><div class="bar-col"><span class="v num">' + Math.round(r.cats[k]) + '</span><i title="' + esc(r.model + ' · ' + label(c) + ': ' + r.cats[k].toFixed(1)) + '" style="height:' + Math.round((r.cats[k] / scale) * H) + 'px;background:' + col + '"></i></div>' +
              '<div class="bar-label">' + dot(v.lab(r), 'sm') + esc(r.model) + '</div></div>';
          }).join('') + '</div></div></div>';
      }).join('') + '</section>';
  }
  function rankHtml(v) {
    var cfg = v.cfg, top = v.val(v.sorted[0]);
    return '<section class="section"><h2>Full ranking</h2>' +
      (cfg.id === 'v2-verified' ? '<p class="lede">Modification: the share of cells the task asked to change that are right. Regression: the share of other graded cells left unchanged. Both are means over the 247 tasks.</p>' : '') + '<div class="rank-list">' +
      v.sorted.map(function (r, i) {
        var meta = [r.organization];
        if (r.scaffold && r.scaffold !== r.model && cfg.id !== 'v2-verified') meta.push(cfg.id === 'v2' ? r.scaffold + ' scaffold' : r.scaffold);
        var gap = top - v.val(r);
        var name = r.url ? '<a href="' + esc(r.url) + '">' + esc(r.model) + '</a>' : '<b>' + esc(r.model) + '</b>';
        var detail = r.modification != null ? '<div class="detail num">Modification ' + Number(r.modification).toFixed(1) + '% · Regression ' + Number(r.regression).toFixed(1) + '%</div>' : '';
        return '<div class="rank-row' + (i === 0 ? ' is-top' : '') + '"><span class="n num">' + (i + 1) + '</span>' + dot(v.lab(r)) +
          '<div class="who"><div class="head">' + name + '<span class="meta">' + esc(meta.join(' · ')) + '</span>' + (r.effort ? '<span class="effort">' + esc(r.effort) + '</span>' : '') + '</div>' + detail + '</div>' +
          (r.verified ? '' : '<span class="tag">Unverified</span>') +
          '<div class="t"><i style="width:' + v.val(r) + '%;background:' + v.grad(r) + '"></i></div>' +
          '<span class="s num">' + v.fmt(v.val(r)) + '</span><span class="g num">' + (gap === 0 ? '' : '−' + v.fmt(gap)) + '</span></div>';
      }).join('') + '</div></section>';
  }
  // One line of the before-and-after chart: original (ring), Verified at 50 calls (solid), Verified with no limit (shaded).
  function gainLine(nameHtml, o, a, f) {
    var ext = f - a > 0.05, lo = Math.min(o, a), hi = Math.max(o, a), d = a - o;
    return '<div class="gain-name">' + nameHtml + '</div><div class="gain-plot">' +
      '<div class="g" style="left:25%"></div><div class="g" style="left:50%"></div><div class="g" style="left:75%"></div>' +
      '<div class="seg' + (d < 0 ? ' down' : '') + '" style="left:' + lo + '%;width:' + (hi - lo) + '%"></div>' +
      (ext ? '<div class="seg ext" style="left:' + a + '%;width:' + (f - a) + '%"></div><span class="d full" style="left:' + f + '%"></span><span class="l end num" style="left:' + f + '%">' + Math.round(f) + '</span>' : '') +
      '<span class="d orig" style="left:' + o + '%"></span><span class="d at50" style="left:' + a + '%"></span>' +
      '<span class="l before num" style="left:' + o + '%;' + (d < 0 ? 'transform:translate(10px,-50%)' : '') + '">' + Math.round(o) + '</span>' +
      '<span class="l after num" style="left:' + a + '%;' + (d < 0 ? 'transform:translate(calc(-100% - 10px),-50%)' : ext ? 'top:4px;transform:translateX(-50%)' : 'transform:translate(10px,-50%)') + '">' + Math.round(a) + '</span>' +
      '</div><span class="gain-val num">' + (d < 0 ? '−' : '+') + Math.round(Math.abs(d)) + '</span>';
  }
  function gainsHtml(v) {
    var all = v.all.filter(function (r) { return r.original_score != null && r.score_at_50_calls != null; });
    if (!all.length) return '';
    var cats = v.cfg.cats.filter(function (c) { return (all[0].before_after_by_category || {})[c]; });
    var view = cats.indexOf(state.gainView) >= 0 ? state.gainView : 'Overall';
    var get = function (r) {
      var c = view === 'Overall' ? null : (r.before_after_by_category || {})[view];
      return c ? { o: c.original_score, a: c.score_at_50_calls, f: c.score } : { o: r.original_score, a: r.score_at_50_calls, f: r.score };
    };
    var G = all.slice().sort(function (a, b) { return (get(b).a - get(a).a) || (get(b).f - get(a).f); });
    var g50 = G.map(function (r) { return get(r).a - get(r).o; });
    var gFull = G.map(function (r) { return get(r).f - get(r).o; });
    var lo = Math.round(Math.min.apply(null, g50)), hi = Math.round(Math.max.apply(null, g50));
    var range = lo < 0 ? 'between ' + lo.toString().replace('-', '−') + ' and +' + hi : 'by ' + lo + ' to ' + hi;
    var tabs = cats.length ? '<div class="seg-tabs" role="group" aria-label="Show">' + ['Overall'].concat(cats).map(function (c) {
      return '<button type="button" data-gain="' + esc(c) + '" aria-pressed="' + (c === view) + '">' + esc(c) + '</button>';
    }).join('') + '</div>' : '';
    return '<section class="section" id="verified"><h2>The same tasks, before and after verification</h2>' +
      '<p class="lede">Pass rate on the same 247 tasks. The original leaderboard allowed 50 model calls; the solid dot is Verified at that limit, the shaded dot the same run with no limit. The model was never told of a limit.</p>' +
      '<div class="gain-top">' + tabs + '<div class="key"><span><span class="ring"></span>Original release</span><span><span class="dot at50"></span>Verified, 50 calls</span><span><span class="dot full"></span>Verified, no call limit</span></div></div>' +
      '<div class="scroll-x gain-card"><div style="min-width:640px">' +
      '<div class="gain-head"><span class="gain-name">Model' + (view === 'Overall' ? '' : ' · ' + esc(view)) + '</span><div class="gain-axis num"><span style="left:0">0%</span><span style="left:25%">25%</span><span style="left:50%">50%</span><span style="left:75%">75%</span></div><span class="gain-val" style="font-weight:400;color:inherit">Gain at 50 calls</span></div>' +
      G.map(function (r) {
        var x = get(r), bc = r.before_after_by_category;
        var total = gainLine('<b>' + esc(r.model) + '</b><span>' + esc(r.scaffold) + '</span>', x.o, x.a, x.f);
        if (!bc || view !== 'Overall') return '<div class="gain-row">' + total + '</div>';
        return '<details class="gain"><summary class="gain-row">' + total + '</summary><div class="gain-sub">' +
          cats.map(function (c) {
            return '<div class="gain-row">' + gainLine('<span class="gain-cat">' + esc(c) + '</span>', bc[c].original_score, bc[c].score_at_50_calls, bc[c].score) + '</div>';
          }).join('') + '</div></details>';
      }).join('') + '</div></div>' +
      '<p class="takeaway">' + (view === 'Overall' ? 'At' : esc(view) + ': at') + ' the same 50-call limit the scores move ' + range + ' points; with no call limit, by up to ' + Math.round(Math.max.apply(null, gFull)) + '.' +
      (view === 'Overall' ? ' Select a model to see it by category.' : '') + '</p></section>';
  }
  function footHtml(cfg) {
    var mail = cfg.id === 'v2-verified' ? 'spreadsheetbench@aptura.ai' : 'spreadsheetbench@gmail.com';
    return '<footer class="board-foot" id="submit"><div><h3>Method</h3><p>' + esc(cfg.method) + '</p></div>' +
      '<div><h3>Submit results</h3><p>Email <a href="mailto:' + mail + '">' + mail + '</a> with the inference log, the output files and the results JSON from the unmodified evaluation code. Reviewed weekly.</p></div>' +
      '<div><h3>Verified and unverified</h3><p>Verified results are evaluated by the benchmark team through each organization\'s API. Unverified results come from third parties, such as <a href="https://openai.com/index/introducing-chatgpt-agent/">OpenAI</a> and <a href="https://www.microsoft.com/en-us/microsoft-365/blog/2025/09/29/vibe-working-introducing-agent-mode-and-office-agent-in-microsoft-365-copilot/">Microsoft</a>.</p></div></footer>';
  }
  function body(v) {
    if (!v.sorted.length) return '<p class="empty">No entries match these filters. Clear the search or pick "All".</p>';
    var isV2v = v.cfg.id === 'v2-verified';
    return chartHtml(v) + (v.cfg.cats.length ? catsHtml(v) : '') + glanceHtml(v) + rankHtml(v) + (isV2v ? gainsHtml(v) : '');
  }
  function render(keepFocus) {
    var cfg = state.board;
    load(cfg).then(function (all) {
      if (cfg !== state.board) return;
      var v = view(cfg, all);
      if (keepFocus) {
        // typing in the search box: leave the input alone and redraw what is below it
        document.getElementById('board-body').innerHTML = body(v);
        document.getElementById('board-count').textContent = countOf(v);
        layoutLabels();
        return;
      }
      root.innerHTML = tabsHtml(cfg) + filtersHtml(v) + '<div id="board-body">' + body(v) + '</div>' + footHtml(cfg);
      layoutLabels();
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(layoutLabels);
      document.title = 'SpreadsheetBench Leaderboard · ' + cfg.label;
    }).catch(function () {
      root.innerHTML = tabsHtml(cfg) + '<p class="empty">The scores could not be loaded. If you opened this file directly, start a local server (python -m http.server) and open it from there.</p>';
    });
  }
  function hero(cfg) {
    var h1 = document.getElementById('board-title');
    if (h1) h1.innerHTML = cfg.title;
    if (byline) byline.innerHTML = esc(cfg.authors).replace(/Aptura[. ]AI/, function (m) { return '<a href="https://aptura.ai/">' + m + '</a>'; });
    var ICON = { 'Release report': 'doc', 'Overview': 'doc', 'Paper': 'paper', 'GitHub': 'github', 'Dataset': 'hf', 'Submit results': 'mail' };
    if (heroLinks) heroLinks.innerHTML = cfg.links.concat([['Submit results', '#submit']]).map(function (l, i) {
      return '<a' + (i === 0 ? ' class="primary"' : '') + ' href="' + l[1] + '"><img src="static/images/icon-' + ICON[l[0]] + '.svg" alt="" width="17" height="17">' + esc(l[0]) + '</a>';
    }).join('');
  }
  function go(id, push) {
    state.board = BOARDS.filter(function (b) { return b.id === id; })[0] || BOARDS[0];
    hero(state.board);
    state.sel = {}; state.metric = -1; state.q = ''; state.open = null;
    if (push) history.pushState({ board: state.board.id }, '', state.board.id === BOARDS[0].id ? location.pathname : '?board=' + state.board.id);
    render();
  }

  root.addEventListener('click', function (e) {
    var tab = e.target.closest('[data-board]');
    if (tab) { e.preventDefault(); go(tab.getAttribute('data-board'), true); return; }
    var gv = e.target.closest('[data-gain]');
    if (gv) { state.gainView = gv.getAttribute('data-gain'); render(); return; }
    var menu = e.target.closest('[data-menu]');
    if (menu) { var id = menu.getAttribute('data-menu'); state.open = state.open === id ? null : id; render(); return; }
    var pick = e.target.closest('[data-pick]');
    if (pick) {
      var p = pick.getAttribute('data-pick');
      if (p.indexOf('metric:') === 0) state.metric = Number(p.slice(7));
      else { var parts = p.split(':'); state.sel[parts[1]] = parts.slice(2).join(':'); }
      state.open = null; render();
    }
  });
  root.addEventListener('input', function (e) {
    if (e.target.id === 'board-q') { state.q = e.target.value; render(true); }
  });
  document.addEventListener('click', function (e) {
    if (state.open && !e.target.closest('.menu')) { state.open = null; render(); }
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && state.open) { state.open = null; render(); }
  });
  window.addEventListener('popstate', function () { go(boardFromUrl().id, false); });
  var resizeTimer = null;
  window.addEventListener('resize', function () { clearTimeout(resizeTimer); resizeTimer = setTimeout(layoutLabels, 120); });

  go(boardFromUrl().id, false);
})();
