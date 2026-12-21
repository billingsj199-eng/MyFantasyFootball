"""Sync the CURRENT-season team in data/active_team_history.js to d.js.

Why (2026-09-24): ACTIVE_TEAM_HISTORY is built by build_active_team_history.py
from nflverse roster CSVs + d.js, but that full rebuild hasn't run since the
offseason (and the CSVs are no longer on disk), so every player who moved
after it ran still had his old team open-ended (y2=2099) — e.g. Kaleb Johnson
PIT 2025-2099 while d.js (daily roster refresh) has him in Green Bay. Team-by-
year lookups (_getTeamForPlayerYear, Compare splits, Fantasy Game team pools)
read this file first.

Past ranges already on file are never changed. Seasons a player PLAYED that no
range covers are filled in (2026-12-21): a veteran who joined d.js mid-season got
a 2026-only history, and the Fantasy Game reads nothing but this file for him, so
Andy Dalton was never a Bengal there. Teams come from his all_players.js season
rows, then nflverse's season rosters (downloaded only for years still missing;
offline = those years stay out until the next run).

The 2026 end, per d.js fantasy player (QB/RB/WR/TE/FB), mirroring what
the full builder would emit:
  - d.js team is a real team and differs from the range covering 2026:
      range started 2026  -> retarget it to the d.js team
      range started <2026 -> close it at 2025, append {d.js team, 2026, 2099}
  - no range covers 2026 (history ends 2025 or earlier) -> append 2026-2099
  - d.js team is FA / blank -> cap an open-ended range at 2025 (a history
    that only had a 2026 range is removed)
  - no history at all -> {d.js team, 2026, 2099}
Adjacent same-team ranges are folded back together.

Edits the file line by line (the builder's parse/emit drops the double-quoted
apostrophe keys like "Ja'Marr Chase"), so untouched lines stay byte-identical.
Dry run by default; --write rewrites the file (and bumps its index.html ?v=).
Safe to re-run any time. Runs daily inside scripts/daily_consensus_adp.ps1,
right after the roster sync rewrites d.js.
"""

import csv
import datetime
import io
import json
import re
import sys
import urllib.request
from collections import defaultdict
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from build_active_team_history import (D_JS, OUT_FILE, TEAM_FULL, FANTASY_POS, compress,  # noqa: E402
                                       load_d_players, normalize)
from update_rosters import baked_espn_ids  # noqa: E402

SEASON = 2026
OPEN = 2099
VALID = set(TEAM_FULL.values())
ALL_PLAYERS = OUT_FILE.parent / 'all_players.js'
NFLVERSE_ROSTER = 'https://github.com/nflverse/nflverse-data/releases/download/rosters/roster_{}.csv'
LINE_RE = re.compile(r"""^(\s*)(?:'((?:[^'\\]|\\.)+)'|"([^"]+)"):\s*\[(.*)\](,?)\s*$""")
RANGE_RE = re.compile(r"\{t:'((?:[^'\\]|\\.)+)',y1:(\d+),y2:(\d+)\}")


def parse_lines(text):
    """[(line, name|None, ranges|None)] for every line of the file."""
    out = []
    for ln in text.split('\n'):
        m = LINE_RE.match(ln)
        if not m:
            out.append([ln, None, None])
            continue
        name = (m.group(2) or '').replace("\\'", "'") or m.group(3)
        ranges = [{'t': r.group(1).replace("\\'", "'"), 'y1': int(r.group(2)), 'y2': int(r.group(3))}
                  for r in RANGE_RE.finditer(m.group(4))]
        out.append([ln, name, ranges])
    return out


def fmt_line(name, ranges, comma):
    key = f'"{name}"' if "'" in name else f"'{name}'"
    body = ','.join(f"{{t:'{r['t']}',y1:{r['y1']},y2:{r['y2']}}}" for r in ranges)
    return f'    {key}: [{body}]{comma}'


