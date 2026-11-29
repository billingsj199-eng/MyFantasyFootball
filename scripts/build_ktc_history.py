#!/usr/bin/env python3
"""
build_ktc_history.py — daily KeepTradeCut value history for the dynasty TREND view.

The 9am consensus job commits data/ktc_rankings.js every day (since
2026-06-17), so git already holds a daily KTC history. This rebuilds it in full
on every run (self-healing — a missed day fills in next run): the last commit
of each day + today's working-tree file.

Output: data/ktc_history.js (lazy-loaded by the rankings TREND view)
    window.KTC_HISTORY = {
      updated, dates: ['2026-06-17', ...],
      v1:  {name: [value per date | null]},   # 1QB
      vsf: {name: [...]},                     # Superflex
    }
Players kept: anyone in the top KEEP of either format on any day (picks and
devy entries included — they are on the dynasty boards too).
Also bumps <meta name="mff-ktc-hist-v"> in index.html when the file changes.

Since 2026-11-29 the real KTC days come from data/ktc_history_real.json (frozen by
scripts/freeze_ktc_real.py); days after 2026-11-23 are the KTC scale carried on from
FantasyCalc's order by the daily pull. No request goes to keeptradecut.com.

Usage: python scripts/build_ktc_history.py [--keep 450]
"""
import argparse
import datetime
import json
import os
import re
import subprocess

REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = 'data/ktc_rankings.js'
OUT = os.path.join(REPO, 'data', 'ktc_history.js')
IDX = os.path.join(REPO, 'index.html')


def parse_maps(text):
    out = {}
    for var in ('KTC_1QB', 'KTC_SF'):
        m = re.search(r'\bvar\s+' + var + r'\s*=\s*', text)
        if not m:
            continue
        obj, _ = json.JSONDecoder().raw_decode(text, m.end())
        out[var] = {k: v for k, v in obj.items() if isinstance(v, (int, float))}
    return out


REAL = os.path.join(REPO, 'data', 'ktc_history_real.json')


def merge_real_ktc(snaps):
    """Fold the frozen REAL KTC history (data/ktc_history_real.json, from
    scripts/freeze_ktc_real.py) into snaps; real KTC wins on its own dates.
    Replaces the old daily read of keeptradecut.com/dynasty-rankings/histories,
    which robots.txt disallows since ~2026-11-23. Returns the last real day."""
    real = json.load(open(REAL, encoding='utf-8'))
    for out_key, var in (('v1', 'KTC_1QB'), ('vsf', 'KTC_SF')):
        for name, series in real[out_key].items():
            for d, v in zip(real['dates'], series):
                if v is not None:
                    snaps.setdefault(d, {}).setdefault(var, {})[name] = int(v)
    return real['through'], len(real['dates'])


def git(*args):
    return subprocess.run(['git', '-C', REPO, *args], capture_output=True, text=True, encoding='utf-8', check=True).stdout


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--keep', type=int, default=450)
    args = ap.parse_args()

    log = git('log', '--format=%H %cd', '--date=short', '--', SRC).strip().splitlines()
    by_day = {}
    for line in reversed(log):              # oldest -> newest; later commits overwrite the day
        sha, day = line.split()
        by_day[day] = sha
    snaps = {}
    for day, sha in sorted(by_day.items()):
        try:
            maps = parse_maps(git('show', f'{sha}:{SRC}'))
        except (subprocess.CalledProcessError, ValueError):
            continue
        if maps.get('KTC_1QB'):
            snaps[day] = maps
    today = datetime.date.today().isoformat()
    cur = parse_maps(open(os.path.join(REPO, SRC), encoding='utf-8').read())
    if cur.get('KTC_1QB'):
        snaps[today] = cur

    # Real KTC history through the last real day (KTC's own daily site history,
    # Apr 2026 on, merged over our snapshots — frozen when KTC blocked automated
    # reads). Later days come from the daily ktc_rankings.js commits, which since
    # then carry the KTC scale from FantasyCalc's order (KTC_SOURCE in that file).
    through, n_real = merge_real_ktc(snaps)
    print(f'real KTC history: {n_real} days through {through}')

    dates = sorted(snaps)
    # Size: every day for the last 45, every 3rd day before that (3- and 6-month
    # charts don't need daily points; ~halves the lazy-loaded file).
    if dates:
        last = datetime.date.fromisoformat(dates[-1])
        old = [d for d in dates if (last - datetime.date.fromisoformat(d)).days > 45]
        dates = old[::3] + [d for d in dates if (last - datetime.date.fromisoformat(d)).days <= 45]
    keep = set()
    for d in dates:
        for var in ('KTC_1QB', 'KTC_SF'):
            m = snaps[d].get(var) or {}
            keep.update(k for k, _ in sorted(m.items(), key=lambda kv: -kv[1])[:args.keep])
    hist = {'updated': datetime.datetime.now().strftime('%Y-%m-%d %H:%M'), 'dates': dates, 'v1': {}, 'vsf': {}}
    for out_key, var in (('v1', 'KTC_1QB'), ('vsf', 'KTC_SF')):
        for name in sorted(keep):
            series = [(snaps[d].get(var) or {}).get(name) for d in dates]
            if any(v is not None for v in series):
                hist[out_key][name] = [int(v) if v is not None else None for v in series]

    body = ('// KTC daily value history — built by scripts/build_ktc_history.py from the daily\n'
            '// data/ktc_rankings.js commits. Do not hand-edit.\n'
            'window.KTC_HISTORY = ' + json.dumps(hist, separators=(',', ':'), ensure_ascii=False) + ';\n')
    old = open(OUT, encoding='utf-8').read() if os.path.exists(OUT) else ''
    # ignore the 'updated' stamp when deciding whether anything changed
    strip = lambda s: re.sub(r'"updated":"[^"]*",', '', s)
    if strip(old) == strip(body):
        print(f'ktc history unchanged ({len(dates)} days)')
        return
    with open(OUT, 'w', encoding='utf-8', newline='\n') as f:
        f.write(body)
    html = open(IDX, encoding='utf-8').read()
    # date + time: a second rebuild the same day must still bust the cached file
    stamp = datetime.datetime.now().strftime('%Y-%m-%d-%H%M')
    new = re.sub(r'(<meta name="mff-ktc-hist-v" content=")[^"]*(")', r'\g<1>' + stamp + r'\g<2>', html)
    if new != html:
        with open(IDX, 'w', encoding='utf-8', newline='') as f:
            f.write(new)
    print(f'wrote {OUT}: {len(dates)} days ({dates[0]} .. {dates[-1]}), '
          f'{len(hist["v1"])} 1QB / {len(hist["vsf"])} SF players, {os.path.getsize(OUT) // 1024} KB')


if __name__ == '__main__':
    main()
