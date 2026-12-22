"""build_outcome_grades.py - graded NFL outcomes for the JM backtest (no black-and-white hit / bust).

Jack (2026-10-01): a "hit" should not be binary. Some players luck into volume for one
year; what matters is elite seasons and career consistency.

Every completed NFL season gets a SEASON VALUE 0-100 from the player's positional finish in
points per game (ranked among players with 8+ games), scaled by availability:

    value = curve(position, ppg rank) * min(1, games / 10)

    curve anchors (rank -> value, linear in between)
      QB  1:100  5:85   12:55  18:30  24:10  32:0
      RB  1:100  6:85   12:70  24:45  36:20  48:5   60:0
      WR  1:100  6:88   12:75  24:52  36:30  48:12  60:0
      TE  1:100  3:88   6:70   12:45  18:22  24:8   30:0

The CAREER GRADE is a weighted sum of the player's four best seasons inside his first six
NFL seasons, best first:  0.40 / 0.30 / 0.20 / 0.10. One big year followed by nothing tops
out at 40; two elite years reach 70; four strong years are needed for 90+. Six seasons (not
four) so a year-5 breakout still counts (Njoku, Sutton); a year-7 one does not (Mayfield),
because that is not what a dynasty drafter was paying for. Classes with fewer than four
completed seasons use the weights of the seasons they have had (renormalised) and are
flagged provisional.

EXPECTED END (2026-12-22): a career still inside its six seasons reads too low. Top-100 receivers
stand at 10 after one season, 15 after two and 19 after three, and finish at 26. So every
unfinished career also gets the grade that careers standing there have ended at (EXPECT below:
one curve per position and number of seasons, learned on the finished classes 1999-2020). It only
knows the NFL seasons, never the draft slot or the JM grade. Averages use it; a player's own row
shows his grade so far.

Also reported per player: elite seasons (value 85+), starter seasons (value 50+), counted
over the whole career to date.

Source: the official season totals (nflverse stats_player_reg_<year>.csv, half PPR), matched by the
player's league id through his draft slot. Until 2026-12-22 this read the site's weekly game logs;
those miss whole seasons for some players (Hines, Chark, Cohen, Gallup), which put 26 of 533
careers off by 5 points or more, 13 of them by 10 or more.

    python scripts/build_outcome_grades.py [--table scripts/jm_table.json] [--out scripts/jm_outcome_grades.json]
                                           [--js data/jm_career_grades.js [--bump]] [--last-season 2026]

The --js file feeds the tier chips on the Prospect page (average career grade per tier). The January
outcomes refresh regenerates it once the season is complete.
"""
import argparse
import csv
import datetime
import json
import os
import re
import sys
import unicodedata
import urllib.request
from collections import defaultdict

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.chdir(ROOT)
NFLVERSE = "https://github.com/nflverse/nflverse-data/releases/download/"
CACHE = os.path.join(ROOT, "data", ".nflfastr_cache")   # git-ignored
PBP_CACHE = r"E:\MyFantasyFootball\pbp_cache"            # draft_picks.csv + players.csv, shared with the other pulls