def fold(ranges):
    out = []
    for r in ranges:
        if out and out[-1]['t'] == r['t'] and out[-1]['y2'] == r['y1'] - 1:
            out[-1]['y2'] = r['y2']
        else:
            out.append(dict(r))
    return out


def sync_one(ranges, team):
    """Return the corrected range list (new list) for one player."""
    ranges = [dict(r) for r in ranges]
    cur = [r for r in ranges if r['y1'] <= SEASON <= r['y2']]
    if team not in VALID:
        # free agent / unknown: nothing open-ended into 2026
        for r in cur:
            if r['y1'] < SEASON:
                r['y2'] = SEASON - 1
        return [r for r in ranges if r['y1'] < SEASON]
    if len(cur) == 1 and cur[0]['t'] == team:
        cur[0]['y2'] = OPEN
        return fold(ranges)
    kept = []
    for r in ranges:
        if r['y1'] >= SEASON:
            continue                       # 2026+ ranges are rebuilt below
        if r['y2'] >= SEASON:
            r['y2'] = SEASON - 1           # close the stale open-ended team
        kept.append(r)
    kept.append({'t': team, 'y1': SEASON, 'y2': OPEN})
    return fold(kept)


def uncovered(info, ranges):
    """Past seasons he played in that no range covers."""
    return {c['yr'] for c in info['career'] if c.get('gp') and c.get('yr') and c['yr'] < SEASON
            and not any(r['y1'] <= c['yr'] <= r['y2'] for r in ranges)}


def past_teams(need, d_players):
    """need = {name: {years}} -> {name: {(year, team)}}. A year two same-named players
    of one position both played stays out unless the exact name settles it."""
    found, left = defaultdict(set), {n: set(ys) for n, ys in need.items()}

    def take(name, year, teams):
        if len(teams) == 1:
            found[name].add((year, teams.pop()))
            left[name].discard(year)

    text = ALL_PLAYERS.read_text(encoding='utf-8')
    by = defaultdict(list)
    for p in json.JSONDecoder().raw_decode(text[text.index('['):])[0]:
        by[normalize(p['name']), p['pos']].append(p)
    for name, years in need.items():
        men = by[normalize(name), d_players[name]['s']]
        for y in years:
            rows = [(p['name'], TEAM_FULL.get(c.get('tm') or '')) for p in men for c in p['career'] if c['yr'] == y]
            exact = {t for n, t in rows if n == name and t}
            take(name, y, exact or {t for _, t in rows if t})

    # nflverse by ESPN id first: it covers nicknames (Mitch / Mitchell Tinsley) and changed positions.
    ids = baked_espn_ids()
    by_id = {ids[n]: n for n in left if n in ids}
    want = {(normalize(n), d_players[n]['s']): n for n in left}
    for y in sorted({y for ys in left.values() for y in ys}):
        try:
            with urllib.request.urlopen(NFLVERSE_ROSTER.format(y), timeout=60) as r:
                rows = list(csv.DictReader(io.TextIOWrapper(r, encoding='utf-8')))
        except Exception as e:  # noqa: BLE001 - a second source; the year is tried again next run
            print(f'  nflverse roster {y} unavailable ({e})')
            continue
        men = defaultdict(dict)
        for row in rows:
            pos = 'RB' if row.get('position') == 'FB' else row.get('position')
            name = by_id.get(row.get('espn_id')) or want.get((normalize(row.get('full_name') or ''), pos))
            team = TEAM_FULL.get(row.get('team') or '')
            if name and team and y in left[name]:
                men[name].setdefault(row.get('gsis_id') or row['full_name'], set()).add(team)
        for name, ids in men.items():
            if len(ids) == 1:              # one man (a mid-season move lists him under both teams)
                found[name] |= {(y, t) for t in next(iter(ids.values()))}
                left[name].discard(y)
    # Last resort: the team on his own d.js season row.
    for name, ys in left.items():
        for y in sorted(ys):
            take(name, y, {TEAM_FULL[c['tm']] for c in d_players[name]['career'] if c['yr'] == y and c.get('tm') in TEAM_FULL})
    unknown = {n: sorted(ys) for n, ys in left.items() if ys}
    if unknown:
        print(f'  past team unknown: {", ".join(f"{n} {ys}" for n, ys in sorted(unknown.items()))}')
    return found


