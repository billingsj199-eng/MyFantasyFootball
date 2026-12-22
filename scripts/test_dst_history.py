"""Run with python scripts/test_dst_history.py from the project root."""
import io
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from pull_dst_history import defense_counts, own_recovery_tds, passing_charts, opponent_giveaways


class Charting(unittest.TestCase):
    def test_aggregate_dropbacks_and_reject_incomplete_teams(self):
        with TemporaryDirectory() as folder:
            directory = Path(folder)
            self.assertEqual(passing_charts(2026, directory), {})
            (directory / "pff_passing_pressure_2026_w08.csv").write_text(
                "team_name,season,week,base_dropbacks,pressure_dropbacks,blitz_dropbacks,"
                "no_pressure_dropbacks,no_blitz_dropbacks\n"
                "HST,2026,8,21,4,7,17,14\n"
                "HST,2026,8,9,6,2,3,7\n"
                "LA,2026,8,35,0,10,35,25\n"
                "BUF,2026,8,10,1,2,9,8\n"
                "BUF,2026,8,20,10,7,10,12\n"
                "KC,2026,7,30,12,9,18,21\n"
                "NE,2026,8,0,0,0,0,0\n", encoding="utf-8")
            self.assertEqual(passing_charts(2026, directory), {
                (8, "HOU"): [30, 10, 9], (8, "LAR"): [35, 0, 10]})


class Scoring(unittest.TestCase):
    def test_giveaways_use_team_losses_even_without_a_recovery(self):
        self.assertEqual(opponent_giveaways(dict(passing_interceptions=1, fumbles_lost_total=3)), 4)
        self.assertEqual(opponent_giveaways(dict(passing_interceptions="0", fumbles_lost_total="0")), 0)
        self.assertIsNone(opponent_giveaways(dict(passing_interceptions=2)))

    def test_defensive_returns_and_offensive_recovery(self):
        source = io.StringIO(
            "season_type,game_id,td_team,posteam,touchdown,fumble,kickoff_attempt,punt_attempt,two_point_attempt\n"
            "REG,one,WAS,ATL,1,1,0,0,0\n"
            "REG,two,DAL,DAL,1,1,0,0,0\n"
            "REG,three,LA,LA,1,1,1,0,0\n"
            "REG,four,PIT,DEN,1,1,0,0,0\n"
            "REG,four,PIT,DEN,1,0,0,0,0\n"
            "POST,five,NE,NE,1,1,0,0,0\n"
            "REG,six,NE,NE,1,1,0,0,1\n")
        own, seen = own_recovery_tds(source)
        self.assertEqual(dict(own), {"two:DAL": 1})
        self.assertEqual(seen, {"one:WAS": 1, "two:DAL": 1, "three:LAR": 1, "four:PIT": 2})
        for gid, team, interceptions, want in [
                ("one", "WAS", 0, 1), ("two", "DAL", 0, 0),
                ("three", "LA", 0, 1), ("four", "PIT", 1, 2)]:
            row = dict(game_id=gid, team=team, def_tds=interceptions, fumble_recovery_tds=1)
            self.assertEqual(defense_counts(row, None, own)[1], want)

    def test_team_sacks_and_blocked_field_goal(self):
        row = dict(game_id="g", team="LAC", def_sacks=2, special_teams_tds=1)
        self.assertEqual(defense_counts(row, dict(sacks_suffered=3), {}), (3, 1))
        self.assertEqual(defense_counts(row, dict(sacks_suffered=0), {}), (0, 1))
        self.assertEqual(defense_counts(row, None, {}), (2, 1))


if __name__ == "__main__":
    unittest.main()
