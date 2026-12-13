#!/usr/bin/env python3
"""Merge hide/favorite events from the shared notice topic into site JSON."""
import json
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SITE = ROOT / "site"
TOPIC = "hunt-catalog-hides-m17Jw9Ibzfmyz4GHvixVv7W"
URL = f"https://ntfy.sh/{TOPIC}/json?poll=1&since=all"


def load_items(path, fallback):
    if not path.exists():
        return []
    data = json.loads(path.read_text() or "{}")
    items = []
    for item in data.get("items") or []:
        row = dict(item)
        row.setdefault("action", fallback)
        row.setdefault("at", 0)
        items.append(row)
    return items


def fetch_events():
    with urllib.request.urlopen(URL, timeout=30) as res:
        body = res.read().decode("utf-8", "replace")
    events = []
    for line in body.splitlines():
        if not line.strip():
            continue
        try:
            msg = json.loads(line)
            ev = json.loads(msg.get("message") or "")
        except Exception:
            continue
        if isinstance(ev, dict) and ev.get("url") and ev.get("catalog") and ev.get("action"):
            events.append(ev)
    return events


def main():
    events = load_items(SITE / "hidden.json", "hide") + load_items(SITE / "favorites.json", "favorite")
    events += fetch_events()
    events.sort(key=lambda e: e.get("at") or 0)
    hidden = {}
    favorites = {}
    for ev in events:
        key = (ev["catalog"], ev["url"])
        action = ev.get("action")
        rec = {
            "catalog": ev["catalog"],
            "url": ev["url"],
            "title": ev.get("title") or "",
            "at": ev.get("at") or 0,
            "action": "hide" if action in ("hide", "restore") else "favorite",
        }
        if action == "hide":
            hidden[key] = rec
            favorites.pop(key, None)
        elif action == "restore":
            hidden.pop(key, None)
        elif action == "favorite":
            favorites[key] = rec
            hidden.pop(key, None)
        elif action == "unfavorite":
            favorites.pop(key, None)
    now = datetime.now(timezone.utc).isoformat()
    (SITE / "hidden.json").write_text(json.dumps({"updated": now, "items": list(hidden.values())}, ensure_ascii=False, indent=2) + "\n")
    (SITE / "favorites.json").write_text(json.dumps({"updated": now, "items": list(favorites.values())}, ensure_ascii=False, indent=2) + "\n")
    print(f"hidden {len(hidden)} favorites {len(favorites)}")


if __name__ == "__main__":
    main()
