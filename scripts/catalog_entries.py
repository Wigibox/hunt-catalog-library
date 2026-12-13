"""Read the generated catalog markup. Run after a rebuild to stamp missing IDs."""
from hashlib import sha256
from html import unescape
from pathlib import Path
import re

SITE = Path(__file__).resolve().parents[1] / "site"
# Match the generated prefix only. Never reserialize the links or the article body.
ENTRY = re.compile(
    r'<article(?: data-entry-id="([\w-]+)")?>'
    r'<a class="entry" href="([^"]+)"[^>]*>.*?<h3>(.*?)</h3>', re.S
)


def identity(catalog, url, title):
    # Use a post or work ID where one identifies a single work. In particular,
    # Pawchive posts can be bundles, so always include their individual titles.
    post = re.fullmatch(r'https://cum\.st/creators/([^/]+/\d+/post/\d+)', url)
    work = re.search(r'/product_id/(RJ\d+)\.html$', url)
    source = post[1] if post else work[1] if work else f"{url}\n{title}"
    return sha256(f"{catalog}\n{source}".encode()).hexdigest()[:32]


def read_catalog(path, stamp=False):
    html = path.read_text(encoding="utf-8")
    catalog = path.stem
    entries = {}

    def read(match):
        existing, href, heading = match.groups()
        url = unescape(href)
        title = " ".join(unescape(heading).split())
        key = existing or identity(catalog, url, title)
        if key in entries:
            raise ValueError(f"{catalog}: duplicate ID {key}. Assign distinct IDs before publishing.")
        if not existing and not stamp:
            raise ValueError(f"{catalog}: missing ID. Run scripts/catalog_entries.py first.")
        entries[key] = {"catalog": catalog, "entryId": key, "url": url, "title": title}
        return match[0] if existing else match[0].replace("<article>", f'<article data-entry-id="{key}">', 1)

    updated = ENTRY.sub(read, html)
    if not entries or len(entries) != html.count("<article"):
        raise ValueError(f"Check generated article markup in {path}")
    if stamp and updated != html:
        path.write_text(updated, encoding="utf-8")
    return entries


if __name__ == "__main__":
    for page in sorted(SITE.glob("*.html")):
        if page.stem != "index":
            print(page.stem, len(read_catalog(page, stamp=True)))
