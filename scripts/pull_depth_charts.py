"""ESPN depth charts (offense: QB / RB / WR / TE by rank, plus the special-teams kicker K) -> data/depth_charts_2026.js / .json.

Source: site.api.espn.com/apis/site/v2/sports/football/nfl/teams/<id>/depthcharts
(one call per team, athlete display names inline; the offensive formation
item — "3WR 1TE" etc. — carries qb/rb/wr/te with rank-ordered athletes).
ESPN depth charts are the site's starter authority elsewhere
(feedback_starters_espn_depth_charts), so they are the natural weight for
WHO absorbs a ruled-out teammate's touches in the sims.

  python scripts/pull_depth_charts.py        # write data/depth_charts_2026.js(.json)
  python scripts/pull_depth_charts.py --dry  # print summary, write nothing

Consumers: sim_lab/refresh_data.py copies the JSON into sim_lab/data/
sim_depth.js (window.SIM_DEPTH_2026) for the engine's vacated-opportunity
redistribution (depth rank weights the healthy group's share).

Output: window.DEPTH_2026 = {updated, src, teams: {ABBR: {QB: [names by rank],
RB: [...], WR: [...], TE: [...], K: [...]}}}
"""
import json
import os
import sys
import time
from datetime import datetime, timezone

import requests

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'data', 'depth_charts_2026.js')
OUT_JSON = os.path.join(ROOT, 'data', 'depth_charts_2026.json')
TEAMS_URL = 'https://site.api.espn.com/apis/site/v2/sports/football/nfl/teams?limit=40'
DEPTH_URL = 'https://site.api.espn.com/apis/site/v2/sports/football/nfl/teams/{id}/depthcharts'
# site.api.espn.com 403s browser-style UAs from scripts but serves curl's
# (same gotcha as pull_weather.py's scoreboard call) — keep it curl-like.
UA = {'User-Agent': 'curl/8.4.0'}
ABBR_FIX = {'WSH': 'WAS', 'JAC': 'JAX', 'LA': 'LAR', 'OAK': 'LV', 'SD': 'LAC'}
POS_KEYS = {'qb': 'QB', 'rb': 'RB', 'wr': 'WR', 'te': 'TE'}


def pull_team(tid):
    r = requests.get(DEPTH_URL.format(id=tid), headers=UA, timeout=30)
    r.raise_for_status()
    j = r.json()
    items = j.get('depthchart') or []
    # offensive formation = the item whose positions include a qb slot
    off = None
    for it in items:
        pos = it.get('positions') or {}
        if 'qb' in pos:
            off = it
            break
    if not off:
        return None
    out = {}
    # KICKER (2026-10-09, Jack "add kickers from depth charts too"): the Special Teams item's 'pk' slot -> K list.
    # The sim's membership follows the chart (a released preseason kicker stops projecting for his old team).
    for it in items:
        pk = (it.get('positions') or {}).get('pk')
        if pk:
            ks = [(a.get('displayName') or '').strip() for a in sorted(pk.get('athletes') or [], key=lambda a: a.get('rank') or 99)]
            ks = [k for k in ks if k]
            if ks:
                out['K'] = ks
            break
    positions = off.get('positions') or {}
    for key, label in POS_KEYS.items():
        # ESPN keys receivers by SLOT (wr1 / wr2 / wr3 in a 3WR set, wr1 / wr2
        # in 2WR sets), never a bare 'wr' (2026-09-11 fix: every team lacked a
        # WR list). Interleave the slots by depth: all slot starters first,
        # then every slot's second man, and so on.
        slots = [positions[key]] if positions.get(key) else                 [positions[k] for k in sorted(positions) if k.startswith(key) and k[len(key):].isdigit()]
        if not slots:
            continue
        ranked = []
        for sl in slots:
            ath = sorted(sl.get('athletes') or [], key=lambda a: a.get('rank') or 99)
            ranked.append([(a.get('displayName') or '').strip() for a in ath])
        names = []
        for depth in range(max(len(r) for r in ranked)):
            for r in ranked:
                if depth < len(r) and r[depth] and r[depth] not in names:
                    names.append(r[depth])
        if names:
            out[label] = names
    return out


def main():
    dry = '--dry' in sys.argv
    r = requests.get(TEAMS_URL, headers=UA, timeout=30)
    r.raise_for_status()
    teams = [(t['team']['id'], ABBR_FIX.get(t['team']['abbreviation'], t['team']['abbreviation']))
             for t in r.json()['sports'][0]['leagues'][0]['teams']]
    charts, todo, misses = {}, teams, []
    # ESPN drops a team now and then: ask again, then keep that team's last chart. Without it the sim
    # loses the players it only knows from the chart (2026-12-21 6:43 PM: no IND, so no Anthony Richardson).
    for wait in (0, 4, 10):
        time.sleep(wait)
        left, misses = [], []
        for tid, abbr in todo:
            try:
                dc = pull_team(tid)
                why = '' if dc else abbr
            except Exception as e:
                dc, why = None, f'{abbr}({e})'
            if dc:
                charts[abbr] = dc
            else:
                left.append((tid, abbr))
                misses.append(why)
            time.sleep(0.25)
        todo = left
        if not todo:
            break
    if len(charts) < 24:
        sys.exit(f'!! only {len(charts)} teams resolved ({", ".join(misses)}) — nothing written')
    kept = []
    if todo and os.path.exists(OUT_JSON):
        last = json.load(open(OUT_JSON, encoding='utf-8')).get('teams') or {}
        kept = [a for _, a in todo if last.get(a)]
        charts.update({a: last[a] for a in kept})
    charts = {a: charts[a] for _, a in teams if a in charts}
    print(f'{len(charts)} teams; misses: {", ".join(misses) or "none"}')
    for abbr in ('NE', 'SEA'):
        if abbr in charts:
            print(f'  {abbr} RB: {charts[abbr].get("RB", [])[:4]}  QB: {charts[abbr].get("QB", [])[:2]}  K: {charts[abbr].get("K", [])[:1]}')
    print(f'  kickers charted: {sum(1 for c in charts.values() if c.get("K"))} teams')
    if dry:
        return
    payload = {'updated': datetime.now(timezone.utc).isoformat(), 'src': 'espn depthcharts', 'teams': charts}
    body = ('// Auto-generated by scripts/pull_depth_charts.py — do not hand-edit.\n'
            '// ESPN offensive depth charts: QB/RB/WR/TE names by rank per team.\n'
            'window.DEPTH_2026 = ' + json.dumps(payload, separators=(',', ':'), ensure_ascii=False) + ';\n')
    old = open(OUT, encoding='utf-8').read() if os.path.exists(OUT) else ''
    open(OUT, 'w', encoding='utf-8', newline='\n').write(body)
    open(OUT_JSON, 'w', encoding='utf-8', newline='\n').write(
        json.dumps(payload, separators=(',', ':'), ensure_ascii=False))
    print(f'data/depth_charts_2026.js written ({len(body):,} bytes, {"changed" if body != old else "no change"})'
          + (f'; ESPN gave no chart for {", ".join(misses)}, last one kept for {", ".join(kept) or "none"}' if misses else ''))


if __name__ == '__main__':
    main()
