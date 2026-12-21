"""pull_devy_boards.py - early big board + mock draft spots for the devy class (the draft after next).

Writes data/devy_boards.js:

    window.DEVY_BOARDS = {"year":2028,"asOf":"2026-12-21","src":{"ndb":{...},"wf":{...}},
                          "players":{"Malachi Toney":[4,5], ...}}      # [big board rank, mock pick]

app.js shows it as the Board column of the DEVY list and on 2028 rows of the prospect model.
CONTEXT ONLY: calcJM never reads it. Tested 2026-12-21 on the 2018-2025 classes with boards from the same
point in the calendar (about 17 months before the draft), weights picked on seven classes and scored on the
eighth: agreement with the NFL career grade moves +.000 to +.011 (shuffled boards do as well 8.5% of the time).

SOURCES (Jack 2026-12-21: "only use frequently updated and reputable 2028 mocks/big boards")
    NFL Draft Buzz big board          nfldraftbuzz.com/positions/ALL/<page>/<year>
    Charlie Campbell's mock           walterfootball.com/draft<year>charlie.php and ..._1.php
A source that has not been updated for MAX_AGE days is left out until it is updated again.
NFL Mock Draft Database is not used here: it asks AI crawlers to stay out.

    python scripts/pull_devy_boards.py [--dry-run] [--no-bump]      (weekly: weekly_devy_refresh.ps1)
"""
import argparse
import datetime
import gzip
import html
import json
import os
import re
import sys
import time
import urllib.error
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.chdir(ROOT)
sys.path.insert(0, os.path.join(ROOT, "scripts"))
import refresh_devy_stats as rds  # noqa: E402  (load_combine incl. runtime stubs, bump_tag)

OUT = "data/devy_boards.js"
INDEX_HTML = "index.html"
UA = {"User-Agent": "Mozilla/5.0 (compatible; research-script)", "Accept-Encoding": "gzip"}
MAX_AGE = 60          # days without an update before a source is dropped
MAX_PAGES = 70
SKILL = ("QB", "RB", "WR", "TE")


def log(*a):
    print(*a, flush=True)


def get(url):
    for k in range(3):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=35) as r:
                b = r.read()
                return (gzip.decompress(b) if r.headers.get("Content-Encoding") == "gzip" else b).decode("utf-8", "replace")
        except urllib.error.HTTPError as e:
            if e.code in (403, 404, 451):
                return ""
        except OSError as e:
            log("  retry %s: %s" % (url, str(e)[:80]))
        time.sleep(2 + 3 * k)
    return ""


def key(name):
    """Same person across sites: no tag, punctuation or suffix ("Nolan-JamesJr" = "Nolan James Jr.")."""
    s = re.sub(r"\s+\((?:QB|RB|WR|TE)\)$", "", name or "")
    return re.sub(r"(?:jr|sr|ii|iii|iv)$", "", re.sub(r"[^a-z0-9]", "", s.lower()))


def clean(s):
    return re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", s))).strip()


def pull_ndb(year):
    """-> ([(rank, pos, key)], updated date). Names come from the link: long ones are cut on the page."""
    rows, seen, upd = [], set(), None
    for n in range(1, MAX_PAGES + 1):
        page = get("https://www.nfldraftbuzz.com/positions/ALL/%d/%d" % (n, year))
        if n == 1:
            m = re.search(r"LAST UPDATED:\s*(\d{1,2})/(\d{1,2})/(\d{4})", page, re.I)
            upd = datetime.date(int(m.group(3)), int(m.group(1)), int(m.group(2))) if m else None
        new = 0
        for m in re.finditer(r'<tr[^>]*data-href="[^"]*?/Player/([^"]+)"[^>]*>(.*?)</tr>', page, re.S):
            slug, body = m.group(1), m.group(2)
            rk = re.search(r"<i>\s*(\d+)\s*</i>", body)
            if slug in seen or not rk:
                continue
            seen.add(slug)
            new += 1
            cells = [clean(c) for c in re.findall(r"<td[^>]*>(.*?)</td>", body, re.S)]
            pos = next((c for c in cells if c in SKILL), None)
            if pos:
                rows.append((int(rk.group(1)), pos, key(re.split(r"-(?:[A-Z]{1,4})-", slug)[0])))
        if not new:
            break
        time.sleep(0.5)
    return rows, upd


