"""build_rb_backfield.py - RB backfield context input for the JM prospect model (v10.4, 2026-12-21; smooth since v11).

Writes data/jm_rb_backfield.js (window.JM_RB_BACKFIELD.pct[name] = 0..1 and .ev[name] = how much of it to believe, 1 when
missing), read by calcJM in app.js: up to +-6 points (20 * K, K = 0.3), an S-curve in pct from 0.1 to 0.9, times ev.
RBs only, pick and no-pick models.

What it measures (college only, nothing after the draft)
  1. Yards per carry against his own backfield: career carry-weighted (his YPC - the other RBs' YPC on the
     same team that season). A season fades in: nothing at 40 carries of his own or 25 by the others, all of it from
     80 and 55 on.
  2. Receiving role: best season of receiving yards per TEAM pass attempt (fades in from 100 to 200 team attempts).
  ev = the share of a full season both of them rest on, so a thin sample moves the grade less instead of not at all.
  Each is turned into a percentile of the drafted 2017-2024 RBs, the two are averaged, and the average is
  ranked INSIDE his draft class (drafted RBs of the class; an undrafted back is placed against them; a
  class not drafted yet uses every listed RB of that class, or the 2017-2024 pool when fewer than 8). Only backs with
  ev of 0.5 or more are in the pools; a value between two backs lands between their places.
  A back needs both inputs, otherwise he gets no adjustment.

Players: every RB the site grades, with his college seasons, dumped from the real site code by
scripts/jm_rb_backfield_players.js (-> scripts/_rb_backfield_players.json, untracked).
Stats: CFBD /stats/player/season (passing, rushing, receiving), cached as scripts/_cfb_pstats_<yr>.json
(untracked, see transfer_portal_study.py). A site season is tied to its CFBD player by name + school, else by
the identical rushing line that season (nicknames: Cam / Cameron Skattebo), else by school + last name.

    node scripts/jm_rb_backfield_players.js
    python -I scripts/build_rb_backfield.py [--cache DIR ...] [--refresh 2026] [--out data/jm_rb_backfield.js]

Re-run after the college season ends and after each draft (the class pool changes from listed prospects to
drafted backs), then python scripts/bundle_lookups.py and bump the ?v= on data/_bundle_lookups.js.

v11 (2026-12-21): the 60 / 40 / 150 cutoffs became curves. Same accuracy, and one carry more or less no longer switches the
whole adjustment on or off. Without any backfield points RB drops .642/.652 -> .628/.640 (all classes / inside a class).

FINDINGS 2026-12-21 (backtest 2017-2024, 143 RBs, real site code, career grade = jm_career_grades.js)
  In-model, K chosen on 7 classes and scored on the 8th:  Spearman .639 -> .663, tier penalty .287 -> .238,
  loss .504 -> .456; K = 0.3 chosen in 8/8 folds. Average accuracy inside a draft class .627 -> .637.
  No-pick (devy) model .486 -> .505.
  Shuffle check (250 copies of the shipped file, values shuffled inside each draft class): 0 of 250 reach
  the real out-of-year Spearman (shuffle mean .634, max .657); 2.4% reach the real loss.
  Same on a peak + longevity career grade (best two seasons squared, plus average season value over up to
  eight seasons): .627 -> .651, 0 of 250 shuffles.
  Holds after also removing role (carry share, catch share), teammates (drafted RB / skill / OL teammates,
  how well the other backs ran) and competition (soft-defense share, holding up vs top defenses): partial
  Spearman after the live grade stays +.11 to +.37 (from +.17).
  Limits (first test map): the gain sits in the 2021-2024 classes (inside-class .490 -> .540); 2017-2020
  slip .757 -> .745.
  Starter-level careers among the model's top five RBs per class are unchanged (21 of 40). Per class at
  K 0.2: five up, three down (2018 -.03, 2020 -.04). Not globally ranked: the across-class version passed a
  plain shuffle (0/250) but only 2.4% / 6% (rho / loss) against within-class shuffles, because the strong
  2017 class also had high raw values.
  Each half alone does not ship: YPC vs mates worsens the tier penalty (.287 -> .397); receiving share
  alone worsens the no-pick tiers (.466 -> .557).

  Same session, no ship (116 tests, ~30 variables, 531 players, judged after the live grade):
  kick / punt returns, WR rushing, QB attempts and one-year-wonder flags, boom / dud / floor game rates,
  position order and gap to the previous pick at the position, high-school recruiting rating (about zero
  beyond JM), NFL.com grade (redundant once a November board pick is in), TE team pass attempts (watch),
  WR production weight (half / equal / none: +.005 to +.01 all-players, top-100 picks worse; left alone).
  College-teammate 'situation grade' +7 bonus: hindsight (teammates' later NFL careers); removed in v10.5
  the same day - numbers in the calcJM comment in app.js.
  Landing spot: no drafting-team input reaches JM (room / block / vacate adjustments are zero for all 535
  backtest players); a draft-day-situation-neutral career grade (incumbent at the position, NFL QBs) moves
  grades about 2 points and leaves model accuracy unchanged.
"""
import argparse
import bisect
import datetime
import json
import os
import re
import subprocess
import sys
import time
from collections import defaultdict

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
K = 0.3
REF_CLASSES = range(2017, 2025)
FIRST_CLASS = 2017
MIN_POOL = 8
CARRIES, OTHERS, TEAM_ATT = (40, 80), (25, 55), (100, 200)   # a season counts nothing at the first number, fully from the second


