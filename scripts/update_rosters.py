#!/usr/bin/env python3
"""Sync d.js player team assignments ("t" field) with live NFL rosters.

Source: Sleeper's public players dump (https://api.sleeper.app/v1/players/nfl)
— one unauthenticated GET, refreshed by Sleeper daily. Team abbreviations are
mapped to the FULL team names d.js uses ("Washington Commanders"); a player
with no Sleeper team becomes "FA". DST rows are never touched.

Matching is name+position FIRST (normalized, Jr/III stripped, FB counted as
RB), against ACTIVE Sleeper records only. The ESPN id baked into _slImg is
only a tiebreaker / last-resort fallback — the 2026-08-04 headshot bake wrote
wrong ESPN ids for ~40 players (e.g. Kenneth Walker III carries the retired
WR Kenneth Walker's id), so it must never be the primary join key.

Contract fields (sal/cyr/out + cv/cn/cg/cs/cdead/csav) are left alone here: since
2026-10-08 scripts/build_player_contracts.py fills them from OverTheCap (Task
Scheduler "MFF Player Contracts").

Safety rails:
  * aborts if Sleeper returns < 2500 rostered players (bad/partial payload)
  * aborts if the diff proposes more than --max-changes (default 25) moves
  * splices "t" values surgically into the raw d.js text (no re-serialize),
    then re-parses the result and verifies every change landed before writing
  * a player Sleeper files under another name (Bam / Zonovan Knight) is looked up
    on ESPN's rosters by the ESPN id baked for him + the same last name
    (2026-12-21: Nathan "Nate" Carter sat at FA while on KC's practice squad)
  * still unmatched / ambiguous players are logged and left untouched

Side output (2026-12-21): a validated dump is saved as sleeper_nfl.json in the
repo root (git-excluded). export_sleeper_extension_data.py reads it for the draft
helpers AND the Sim Lab player list; the file had not been refreshed since
2026-07-16, so players cut in season (Aaron Rodgers PIT, Jauan Jennings MIN)
kept their old team and kept getting projections there.

Usage:
  python scripts/update_rosters.py            # fetch, diff, apply, bump ?v=
  python scripts/update_rosters.py --dry-run  # report only, change nothing
  python scripts/update_rosters.py --no-bump  # apply but skip the index.html
                                              # ?v= bump (pipeline mode: the
                                              # caller bumps once at the end)

Runs standalone or as Phase H of scripts/pull_consensus_adp.py (9am job).
"""

import argparse
import datetime
import json
import os
import re
import sys
from concurrent.futures import ThreadPoolExecutor

import requests

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
D_PATH = os.path.join(ROOT, 'data', 'd.js')
INDEX_FILE = os.path.join(ROOT, 'index.html')
ESPN_IDS_PATH = os.path.join(ROOT, 'data', 'headshot_espn_ids.js')
SLEEPER_JSON = os.path.join(ROOT, 'sleeper_nfl.json')
TODAY = datetime.date.today().isoformat()

SLEEPER_URL = 'https://api.sleeper.app/v1/players/nfl'
MIN_ROSTERED = 2500  # sanity floor: NFL offseason rosters carry ~2900 players
ESPN_ROSTER_URL = 'https://site.api.espn.com/apis/site/v2/sports/football/nfl/teams/{}/roster'
ESPN_TEAM_IDS = [*range(1, 31), 33, 34]

