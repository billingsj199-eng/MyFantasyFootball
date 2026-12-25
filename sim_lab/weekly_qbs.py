"""Pregame QB profiles for an injury replacement, built from completed regular-season games."""
import json
import re
import unicodedata
from datetime import datetime, timedelta, timezone
from pathlib import Path

import pandas as pd
import numpy as np

ROOT = Path(__file__).resolve().parent
CACHE = ROOT.parent / 'pbp_cache'
TEAM = {'LA':'LAR', 'WSH':'WAS', 'JAC':'JAX', 'OAK':'LV', 'SD':'LAC'}
COLS = "game_id week season_type posteam qb_dropback pass_attempt sack qb_epa qb_scramble rush_attempt air_yards passer_player_id rusher_player_id receiver_player_id".split()
STATS = 'db att epa legs air backs tight'.split()


def key(s):
    s = unicodedata.normalize('NFKD', str(s)).encode('ascii', 'ignore').decode().lower()
    return re.sub('[^a-z0-9]', '', re.sub(r'\s+(jr|sr|ii|iii|iv|v)\.?$', '', s))


def profile(v):
    db, att, epa, legs, air, backs, tight = v
    return np.array([(epa-20)/(db+200), (legs+18)/(db+200), (air+1520)/(att+200),
                     (backs+38)/(att+200), (tight+42)/(att+200)])


def aggregate(year, through, pos):
    plays = pd.read_csv(CACHE / f'play_by_play_{year}.csv.gz', usecols=COLS, low_memory=False)
    p = plays[(plays.season_type=='REG') & (plays.week<=through) & plays.posteam.notna()].copy()
    p['player'] = p.passer_player_id.fillna(p.rusher_player_id)
    p['db'] = (p.qb_dropback==1).astype(int)
    p['att'] = ((p.pass_attempt==1) & (p.sack!=1)).astype(int)
    p['epa'] = p.qb_epa.fillna(0)*p.db
    p['air'] = p.air_yards.fillna(0)
    p['legs'] = ((p.qb_scramble==1) | ((p.rush_attempt==1) & (p.rusher_player_id.map(pos)=='QB'))).astype(int)
    receiver = p.receiver_player_id.map(pos)
    p['backs'] = receiver.isin(['RB','FB']).astype(int)
    p['tight'] = (receiver=='TE').astype(int)
    p['team'] = p.posteam.replace(TEAM)
    games = p[(p.db==1) | (p.legs==1)].groupby(['week','team','player'])[STATS].sum().reset_index()
    return games[games.db>0]


def build(week=None, now=None):
    now = now or datetime.now(timezone.utc)
    if not week:
        schedule = json.loads((ROOT/'data/kickoffs_2026.json').read_text(encoding='utf8'))
        week = next((w for w in range(1,19) if schedule.get(str(w)) and
                     now < max(map(datetime.fromisoformat, schedule[str(w)].values())) + timedelta(hours=6)), None)
    if not week:
        return {}
    pl = pd.read_csv(CACHE/'players.csv', low_memory=False).sort_values('last_season')
    pos = pl.drop_duplicates('gsis_id', keep='last').set_index('gsis_id').position
    names = {row.gsis_id: row.display_name for row in pl[pl.position=='QB'].itertuples()}
    past = pd.concat([aggregate(year,18,pos) for year in (2024,2025)])
    priors = past.groupby('player')[STATS].sum()*.6
    totals = {i:r.to_numpy(copy=True) for i,r in priors.iterrows()}
    games = aggregate(2026,week-1,pos)
    zero = np.zeros(len(STATS))
    # Represent the team by its previous starters' profiles as of those games,
    # so the contrast shrinks when the same backup is already playing regularly.
    timeline, last = {}, {}
    for _,group in games.groupby('week'):
        for tm,room in group.groupby('team'):
            primary = room.loc[room.db.idxmax(),'player']
            timeline.setdefault(tm,[]).append(profile(totals.get(primary,zero)))
            last[tm] = names.get(primary,'')
        for row in group.itertuples():
            totals.setdefault(row.player,zero.copy())[:] += [getattr(row,k) for k in STATS]
    profiles = {key(n):profile(totals[g]).round(6).tolist() for g,n in names.items() if g in totals}
    return dict(week=week, profiles=profiles, prior=profile(zero).tolist(), previous=last,
                teams={tm:np.mean(values,axis=0).round(6).tolist() for tm,values in timeline.items()})


if __name__=='__main__':
    print(json.dumps(build(),separators=(',',':')))
