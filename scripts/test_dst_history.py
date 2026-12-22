"""Run with python scripts/test_dst_history.py from the project root."""
import io
import unittest
from pull_dst_history import defense_counts, own_recovery_tds


class Scoring(unittest.TestCase):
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
