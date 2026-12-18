"""Rebuild the small fantasy flashback pool from the site's nflverse cache.
Usage: python scripts/trivia_daily/five_history.py [source checkout]
Only include actual games. Postseason rounds come from schedules, not week numbers.
"""
import csv
import json
import sys
from collections import defaultdict
from pathlib import Path

base = Path(sys.argv[1]) if len(sys.argv) > 1 else Path(__file__).resolve().parents[2]
games = {}
with (base / "scripts/_nflverse_schedules.csv").open(encoding="utf-8-sig") as fp:
    for game in csv.DictReader(fp):
        for team in [game["away_team"], game["home_team"]]:
            games[(game["season"], game["week"], team)] = game

pools = defaultdict(list)
for path in sorted((base / "data/.nflfastr_cache").glob("player_stats_*.csv")):
    with path.open(encoding="utf-8-sig") as fp:
        for row in csv.DictReader(fp):
            if row["position"] not in ("QB", "RB", "WR", "TE"):
                continue
            year, week, team = row["season"], row["week"], row["recent_team"]
            game = games.get((year, week, team))
            if not game or not row["fantasy_points_ppr"]:
                continue
            kind = game["game_type"]
            if kind == "REG":
                if int(year) < 2010:
                    continue
                kind = "W" + week
            if kind not in ("SB", "WC", "DIV", "CON") and not kind.startswith("W"):
                continue
            name = row["player_display_name"]
            pts = float(row["fantasy_points_ppr"])
            if not name or pts <= 0:
                continue
            def stat(key):
                return int(float(row[key] or 0))
            pools[kind, int(year)].append([
                name, row["position"], team, pts, stat("receptions"),
                stat("rushing_yards") + stat("receiving_yards"), stat("passing_yards"),
                stat("targets"), stat("carries") + stat("receptions"), game["gameday"]
            ])

data = {}
for (kind, year), players in sorted(pools.items()):
    top = sorted(players, key=lambda p: -p[3])[:16]
    if len(top) >= 8:
        data.setdefault(kind, {})[year] = top
assert all(len(data[k]) >= 20 for k in ["WC", "DIV", "CON", "SB"])
assert len(data["W15"]) >= 10
dest = Path(__file__).with_name("five_history.json")
dest.write_text(json.dumps(data, separators=(",", ":")) + "\n", encoding="utf-8")
print("Wrote", dest.stat().st_size, "bytes for", len(pools), "season/round combinations")
