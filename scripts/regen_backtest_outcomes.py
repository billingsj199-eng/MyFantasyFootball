"""regen_backtest_outcomes.py - roll data/backtest_outcomes.js forward one NFL season.

Run each January after Week 18 (Task Scheduler "MFF January Outcomes Refresh",
scripts/january_outcomes_refresh.ps1). The file feeds the JM backtest page and
the offline tuner (scripts/jm_optimize.js), so comparability matters more than
purity: FINALIZED verdicts are never recomputed.

What changes
  * entries whose outcome window was still open (pending / partial) get the newly
    completed season and are judged again (e.g. 2024 RB/WR/TE finalize after 2026;
    2023 QBs finalize after 2026). Their past seasons stay as stored,
  * new cohorts are added (the class drafted in `season`-1 gets its 2nd
    season, the class drafted in `season` enters as rookies / pending): everybody in the
    draft list (data/historical_draft_picks.js) who has played; a class that list does not
    have yet comes from the combine table,
  * everything else is copied byte-for-byte from the current file.

--fill does something else: every entry stays as it is, and whoever was drafted into one of
the classes in the file and has played, but has no entry with his pick, gets one, judged
after the season the file stands at. On 2026-12-22 that added 29 players of the classes
2017 to 2024 whose names are spelled differently in the source lists (Jr., II, initials,
Gabe / Gabriel). January's job runs it right after the season's update, for men who first
play in their third year or after. By hand, run scripts/jm_extract_table.js and
scripts/build_outcome_grades.py afterwards: the Backtest page and the tuner need the career
grades too.

Scoring
  Full PPR in every season: the stored seasons and the verdict lines (70/45/22) were
  built on it. The weekly files give 0.5 per catch, so regular_season() adds the other
  half. 2025 was once stored in half PPR because nothing checked that, so main() reads
  the points per catch off the files first and stops (exit 4) if they are not 0.5.

Rules
  The script that made the file was lost. On 2026-12-22 its rules were read back out of
  the stored numbers, which they reproduce exactly (the few exceptions were entries whose
  seasons had been repaired since):
  * points per game: 1 decimal. Seasons since 2025 come from the weekly files (they give
    every stored 2025 season), older ones from the career table (data/all_players.js),
  * rank: points per game among the players at the position with 8+ games, ties in the
    order of the career table (none for a man who plays another position than drafted),
  * average: the listed seasons weighted by games, 2 decimals,
  * score: curve_score(). It counts every NFL season so far, not only the listed ones,
  * verdict: verdict_of(). Recomputed entries carry `"regen": <season>`.

Safety gate (exit 2, nothing written): the rules must still give the stored score and
verdict of at least 97% of the players whose whole career is listed, and the weekly files
at least 90% of the stored points per game of the last season in the file. Backs up the
current file to data/backtest_outcomes.js.bak_<date> (once a day: the file from before the
first change), bumps the backtest_outcomes.js ?v= in index.html (current tag read from disk).

    python scripts/regen_backtest_outcomes.py --season 2026 --dry-run
    python scripts/regen_backtest_outcomes.py --season 2026
    python scripts/regen_backtest_outcomes.py --fill [--dry-run]
"""
import argparse
import datetime
import json
import math
import os
import re
import shutil
import statistics
import sys
from decimal import Decimal, ROUND_HALF_UP

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.chdir(ROOT)

