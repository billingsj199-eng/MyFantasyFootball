"""build_pff_inputs.py - what the JM prospect grade takes from PFF's college data, one method for every class (2026-12-22),
the class of undrafted players, and every school's NFL draft picks.

Writes data/pff_grades.js, read by buildProspectData and calcJM in app.js:
  _PFF_QB_GRADES / _PFF_WR_GRADES / _PFF_TE_GRADES   name -> film grade (QB: passing, WR and TE: overall offense)
  _PFF_RB_GRADES                                     name -> [rushing, overall offense]
  _PFF_FILM_KNOWN                                    name -> 0.01 to 0.99, only records thinner than one full season:
                                                     the grade counts that share of its weight, the rest is a blank
  _PFF_WR_TARGETS                                    name -> [contested catch rate, contested targets, target depth, targets]
  _PFF_TE_TARGETS                                    name -> [contested catch rate, contested targets, yards per route, routes]
  _JM_UDFA_CLASS                                     undrafted player -> the year he came out of college (getDraftYear in app.js)
  _JM_SCHOOL_PICKS                                   school -> its picks at [QB, RB, WR, TE], two digits each = the draft year
                                                     (grade with no pick yet: the 11 drafts that end two years before his own)

  Film grade = average of his college seasons before the draft, each counting more the more he played: nothing at the first
  number of SEASON below, all of it from the second. No cutoff: a 14th or a 16th target never switches a season on.
  Contested catches and yards per route = career totals. Target depth = mostly his last season (each earlier one x DEPTH_FADE).
  The counts travel with them, so calcJM can let small samples count less.
  Undrafted class = PFF's draft class, taken only when his last college season (the site's or PFF's) is the year before it. The site
  alone would list him in the year of his first NFL stats, up to five years late. PFF is wrong too for men who played in another
  league first: it has the year they signed (KaVontae Turpin 2022, last college season 2018). Those stay as the site has them, and
  everyone whose class does not follow his last college season is printed as "not confirmed". CHECKED_CLASS has the ones looked up by hand.
  Undrafted here but with a college season in his draft year or later, and yards that match = "STILL IN COLLEGE", an alert of the
  weekly job. Nothing moves by itself: somebody has to give him a devy entry in data/combine_data.js with his real class, and "yrAt",
  the day of the move (a class or pick typed in on the site before it no longer counts). The first six: 2026-12-22.

Players: every prospect the site grades with his college seasons, dumped from the real site code. PFF season files come
from scripts/pull_pff_ncaa.py (pbp_cache/pff/ncaa, 2014 on; --seasons pulls old ones). A player is tied to his PFF record
by name + the same yards in the same seasons, so namesakes never mix, then followed by PFF's own player id.

    node scripts/jm_rb_backfield_players.js --pos QB,RB,WR,TE --raw-class --out scripts/_pff_players.json
    python -I scripts/build_pff_inputs.py [--players FILE] [--fresh] [--bump]

Runs in the weekly devy refresh. A player who is not in this run keeps his last numbers (--fresh starts over). --raw-class lists
everyone in the class he has without _JM_UDFA_CLASS, so the men it moves off the page (before 2017) are checked again every week
too. The draft picks are nflverse's list, downloaded again when a new draft is over (May).

FINDINGS 2026-12-22 (1,236 drafted players 2010-2025, inside the finished v11 model; rank agreement with NFL careers)
  Film: three methods were mixed before. Classes to 2025: average of the seasons past a hard minimum (100 throws, 30 carries,
  15 targets). 2026 backs: their last season's rushing grade, and no overall grade - stored as 0 and graded as a zero for
  72 of 105. 2027 and 2028: the BEST season, and for backs the route grade where every other class has overall offense.
  The average clearly beats the best season for backs and receivers and ties it for quarterbacks and tight ends; the last
  season and recent-weighted averages never win. Gradual seasons score the same as the hard minimum. A back's route grade in
  place of overall: no gain; a 25% share of it +.002 (82% sure) - left out.
  Receiving: these came from wr_yprr.js, wr_contested.js and wr_adot.js - some classes best season, some last, some average,
  and blank for 60-odd 2026 receivers PFF does cover. Career yards per route +.008 for tight ends (90% sure) and +.016 with no
  pick yet (98%). Contested catches: even for receivers; new for tight ends at 8% of the grade, +.002 and +.010.
  The other 34 PFF numbers tried as an extra input (time to throw, big-time throws, elusiveness, yards after contact, drops,
  slot share, route grade ...) add nothing: picked on one half of the classes, none of them wins again on the other half.
  Tight ends' contested catches do, both ways round.
  School: the old count took every schoolmate who was drafted, also years after him, which nobody knows at the time, and was at
  95+ out of 100 for three quarters of the quarterbacks. Picks from drafts already held beat 94-100% of shuffled copies in 7 of
  8 checks (position x college finished / one season to go).
"""
import argparse
import csv
import datetime
import json
import os
import re
import unicodedata
import urllib.request
from collections import Counter, defaultdict

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PFF_NCAA = r"E:\MyFantasyFootball\pbp_cache\pff\ncaa"
OUT = os.path.join(ROOT, "data", "pff_grades.js")
PICKS = r"E:\MyFantasyFootball\pbp_cache\draft_picks.csv"
PICKS_URL = "https://github.com/nflverse/nflverse-data/releases/download/draft_picks/draft_picks.csv"
PICKS_FROM = 2005                                          # the first class graded on the site (2017) looks back this far
# position -> PFF file, volume column, grade column, (season counts from, counts fully)
SEASON = {"QB": ("passing", "attempts", "grades_pass", (30, 170)), "RB": ("rushing", "attempts", "grades_offense", (20, 80)),
          "WR": ("receiving", "targets", "grades_offense", (5, 25)), "TE": ("receiving", "targets", "grades_offense", (5, 25))}
