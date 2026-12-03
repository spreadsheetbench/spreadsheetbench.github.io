# SpreadsheetBench Website

This static site is hosted on GitHub Pages. Each main page has its own directory and URL, so sharing a link, refreshing the page, or opening it in a new tab takes you to the same page.

## Local Preview

From the repository root, run the following command and open the [local homepage](http://127.0.0.1:8600/).

```sh
python -m http.server 8600 --bind 127.0.0.1
```

The pages load JSON files and JavaScript modules from the same origin over HTTP. The local server uses the same paths as GitHub Pages. No frontend dependencies are required.

## Directory Structure

| Path                                     | Contents                                                                      |
| ---------------------------------------- | ----------------------------------------------------------------------------- |
| `index.html`, `static/home/`         | Homepage, workbook illustration, and V2 Verified leaderboard summary          |
| `leaderboard/`                         | Leaderboard page with search, filtering, and sorting                          |
| `data/`                                | Leaderboard catalog and JSON results for each leaderboard                     |
| `v1/`, `v2/`                         | Research pages for SpreadsheetBench V1 and V2, respectively                   |
| `blog/`                                | Blog index, individual post directories, and blog styles                      |
| `static/site/`                         | Shared header, footer, favicon, color palette, and fonts                      |
| `static/research/`, `static/images/` | Styles, interactive features, and illustrations shared by both research pages |
| `static/model-icons/`                  | Base model icons in SVG format, matching rules, sources, and licenses         |
| `scripts/`                             | Scripts for validating leaderboard data and syncing shared navigation         |
