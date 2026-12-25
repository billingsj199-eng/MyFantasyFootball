"""Add the standard efficiency correction to Sim Lab's 2026 D/ST profiles.

fit.py in the Week 16 D/ST study exports the pre-2026 slopes. Only completed
prior weeks enter the rates. The final three regular-season slates have no byes.
"""
from datetime import datetime, timezone, timedelta
import json
from pathlib import Path
import subprocess

import numpy as np
import pandas as pd

HERE = Path(__file__).resolve().parent
SITE = HERE.parent / 'MyFantasyFootball Files'
FIT = HERE / 'dst_efficiency_2026.json'
KEYS = ['week', 'defteam', 'posteam']
FEATURES = ['passEPA_db', 'rushEPA_rush', 'explosive_plays', 'paErr_games', 'err_games']


def pregame_totals(week, fit, schedule):
    """The frozen Tuesday lines are scoring benchmarks, never forecasts of future scores."""
    archived = fit['lines'].get(str(week))
    if archived:
        return archived['offense']
    # Week 17 is the only remaining input for the Week 18 profile. Take the
    # archive as of Wednesday 00:00 ET, matching the study's Tuesday cutoff.
    first = min(datetime.fromisoformat(t) for t in schedule[str(week)].values())
    cutoff = (first - timedelta(days=(first.weekday()-2) % 7)).replace(
        hour=5, minute=0, second=0, microsecond=0)
    if cutoff >= first:
        raise ValueError('D/ST line cutoff must precede kickoff')
    def git(*args):
        return subprocess.check_output(['git', '-C', str(SITE), *args], timeout=20)
    path = 'data/betting_lines_2026.json'
    rev = git('log', '-1', '--format=%H', '--before='+cutoff.isoformat(), '--', path).decode().strip()
    if not rev:
        raise ValueError('Missing Tuesday line archive')
    totals = json.loads(git('show', rev+':'+path))['gameTotals']
    result = {}
    for key, market in totals.items():
        if key.startswith(f'W{week}_'):
            _, away, home = key.split('_')
            result[home] = (market['total']-market['spread'])/2
            result[away] = (market['total']+market['spread'])/2
    return result


def efficiency_games(plays):
    """Aggregate raw EPA and explosive plays with exactly the study's denominators."""
    passes = plays[plays.qb_dropback.eq(1)].copy()
    passes['passEPA'] = passes.epa.clip(-3, 3)
    passing = passes.groupby(KEYS).agg(db=('epa', 'size'), passEPA=('passEPA', 'sum'))
    plays = plays[plays.play_type.isin(['run', 'pass'])].copy()
    plays['rush'] = plays.qb_dropback.eq(0).astype(int)
    plays['rushEPA'] = plays.rush * plays.epa.clip(-3, 3)
    plays['explosive'] = plays.yards_gained.ge(20).astype(int)
    scrimmage = plays.groupby(KEYS).agg(plays=('epa', 'size'), rush=('rush', 'sum'),
                                       rushEPA=('rushEPA', 'sum'), explosive=('explosive', 'sum'))
    return passing.join(scrimmage, how='left').reset_index()


def corrections(history, fit):
    """Return each team's [offense faced, own defense] contributions, in fantasy points."""
    league = history.sum(numeric_only=True)
    parts = []
    if fit['features'] != FEATURES:
        raise ValueError('Unexpected D/ST feature order')
    for role, team in [('o', 'posteam'), ('d', 'defteam')]:
        sums = history.groupby(team).sum(numeric_only=True)
        contribution = pd.Series(0., index=sums.index)
        for key, slope in zip(FEATURES, fit['slopes'][role], strict=True):
            num, den = key.split('_')
            prior = fit['priorGames'] * league[den] / league.games
            rate = (sums[num] - sums[den] * (league[num]/league[den])) / (sums[den]+prior)
            contribution += rate * slope
        # Center once per side. Every team appears once in both roles in W16–18.
        parts.append(contribution - contribution.mean())
    data = pd.concat(parts, axis=1)
    if len(data) != 32 or not np.isfinite(data.to_numpy()).all():
        raise ValueError('Incomplete D/ST efficiency features')
    return {team: [float(a), float(b)] for team, (a,b) in zip(data.index, data.to_numpy())}


def build(plays, now=None):
    now = now or datetime.now(timezone.utc)
    fit = json.loads(FIT.read_text(encoding='utf8'))
    schedule = json.loads((HERE/'data/kickoffs_2026.json').read_text(encoding='utf8'))
    text = (SITE/'data/dst_weekly.js').read_text(encoding='utf-8-sig')
    logs = json.JSONDecoder().raw_decode(text.split('window.DST_WEEKLY = ', 1)[1].lstrip())[0]
    if fit['season'] != 2026 or fit['fitYears'][-1] >= 2026 or len(logs) != 32:
        raise ValueError('Invalid D/ST season or fit')
    scores = {(r['wk'], team): r for team, years in logs.items() for r in years.get('2026', [])}
    games = efficiency_games(plays)
    history, weeks = [], {}
    for w in range(1, 18):
        kickoffs = schedule.get(str(w), {})
        if not kickoffs or now.timestamp() < max(datetime.fromisoformat(t).timestamp() for t in kickoffs.values())+21600:
            break
        g = games.loc[games.week.eq(w)].copy()
        sides = set(kickoffs)
        if (len(g) != len(sides) or set(g.defteam) != sides or set(g.posteam) != sides
                or not all((w,t) in scores for t in sides)):
            break  # Waiting for both weekly sources. Never accept a partial slate.
        totals = pregame_totals(w, fit, schedule)
        if not sides.issubset(totals):
            raise ValueError(f'Incomplete Week {w} implied totals')
        results = [scores[w,t] for t in g.defteam]
        aliases = {'LA': 'LAR', 'WSH': 'WAS', 'JAC': 'JAX'}
        opponents = [r['opp'].lstrip('@') for r in results]
        if any(aliases.get(t, t) != opp for t,opp in zip(opponents,g.posteam)):
            raise ValueError(f'Mismatched Week {w} opponents')
        implied = g.posteam.map(totals)
        g['paErr'] = [r['pa'] for r in results] - implied
        g['err'] = [r['fpts'] for r in results] - (16.2 - .436*implied)
        g['games'] = 1.
        history.append(g)
        if w+1 >= fit['firstWeek']:
            weeks[w+1] = corrections(pd.concat(history, ignore_index=True), fit)
    if not weeks:
        raise ValueError('D/ST efficiency needs the full Week 15 history')
    return dict(through=max(weeks)-1, weeks=weeks)