YARDS = {"passing": "py", "rushing": "ry", "receiving": "rcy"}   # PFF file -> yards in the site's season rows
GROUP = {"HB": "RB", "FB": "RB", "WR": "WR", "TE": "TE", "QB": "QB"}
DEPTH_FADE = .3
# the draft list and the site spell some schools differently (compared as letters only, with St. = State)
SAME_SCHOOL = {"bostoncollege": "bostoncol", "ucf": "centralflorida", "uconn": "connecticut", "uab": "alabirmingham", "olemiss": "mississippi",
               "utep": "texaselpaso", "utsa": "texassanantonio", "miami": "miamifl", "ncstate": "northcarolinastate", "appstate": "appalachianstate",
               "middletennessee": "middletennstate", "middletennesseestate": "middletennstate", "southernmiss": "southernmississippi",
               "louisianalafayette": "louisiana", "lalafayette": "louisiana", "ulmonroe": "lamonroe", "stephenfaustin": "sfaustin",
               "samhouston": "samhoustonstate", "grambling": "gramblingstate", "southeastmissouristate": "semissouristate",
               "mcneese": "mcneesestate", "centralconnecticut": "centralconnecticutstate", "calpoly": "calpolysanluisobispo",
               "westmichigan": "westernmichigan", "eastillinois": "easternillinois", "eastwashington": "easternwashington"}
SAME_MAN = {"Andrew Ogletree": "Drew Ogletree"}   # listed under another name, and PFF has too few of his games to match on yards
# Undrafted, and PFF cannot confirm his class (none on file, or a college season is missing). These years are from the combine file and
# the NFL's list of first contracts, OK'd by Jack 2026-12-22.
CHECKED_CLASS = {
    "Bradley Sowell": 2012, "Tyler Bray": 2013, "Bernard Reedy": 2014, "David Fluellen": 2014, "Jake Kumerow": 2015, "Lawrence Thomas": 2016,
    "Fred Brown": 2017, "Chris Streveler": 2018, "D'Ernest Johnson": 2018, "Godwin Igwebuike": 2018, "Ishmael Hyman": 2018,
    "Jakob Johnson": 2018, "Jason Cabinda": 2018, "Rico Gafford": 2018, "Davion Davis": 2019, "Jacques Patrick": 2019,
    "Parker Hesse": 2019, "Chris Blair": 2021, "Ben VanSumeren": 2023}


def norm(name):
    s = unicodedata.normalize("NFKD", name).encode("ascii", "ignore").decode().lower().replace("-", " ")
    s = re.sub(r"\b(jr|sr|ii|iii|iv|v)\b", "", re.sub(r"[^a-z ]", "", s))
    return s.replace(" ", "")


def num(v):
    return float(v) if v not in (None, "") else None