def main():
    write = '--write' in sys.argv
    d_players = load_d_players(D_JS.read_text(encoding='utf-8'))
    text = OUT_FILE.read_text(encoding='utf-8')
    rows = parse_lines(text)
    idx = {r[1]: i for i, r in enumerate(rows) if r[1]}
    fmt = lambda rs: ' -> '.join(f"{r['t']} {r['y1']}-{r['y2']}" for r in rs) if rs else '(removed)'

    moved, added = [], []
    for name, info in d_players.items():
        if info['s'] not in FANTASY_POS:
            continue
        team = info['t'] or ''
        if name not in idx:
            if team in VALID:
                added.append((name, [{'t': team, 'y1': SEASON, 'y2': OPEN}]))
            continue
        row = rows[idx[name]]
        new = sync_one(row[2], team)
        if new != row[2]:
            moved.append((name, row[2], new))
            row[2] = new
            row[0] = None                  # re-emit

    ranges_of = {r[1]: r[2] for r in rows if r[1]}
    ranges_of.update(dict(added))
    need = {n: ys for n, i in d_players.items() if i['s'] in FANTASY_POS and n in ranges_of
            for ys in [uncovered(i, ranges_of[n])] if ys}
    filled = past_teams(need, d_players) if need else {}
    for name, seasons in filled.items():
        full = fold(sorted(ranges_of[name] + compress(seasons), key=lambda r: (r['y1'], r['y2'])))
        if name in idx:
            row = rows[idx[name]]
            if not any(m[0] == name for m in moved):
                moved.append((name, row[2], full))
            row[2], row[0] = full, None
        else:
            next(a for a in added if a[0] == name)[1][:] = full

    print(f'{len(idx)} entries; {len(moved)} corrected, {len(added)} added, past seasons filled for {len(filled)}')
    for name, old, new in sorted(moved):
        print(f'  {name}: {fmt(old[-2:])}  =>  {fmt(new[-2:])}')
    for name, rs in sorted(added):
        print(f'  + {name}: {fmt(rs)}')
    if not write:
        print('(dry run - pass --write to rewrite data/active_team_history.js)')
        return
    if not moved and not added:
        return

    # entries = (name, ranges) in file order, new ones inserted alphabetically
    entries = [(r[1], r[2], r[0]) for r in rows if r[1] and r[2]]
    for name, rs in added:
        pos = next((i for i, e in enumerate(entries) if e[0].lower() > name.lower()), len(entries))
        entries.insert(pos, (name, rs, None))
    head = [r[0] for r in rows[:next(i for i, r in enumerate(rows) if r[1])]]
    tail = [r[0] for r in rows[max(i for i, r in enumerate(rows) if r[1]) + 1:]]
    body = []
    for i, (name, rs, orig) in enumerate(entries):
        comma = ',' if i < len(entries) - 1 else ''
        if orig is not None and orig.rstrip().endswith(',') == bool(comma):
            body.append(orig)
        else:
            body.append(fmt_line(name, rs, comma))
    OUT_FILE.write_text('\n'.join(head + body + tail), encoding='utf-8')
    print(f'Wrote {OUT_FILE}')
    bump_version()


def bump_version():
    """Point the index.html script tag at a fresh ?v= so sw.js/browsers
    fetch the new file (timestamped — same-day re-runs never collide)."""
    index = OUT_FILE.parent.parent / 'index.html'
    src = index.read_text(encoding='utf-8')
    stamp = datetime.datetime.now().strftime('%Y-%m-%d-%H%M')
    new, n = re.subn(r'(data/active_team_history\.js\?v=)[^"\']+', r'\g<1>' + stamp, src)
    if n:
        index.write_text(new, encoding='utf-8')
        print(f'  index.html: active_team_history.js ?v={stamp}')


if __name__ == '__main__':
    main()
