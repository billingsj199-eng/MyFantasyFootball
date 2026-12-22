"""Official weekly box scores (nflverse) -> data/.nflfastr_cache/official_weekly.json (git-ignored).

Reference file for scripts/fix_game_stats.js, the stats audit behind the Games page
(Fantasy Game, Elite Pull, Higher/Lower, Blind Rank, Career Path, Draft Battles, ...).
Two releases are kept because neither is perfect on its own:
  a = player_stats_<yr>.csv          (older release, 1999-2024; best for 1999-2000)
  b = stats_player_week_<yr>.csv     (current release, 1999-today)
Every position is kept, so "no row" really means the player had no stats that season.
Both lack the same three games of 1999 and 2000; scripts/games_nflverse_lacks.json fills them in.

Run:  python -I scripts/pull_official_game_stats.py
"""
import csv
import io
import json
import os
import sys
import urllib.request
from datetime import date

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'data', '.nflfastr_cache', 'official_weekly.json')
LACKS = os.path.join(ROOT, 'scripts', 'games_nflverse_lacks.json')
REL = 'https://github.com/nflverse/nflverse-data/releases/download/'
F = {
    'pc': ['completions'], 'pa': ['attempts'], 'py': ['passing_yards'], 'ptd': ['passing_tds'],
    'int': ['interceptions', 'passing_interceptions'], 'ra': ['carries'], 'ry': ['rushing_yards'],
    'rtd': ['rushing_tds'], 'rc': ['receptions'], 'rcy': ['receiving_yards'], 'rctd': ['receiving_tds'],
    'tgt': ['targets'], 'st': ['special_teams_tds', 'fumble_recovery_tds'],
    'fl': ['sack_fumbles_lost', 'rushing_fumbles_lost', 'receiving_fumbles_lost'],
    'tp': ['passing_2pt_conversions', 'rushing_2pt_conversions', 'receiving_2pt_conversions'],
}


def num(v):
    return float(v) if v not in ('', 'NA', None) else 0.0


def load(url):
    req = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0'})
    text = urllib.request.urlopen(req, timeout=120).read().decode('utf-8')
    out = {}
    for r in csv.DictReader(io.StringIO(text)):
        if r.get('season_type') != 'REG':
            continue
        g = {'wk': int(r['week']), 'tm': r.get('recent_team') or r.get('team') or '', 'opp': r.get('opponent_team') or ''}
        for k, cols in F.items():
            v = sum(num(r.get(c)) for c in cols)
            if v:
                g[k] = int(v) if v == int(v) else v
        p = out.setdefault(r['player_id'], {'n': r['player_display_name'], 'pos': r['position'], 'g': []})
        p['g'].append(g)
    return out


def add_games(res):
    """The games neither release has, into both (seasons keyed by year)."""
    with open(LACKS, encoding='utf-8') as f:
        more = {int(y): men for y, men in json.load(f).items() if y.isdigit()}
    for yr, men in more.items():
        for rel in res.values():
            for pid, m in men.items():
                p = rel[yr].setdefault(pid, {'n': m['n'], 'pos': m['pos'], 'g': []})
                have = {g['wk'] for g in p['g']}
                p['g'] = sorted(p['g'] + [g for g in m['g'] if g['wk'] not in have], key=lambda g: g['wk'])


def main():
    last = date.today().year if date.today().month >= 9 else date.today().year - 1
    res = {'a': {}, 'b': {}}
    for yr in range(1999, last + 1):
        res['b'][yr] = load(REL + 'stats_player/stats_player_week_%d.csv' % yr)
        if yr <= 2024:
            res['a'][yr] = load(REL + 'player_stats/player_stats_%d.csv' % yr)
        print(yr, len(res['b'][yr]), len(res['a'].get(yr, {})), flush=True)
    add_games(res)
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    with open(OUT, 'w', encoding='utf-8') as f:
        json.dump(res, f, separators=(',', ':'))
    print('wrote', OUT, round(os.path.getsize(OUT) / 1e6, 1), 'MB')


if __name__ == '__main__':
    sys.exit(main())