CURVES = {
    "QB": [(1, 100), (5, 85), (12, 55), (18, 30), (24, 10), (32, 0)],
    "RB": [(1, 100), (6, 85), (12, 70), (24, 45), (36, 20), (48, 5), (60, 0)],
    "WR": [(1, 100), (6, 88), (12, 75), (24, 52), (36, 30), (48, 12), (60, 0)],
    "TE": [(1, 100), (3, 88), (6, 70), (12, 45), (18, 22), (24, 8), (30, 0)],
}
WEIGHTS = [0.40, 0.30, 0.20, 0.10]
WINDOW = 6          # seasons from the draft year that can supply the best four
RANK_MIN_GP = 8      # ranked among players with this many games
FULL_GP = 10         # availability factor reaches 1 here
ELITE, STARTER = 85, 50
# Grade so far -> where such careers ended, after 1, 2, 3, 4 and 5 seasons. Checked on classes left out: the average guess is
# within 3 points of the real one from the empty careers up to the elite starts (1,653 careers, off by 7 for a single player).
EXPECT_AT = [0, 8, 20, 40, 70, 100]
EXPECT = {
    "QB": [[10.0, 25.6, 41.5, 60.3, 76.0, 79.1], [4.4, 19.1, 35.9, 57.1, 84.1, 97.2], [2.8, 13.3, 29.0, 51.2, 86.2, 100.0], [0.7, 11.8, 27.9, 52.0, 79.1, 100.0], [0.0, 9.5, 24.6, 45.4, 75.5, 100.0]],
    "RB": [[10.5, 20.7, 33.3, 47.6, 65.0, 89.2], [4.3, 18.5, 29.8, 51.0, 76.1, 97.2], [2.1, 14.6, 27.2, 46.4, 81.6, 100.0], [1.1, 11.7, 24.7, 45.5, 78.2, 100.0], [0.1, 8.9, 21.3, 42.3, 73.3, 100.0]],
    "WR": [[7.9, 25.0, 43.9, 61.8, 72.5, 95.0], [4.1, 19.9, 37.9, 56.1, 82.5, 100.0], [1.8, 14.2, 29.7, 53.1, 82.8, 100.0], [0.8, 12.1, 27.0, 49.8, 80.8, 100.0], [0.1, 9.6, 23.0, 43.9, 74.3, 100.0]],
    "TE": [[7.8, 33.0, 49.9, 55.8, 64.6, 81.1], [4.4, 17.4, 34.2, 58.8, 81.3, 98.2], [1.7, 14.4, 29.9, 53.8, 81.1, 100.0], [0.8, 11.5, 24.6, 46.7, 80.0, 100.0], [0.3, 9.7, 22.6, 41.8, 73.7, 100.0]],
}


def between(pts, x):
    """The value at x on a line through the (x, value) points; the end values hold beyond them."""
    if x <= pts[0][0]:
        return float(pts[0][1])
    for (x0, v0), (x1, v1) in zip(pts, pts[1:]):
        if x <= x1:
            return v0 + (v1 - v0) * (x - x0) / (x1 - x0)
    return float(pts[-1][1])


def curve(pos, rank):
    return between(CURVES[pos], rank)


def expected_end(pos, seasons_done, grade):
    """Where a career standing at this grade after so many completed seasons usually ends (its own grade once the six are over)."""
    return between(list(zip(EXPECT_AT, EXPECT[pos][seasons_done - 1])), grade) if 1 <= seasons_done < WINDOW else grade


def nrm(s):
    s = unicodedata.normalize("NFKD", str(s or "")).encode("ascii", "ignore").decode().lower()
    return re.sub(r"[^a-z0-9]", "", re.sub(r"\b(jr|sr|ii|iii|iv|v)\b\.?", "", s))


def table(path, url, usable):
    """Rows of a public nflverse CSV: the copy on disk when usable(path) says it will do, else a fresh download."""
    if not (os.path.exists(path) and usable(path)):
        os.makedirs(os.path.dirname(path), exist_ok=True)
        req = urllib.request.Request(NFLVERSE + url, headers={"User-Agent": "Mozilla/5.0"})
        with urllib.request.urlopen(req, timeout=120) as r, open(path + ".new", "wb") as f:
            f.write(r.read())
        os.replace(path + ".new", path)
    with open(path, encoding="utf-8", newline="") as f:
        return list(csv.DictReader(f))


