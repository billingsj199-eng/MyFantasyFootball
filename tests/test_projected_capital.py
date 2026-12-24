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

    def test_lone_official_mock_far_later_than_board_uses_board(self):
        # Arch Manning, 2026-12-21: one staff mock 181, big board 21, not in the weekly mock.
        self.assertEqual(projected_capital(dict(official=181, consensus=21)), (21, "consensus"))
        self.assertEqual(projected_capital(dict(official=43, consensus=21)), (21, "consensus"))
        # up to twice as late is normal disagreement: the mock stays
        self.assertEqual(projected_capital(dict(official=42, consensus=21)), (42, "official"))
        self.assertEqual(projected_capital(dict(official=84, consensus=49)), (84, "official"))

    def test_late_rule_leaves_every_other_case_alone(self):
        # the weekly average of mocks still wins over both
        self.assertEqual(projected_capital(dict(mock_window="1_week", mock=28, official=183, consensus=35)), (28, "weekly"))
        # earlier than the board, or no usable board rank: the official pick stays
        self.assertEqual(projected_capital(dict(official=22, consensus=90)), (22, "official"))
        self.assertEqual(projected_capital(dict(official=181)), (181, "official"))
        self.assertEqual(projected_capital(dict(official=250, consensus=290)), (250, "official"))


if __name__ == "__main__":
    unittest.main()
