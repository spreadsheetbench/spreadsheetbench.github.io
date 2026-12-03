// The configuration line already carries the effort value.
export function verifiedModelName(entry) {
  const suffix = ' (' + entry.effort + ')';
  return entry.effort && entry.model.endsWith(suffix)
    ? entry.model.slice(0, -suffix.length)
    : entry.model;
}

function compareRuns(a, b) {
  return b.score - a.score ||
    b.entry.score - a.entry.score ||
    Number(!a.entry.date) - Number(!b.entry.date) ||
    (a.entry.date || '').localeCompare(b.entry.date || '') ||
    a.entry.model.localeCompare(b.entry.model) ||
    (a.entry.scaffold || '').localeCompare(b.entry.scaffold || '') ||
    (a.entry.effort || '').localeCompare(b.entry.effort || '');
}

export function rankVerifiedModels(entries, metric = '') {
  const byModel = new Map();
  for (const entry of entries) {
    const score = metric ? entry.subscores?.[metric] : entry.score;
    if (!Number.isFinite(score)) continue;
    const model = verifiedModelName(entry);
    const runs = byModel.get(model);
    if (runs) runs.push({ entry, score });
    else byModel.set(model, [{ entry, score }]);
  }
  const groups = Array.from(byModel, ([model, runs]) => {
    runs.sort(compareRuns);
    return { model, best: runs[0], extra: runs.slice(1) };
  }).sort((a, b) => compareRuns(a.best, b.best));
  groups.forEach((group, index) => { group.rank = index + 1; });
  return groups;
}