def load_pff():
    """-> {player_id: {"name", "pos": Counter, "draft": year, "seasons": {year: {file: row}}}}"""
    men = {}
    for path in sorted(os.listdir(PFF_NCAA)):
        m = re.fullmatch(r"pff_ncaa_(passing|rushing|receiving)_(\d{4})\.csv", path)
        if not m:
            continue
        with open(os.path.join(PFF_NCAA, path), encoding="utf-8", newline="") as f:
            for r in csv.DictReader(f):
                man = men.setdefault(r["player_id"], {"name": r["player"], "pos": Counter(), "draft": None, "seasons": {}})
                man["pos"][GROUP.get(r["position"])] += 1
                if r.get("draft_season"):
                    man["draft"] = int(float(r["draft_season"]))
                keep = ("yards", "attempts", "targets", "grades_pass", "grades_run", "grades_offense", "routes",
                        "contested_targets", "contested_receptions", "avg_depth_of_target")
                man["seasons"].setdefault(int(m[2]), {})[m[1]] = {k: num(r.get(k)) for k in keep}
    return men


class Matcher:
    def __init__(self, men):
        self.men, self.by_name, self.by_yards = men, defaultdict(set), defaultdict(list)
        for i, man in men.items():
            self.by_name[norm(man["name"])].add(i)
            for y, files in man["seasons"].items():
                for file, r in files.items():
                    if r["yards"] is not None:
                        self.by_yards[(file, y, int(round(r["yards"])))].append(i)

    def agree(self, i, p):
        """Yards that match PFF's, and yards both sides have, over his seasons."""
        same = both = 0
        for s in p["seasons"]:
            files = self.men[i]["seasons"].get(s["yr"]) or {}
            for file, k in YARDS.items():
                mine, his = s.get(k) or 0, (files.get(file) or {}).get("yards")
                if abs(mine) < 20 or his is None or s["yr"] >= p["cls"]:
                    continue
                both += abs(mine)
                same += abs(mine) if abs(mine - his) <= max(12, .07 * abs(mine)) else 0
        return same, both

    def find(self, p):
        names = {norm(p["name"]), norm(SAME_MAN.get(p["name"], p["name"]))}
        found = sorted(((*self.agree(i, p), i) for n in names for i in self.by_name.get(n, ())), reverse=True)
        plays = lambda i: self.men[i]["pos"][p["pos"]] or (p["pos"] in ("WR", "TE") and self.men[i]["pos"]["WR"] + self.men[i]["pos"]["TE"])
        if found and found[0][0] and (len(found) < 2 or found[0][0] > 2 * found[1][0]):
            return found[0][2]
        # small schools PFF graded only in part: same name and position, and PFF has him in the same draft class
        near = 1 if found and not found[0][1] else 0
        ok = [i for _, _, i in found if plays(i) and self.men[i]["draft"] and abs(self.men[i]["draft"] - p["cls"]) <= near]
        if len(ok) == 1:
            return ok[0]
        if len(found) == 1 and plays(found[0][2]) and not self.men[found[0][2]]["draft"] and found[0][1] < 60:
            return found[0][2]   # not drafted yet and barely played
        # another first or last name: the same 150+ yards in the same season
        parts, votes = [norm(w) for w in p["name"].split() if norm(w)], Counter()
        file = SEASON[p["pos"]][0]
        for s in p["seasons"]:
            v = s.get(YARDS[file]) or 0
            if v < 150 or s["yr"] >= p["cls"] or not parts:
                continue
            off = int(max(5, .015 * v))
            for q in range(int(v) - off, int(v) + off + 1):
                for i in self.by_yards.get((file, s["yr"], q), ()):
                    n = norm(self.men[i]["name"])
                    if plays(i) and (n.endswith(parts[-1]) or (n.startswith(parts[0]) and self.men[i]["draft"] == p["cls"])):
                        votes[i] += v
        return votes.most_common(1)[0][0] if votes else None


def last_season(man, p):
    """His last college season, the site's or PFF's, whichever is later."""
    return max([s["yr"] for s in p["seasons"]] + list(man["seasons"] if man else ()), default=None)


def film(man, p):
    """-> (grade or [rushing, overall], share of a full season it rests on), or None"""
    file, volume, grade, (lo, hi) = SEASON[p["pos"]]
    rows = []
    for y, files in man["seasons"].items():
        r = files.get(file)
        if y >= p["cls"] or not r or r[grade] is None or (p["pos"] == "RB" and r["grades_run"] is None):
            continue
        w = min(1, max(0, ((r[volume] or 0) - lo) / (hi - lo)))
        if w:
            rows.append((w, r[grade], r["grades_run"]))
    total = sum(w for w, _, _ in rows)
    if total < .01:
        return None
    mean = lambda k: round(sum(r[0] * r[k] for r in rows) / total, 1)
    return ([mean(2), mean(1)] if p["pos"] == "RB" else mean(1)), min(1, round(total, 2))