def nrm(s):
    s = re.sub(r"\b(jr\.?|sr\.?|ii|iii|iv|v)\b", "", (s or "").lower())
    return re.sub(r"[^a-z0-9]", "", s)


SCHOOL_ALIAS = {
    "mississippi": "olemiss", "southerncalifornia": "usc", "brighamyoung": "byu", "centralflorida": "ucf",
    "texassanantonio": "utsa", "southernmethodist": "smu", "louisianast": "lsu", "texaschristian": "tcu",
    "pitt": "pittsburgh", "northcarolinast": "ncst", "massachusetts": "umass", "connecticut": "uconn",
    "floridainternational": "fiu", "floridaintl": "fiu", "louisianalafayette": "louisiana", "ullafayette": "louisiana",
    "louisianamonroe": "ulmonroe", "ulm": "ulmonroe", "middletennesseest": "middletennessee", "middletenn": "middletennessee",
    "southernmississippi": "southernmiss", "appst": "appalachianst", "bostoncol": "bostoncollege", "miamifl": "miami",
    "miamioh": "miamioh", "nevadalasvegas": "unlv", "texaselpaso": "utep", "alabamabirmingham": "uab",
    "eastillinois": "easternillinois", "eastwashington": "easternwashington", "sanjosst": "sanjosest",
}


def tn(t):
    k = re.sub(r"[^a-z]", "", (t or "").lower().replace("é", "e").replace("state", "st").replace("&", ""))
    return SCHOOL_ALIAS.get(k, k)


def pull(year):
    sys.path.insert(0, ROOT)
    try:   # cfbd_config.py is git-ignored: in a worktree it lives in the main checkout
        common = subprocess.run(["git", "-C", ROOT, "rev-parse", "--git-common-dir"], capture_output=True, text=True).stdout.strip()
        if common:
            sys.path.insert(1, os.path.dirname(os.path.abspath(os.path.join(ROOT, common))))
    except OSError:
        pass
    import requests
    from cfbd_config import CFBD_API_KEY
    out = []
    for cat in ("passing", "rushing", "receiving"):
        r = requests.get("https://api.collegefootballdata.com/stats/player/season", params={"year": year, "category": cat},
                         headers={"Authorization": "Bearer " + CFBD_API_KEY}, timeout=120)
        r.raise_for_status()
        out += r.json()
        time.sleep(0.4)
    return out


def load_year(year, caches, refresh):
    cands = [os.path.join(c, n % year) for c in caches for n in ("_cfb_pstats_%d.json", "base_%d.json", "base_%d_full.json")]
    cands = [p for p in cands if os.path.exists(p)]
    if year in refresh or not cands:
        data = pull(year)
        with open(os.path.join(caches[0], "_cfb_pstats_%d.json" % year), "w", encoding="utf-8") as f:
            json.dump(data, f)
        return data
    return json.load(open(max(cands, key=os.path.getmtime), encoding="utf-8"))


