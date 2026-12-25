"""Prior-game pressure, sack and pick rates. Refresh from the same nflverse cache as Sim Lab."""
from collections import defaultdict
import json
from pathlib import Path

import pandas as pd

HERE = Path(__file__).resolve().parent
SEASON = 2026
PBP = HERE.parent / "pbp_cache" / f"play_by_play_{SEASON}.csv.gz"
OUT = HERE / "data" / "sim_dst.js"


def read_plays(path):
    cols = ("season season_type game_id week posteam defteam qb_dropback sack qb_hit interception "
            "play_type epa yards_gained").split()
    p = pd.read_csv(path, usecols=cols, low_memory=False)
    p = p[(p.season_type == "REG") & p.posteam.notna() & p.defteam.notna()].copy()
    p[["posteam", "defteam"]] = p[["posteam", "defteam"]].replace(
        {"LA": "LAR", "STL": "LAR", "OAK": "LV", "SD": "LAC", "WSH": "WAS", "JAC": "JAX"})
    return p


def team_games(path):
    return dropbacks(read_plays(path))


def dropbacks(plays):
    p = plays[plays.qb_dropback == 1].copy()
    p["pressure"] = (p.qb_hit == 1) | (p.sack == 1)
    g = p.groupby(["season", "week", "game_id", "posteam", "defteam"]).agg(
        db=("sack", "size"), sk=("sack", "sum"), pr=("pressure", "sum"), it=("interception", "sum")).reset_index()
    if g.empty or g.duplicated(["season", "week", "posteam"]).any() or not g.groupby("game_id").size().eq(2).all():
        raise ValueError("Incomplete or duplicated team dropback data")
    return g


def profiles(g):
    """profiles[w] contains only plays BEFORE w. Byes add no observations."""
    off, defense = defaultdict(lambda: [0]*5), defaultdict(lambda: [0]*5)
    league = [0]*5
    result = {}
    for week, records in g.groupby("week", sort=True):
        for r in records.itertuples(index=False):
            for totals in (league, off[r.posteam], defense[r.defteam]):
                for i, n in enumerate((1, r.db, r.sk, r.pr, r.it)):
                    totals[i] += int(n)
        games, db, sacks, pressures, picks = league
        if games < 2 or db <= 0:
            continue
        avg = db / games
        rates = sacks / db, pressures / db, picks / db
        state = {}
        for team in sorted(off.keys() & defense.keys()):
            og, on, os, op, _ = off[team]
            dg, dn, _, dp, di = defense[team]
            # Shrink volume by four league games. Stronger shrinkage on sack
            # rate keeps high-variance finishes from overwhelming opponent totals.
            ov, dv = (on + 4 * avg) / (og + 4), (dn + 4 * avg) / (dg + 4)
            values = [
                ov * (os + 1000 * rates[0]) / (on + 1000) - avg * rates[0],
                ov * (op - rates[1] * on) / (on + 200),
                dv * (dp - rates[1] * dn) / (dn + 200),
                dv * (di - rates[2] * dn) / (dn + 200),
                # Only the rate part of field 0. The rest is pass volume, which
                # keeps its original weight when increasing opponent effects.
                ov * (os - rates[0] * on) / (on + 1000),
            ]
            state[team] = [round(v, 6) for v in values]
        result[int(week)+1] = state
    return result


def build():
    import dst_efficiency
    plays = read_plays(PBP)
    g = dropbacks(plays)
    if set(g.season) != {SEASON}:
        raise ValueError("Unexpected play-by-play season")
    payload = dict(season=SEASON, through=int(g.week.max()), games=len(g)//2, weeks=profiles(g))
    payload['efficiency'] = dst_efficiency.build(plays)
    if OUT.exists():
        old = json.loads(OUT.read_text(encoding="utf-8").split(" = ",1)[1].strip().rstrip(";"))
        if old["season"] == SEASON and old["games"] > payload["games"]:
            raise ValueError("Play-by-play regressed, keeping previous D/ST data")
        if old.get('efficiency', {}).get('through', 0) > payload['efficiency']['through']:
            raise ValueError("D/ST efficiency history regressed, keeping previous data")
    tmp = OUT.with_suffix(".tmp")
    tmp.write_text("// Prior matchups and centered efficiency in points [opponent offense, own defense].\n"
                   "window.SIM_DST_MATCHUPS = " + json.dumps(payload, separators=(",", ":")) + ";\n", encoding="utf-8")
    tmp.replace(OUT)
    print("D/ST efficiency through Week", payload['efficiency']['through'])
    print(f"D/ST matchups: {len(g)//2} games through Week {payload['through']}")


if __name__ == "__main__":
    build()
