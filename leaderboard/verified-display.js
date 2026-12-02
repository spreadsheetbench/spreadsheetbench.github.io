// The configuration line already carries the effort value.
export function verifiedModelName(entry) {
  const suffix = ' (' + entry.effort + ')';
  return entry.effort && entry.model.endsWith(suffix)
    ? entry.model.slice(0, -suffix.length)
    : entry.model;
}
