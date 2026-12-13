"""Offline regression tests. No network requests or writes to the shared lists."""
import runpy
import unittest
from collections import Counter
from pathlib import Path

from catalog_entries import SITE, read_catalog

merge = runpy.run_path(str(Path(__file__).with_name("sync-marks.py")))["merge"]


class MarkTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.catalogs = {p.stem: read_catalog(p) for p in SITE.glob("*.html") if p.stem != "index"}
        entries = cls.catalogs["dudetlewd"].values()
        counts = Counter(e["url"] for e in entries)
        url, _ = counts.most_common(1)[0]
        cls.shared = [e for e in entries if e["url"] == url]
        cls.single = next(e for e in entries if counts[e["url"]] == 1)

    def test_shared_link_after_reordering(self):
        self.assertGreater(len(self.shared), 1)
        chosen = self.shared[1]
        star = dict(catalog="dudetlewd", entryId=chosen["entryId"], action="favorite",
                    at=10, changeId="one")
        reordered = dict(reversed(list(self.catalogs["dudetlewd"].items())))
        current, held = merge({"dudetlewd": reordered}, [star, star])
        self.assertEqual(current, [{**chosen, **star}])
        self.assertEqual(held, [])

    def test_legacy_and_unknown_ids(self):
        ambiguous = dict(catalog="dudetlewd", url=self.shared[0]["url"], action="hide")
        unique = dict(ambiguous, url=self.single["url"])
        unknown = dict(unique, entryId="unknown")
        current, held = merge(self.catalogs, [ambiguous, unique, unknown])
        self.assertEqual([e["entryId"] for e in current], [self.single["entryId"]])
        self.assertEqual(held, [ambiguous, unknown])

    def test_undo_and_stale_replay(self):
        favorite = dict(self.single, action="favorite", at=1, changeId="one")
        hide = dict(self.single, action="hide", at=2, changeId="two")
        undo = dict(self.single, action="unfavorite", at=3, changeId="three", undoOf="one")
        cleared, _ = merge(self.catalogs, [undo, favorite])
        self.assertEqual(cleared[0]["action"], "unfavorite")
        replay, _ = merge(self.catalogs, [*cleared, favorite])
        self.assertEqual(replay, cleared)
        stale, _ = merge(self.catalogs, [favorite, undo, hide])
        self.assertEqual(stale, [hide])
        self.assertEqual(merge(self.catalogs, [undo])[0], [])


if __name__ == "__main__":
    unittest.main()