TEAM_FULL = {
    'ARI': 'Arizona Cardinals', 'ATL': 'Atlanta Falcons',
    'BAL': 'Baltimore Ravens', 'BUF': 'Buffalo Bills',
    'CAR': 'Carolina Panthers', 'CHI': 'Chicago Bears',
    'CIN': 'Cincinnati Bengals', 'CLE': 'Cleveland Browns',
    'DAL': 'Dallas Cowboys', 'DEN': 'Denver Broncos',
    'DET': 'Detroit Lions', 'GB': 'Green Bay Packers',
    'HOU': 'Houston Texans', 'IND': 'Indianapolis Colts',
    'JAX': 'Jacksonville Jaguars', 'KC': 'Kansas City Chiefs',
    'LAC': 'Los Angeles Chargers', 'LAR': 'Los Angeles Rams',
    'LV': 'Las Vegas Raiders', 'MIA': 'Miami Dolphins',
    'MIN': 'Minnesota Vikings', 'NE': 'New England Patriots',
    'NO': 'New Orleans Saints', 'NYG': 'New York Giants',
    'NYJ': 'New York Jets', 'PHI': 'Philadelphia Eagles',
    'PIT': 'Pittsburgh Steelers', 'SEA': 'Seattle Seahawks',
    'SF': 'San Francisco 49ers', 'TB': 'Tampa Bay Buccaneers',
    'TEN': 'Tennessee Titans', 'WAS': 'Washington Commanders',
}

# d.js name -> Sleeper full_name, for spellings that normalization can't bridge.
NAME_ALIASES = {
    'Kenneth Gainwell': 'Kenny Gainwell',
    'Josh Palmer': 'Joshua Palmer',
    'Chip Trayanum': 'DeaMonte Trayanum',
    'Matthew Hibner': 'Matt Hibner',
    'Romelo Brinson': 'Romello Brinson',
    'Nathan Carter': 'Nate Carter',
    'Bam Knight': 'Zonovan Knight',
    'Greg Desrosiers Jr.': 'Gregory Desrosiers',
    'Irv Charles': 'Irvin Charles',
    'Jalen Moreno-Cropper': 'Jalen Cropper',
}

FANTASY_POS = {'QB', 'RB', 'WR', 'TE', 'K', 'FB'}


def norm_name(n):
    n = n.lower()
    n = re.sub(r"[.'`-]", '', n)
    n = re.sub(r'\s+(jr|sr|ii|iii|iv|v)$', '', n.strip())
    return re.sub(r'\s+', ' ', n)


def norm_pos(p):
    return 'RB' if p == 'FB' else p


def fetch_sleeper():
    resp = requests.get(SLEEPER_URL, timeout=90)
    resp.raise_for_status()
    players = resp.json()
    rostered = sum(1 for p in players.values() if p.get('team'))
    print(f'  Sleeper: {len(players)} players, {rostered} rostered')
    if rostered < MIN_ROSTERED:
        raise RuntimeError(
            f'Sleeper payload suspicious ({rostered} rostered < {MIN_ROSTERED}) — aborting')
    return players


def build_indexes(players):
    """(by_name, by_espn) — active fantasy-position records only.

    Sleeper's dump contains "Duplicate Player" rows and inactive same-name
    retirees (the Kenneth Walker collision class); indexing active-only kills
    both. A d.js player whose only Sleeper record is inactive (mid-offseason
    retirement) simply goes unmatched and is left for manual handling.
    """
    by_name, by_espn = {}, {}
    by_name_any.clear()
    for p in players.values():
        if not p.get('active') or p.get('full_name') == 'Duplicate Player':
            continue
        pos = p.get('position')
        fn = p.get('full_name')
        # Any-position index for the fallback in match_player: Sleeper files
        # some fantasy players under another position (Travis Hunter is a DB
        # with WR eligibility, Velus Jones Jr. a WR we list at RB), so the
        # name+position join above never saw them and their team never moved.
        if fn and (pos in FANTASY_POS
                   or FANTASY_POS & set(p.get('fantasy_positions') or [])):
            by_name_any.setdefault(norm_name(fn), []).append(p)
        if pos not in FANTASY_POS:
            continue
        if fn:
            by_name.setdefault((norm_name(fn), norm_pos(pos)), []).append(p)
        if p.get('espn_id'):
            by_espn.setdefault(str(p['espn_id']), []).append(p)
    return by_name, by_espn


# norm name -> active Sleeper records with any fantasy eligibility (filled by
# build_indexes; module-level so match_player's signature stays unchanged).
by_name_any = {}


