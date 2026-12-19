"""Regression tests for the draft projection resolver. Run from the repo root."""
import sys
import unittest
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
from pull_draft_boards import projected_capital


class DraftProjectionTest(unittest.TestCase):
    def test_missing_from_two_round_mock_does_not_imply_pick_65(self):
        self.assertEqual(projected_capital(dict(official=5, consensus=7)), (5, "official"))
        self.assertEqual(projected_capital(dict(consensus=28)), (28, "consensus"))

    def test_stale_fillers_do_not_outvote_current_sources(self):
        for window in ("all_time", "1_month", "2_weeks", None):
            old = dict(mock_window=window, mock=4, mock_pct=8, consensus=290)
            self.assertEqual(projected_capital(old), (None, "outside"))
            self.assertEqual(projected_capital(dict(old, official=17)), (17, "official"))

    def test_current_mock_and_boundaries(self):
        self.assertEqual(projected_capital(dict(mock_window="1_week", mock=2, official=3, consensus=1)), (2, "weekly"))
        self.assertEqual(projected_capital(dict(official=-1, consensus=262)), (262, "consensus"))
        self.assertEqual(projected_capital(dict(consensus=263)), (None, "outside"))
        self.assertEqual(projected_capital({}), (None, "unlisted"))


if __name__ == "__main__":
    unittest.main()