OUT = "data/backtest_outcomes.js"
WEEKLY = ["data/weekly_stats_retired_%d.js" % i for i in (1, 2, 3)] + ["data/weekly_stats_active.js"]   # the later file wins
COMBINE = "data/combine_data.js"
CAREERS = "data/all_players.js"
DRAFTS = "data/historical_draft_picks.js"
INDEX_HTML = "index.html"
THRESH = [("stud", 70), ("hit", 45), ("contributor", 22)]
FIRST_COHORT = 2017
FILE_CATCH = 0.5        # what the weekly files give for a catch; full PPR gives 1
POSITIONS = ("QB", "RB", "WR", "TE")
WINDOW = {"QB": 4, "RB": 3, "WR": 3, "TE": 3}          # seasons an entry lists, from the draft year on
CURVE = {"QB": (17, 3), "RB": (14, 3), "WR": (14, 3), "TE": (10, 2.5)}   # points per game worth half the points, spread
FULL_SEASON = 6         # games that make a season count
EARLY_PICK = 50         # no bust after only two seasons (the 2024 class puts this line between pick 33 and 52)
STORED_SEASON = 2025    # last season behind the entries without "regen"
LOGS_SINCE = 2025       # from here on a season comes from the weekly files, before that from the career table
FILES_AGREE = 90.0      # percent of last season's stored seasons the weekly files must give again
ROUND_ENDS = (32, 64, 100, 138, 178, 220)   # about the last pick of rounds 1 to 6, for a class without a draft list
# Draft list -> the name of his games (career table, weekly files), where more than Jr. and the like is different.
# --fill prints the drafted players without games: somebody there who did play belongs in here.
OTHER_NAME = {"Matthew Dayes": "Matt Dayes", "Chris Herndon": "Christopher Herndon", "Gabriel Davis": "Gabe Davis",
              "Michael Woods II": "Mike Woods"}
TEAM = {"GNB": "GB", "KAN": "KC", "LVR": "LV", "NOR": "NO", "NWE": "NE", "SFO": "SF", "TAM": "TB"}   # combine table -> draft list


def rounded(x, digits=1):
    """Like toFixed() in the script that made the file; whole numbers without the .0."""
    v = float(Decimal(x).quantize(Decimal(1).scaleb(-digits), ROUND_HALF_UP))
    return int(v) if v == int(v) else v


def added(numbers):
    """Left to right, like that script. sum() corrects tiny errors, which can turn a rounding."""
    total = 0.0
    for x in numbers:
        total += x
    return total


def curve_score(pos, seasons, season, table_pos=None):
    """The score after `season`, from every NFL season so far: [{yr, ppg, gp, rank}].
    table_pos: the position in the career table, where it is not the one of the entry."""
    def sig(x, mid, spread):
        return 1 / (1 + math.exp(-(x - mid) / spread))
    mid, spread = CURVE[pos]
    seasons = sorted((s for s in seasons if s["gp"] > 0 and s["yr"] <= season), key=lambda s: s["yr"])
    full = [s for s in seasons if s["gp"] >= FULL_SEASON]
    first, last = (seasons[0]["yr"], seasons[-1]["yr"]) if seasons else (0, 0)
    peak = max((s["ppg"] for s in full), default=0)
    value = added(sig(s["ppg"], *CURVE.get(table_pos, CURVE[pos])) * min(1, s["gp"] / 14) for s in full)
    score = 55 * sig(peak, mid, spread) + 35 * math.tanh(value / 3)
    ranked = [s for s in seasons if s.get("rank")]
    score += min(15, sum(6 if s["rank"] <= 6 else 2 if s["rank"] <= 12 else 0.5 if s["rank"] <= 24 else 0 for s in ranked))
    breakout = next((s["yr"] for s in ranked if s["rank"] <= (12 if pos == "QB" else 24)), None)
    if breakout is not None:
        score += max(0, 5 - (breakout - first))
    if last >= season - 1:                              # still in the league
        score += max(0, 10 - 2 * (season - first)) * (0.3 if peak >= mid else 1)
    else:
        score -= max(0, 4.5 * (2 - value)) + 1.2 * max(0, mid - peak)
    if len(full) > 1 and value < 3:                     # the last two seasons well below an older peak
        drop = peak - (full[-1]["ppg"] + full[-2]["ppg"]) / 2
        since = last - next(s["yr"] for s in full if s["ppg"] == peak)
        if drop >= 2 - 1e-9 and since >= 2:
            score -= min(10, 0.5 * drop + 1.5 * (since - 1))
    return score


def verdict_of(score, seasons, cohort, season, pick):
    """seasons: every NFL season so far, as in curve_score()."""
    first = min((s["yr"] for s in seasons), default=cohort)
    if sum(s["gp"] >= FULL_SEASON for s in seasons) < 2 and first >= season - 1:
        return "pending"
    if cohort >= season - 1 and score < 45 and (score >= 22 or (pick or 999) <= EARLY_PICK):
        return "pending"                                # two seasons in, nothing decided yet
    return next((v for v, line in THRESH if score >= line), "bust")


