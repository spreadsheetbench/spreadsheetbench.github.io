"""Check the dataset catalog and leaderboard rows using the Python standard library."""
import json
import math
import re
import sys
from datetime import date
from pathlib import Path
from urllib.parse import urlsplit

DATA = Path(__file__).resolve().parents[1] / "data"


def require(condition, message):
    if not condition:
        raise ValueError(message)


def nonblank(value):
    return isinstance(value, str) and bool(value.strip())


def check_score(value, name):
    require(type(value) in (int, float) and math.isfinite(value) and 0 <= value <= 100,
            f"{name} must be a number between 0 and 100")


def check_passed(count, total, score, name):
    require(type(count) is int and 0 <= count <= total, f"{name} must be an integer from 0 to {total}")
    require(math.isclose(100 * count / total, score, abs_tol=0.005, rel_tol=0),
            f"{name} ({count}/{total}) does not match {score}% to two decimal places")


def check_edition(edition):
    for name in ("id", "label", "file", "description", "reference", "referenceLabel"):
        require(nonblank(edition.get(name)), f"Missing or empty {name}")
    require(re.fullmatch(r"[a-z0-9]+(?:-[a-z0-9]+)*", edition["id"]), "Invalid edition ID")
    filenames = [edition["file"]]
    if "additionalFile" in edition:
        filenames.append(edition["additionalFile"])
    # Google Sheets runs of the same tasks: a separate board, so a configuration may also have an Excel record.
    for filename in filenames + [edition[name] for name in ("sheetsFile",) if name in edition]:
        require(nonblank(filename) and re.fullmatch(r"leaderboard-[a-z0-9-]+\.json", filename),
                "Invalid data filename")
    require(type(edition.get("tasks")) is int and edition["tasks"] > 0, "tasks must be a positive integer")
    require("defaultVerified" not in edition or type(edition["defaultVerified"]) is bool,
            "defaultVerified must be a boolean")
    reference = urlsplit(edition["reference"])
    require(edition["reference"].startswith("/") and not reference.netloc
            and not edition["reference"].startswith("//"), "reference must be a site path")
    categories = edition.get("categories")
    require(isinstance(categories, dict) and all(nonblank(key) and nonblank(label)
            for key, label in categories.items()), "categories must map data keys to display labels")
    if "categoryTasks" in edition:
        counts = edition["categoryTasks"]
        require(isinstance(counts, dict) and counts.keys() == categories.keys(),
                "categoryTasks must use the same keys as categories")
        require(all(type(n) is int and n > 0 for n in counts.values())
                and sum(counts.values()) == edition["tasks"], "Category task counts must sum to tasks")
    if "method" in edition:
        require(nonblank(edition["method"]), "method must be nonempty text")
    if "chartNotes" in edition:
        require(isinstance(edition["chartNotes"], dict) and all(nonblank(value)
                for value in edition["chartNotes"].values()), "chartNotes must map names to text")
    return filenames


