"""Copy the shared navigation and footer into the static route pages."""
from pathlib import Path
import re

ROOT = Path(__file__).resolve().parents[1]
SHELL = ROOT / "static" / "site"


def insert_partial(page, name, markup):
    pattern = rf"(<!-- site-{name} -->).*?(<!-- /site-{name} -->)"
    newline = "\r\n" if "\r\n" in page else "\n"
    block = markup.replace("\n", newline)
    result, count = re.subn(pattern, lambda m: newline.join((m[1], block, m[2])), page, flags=re.S)
    if count != 1:
        raise ValueError(f"Expected one site-{name} placeholder pair, found {count}")
    return result


def sync(path, header, footer):
    route = path.relative_to(ROOT).parts[0]
    section = "/" if route == "index.html" else f"/{route}/"
    route_link = rf'(<a href="{re.escape(section)}(?:\?[^"]*)?")>'
    navigation = re.sub(route_link, r'\1 aria-current="page">', header, count=1)
    if len(path.relative_to(ROOT).parts) > 2:
        navigation = navigation.replace('aria-current="page"', 'aria-current="location"')
    original = path.read_bytes().decode("utf-8")
    target = re.search(r'<main\b[^>]*\bid="([^"]+)"', original)
    if target:
        navigation = f'<a class="spb-skip" href="#{target[1]}">Skip to content</a>\n' + navigation
    updated = insert_partial(original, "header", navigation)
    updated = insert_partial(updated, "footer", footer)
    if updated != original:
        path.write_bytes(updated.encode("utf-8"))


if __name__ == "__main__":
    header = (SHELL / "header.html").read_text(encoding="utf-8").strip()
    footer = (SHELL / "footer.html").read_text(encoding="utf-8").strip()
    for path in sorted(ROOT.rglob("index.html")):
        if not any(part.startswith(".") for part in path.relative_to(ROOT).parts):
            sync(path, header, footer)