def nrm(s):
    s = (s or "").lower()
    s = re.sub(r"\b(jr\.?|sr\.?|ii|iii|iv|v)\b", "", s)
    return re.sub(r"[^a-z0-9]", "", s)


def catch_points(weekly):
    """{season: points a catch is worth in the weekly files}, from the games in which a
    player did nothing but catch passes."""
    got = {}
    for rec in weekly.values():
        seasons = rec.get("seasons") if isinstance(rec, dict) else None
        for yr, weeks in (seasons or {}).items():
            for w in weeks if isinstance(weeks, list) and str(yr).isdigit() else []:
                if w.get("rec") and not any(w.get(k) for k in ("ry", "rtd", "py", "ptd", "int", "fl")):
                    pts = (w.get("fpts") or 0) - 0.1 * (w.get("rcy") or 0) - 6 * (w.get("rctd") or 0)
                    got.setdefault(str(yr), []).append(pts / w["rec"])
    return {yr: statistics.median(v) for yr, v in got.items()}


def full_ppr(week):
    return dict(week, fpts=(week.get("fpts") or 0) + (1 - FILE_CATCH) * (week.get("rec") or 0))


def regular_season(rec):
    """The game logs of some players also hold their playoff games, as the weeks after the
    schedule (from 19 since 2021, from 18 before): they are no part of a season. The games
    that stay come back in full PPR."""
    if not isinstance(rec, dict) or not isinstance(rec.get("seasons"), dict):
        return rec
    out = {}
    for yr, weeks in rec["seasons"].items():
        if str(yr).isdigit() and isinstance(weeks, list):
            last = 18 if int(yr) >= 2021 or int(yr) == 1993 else 17
            weeks = [w for w in weeks if not w.get("po") and (w.get("wk") or 0) <= last]
            if not weeks:
                continue
            weeks = [full_ppr(w) for w in weeks]
        out[yr] = weeks
    return dict(rec, seasons=out)


def read_js(path, start):
    """The object or list in a data file; `start` is how it begins."""
    with open(path, encoding="utf-8") as f:
        text = f.read()
    return json.JSONDecoder().raw_decode(text, text.index(start))[0]


def drafted(year, combine, history):
    """The class of `year`: [{n, pos, pick, round, team}]."""
    known = [p for p in read_js(DRAFTS, '{"').values() if p["y"] == year]
    if known:
        return [{"n": p["n"], "pos": p["pos"], "pick": p["p"], "round": p["r"], "team": p["t"]} for p in known]
    out = []
    for name, c in combine.items():
        pick = int(c["draft"]) if c.get("yr") == year and str(c.get("draft") or "").isdigit() else 0
        if pick:
            out.append({"n": name, "pos": c.get("pos") or history.position(name, year), "pick": pick,
                        "round": 1 + sum(pick > end for end in ROUND_ENDS), "team": TEAM.get(c.get("dt"), c.get("dt"))})
    return out