def check_entry(entry, edition):
    categories = edition["categories"]
    require(isinstance(entry, dict), "Expected a JSON object")
    require(nonblank(entry.get("model")), "Missing model")
    check_score(entry.get("score"), "score")
    for name in ("organization", "scaffold", "effort"):
        require(name not in entry or nonblank(entry[name]), f"{name} must be nonempty text")
    require("addon" not in entry or type(entry["addon"]) is bool, "addon must be true or false")
    if "verified" in entry:
        require(type(entry["verified"]) is bool, "verified must be true or false")
    if "date" in entry:
        value = entry["date"]
        require(isinstance(value, str) and re.fullmatch(r"\d{4}-\d{2}(?:-\d{2})?", value),
                "date must be YYYY-MM or YYYY-MM-DD")
        date.fromisoformat(value if len(value) == 10 else value + "-01")
    if "url" in entry:
        url = entry["url"]
        require(isinstance(url, str), "url must be a string")
        if url:
            parsed = urlsplit(url)
            require(parsed.scheme in ("http", "https") and parsed.hostname, "url must use HTTP(S)")
    subscores = entry.get("subscores", {})
    require(isinstance(subscores, dict) and subscores.keys() == categories.keys(),
            f"Expected category scores for {', '.join(categories) or 'no categories'}")
    for key, score in subscores.items():
        check_score(score, key)
    if "passed" in entry:
        check_passed(entry["passed"], edition["tasks"], entry["score"], "passed")
    if "passed_by_category" in entry:
        counts = entry["passed_by_category"]
        totals = edition.get("categoryTasks")
        require(isinstance(counts, dict) and totals and counts.keys() == totals.keys(),
                "passed_by_category needs counts for every category in categoryTasks")
        for key, total in totals.items():
            check_passed(counts[key], total, subscores[key], f"passed_by_category.{key}")
        check_passed(sum(counts.values()), edition["tasks"], entry["score"], "Sum of category passes")
        if "passed" in entry:
            require(sum(counts.values()) == entry["passed"], "Category passes must sum to passed")
    if "outcomes" in entry:
        outcomes = entry["outcomes"]
        require(isinstance(outcomes, dict), "outcomes must be an object")
        if "passed" in outcomes:
            check_passed(outcomes["passed"], edition["tasks"], entry["score"], "outcomes.passed")
    for name in ("modification", "regression", "original_score", "score_at_50_calls"):
        if entry.get(name) is not None:
            check_score(entry[name], name)
    cost = entry.get("cost_per_task")
    if cost is not None:
        require(type(cost) in (int, float) and math.isfinite(cost) and cost > 0,
                "cost_per_task must be positive for the log-scale cost chart")
    comparisons = entry.get("before_after_by_category")
    if comparisons is not None:
        require(isinstance(comparisons, dict) and comparisons.keys() == categories.keys(),
                "before_after_by_category must use the same categories as subscores")
        for category, values in comparisons.items():
            require(isinstance(values, dict), f"{category}: expected comparison values")
            for name in ("original_score", "score_at_50_calls", "score"):
                check_score(values.get(name), f"{category}.{name}")


def read_json(path):
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except (OSError, ValueError) as error:
        raise ValueError(f"{path.name}: {error}") from error


def check_records(filename, edition, seen, sources):
    entries = read_json(DATA / filename)
    require(isinstance(entries, list), f"{filename}: expected an array")
    for number, entry in enumerate(entries, 1):
        try:
            check_entry(entry, edition)
            config = tuple(entry.get(key) for key in ("model", "scaffold", "effort"))
            identity = (*config, entry.get("organization"), entry.get("date"))
            require(identity not in seen, "Duplicate model configuration and date")
            require(sources.setdefault(config, filename) == filename,
                    "Model configuration already appears in another file for this edition")
            seen.add(identity)
        except ValueError as error:
            raise ValueError(f"{filename}, record {number}: {error}") from error
    return len(entries)


def main():
    catalog = read_json(DATA / "leaderboards.json")
    require(isinstance(catalog, list) and catalog, "Catalog must be a nonempty array")
    ids, files = set(), set()
    for number, edition in enumerate(catalog, 1):
        try:
            require(isinstance(edition, dict), "Expected a JSON object")
            filenames = check_edition(edition)
            require(edition["id"] not in ids, "Duplicate edition ID")
            ids.add(edition["id"])
            for filename in filenames:
                require(filename not in files, f"Duplicate data filename: {filename}")
                files.add(filename)
        except ValueError as error:
            raise ValueError(f"leaderboards.json, record {number}: {error}") from error
        seen, sources = set(), {}
        count = sum(check_records(filename, edition, seen, sources) for filename in filenames)
        print(f'{edition["label"]}: {count} results')
        if "sheetsFile" in edition:
            require(edition["sheetsFile"] not in files, f'Duplicate data filename: {edition["sheetsFile"]}')
            files.add(edition["sheetsFile"])
            count = check_records(edition["sheetsFile"], edition, set(), {})
            print(f'{edition["label"]} in Google Sheets: {count} results')


if __name__ == "__main__":
    try:
        main()
    except ValueError as error:
        sys.exit(str(error))