def official_seasons(first, last):
    """{league id: {"pos", "name", "ss": [{yr, gp, ppg}]}}, regular season, half PPR. A season's file is final from the March after it.
    Every position: the league lists Travis Hunter as a cornerback, and his catches count all the same."""
    out = {}
    for yr in range(first, last + 1):
        final = lambda p, y=yr: datetime.date.fromtimestamp(os.path.getmtime(p)) >= datetime.date(y + 1, 3, 1)  # noqa: E731
        for r in table(os.path.join(CACHE, "stats_player_reg_%d.csv" % yr), "stats_player/stats_player_reg_%d.csv" % yr, final):
            pos = {"FB": "RB", "HB": "RB"}.get(r["position"], r["position"])
            gp = int(float(r["games"] or 0))
            if not gp:
                continue
            p = out.setdefault(r["player_id"], {"pos": pos, "name": r["player_display_name"], "ss": []})
            p["pos"] = pos
            p["ss"].append({"yr": yr, "gp": gp, "ppg": (float(r["fantasy_points"] or 0) + .5 * float(r["receptions"] or 0)) / gp})
    return out


def league_ids(rows, seasons):
    """"Name|draft year" -> league id: by draft slot when the names agree, else the one man of that name who came in around that year."""
    known = lambda _: True  # noqa: E731
    slot = {(int(p["season"]), int(p["pick"])): p for p in table(os.path.join(PBP_CACHE, "draft_picks.csv"), "draft_picks/draft_picks.csv", known)}
    named = defaultdict(list)
    for p in table(os.path.join(PBP_CACHE, "players.csv"), "players/players.csv", known):
        if p["gsis_id"]:
            named[nrm(p["display_name"])].append((p["gsis_id"], int(p["rookie_season"] or 0)))
    ids = {}
    for r in rows:
        names, dy = {nrm(r["name"]), nrm(r["o_raw"]["n"])}, r["o_yr"]
        p = slot.get((dy, r["o_pick"]))
        last_name = lambda s: nrm(re.sub(r"\s+(jr|sr|ii|iii|iv|v)\.?$", "", s.lower()).split(" ")[-1])  # noqa: E731
        if p and p["gsis_id"] and (nrm(p["pfr_player_name"]) in names or last_name(p["pfr_player_name"]) == last_name(r["name"])):
            ids["%s|%d" % (r["name"], dy)] = p["gsis_id"]
            continue
        c = {g for n in names for g, first in named.get(n, []) if dy <= first <= dy + 3}
        if len(c) == 1:
            ids["%s|%d" % (r["name"], dy)] = c.pop()
    return ids


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--table", default="scripts/jm_table.json")
    ap.add_argument("--out", default="scripts/jm_outcome_grades.json")
    ap.add_argument("--js", help="also write the compact site file (data/jm_career_grades.js)")
    ap.add_argument("--bump", action="store_true", help="with --js: rebuild the lookups bundle and bump its ?v= tag")
    ap.add_argument("--last-season", type=int, help="last COMPLETED NFL season (default: inferred from today)")
    a = ap.parse_args()
    today = datetime.date.today()
    # the regular season ends in the first days of January; treat it as complete from Jan 10
    last = a.last_season or (today.year - 1 if (today.month, today.day) >= (1, 10) else today.year - 2)
    rows_in = json.load(open(a.table, encoding="utf-8"))["rows"]
    seasons = official_seasons(min(r["o_yr"] for r in rows_in), last)
    ids = league_ids(rows_in, seasons)
    # ppg leaderboards per (year, position) among RANK_MIN_GP+ games
    board = defaultdict(list)
    for p in seasons.values():
        for s in p["ss"]:
            if s["gp"] >= RANK_MIN_GP:
                board[(s["yr"], p["pos"])].append(s["ppg"])
    print("players with NFL seasons: %d | last completed season %d" % (len(seasons), last))

    out, unknown = {}, []
    for r in rows_in:
        name, pos, dy = r["name"], r["pos"], r["o_yr"]
        key = "%s|%d" % (name, dy)
        done = max(0, last - dy + 1)
        elapsed = min(len(WEIGHTS), done)
        if key not in ids:
            unknown.append(key)
        rows = []
        for s in (seasons.get(ids.get(key)) or {"ss": []})["ss"]:
            if s["yr"] < dy:
                continue
            rank = 1 + sum(1 for v in board[(s["yr"], pos)] if v > s["ppg"])
            val = curve(pos, rank) * min(1.0, s["gp"] / FULL_GP) if s["gp"] >= 4 else 0.0
            rows.append({"yr": s["yr"], "gp": s["gp"], "ppg": round(s["ppg"], 1), "rank": rank, "v": round(val, 1)})
        window = sorted((x["v"] for x in rows if x["yr"] < dy + WINDOW), reverse=True)[:elapsed]
        window += [0.0] * (elapsed - len(window))
        wsum = sum(WEIGHTS[:elapsed]) or 1.0
        grade = sum(w * v for w, v in zip(WEIGHTS, window)) / wsum if elapsed else None
        out[key] = {
            "grade": round(grade, 1) if grade is not None else None,
            "end": round(expected_end(pos, done, grade), 1) if grade is not None else None,
            "elapsed": elapsed, "provisional": elapsed < len(WEIGHTS),
            "elite": sum(1 for x in rows if x["v"] >= ELITE), "starter": sum(1 for x in rows if x["v"] >= STARTER),
            "best": round(max([x["v"] for x in rows] or [0]), 1), "seasons": rows,
        }
    json.dump({"last_season": last, "curves": CURVES, "weights": WEIGHTS, "players": out}, open(a.out, "w", encoding="utf-8"), separators=(",", ":"))
    if a.js:
        # "Name|draftYr": [career grade, elite seasons, starter seasons, provisional 0/1, expected end (only while the six seasons run)]
        compact = {k: [v["grade"], v["elite"], v["starter"], 1 if v["provisional"] else 0] + ([v["end"]] if last - int(k.rsplit("|", 1)[1]) + 1 < WINDOW else [])
                   for k, v in sorted(out.items()) if v["grade"] is not None}
        with open(a.js, "w", encoding="utf-8", newline="\n") as f:
            f.write("// GENERATED by scripts/build_outcome_grades.py - graded NFL career outcomes for the JM backtest players.\n")
            f.write("// career grade 0-100 = best four of the first six NFL seasons (40/30/20/10); elite season = value 85+,\n")
            f.write("// starter season = 50+. Through the %d season. Feeds the tier chips on the Prospect page.\n" % last)
            f.write("// A fifth number = the career is still under way: the grade such careers usually end at (averages use it).\n")
            f.write("window.JM_CAREER_GRADES = " + json.dumps(compact, separators=(",", ":"), ensure_ascii=False) + ";\n")
        print("wrote %s (%d players)" % (a.js, len(compact)))
        if a.bump:
            # the file ships inside data/_bundle_lookups.js - rebuild it and bump its ?v= (read from disk now)
            import subprocess
            r = subprocess.run([sys.executable, os.path.join("scripts", "bundle_lookups.py")], capture_output=True, text=True, timeout=300)
            print("bundle_lookups.py exit %d" % r.returncode)
            if r.returncode == 0:
                with open("index.html", "r+b") as f:
                    html = f.read().decode("utf-8")
                    m = re.search(r"_bundle_lookups\.js\?v=([\w.-]+)", html)
                    if m:
                        base = today.isoformat() + "-cg"
                        m2 = re.match(re.escape(base) + r"(\d+)$", m.group(1))
                        new = base + str((int(m2.group(1)) + 1) if m2 else 1)
                        f.seek(0); f.write(html.replace("_bundle_lookups.js?v=" + m.group(1), "_bundle_lookups.js?v=" + new).encode("utf-8")); f.truncate()
                        print("bumped _bundle_lookups.js ?v= %s -> %s" % (m.group(1), new))
    idle = [k for k, v in out.items() if k in ids and not v["seasons"]]
    print("graded %d backtest players -> %s | never played an NFL game, grade 0: %d | no league id found, also grade 0: %d %s" % (len(out), a.out, len(idle), len(unknown), ", ".join(unknown[:20])))
    return 0


if __name__ == "__main__":
    sys.exit(main())