class History:
    """Every NFL season of every player, up to `season`."""

    def __init__(self, weekly, season):
        self.season = season
        self.rows, self.pos = {"table": {}, "logs": {}}, {"table": {}, "logs": {}}
        for p in read_js(CAREERS, "[{"):
            self.pos["table"][p["name"]] = p["pos"]
            self.rows["table"][p["name"]] = {
                r["yr"]: {"ppg": rounded((r["fpts"] + (1 - FILE_CATCH) * (r.get("rc") or 0)) / r["gp"]), "gp": r["gp"]}
                for r in p.get("career") or [] if r.get("gp") and r["yr"] <= season}
        for name, rec in weekly.items():
            years = (rec.get("seasons") if isinstance(rec, dict) else None) or {}
            self.pos["logs"][name] = rec.get("pos") if isinstance(rec, dict) else None
            self.rows["logs"][name] = {
                int(yr): {"ppg": rounded(round(added(g["fpts"] for g in w), 2) / len(w)), "gp": len(w)}
                for yr, w in years.items() if str(yr).isdigit() and int(yr) <= season and isinstance(w, list) and w}
        self.names, self.ranks = {"table": {}, "logs": {}}, {}
        for where, names in self.names.items():
            for n in self.rows[where]:
                names.setdefault(nrm(n), []).append(n)

    def find(self, where, name, since):
        """His name in that source, if it has games of his since that year: the exact one, else the
        only one that differs by no more than Jr. and the like, or as OTHER_NAME says."""
        same = [n for key in {nrm(name), nrm(OTHER_NAME.get(name, name))} for n in self.names[where].get(key, [])
                if any(yr >= since for yr in self.rows[where][n])]
        return name if name in same else same[0] if len(same) == 1 else None

    def position(self, name, since):
        """The career table's, for men it does not have yet the weekly files'."""
        known = self.find("table", name, since)
        return self.pos["table"][known] if known else self.pos["logs"].get(self.find("logs", name, since))

    def rank(self, where, name, yr, pos):
        """By points per game among the players at the position with 8+ games; ties in career-table order."""
        if yr not in self.ranks:
            rows, place = self.rows["logs" if yr >= LOGS_SINCE else "table"], {n: i for i, n in enumerate(self.rows["table"])}
            pool = [n for n in rows if rows[n].get(yr, {}).get("gp", 0) >= 8]
            pool.sort(key=lambda n: (-rows[n][yr]["ppg"], place.get(self.find("table", n, yr - 2), len(place))))
            self.ranks[yr], count = {}, {}
            for n in pool:
                at = self.position(n, yr - 2)
                self.ranks[yr][at, n] = count[at] = count.get(at, 0) + 1
        return self.ranks[yr].get((pos, name)) if (where == "logs") == (yr >= LOGS_SINCE) else None

    def seasons(self, name, cohort, pos):
        """[{yr, ppg, gp, rank}] since his draft year (older ones are a namesake's)."""
        out = []
        for yr in range(cohort, self.season + 1):
            for where in ("logs", "table") if yr >= LOGS_SINCE else ("table",):
                who = self.find(where, name, cohort)
                row = self.rows[where].get(who, {}).get(yr)
                if row:
                    out.append(dict({"yr": yr}, **row, rank=self.rank(where, who, yr, pos)))
                    break
        return out

    def is_rookie(self, name, cohort):
        """Played since that draft and not in the three years before it (that would be another man)."""
        years = {yr for where in self.rows for yr in self.rows[where].get(self.find(where, name, cohort), {})}
        return bool(years) and not years & {cohort - 3, cohort - 2, cohort - 1}


def window_complete(entry, cohort, season):
    return cohort + WINDOW.get(entry["pos"], 3) - 1 <= season


def judge(entry, cohort, seasons, season, table_pos):
    """The entry with these seasons: every one so far counts, the window is what it lists."""
    listed = [s for s in seasons if s["yr"] < cohort + WINDOW[entry["pos"]]]
    games = sum(s["gp"] for s in listed)
    score = curve_score(entry["pos"], seasons, season, table_pos)
    return dict(entry, verdict=verdict_of(score, seasons, cohort, season, entry.get("pick")),
                avgPpg=rounded(added(s["ppg"] * s["gp"] for s in listed) / games, 2) if games else 0,
                partial=cohort >= season - 1, seasons=listed, curveScore=rounded(score))