def targets(man, p):
    """-> WR: [contested catch rate, contested targets, target depth, targets]; TE: the last two are yards per route, routes"""
    rows = [(y, files["receiving"]) for y, files in sorted(man["seasons"].items()) if y < p["cls"] and "receiving" in files]
    total = lambda k, of=None: int(sum(r[k] or 0 for _, r in rows if of is None or r[of]))
    contested, routes = total("contested_targets"), total("routes")
    rate = round(total("contested_receptions") / contested, 3) if contested else None
    if p["pos"] == "TE":
        return [rate, contested, round(total("yards", "routes") / routes, 2), routes] if routes else None
    deep = [(y, r["targets"], r["avg_depth_of_target"]) for y, r in rows if r["targets"] and r["avg_depth_of_target"] is not None]
    if not deep:
        return None
    w = [t * DEPTH_FADE ** (deep[-1][0] - y) for y, t, _ in deep]
    return [rate, contested, round(sum(a * d[2] for a, d in zip(w, deep)) / sum(w), 1), int(sum(d[1] for d in deep))]


def letters(school):
    s = unicodedata.normalize("NFKD", school or "").encode("ascii", "ignore").decode().lower()
    s = re.sub(r"[^a-z]", "", re.sub(r"\bst\b\.?", "state", s))
    return SAME_SCHOOL.get(s, s)


def draft_picks():
    """Every NFL pick, downloaded again once a new draft is over."""
    today = datetime.date.today()
    newest = today.year if today.month >= 5 else today.year - 1
    read = lambda: list(csv.DictReader(open(PICKS, encoding="utf-8", newline=""))) if os.path.exists(PICKS) else []
    rows = read()
    if not any(int(r["season"]) == newest for r in rows):
        try:
            urllib.request.urlretrieve(PICKS_URL, PICKS + ".new")
            os.replace(PICKS + ".new", PICKS)
            rows = read()
        except OSError as e:
            print("draft picks: download failed,", e)
        if not any(int(r["season"]) == newest for r in rows):
            print("WARNING: no picks of the %d draft yet" % newest)
    return rows


def school_picks(players):
    """-> {school as _normSchool() in app.js writes it: [QB, RB, WR, TE]}, each a string of two-digit draft years"""
    by = defaultdict(lambda: [[], [], [], []])
    for r in draft_picks():
        pos = "RB" if r["position"] == "FB" else r["position"]
        if pos in SEASON and int(r["season"]) >= PICKS_FROM:
            by[letters(r["college"])][list(SEASON).index(pos)].append("%02d" % (int(r["season"]) % 100))
    norm_js = open(os.path.join(ROOT, "data", "school_norm.js"), encoding="utf-8").read()
    same = json.loads(re.search(r"_SCHOOL_NORM\s*=\s*(\{.*?\});", norm_js, re.S)[1])
    out, none = {}, set()
    for name in {p.get("school") for p in players} - {None, "", "\u2014"}:
        key = re.sub(r"[.\s]", "", same.get(name, name).lower())
        if letters(name) in by:
            out[key] = ["".join(sorted(y)) for y in by[letters(name)]]
        else:
            none.add(name)
    print("schools with NFL picks: %d, without: %d (%s)" % (len(out), len(none), ", ".join(sorted(none))))
    return out


KEYS = ("_PFF_QB_GRADES", "_PFF_WR_GRADES", "_PFF_TE_GRADES", "_PFF_RB_GRADES", "_PFF_FILM_KNOWN", "_PFF_WR_TARGETS", "_PFF_TE_TARGETS",
        "_JM_UDFA_CLASS", "_JM_SCHOOL_PICKS")