def pull_campbell(year):
    """-> ([(pick, pos, key)], updated date)."""
    rows, upd = [], None
    for part in ("", "_1"):
        page = get("https://walterfootball.com/draft%dcharlie%s.php" % (year, part))
        txt = html.unescape(re.sub(r"<[^>]+>", "\n", re.sub(r"(?s)<(script|style)\b.*?</\1>", " ", page)))
        txt = re.sub(r"[ \t\xa0]+", " ", re.sub(r"\r", "", txt))
        if upd is None:
            m = re.search(r'"dateModified":"(\d{4})-(\d{2})-(\d{2})', page)   # the page's own last-changed date
            upd = datetime.date(*(int(x) for x in m.groups())) if m else None
        for m in re.finditer(r"\n\s*(\d{1,2})\.?\s*\n\s*[A-Z][^\n:]{3,40}:\s*([A-Z][A-Za-z.'\u2019\- ]+?)\s*\**\s*,\s*([A-Z0-9/\-]{1,6})\s*,", txt):
            if m.group(3) in SKILL:
                rows.append((int(m.group(1)), m.group(3), key(m.group(2))))
    return rows, upd


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--dry-run", action="store_true")
    ap.add_argument("--no-bump", action="store_true")
    a = ap.parse_args()
    today = datetime.date.today()
    rds._CUR_SEASON = rds.current_season(today)
    with open("app.js", encoding="utf-8") as f:
        year = int(re.search(r"const NEXT_CLASS = (\d{4});", f.read()).group(1)) + 1
    ours = {n: e for n, e in rds.load_combine().items() if e.get("devy") and e.get("eligYr") == year}
    log("%d devy players in the %d class" % (len(ours), year))

    src, players = {}, {}
    for sid, name, url, pull, least in (
            ("ndb", "NFL Draft Buzz big board", "https://www.nfldraftbuzz.com/positions/ALL/1/%d" % year, pull_ndb, 60),
            ("wf", "Charlie Campbell's mock draft (Walter Football)", "https://walterfootball.com/draft%dcharlie.php" % year, pull_campbell, 4)):
        rows, upd = pull(year)
        age = (today - upd).days if upd else None
        log("%s: %d QB/RB/WR/TE, updated %s (%s days ago)" % (name, len(rows), upd, age))
        if len(rows) < least or upd is None:
            log("FAILED: %s did not read right - file left as it was" % name)
            return 1
        if age > MAX_AGE:
            log("  left out: not updated for %d days" % age)
            continue
        src[sid] = {"name": name, "url": url, "updated": upd.isoformat()}
        for n, e in ours.items():
            hit = sorted(r for r in rows if r[2] == key(n) and r[1] == e.get("pos")) or sorted(r for r in rows if r[2] == key(n))
            if hit:
                players.setdefault(n, [None, None])[0 if sid == "ndb" else 1] = hit[0][0]
        miss = [r for r in rows if r[2] not in {key(n) for n in ours} and (sid == "wf" or r[0] <= 100)]
        if miss:
            log("  ranked there, not in our %d class: %s" % (year, ", ".join("%s %s #%d" % (r[2], r[1], r[0]) for r in miss)))
    log("on a board: %d of %d" % (len(players), len(ours)))
    body = json.dumps({"year": year, "asOf": today.isoformat(), "src": src, "players": dict(sorted(players.items()))}, ensure_ascii=False, separators=(",", ":"))
    out = ("// AUTO-GENERATED by scripts/pull_devy_boards.py - do not edit by hand.\n"
           "// Early boards for the devy class: name -> [big board rank, mock pick]. Context only, the JM grade never reads this.\n"
           "window.DEVY_BOARDS = %s;\n" % body)
    if a.dry_run:
        log(out[:1500])
        return 0
    old = open(OUT, encoding="utf-8").read() if os.path.exists(OUT) else ""
    strip = re.compile(r'"asOf":"[\d-]+"')
    if strip.sub("", old) == strip.sub("", out):
        log("no change")
        return 0
    with open(OUT, "w", encoding="utf-8", newline="\n") as f:
        f.write(out)
    log("wrote %s" % OUT)
    if not a.no_bump:
        with open(INDEX_HTML, encoding="utf-8", newline="") as f:
            page = f.read()
        new = rds.bump_tag(page, "devy_boards.js")
        if new != page:
            with open(INDEX_HTML, "w", encoding="utf-8", newline="") as f:
                f.write(new)
    return 0


if __name__ == "__main__":
    sys.exit(main())
