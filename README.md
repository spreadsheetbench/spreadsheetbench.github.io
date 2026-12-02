# SpreadsheetBench Homepage

Static site, no build step. Every page is a plain HTML file, so each one has its own link.

## Pages

| Path | What it is |
|---|---|
| `index.html` | Leaderboard. The board is picked with `?board=v2-verified` (default), `?board=v2`, `?board=v1-verified` or `?board=v1`. |
| `v2-verified/` | SpreadsheetBench 2 Verified release report. |
| `v2/` | SpreadsheetBench 2: overview, examples, results. |
| `v1/` | SpreadsheetBench: overview and examples. |

## Updating scores

Scores live in `data/`, one JSON file per board. Add or edit an entry there; the leaderboard reads the files when the page loads.

| File | Board |
|---|---|
| `data/leaderboard-v2-verified.json` | V2 Verified (247 tasks) |
| `data/leaderboard-v2-full.json` | V2 Full (321 tasks) |
| `data/leaderboard-v1-verified.json` | V1 Verified (400 tasks) |
| `data/leaderboard-v1-full.json` | V1 Full (912 tasks) |

Common fields: `model`, `organization`, `url`, `score`, `date`, and optionally `scaffold`, `verified`, `subscores`. The V2 Verified file also carries `effort`, `modification`, `regression`, `cost_per_task`, `minutes_per_task`, `output_tokens_per_task`, `calls_per_task`, `failed_commands_per_task`, `release_date`, `outcomes` (tasks passed; failed with modification at 100%, that is on regression only; and failed by modification band), `original_score` and `score_at_50_calls`, which feed the small charts and the before-and-after chart. `failed_commands_per_task` counts commands that exited non-zero and printed an error message (a traceback, a missing file, a timeout); a bare non-zero exit, such as a search with no match, is not counted. A lab's logo is looked up by `organization` in `static/js/logos.js`; without one the lab's initials are shown.

## Files

- `static/css/site.css`: one stylesheet for all pages.
- `static/js/site.js`: menu and in-page navigation, used by every page.
- `static/js/leaderboard.js`, `static/js/logos.js`: the leaderboard.
- `static/fonts/`: Inter and Newsreader (SIL Open Font License).
- `static/images/`: figures used on the V1 and V2 pages.

## Run

The leaderboard loads its data with `fetch`, so open the site through a local server:

```bash
python -m http.server 8000
```

```bash
http://localhost:8000/
```