def read_old():
    txt = open(OUT, encoding="utf-8").read()
    out = {}
    for key in KEYS:
        m = re.search(r"window\.%s\s*=\s*(\{.*?\});" % key, txt, re.S)
        out[key] = json.loads(m[1]) if m else {}
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--players", default=os.path.join(ROOT, "scripts", "_pff_players.json"))
    ap.add_argument("--fresh", action="store_true", help="drop players who are not in this run")
    ap.add_argument("--bump", action="store_true", help="bump the ?v= in index.html when the file changed")
    ap.add_argument("--out", default=OUT)
    ap.add_argument("--season-early", action="store_true", help="every drafted class as it stood before its last college season (scripts/jm_class_stage.js)")
    a = ap.parse_args()
    players = json.load(open(a.players, encoding="utf-8"))
    matcher = Matcher(load_pff())
    new = {k: {} for k in KEYS} if a.fresh else read_old()
    hits = [(p, matcher.find(p)) for p in players if p["pos"] in SEASON and p["cls"]]
    found = Counter(p["pos"] for p, i in hits if i)
    if sum(found.values()) < .6 * len(players):
        raise SystemExit("only %d of %d players matched - nothing written" % (sum(found.values()), len(players)))
    for p, i in hits:
        for k, t in new.items() if i else ():
            if k != "_JM_SCHOOL_PICKS":
                t.pop(p["name"], None)
    unsure, playing = [], []
    for p, i in hits:   # before the film: that takes the seasons ahead of his class
        new["_JM_UDFA_CLASS"].pop(p["name"], None)
        if p["dr"] != "U":
            continue
        man, last = matcher.men.get(i), last_season(matcher.men.get(i), p)
        cls = CHECKED_CLASS.get(p["name"]) or (man and man["draft"] == last + 1 and man["draft"])
        if cls and cls <= p["cls"]:
            p["cls"] = new["_JM_UDFA_CLASS"][p["name"]] = cls
        elif man and last >= p["cls"] and matcher.agree(i, p)[0] >= 100:
            playing.append("%s (%s) class %d, played in %d" % (p["name"], p["pos"], p["cls"], last))
        elif last and last + 1 != p["cls"]:
            unsure.append("%s %d (last college season %d, PFF class %s)" % (p["name"], p["cls"], last, man and man["draft"]))
    if a.season_early:
        drafted = max(p["cls"] for p, _ in hits if isinstance(p["dr"], int) and not p["college"])
        for p, _ in hits:
            p["cls"] -= p["cls"] <= drafted
    for p, i in hits:
        if not i:
            continue
        f = film(matcher.men[i], p)
        if f:
            new["_PFF_%s_GRADES" % p["pos"]][p["name"]] = f[0]
            if f[1] < 1:
                new["_PFF_FILM_KNOWN"][p["name"]] = f[1]
        r = targets(matcher.men[i], p) if p["pos"] in ("WR", "TE") else None
        if r:
            new["_PFF_%s_TARGETS" % p["pos"]][p["name"]] = r
    new["_JM_SCHOOL_PICKS"] = school_picks(players) or new["_JM_SCHOOL_PICKS"]
    lines = ["// PFF college numbers and school draft records for the JM grade - written by scripts/build_pff_inputs.py, do not edit by hand"]
    for key, t in new.items():
        rows = ",\n".join("%s:%s" % (json.dumps(n, ensure_ascii=False), json.dumps(v, separators=(",", ":"))) for n, v in sorted(t.items()))
        lines.append("window.%s={%s};" % (key, rows))
    txt = "\n".join(lines) + "\n"
    print("matched to PFF:", dict(found), "| thin film", len(new["_PFF_FILM_KNOWN"]), "| no PFF record", len(hits) - sum(found.values()))
    print("undrafted classes: %d on file | not confirmed: %s" % (len(new["_JM_UDFA_CLASS"]), ", ".join(unsure)))
    if playing:
        print("STILL IN COLLEGE: " + "; ".join(playing))
    if os.path.exists(a.out) and open(a.out, encoding="utf-8").read() == txt:
        print("no change")
        return
    with open(a.out, "w", encoding="utf-8", newline="\n") as f:
        f.write(txt)
    if a.bump:
        path = os.path.join(ROOT, "index.html")
        html = open(path, encoding="utf-8", newline="").read()
        cur = re.search(r"pff_grades\.js\?v=([\w.-]+)", html)[1]
        today = datetime.date.today().isoformat()
        tag = today if not cur.startswith(today) else today + "f" + datetime.datetime.now().strftime("%H%M%S")
        with open(path, "w", encoding="utf-8", newline="") as f:
            f.write(html.replace("pff_grades.js?v=" + cur, "pff_grades.js?v=" + tag))
        print("bumped pff_grades.js ?v=", cur, "->", tag)


if __name__ == "__main__":
    main()
