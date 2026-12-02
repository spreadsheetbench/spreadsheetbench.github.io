"""Copy the shared navigation and footer into the static route pages."""
from pathlib import Path
import re

ROOT = Path(__file__).resolve().parents[1]
SHELL = ROOT / "static" / "site"


def insert_partial(page, name, markup):
    pattern = rf"(<!-- site-{name} -->).*?(<!-- /site-{name} -->)"
    result, count = re.subn(pattern, lambda m: f"{m[1]}\n{markup}\n{m[2]}", page, flags=re.S)
    if count != 1:
        raise ValueError(f"Expected one site-{name} placeholder pair, found {count}")
    return result


def sync(path, header, footer):
    route = path.relative_to(ROOT).parts[0]
    section = "/" if route == "index.html" else f"/{route}/"
    navigation = header.replace(f'<a href="{section}">', f'<a href="{section}" aria-current="page">', 1)
    if len(path.relative_to(ROOT).parts) > 2:
        navigation = navigation.replace('aria-current="page"', 'aria-current="location"')
    original = path.read_text()
    target = re.search(r'<main\b[^>]*\bid="([^"]+)"', original)
    if target:
        navigation = f'<a class="spb-skip" href="#{target[1]}">Skip to content</a>\n' + navigation
    updated = insert_partial(original, "header", navigation)
    updated = insert_partial(updated, "footer", footer)
    if updated != original:
        path.write_text(updated)


if __name__ == "__main__":
    header = (SHELL / "header.html").read_text().strip()
    footer = (SHELL / "footer.html").read_text().strip()
    for path in sorted(ROOT.rglob("index.html")):
        if not any(part.startswith(".") for part in path.relative_to(ROOT).parts):
            sync(path, header, footer)