def ramp(x, a, b):
    """Smooth 0 to 1 as x goes from a to b."""
    t = min(1.0, max(0.0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)


def place(sorted_vals, v):
    """Place in the pool, 0..1: a member lands on rank / (n - 1), a value between two members lands between them."""
    if len(sorted_vals) < 2:
        return 0.5
    i = bisect.bisect_left(sorted_vals, v)
    if i == 0 or i == len(sorted_vals):
        return 0.0 if i == 0 else 1.0
    lo, hi = sorted_vals[i - 1], sorted_vals[i]
    return (i - 1 + (v - lo) / (hi - lo)) / (len(sorted_vals) - 1)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--cache", action="append", default=[])
    ap.add_argument("--refresh", type=int, action="append", default=[])
    ap.add_argument("--players", default=os.path.join(ROOT, "scripts", "_rb_backfield_players.json"))
    ap.add_argument("--out", default=os.path.join(ROOT, "data", "jm_rb_backfield.js"))
    ap.add_argument("--debug", default="")
    ap.add_argument("--season-early", action="store_true", help="every drafted class as it stood before its last college season (scripts/jm_class_stage.js)")
    a = ap.parse_args()
    caches = a.cache or [os.path.join(ROOT, "scripts")]

    site = json.load(open(a.players, encoding="utf-8"))
    site = [p for p in site if p.get("cls") and int(p["cls"]) >= FIRST_CLASS]
    is_drafted = lambda p: (not p.get("college")) and isinstance(p.get("dr"), (int, float))
    last_class = max(int(p["cls"]) for p in site if is_drafted(p))
    max_class = max(int(p["cls"]) for p in site)
    last_year = lambda cls: cls - 2 if a.season_early and cls <= last_class else cls - 1

    PL = defaultdict(lambda: defaultdict(float))
    PPOS = {}
    BY = defaultdict(set)          # normalised name -> {(yr, team)}
    LINE = defaultdict(list)       # (yr, carries, rush yards) -> [(team, normalised name)]
    today = datetime.date.today()
    last_season = today.year if today.month >= 9 else today.year - 1
    for y in range(FIRST_CLASS - 4, min(max_class, last_season + 1)):
        for r in load_year(y, caches, a.refresh):
            try:
                v = float(r["stat"])
            except (TypeError, ValueError):
                continue
            k = (y, r["team"], nrm(r["player"]))
            PL[k][r["category"] + "_" + r["statType"]] = v
            PPOS[k] = r.get("position") or ""
            BY[nrm(r["player"])].add((y, r["team"]))
    TEAM = defaultdict(lambda: defaultdict(float))
    for (y, t, n), s in PL.items():
        T = TEAM[(y, t)]
        T["pass_att"] += s.get("passing_ATT", 0)
        if PPOS[(y, t, n)] == "RB":
            T["rb_car"] += s.get("rushing_CAR", 0)
            T["rb_yds"] += s.get("rushing_YDS", 0)
        if s.get("rushing_CAR", 0) >= 20:
            LINE[(y, int(s["rushing_CAR"]), int(s.get("rushing_YDS", 0)))].append((t, n))

    players = []
    unmatched = []
    for sp in site:
        name, cls = sp["name"], int(sp["cls"])
        k0 = nrm(name)
        last = nrm(name.split()[-1]) if nrm(name.split()[-1]) else k0
        ids, teams = set(), set()
        for s in sp["seasons"]:
            y, school = int(s["yr"]), tn(s["tm"])
            if not (cls - 6 <= y <= last_year(cls)):
                continue
            hit = [(t, k0) for (yy, t) in BY.get(k0, ()) if yy == y and tn(t) == school]         # same name, same school
            if not hit and s.get("ra", 0) >= 20:                                                   # same rushing line that season
                cand = LINE.get((y, int(s["ra"]), int(s["ry"])), [])
                hit = [c for c in cand if tn(c[0]) == school or last in c[1] or c[1][:3] == k0[:3]] or (cand if len(cand) == 1 else [])
            if not hit:                                                                            # same school, same last name
                hit = [(t, n) for (yy, t, n) in PL if yy == y and tn(t) == school and n.endswith(last) and n[:1] == k0[:1]]
            for t, n in hit[:1]:
                ids.add(n)
                teams.add(t)
        ss = sorted((y, t, n) for n in ids for (y, t) in BY.get(n, ()) if t in teams and cls - 6 <= y <= last_year(cls))
        if not ss:
            unmatched.append(name)
            continue
        num = den = 0.0
        ypta = []
        no_runs = no_catches = 1.0
        for y, t, n in ss:
            s = PL[(y, t, n)]
            car, yds = s.get("rushing_CAR", 0), s.get("rushing_YDS", 0)
            T = TEAM[(y, t)]
            mine = PPOS[(y, t, n)] == "RB"
            ocar, oyds = T["rb_car"] - (car if mine else 0), T["rb_yds"] - (yds if mine else 0)
            w = ramp(car, *CARRIES) * ramp(ocar, *OTHERS)
            if w:
                num += (yds / car - oyds / ocar) * car * w
                den += car * w
                no_runs *= 1 - w
            w = ramp(T["pass_att"], *TEAM_ATT)
            if w:
                ypta.append(s.get("receiving_YDS", 0) / T["pass_att"] * w)
                no_catches *= 1 - w
        if not den or not ypta:
            continue
        players.append({"name": name, "cls": cls, "drafted": is_drafted(sp), "ypc": num / den, "ypta": max(ypta),
                        "ev": (1 - no_runs) * (1 - no_catches)})

    ref = [p for p in players if p["drafted"] and p["cls"] in REF_CLASSES and p["ev"] >= 0.5]
    A = sorted(p["ypc"] for p in ref)
    B = sorted(p["ypta"] for p in ref)
    for p in players:
        p["avg"] = (place(A, p["ypc"]) + place(B, p["ypta"])) / 2
    G = sorted(p["avg"] for p in ref)
    by_cls = defaultdict(list)
    for p in players:
        by_cls[p["cls"]].append(p)
    pct, ev = {}, {}
    for cls, ps in by_cls.items():
        pool = [p for p in ps if p["ev"] >= 0.5 and (p["drafted"] or cls > last_class or a.season_early)]
        vals = sorted(p["avg"] for p in pool) if len(pool) >= MIN_POOL else G
        for p in ps:
            pct[p["name"]] = round(place(vals, p["avg"]), 3)
            if round(p["ev"], 3) < 1:
                ev[p["name"]] = round(p["ev"], 3)

    dump = lambda d: json.dumps(dict(sorted(d.items())), ensure_ascii=False, separators=(",", ":"))
    with open(a.out, "w", encoding="utf-8", newline="\n") as f:
        f.write("// AUTO-GENERATED by scripts/build_rb_backfield.py - do not edit by hand.\n"
                "// RB backfield context (college yards per carry vs his own backfield + receiving yards per team pass\n"
                "// attempt), ranked inside the draft class. ev = how much of it to believe (1 when missing). calcJM: up to\n"
                "// +-20 * k points on an S-curve in pct, times ev, RBs only.\n"
                "window.JM_RB_BACKFIELD = {built:%s,k:%s,pct:%s,ev:%s};\n" % (json.dumps(datetime.date.today().isoformat()), K, dump(pct), dump(ev)))
    print("site RBs %d | not found in CFBD: %d %s" % (len(site), len(unmatched), unmatched[:25]))
    print("reference pool (drafted RBs %d-%d): %d | RBs written: %d | classes: %s" % (
        REF_CLASSES[0], REF_CLASSES[-1], len(ref), len(pct), {c: len(v) for c, v in sorted(by_cls.items())}))
    if a.debug:
        json.dump(players, open(a.debug, "w", encoding="utf-8"), indent=0)


if __name__ == "__main__":
    main()