def fill_gaps(old, combine, history):
    """The file plus an entry for everybody drafted into its classes who has played but has none with his pick."""
    new, idle = {}, []
    for key, entries in old.items():
        cohort, picks, added = int(key), {e["pick"] for e in entries}, []
        for p in drafted(cohort, combine, history):
            if p["pos"] not in POSITIONS or p["pick"] in picks:
                continue
            if not history.is_rookie(p["n"], cohort):
                idle.append("%s %s" % (key, p["n"]))
                continue
            e = judge(p, cohort, history.seasons(p["n"], cohort, p["pos"]), history.season, history.position(p["n"], cohort))
            name = history.find("table", p["n"], cohort) or history.find("logs", p["n"], cohort)
            if nrm(name) == nrm(p["n"]) or combine.get(p["n"], {}).get("yr") != cohort:
                e["n"] = name       # the site's spelling: his card and the tuner go by it. Else the Prospect page has the draft list's (Gabriel Davis)
            added.append(dict(e, regen=history.season))
        new[key] = sorted(entries + added, key=lambda e: (e["pick"], e["n"]))
        print("  %s: n %3d  added %2d  %s" % (key, len(new[key]), len(added), ", ".join(
            "%s %d %s %s" % (e["n"], e["pick"], e["verdict"], e["curveScore"]) for e in added)))
    print("drafted, but no NFL games on file (not added): %d - %s" % (len(idle), ", ".join(idle)))
    return new


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--season", type=int, help="last COMPLETED NFL season (default: previous calendar year in Jan-Jul)")
    ap.add_argument("--fill", action="store_true", help="only add the drafted players who have played and are not in the file, after the season it stands at")
    ap.add_argument("--dry-run", action="store_true")
    ap.add_argument("--force", action="store_true", help="write even if the safety gate fails")
    ap.add_argument("--min-agree", type=float, default=97.0, help="percent of the stored scores the rules must give again")
    a = ap.parse_args()
    today = datetime.date.today()
    old, combine, weekly = read_js(OUT, '{"'), read_js(COMBINE, '{"'), {}
    stands_at = max(e.get("regen") or STORED_SEASON for entries in old.values() for e in entries)
    season = stands_at if a.fill else a.season or (today.year - 1 if today.month <= 7 else today.year)
    print("=== backtest outcomes %s: completed season %d (%s) ===" % ("fill" if a.fill else "regen", season, today))

    for path in WEEKLY:
        weekly.update(read_js(path, '{"'))
    per_catch = catch_points(weekly)
    odd = {yr: round(p, 2) for yr, p in per_catch.items()
           if FIRST_COHORT <= int(yr) <= season and abs(p - FILE_CATCH) > 0.05}
    if odd:
        print("ERROR: the weekly files should give %.1f per catch, but give %s - fix FILE_CATCH or the files first (exit 4)" % (FILE_CATCH, odd))
        return 4
    print("scoring: full PPR (weekly files give %.1f per catch in every season, +%.1f added)" % (FILE_CATCH, 1 - FILE_CATCH))
    weekly = {n: regular_season(r) for n, r in weekly.items()}
    hist = History(weekly, season)
    latest = max((yr for rows in hist.rows["logs"].values() for yr in rows), default=0)
    print("weekly stats: %d players, latest season on disk %d | career table: %d players" % (
        len(hist.rows["logs"]), latest, len(hist.rows["table"])))
    if latest < season:
        print("ERROR: weekly stats do not contain season %d yet - run scripts/pull_postgame_stats.py first (exit 3)" % season)
        return 3

    # ---- do the rules still give the stored numbers? ----------------------------------
    same, off, points, prior = 0, [], [], season if a.fill else season - 1
    for key, entries in old.items():
        for e in entries:
            cohort, asof = int(key), e.get("regen") or STORED_SEASON
            years = {s["yr"] for s in hist.seasons(e["n"], cohort, e["pos"]) if s["yr"] <= asof}
            if years == {s["yr"] for s in e["seasons"]}:        # else part of his career is not listed
                r = judge(e, cohort, e["seasons"], asof, hist.position(e["n"], cohort))
                if abs(r["curveScore"] - e["curveScore"]) < 0.15 and r["verdict"] == e["verdict"]:
                    same += 1
                else:
                    off.append("%s %s: stored %s %s, rules %s %s" % (key, e["n"], e["curveScore"], e["verdict"], r["curveScore"], r["verdict"]))
            log = hist.rows["logs"].get(hist.find("logs", e["n"], cohort), {}).get(prior)
            points += [abs(s["ppg"] - log["ppg"]) < 0.15 and s["gp"] == log["gp"] for s in e["seasons"] if log and s["yr"] == prior]
    checked = same + len(off)
    share = [100.0 * same / checked if checked else 0, 100.0 * sum(points) / len(points) if points else 0]
    print("check: the rules give %d of %d stored scores and verdicts (%.1f%%), the weekly files %d of %d stored %d seasons (%.1f%%)" % (
        same, checked, share[0], sum(points), len(points), prior, share[1]))
    for line in off[:10]:
        print("  " + line)
    if (share[0] < a.min_agree or share[1] < FILES_AGREE) and not a.force:
        print("GATE FAILED: needs %.0f%% and %.0f%% - not writing (exit 2)" % (a.min_agree, FILES_AGREE))
        return 2

    if a.fill:
        new = fill_gaps(old, combine, hist)
        if new != old:
            return write(new, same, checked, season, a)
        print("nobody to add - nothing written")
        return 0

    # ---- rebuild cohorts ------------------------------------------------------------
    new = {}
    for cohort in range(FIRST_COHORT, season + 1):
        rows, new_names = {nrm(e["n"]): e for e in old.get(str(cohort), [])}, []
        if cohort >= season - 1:                                # still filling up
            for p in drafted(cohort, combine, hist):
                if p["pos"] in POSITIONS and (nrm(p["n"]) in rows or hist.is_rookie(p["n"], cohort)):
                    if nrm(p["n"]) not in rows:
                        new_names.append(p["n"])
                    rows[nrm(p["n"])] = dict(rows.get(nrm(p["n"]), {}), **p)
        kept = 0
        for k, e in rows.items():
            if e.get("verdict", "pending") != "pending" and not e["partial"] and window_complete(e, cohort, season - 1):
                kept += 1
                continue                                        # finalized before this season: never touched
            seasons = {s["yr"]: s for s in hist.seasons(e["n"], cohort, e["pos"])}
            seasons.update((s["yr"], s) for s in e.get("seasons", []) if s["yr"] < season or s["yr"] not in seasons)
            base = {f: e.get(f) for f in ("n", "pos", "pick", "round", "team", "verdict", "avgPpg", "partial", "seasons", "curveScore")}
            rows[k] = dict(judge(base, cohort, [seasons[yr] for yr in sorted(seasons)], season, hist.position(e["n"], cohort)), regen=season)
        new[str(cohort)] = sorted(rows.values(), key=lambda e: (e.get("pick") or 999, e["n"]))
        vc = {}
        for e in rows.values():
            vc[e["verdict"]] = vc.get(e["verdict"], 0) + 1
        print("  %d: n %3d  kept %3d  recomputed %3d  added %3d  %s" % (
            cohort, len(rows), kept, len(rows) - kept - len(new_names), len(new_names), json.dumps(vc, sort_keys=True)))
    return write(new, same, checked, season, a)