def espn_id_of(d):
    m = re.search(r'/full/(\d+)\.png', d.get('_slImg') or '')
    return m.group(1) if m else None


def match_player(d, by_name, by_espn):
    """Returns (sleeper_record | None, how)."""
    name = NAME_ALIASES.get(d['n'], d['n'])
    cands = by_name.get((norm_name(name), norm_pos(d.get('s'))), [])
    if len(cands) == 1:
        return cands[0], 'name'
    eid = espn_id_of(d)
    if len(cands) > 1:
        hits = [c for c in cands if str(c.get('espn_id')) == eid]
        if len(hits) == 1:
            return hits[0], 'name+espn'
        return None, 'ambiguous'
    if eid:
        hits = by_espn.get(eid, [])
        if len(hits) == 1:
            return hits[0], 'espn'
    # Last resort: exactly one active, fantasy-eligible Sleeper record carries
    # this name under a different position (two or more = leave it alone).
    hits = by_name_any.get(norm_name(name), [])
    if len(hits) == 1:
        return hits[0], 'name-anypos'
    return None, 'unmatched'


def save_sleeper(players):
    """Refresh sleeper_nfl.json (whole file or nothing: temp file + replace)."""
    tmp = SLEEPER_JSON + '.tmp'
    with open(tmp, 'w', encoding='utf-8') as f:
        json.dump(players, f, separators=(',', ':'))
    os.replace(tmp, SLEEPER_JSON)
    print(f'  saved {os.path.basename(SLEEPER_JSON)} ({os.path.getsize(SLEEPER_JSON) // 1024} KB)')


def fetch_espn_teams():
    """{ESPN athlete id: (name, full team name)} from the 32 live rosters."""
    def one(tid):
        r = requests.get(ESPN_ROSTER_URL.format(tid), timeout=30)
        r.raise_for_status()
        j = r.json()
        rows = [a for g in j.get('athletes') or [] for a in g.get('items') or []]
        if len(rows) < 40:
            raise RuntimeError(f'ESPN roster {tid} has only {len(rows)} players')
        return [(str(a['id']), a.get('fullName') or '', j['team']['displayName']) for a in rows]
    with ThreadPoolExecutor(8) as ex:
        return {i: (n, t) for rows in ex.map(one, ESPN_TEAM_IDS) for i, n, t in rows}


def baked_espn_ids():
    """{d.js name: ESPN athlete id} from data/headshot_espn_ids.js."""
    src = open(ESPN_IDS_PATH, encoding='utf-8').read()
    return {json.loads('"%s"' % n): i for n, i in
            re.findall(r'"((?:[^"\\]|\\.)*)":"(\d+)"', src[src.index('BAKED_ESPN_IDS'):])}


def espn_fallback(unmatched, d_arr):
    """Team moves for the rows Sleeper could not match. Returns (changes, still unmatched)."""
    baked = baked_espn_ids()
    rows = {(d.get('n'), d.get('s')): d for d in d_arr}
    ids = {who: baked.get(who[0]) or espn_id_of(rows[(who[0], who[1])]) for who in unmatched}
    if not any(ids.values()):
        return [], unmatched
    try:
        teams = fetch_espn_teams()
    except Exception as e:  # noqa: BLE001 - a second source: without it the rows stay as they are
        print(f'  !! ESPN rosters unavailable ({e}) - unmatched players left as-is')
        return [], unmatched
    changes, left = [], []
    for who in unmatched:
        name, pos, team = who
        hit = teams.get(ids[who] or '')
        if hit and norm_name(hit[0]).split()[-1] == norm_name(name).split()[-1] and hit[1] in TEAM_FULL.values():
            if hit[1] != team:
                changes.append({'n': name, 's': pos, 'old': team, 'new': hit[1], 'how': f'espn roster as {hit[0]}'})
        elif ids[who] and not hit and team in TEAM_FULL.values():
            # Sleeper retires a man's record when he leaves the league; ESPN has him on none of the 32 rosters either.
            changes.append({'n': name, 's': pos, 'old': team, 'new': 'FA', 'how': 'no active Sleeper record, on no ESPN roster'})
        else:
            left.append(who)
    return changes, left


