#!/usr/bin/env python3
"""Resolve shared notices against the catalog and retain one decision per entry."""
import json
import urllib.request
from datetime import datetime, timezone

from catalog_entries import SITE, read_catalog

TOPIC = "hunt-catalog-hides-m17Jw9Ibzfmyz4GHvixVv7W"
URL = f"https://ntfy.sh/{TOPIC}/json?poll=1&since=all"
ACTIONS = {"hide", "restore", "favorite", "unfavorite"}


def load_items(path, fallback):
    data = json.loads(path.read_text() or "{}") if path.exists() else {}
    return [{"action": fallback, **item} for field in ("items", "cleared", "unresolved")
            for item in data.get(field, [])]


def fetch_events():
    with urllib.request.urlopen(URL, timeout=30) as res:
        body = res.read().decode("utf-8", "replace")
    for line in body.splitlines():
        try:
            yield json.loads(json.loads(line)["message"])
        except (KeyError, TypeError, ValueError):
            continue


def merge(catalogs, events):
    urls = {}
    for catalog, entries in catalogs.items():
        for entry in entries.values():
            key = (catalog, entry["url"])
            urls[key] = None if key in urls else entry["entryId"]

    current, unresolved = {}, {}
    valid = [ev for ev in events if isinstance(ev, dict)
             and isinstance(ev.get("at", 0), int) and 0 <= ev.get("at", 0) <= 2**53 - 1
             and all(isinstance(ev.get(k, ""), str) for k in
                     ("catalog", "entryId", "url", "action", "changeId", "undoOf"))
             and ev.get("action") in ACTIONS and ev.get("catalog")]
    for ev in sorted(valid, key=lambda e: (e.get("at", 0), e.get("changeId", ""))):
        catalog = ev["catalog"]
        entry_id = ev.get("entryId") or urls.get((catalog, ev.get("url")))
        entry = catalogs.get(catalog, {}).get(entry_id)
        if not entry:
            if ev.get("url") or ev.get("entryId"):
                unresolved[json.dumps(ev, sort_keys=True)] = ev
            continue
        key = (catalog, entry_id)
        previous = current.get(key)
        if ev.get("undoOf") and (not previous or previous.get("changeId") != ev["undoOf"]):
            continue
        # Use the actual catalog title and URL, never text supplied by the topic.
        current[key] = {**entry, "action": ev["action"], "at": ev.get("at", 0),
                        "changeId": ev.get("changeId", "")}
    return list(current.values()), list(unresolved.values())


def main():
    catalogs = {p.stem: read_catalog(p) for p in SITE.glob("*.html") if p.stem != "index"}
    files = [("hidden.json", "hide", "restore"), ("favorites.json", "favorite", "unfavorite")]
    events = [ev for name, action, _ in files for ev in load_items(SITE / name, action)]
    current, unresolved = merge(catalogs, [*events, *fetch_events()])
    now = datetime.now(timezone.utc).isoformat()
    for name, action, clear in files:
        data = {"updated": now, "items": [e for e in current if e["action"] == action],
                "cleared": [e for e in current if e["action"] == clear],
                "unresolved": [e for e in unresolved if e["action"] in (action, clear)]}
        (SITE / name).write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n")
        print(name, len(data["items"]), "unresolved", len(data["unresolved"]))


if __name__ == "__main__":
    main()
