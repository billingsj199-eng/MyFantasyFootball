#!/usr/bin/env python3
"""
freeze_ktc_real.py — one-time freeze of the REAL KeepTradeCut data we hold.

KTC moved its values behind robots-disallowed paths (/dynasty-rankings/player-pool
and /histories) around 2026-11-23, so no script may read KTC any more. From then on
the daily pull keeps the "KTC scale" going from FantasyCalc's market order
(pull_consensus_adp.py, Phase E). This script saves what we have from KTC itself:

  data/ktc_anchor.json        the last real KTC maps (base 1QB/SF + TE premium) —
                              the value curve and TE+/pick ratios the daily
                              FantasyCalc mapping reads.
  data/ktc_history_real.json  every real KTC daily point we ever published: the union
                              of all committed data/ktc_history.js versions up to the
                              last real day (later versions win on the same date).
                              build_ktc_history.py starts from this file.

Run once (already run on 2026-11-29); re-running gives the same files.

Usage: python scripts/freeze_ktc_real.py [--through 2026-11-23] [--commit 95c5cc13]
"""
import argparse
import json
import os
import re
import subprocess

REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MAPS = ('KTC_1QB', 'KTC_SF', 'KTC_TEP_1QB', 'KTC_TEPP_1QB', 'KTC_TEP_SF', 'KTC_TEPP_SF')


def git(*args):
    return subprocess.run(['git', '-C', REPO, *args], capture_output=True, text=True,
                          encoding='utf-8', check=True).stdout


def parse_var(text, var):
    m = re.search(r'\bvar\s+' + var + r'\s*=\s*', text)
    if not m:
        return None
    obj, _ = json.JSONDecoder().raw_decode(text, m.end())
    return obj


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--through', default='2026-11-23', help='last day of real KTC data')
    ap.add_argument('--commit', default='95c5cc13', help='commit holding the last real ktc_rankings.js')
    args = ap.parse_args()

    # 1. anchor = the last real KTC maps
    src = git('show', f'{args.commit}:data/ktc_rankings.js')
    anchor = {'date': args.through, 'commit': args.commit}
    for var in MAPS:
        m = parse_var(src, var)
        if not m:
            raise SystemExit(f'{var} missing in {args.commit}:data/ktc_rankings.js')
        anchor[var] = m
    with open(os.path.join(REPO, 'data', 'ktc_anchor.json'), 'w', encoding='utf-8', newline='\n') as f:
        json.dump(anchor, f, ensure_ascii=False, separators=(',', ':'))
    print(f'ktc_anchor.json: {len(anchor["KTC_SF"])} SF / {len(anchor["KTC_1QB"])} 1QB values from {args.commit}')

    # 2. real history = union of every committed ktc_history.js (oldest -> newest)
    shas = git('log', '--format=%H', '--', 'data/ktc_history.js').split()
    points = {'v1': {}, 'vsf': {}}       # key -> name -> date -> value
    for sha in reversed(shas):
        try:
            h = parse_var(git('show', f'{sha}:data/ktc_history.js').replace('window.KTC_HISTORY =', 'var KTC_HISTORY='), 'KTC_HISTORY')
        except (subprocess.CalledProcessError, ValueError):
            continue
        if not h or not h.get('dates'):
            continue
        dates = h['dates']
        for key in ('v1', 'vsf'):
            for name, series in (h.get(key) or {}).items():
                dst = points[key].setdefault(name, {})
                for d, v in zip(dates, series):
                    if v is not None and d <= args.through:
                        dst[d] = int(v)
    all_dates = sorted({d for key in points for s in points[key].values() for d in s})
    out = {'through': args.through, 'dates': all_dates, 'v1': {}, 'vsf': {}}
    for key in ('v1', 'vsf'):
        for name in sorted(points[key]):
            s = points[key][name]
            out[key][name] = [s.get(d) for d in all_dates]
    with open(os.path.join(REPO, 'data', 'ktc_history_real.json'), 'w', encoding='utf-8', newline='\n') as f:
        json.dump(out, f, ensure_ascii=False, separators=(',', ':'))
    print(f'ktc_history_real.json: {len(all_dates)} days ({all_dates[0]} .. {all_dates[-1]}), '
          f'{len(out["v1"])} 1QB / {len(out["vsf"])} SF players, '
          f'{os.path.getsize(os.path.join(REPO, "data", "ktc_history_real.json")) // 1024} KB')


if __name__ == '__main__':
    main()