def espn_agreement(d_arr, changes):
    """(agree, checked): how many d.js players would be on the same team (or on none) as on ESPN's rosters
    once `changes` are applied. Second opinion for a day with more moves than --max-changes."""
    teams, baked = fetch_espn_teams(), baked_espn_ids()
    new = {(c['n'], c['s']): c['new'] for c in changes}
    agree = checked = 0
    for d in d_arr:
        i = baked.get(d.get('n')) or espn_id_of(d)
        if d.get('s') == 'DST' or not i:
            continue
        team = new.get((d['n'], d['s']), d.get('t'))
        checked += 1
        agree += teams.get(i, ('', 'FA'))[1] == (team if team in TEAM_FULL.values() else 'FA')
    return agree, checked


def compute_changes(d_arr, by_name, by_espn):
    changes, unmatched, ambiguous = [], [], []
    for d in d_arr:
        if d.get('s') == 'DST' or not d.get('n'):
            continue
        p, how = match_player(d, by_name, by_espn)
        if p is None:
            (ambiguous if how == 'ambiguous' else unmatched).append(
                (d['n'], d.get('s'), d.get('t')))
            continue
        abbr = p.get('team')
        new_t = 'FA' if not abbr else TEAM_FULL.get(abbr)
        if new_t is None:  # legacy abbr (OAK etc.) — never write garbage
            print(f"  !! unknown team abbr {abbr!r} for {d['n']} — skipped")
            continue
        if new_t != d.get('t'):
            changes.append({'n': d['n'], 's': d.get('s'), 'old': d.get('t'),
                            'new': new_t, 'how': how})
    return changes, unmatched, ambiguous


def player_object_spans(src):
    """Char spans of each top-level object in D=[...], same brace/string
    walker inject_rankings.py uses."""
    start_m = re.search(r'\bD\s*=\s*\[', src)
    if not start_m:
        raise RuntimeError('Could not locate D=[ start in d.js')
    i = start_m.end()
    spans, depth, in_str, esc, obj_start = [], 0, False, False, None
    while i < len(src):
        c = src[i]
        if esc:
            esc = False
        elif in_str:
            if c == '\\':
                esc = True
            elif c == '"':
                in_str = False
        elif c == '"':
            in_str = True
        elif c == '{':
            if depth == 0:
                obj_start = i
            depth += 1
        elif c == '}':
            depth -= 1
            if depth == 0:
                spans.append((obj_start, i + 1))
        elif c == ']' and depth == 0:
            break
        i += 1
    return spans


def apply_changes(src, spans, d_arr, changes):
    """Splice new "t" values into the raw source, most-offset-first so earlier
    spans stay valid. Every change must find its exact "t":"<old>" literal."""
    by_name = {}
    for idx, d in enumerate(d_arr):
        by_name.setdefault((d.get('n'), d.get('s')), idx)
    edits = []
    for ch in changes:
        idx = by_name.get((ch['n'], ch['s']))
        if idx is None or idx >= len(spans):
            raise RuntimeError(f"lost track of {ch['n']} while splicing")
        edits.append((spans[idx], ch))
    for (s, e), ch in sorted(edits, key=lambda x: -x[0][0]):
        body = src[s:e]
        old_lit = '"t":' + json.dumps(ch['old'], ensure_ascii=False)
        new_lit = '"t":' + json.dumps(ch['new'], ensure_ascii=False)
        if body.count(old_lit) != 1:
            raise RuntimeError(
                f"expected exactly one {old_lit} in {ch['n']}'s object, "
                f"found {body.count(old_lit)}")
        src = src[:s] + body.replace(old_lit, new_lit, 1) + src[e:]
    return src


def parse_d(src):
    return json.JSONDecoder().raw_decode(src, src.index('['))[0]


