const jsonCache = new Map();

export function readLeaderboardData(file) {
  let pending = jsonCache.get(file);
  if (!pending) {
    pending = fetch('/data/' + file, { cache: 'no-cache' }).then(response => {
      if (!response.ok) throw new Error('Could not read ' + file + ' (' + response.status + ')');
      return response.json();
    }).catch(error => {
      jsonCache.delete(file);
      throw error;
    });
    jsonCache.set(file, pending);
  }
  return pending;
}

export async function loadEditionData(edition) {
  const [baseline, additions] = await Promise.all([
    readLeaderboardData(edition.file),
    edition.additionalFile ? readLeaderboardData(edition.additionalFile) : []
  ]);
  return { baseline, entries: baseline.concat(additions) };
}