def write(new, same, checked, season, a):
    """Save the file (the old one stays as .bak) and give it a new ?v= in index.html."""
    today = datetime.date.today()
    if a.dry_run:
        print("DRY RUN - nothing written")
        return 0

    bak = OUT + ".bak_%s" % today.isoformat()
    if not os.path.exists(bak):     # January's job saves twice: keep the file from before the first time
        shutil.copyfile(OUT, bak)
    header = (
        "// Auto-generated rookie outcomes for JM model backtest\n"
        "// Cohorts: %s-%s. Finalized verdicts are frozen; entries with \"regen\":<season> were (re)computed by\n"
        "// scripts/regen_backtest_outcomes.py, whose rules give %d of the %d stored scores they can be checked on.\n"
        "//   score = 55 * sigmoid(best season) + 35 * tanh(sum of the seasons / 3) + rank points + breakout + activity - decline\n"
        "//   stud >= 70 | hit >= 45 | contributor >= 22 | bust < 22\n"
        "//   pending = window still open with < 2 qualifying seasons, or two seasons in and not decided yet\n"
        "// Window: years 1-3 for RB/WR/TE, years 1-4 for QB. Min 6 GP per season to qualify. Current season: %d\n"
        "// Points per game and ranks are full PPR in every season.\n"
    ) % (min(new), max(new), same, checked, season)
    with open(OUT, "w", encoding="utf-8", newline="\n") as f:
        f.write(header + "const BACKTEST_OUTCOMES = " + json.dumps(new, separators=(",", ":"), ensure_ascii=False) + ";\n")
    print("wrote %s (backup %s)" % (OUT, bak))
    with open(INDEX_HTML, encoding="utf-8", newline="") as f:
        html = f.read()
    m = re.search(r"backtest_outcomes\.js\?v=([\w.-]+)", html)
    if m:
        new_tag = today.isoformat() + ("-fill" if a.fill else "-regen")
        html2 = html.replace("backtest_outcomes.js?v=" + m.group(1), "backtest_outcomes.js?v=" + new_tag)
        if html2 != html:
            with open(INDEX_HTML, "w", encoding="utf-8", newline="") as f:
                f.write(html2)
            print("bumped backtest_outcomes.js ?v= %s -> %s" % (m.group(1), new_tag))
    return 0


if __name__ == "__main__":
    sys.exit(main())