def bump_version(fname=r'data/d\.js'):
    # Read index.html fresh right before bumping — other sessions bump ?v= too.
    html = open(INDEX_FILE, encoding='utf-8').read()
    pat = r'(' + fname + r'\?v=)([\w.-]+)'
    m = re.search(pat, html)
    if not m:
        print(f'  !! {fname} script tag not found in index.html — bump ?v= manually')
        return
    old = m.group(2)
    # Minute stamp like every other job (2026-12-21): bumping the last character of today's tag turned
    # "2026-12-21-1710" into "2026-12-211" every time, so a second change that day reused a cached tag.
    new = datetime.datetime.now().strftime('%Y-%m-%d-%H%M')
    html = re.sub(pat, r'\g<1>' + new, html)
    open(INDEX_FILE, 'w', encoding='utf-8').write(html)
    print(f'  index.html: {fname} ?v={old} -> ?v={new}')


def main():
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument('--dry-run', action='store_true',
                    help='report the diff, change nothing')
    ap.add_argument('--no-bump', action='store_true',
                    help='apply to d.js but skip the index.html ?v= bump')
    ap.add_argument('--max-changes', type=int, default=25,
                    help='more moves than this need ESPN\'s rosters to agree, else abort '
                         '(guards against a bad Sleeper payload; default 25)')
    args = ap.parse_args()

    print(f'Roster sync {TODAY} (Sleeper -> d.js)')
    players = fetch_sleeper()
    if not args.dry_run:
        save_sleeper(players)
    by_name, by_espn = build_indexes(players)

    src = open(D_PATH, encoding='utf-8').read()
    d_arr = parse_d(src)
    changes, unmatched, ambiguous = compute_changes(d_arr, by_name, by_espn)
    if unmatched:
        more, unmatched = espn_fallback(unmatched, d_arr)
        changes += more

    for who in unmatched:
        print(f'  no Sleeper match (left as-is): {who[0]} {who[1]} [{who[2]}]')
    for who in ambiguous:
        print(f'  ambiguous Sleeper match (left as-is): {who[0]} {who[1]} [{who[2]}]')

    if not changes:
        print('Rosters in sync — no changes.')
        return
    print(f'\n{len(changes)} team change(s):')
    for ch in changes:
        print(f"  {ch['n']} ({ch['s']}): {ch['old']} -> {ch['new']}  [{ch['how']}]")

    if len(changes) > args.max_changes:
        # Cut-down day and the first days of free agency beat any fixed limit, so ask ESPN (2026-12-21).
        agree, checked = espn_agreement(d_arr, changes)
        print(f'  more than --max-changes={args.max_changes}: ESPN rosters agree on {agree} of {checked} players')
        if agree < 0.9 * checked or checked < 300:
            raise RuntimeError(
                f'{len(changes)} changes exceeds --max-changes={args.max_changes} and ESPN does not back them '
                f'— refusing to auto-apply (rerun with a higher limit if real)')
    if args.dry_run:
        print('\nDry run — d.js not modified.')
        return

    spans = player_object_spans(src)
    if len(spans) != len(d_arr):
        raise RuntimeError(
            f'object walker found {len(spans)} entries, JSON parse found '
            f'{len(d_arr)} — refusing to splice')
    new_src = apply_changes(src, spans, d_arr, changes)

    # Verify before writing: re-parse and confirm every change landed.
    new_arr = parse_d(new_src)
    want = {(ch['n'], ch['s']): ch['new'] for ch in changes}
    for d in new_arr:
        key = (d.get('n'), d.get('s'))
        if key in want and d.get('t') != want[key]:
            raise RuntimeError(f'verification failed for {key[0]} — d.js not written')

    open(D_PATH, 'w', encoding='utf-8').write(new_src)
    print(f'\nWrote {len(changes)} change(s) to data/d.js')
    if not args.no_bump:
        bump_version()


if __name__ == '__main__':
    main()
