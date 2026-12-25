"""Team-specific offensive usage through the last completed regular-season week."""
import json
import re
import unicodedata
from pathlib import Path

import pandas as pd

CACHE = Path(__file__).resolve().parent.parent / 'pbp_cache'
TEAM = {'LA':'LAR','WSH':'WAS','JAC':'JAX','OAK':'LV','SD':'LAC','STL':'LAR'}
SKILL = ['RB','WR','TE']
# Historical backtests append other stats after these seven columns.
FIELDS = ['snap','carry','target','inside10','third','short','deep']
ROLE_FIELDS = FIELDS + ['goalLine','earlyDown']


def key(name):
    name = unicodedata.normalize('NFKD', str(name)).encode('ascii', 'ignore').decode().lower()
    name = re.sub('[^a-z0-9]', '', re.sub(r'\s+(jr|sr|ii|iii|iv|v)\.?$', '', name))
    return {'kenwalker':'kennethwalker','chigoziemokonkwo':'chigokonkwo','kyletywilliams':'kylewilliams'}.get(name,name)


def players():
    cols = ['gsis_id','pfr_id','display_name','position','last_season']
    return pd.read_csv(CACHE/'players.csv', usecols=cols, low_memory=False).dropna(subset=['gsis_id']).sort_values('last_season').drop_duplicates('gsis_id',keep='last')


def games(year, through, roster):
    # A zero-workload snap is evidence. A bye or an unrelated team's snaps are not.
    cols = 'season_type week posteam play_type rush_attempt pass_attempt receiver_player_id rusher_player_id air_yards down yardline_100'.split()
    p = pd.read_csv(CACHE/f'play_by_play_{year}.csv.gz',usecols=cols,low_memory=False)
    p = p[(p.season_type=='REG') & (p.week<=through) & (p.play_type!='no_play') & p.posteam.notna()].copy()
    p['team'] = p.posteam.replace(TEAM)
    p['target'] = ((p.pass_attempt==1) & p.receiver_player_id.notna()).astype(int)
    p['carry'] = ((p.rush_attempt==1) & p.rusher_player_id.notna()).astype(int)
    p['id'] = p.receiver_player_id.where(p.target==1,p.rusher_player_id)
    p['inside10'] = p.carry * (p.yardline_100<=10)
    # A first-down run at the five belongs to the goal-line pool only.
    p['goalLine'] = p.carry * (p.yardline_100<=5)
    p['earlyDown'] = p.carry * (p.yardline_100>5) * p.down.isin([1,2])
    p['third'] = p.target * (p.down>=3)
    p['short'] = p.target * (p.air_yards<=5)
    p['deep'] = p.target * (p.air_yards>=15)
    idx=['week','team','id']
    volume=p[(p.target+p.carry)>0].groupby(idx)[ROLE_FIELDS[1:]].sum()
    s = pd.read_parquet(CACHE/f'snap_counts_{year}.parquet')
    s = s[(s.game_type=='REG') & (s.week<=through) & (s.offense_snaps>0)].copy()
    s['id']=s.pfr_player_id.map(roster.dropna(subset=['pfr_id']).drop_duplicates('pfr_id',keep='last').set_index('pfr_id').gsis_id)
    s['team']=s.team.replace(TEAM)
    s['snap']=(s.offense_pct * 100).round()
    rows=volume.join(s.groupby(idx)[['snap']].max(),how='outer').fillna(0).reset_index()
    r=roster.set_index('gsis_id')
    rows['pos']=rows.id.map(r.position)
    rows=rows[rows.pos.isin(SKILL)].copy()
    rows['name']=rows.id.map(r.display_name)
    return rows[['week','team','id','pos','name']+ROLE_FIELDS]


def te_chances(through, roles):
    """Weekly TE scoring chances and share of team targets and positive air yards.

    These feed the prospective comparison only. Keep zero-target appearances,
    exclude byes, and never assign plays from another team after a trade.
    """
    cols = ('season_type week posteam play_type receiver_player_id rusher_player_id '
            'air_yards yardline_100 qb_kneel qb_spike pass_touchdown rush_touchdown').split()
    p = pd.read_csv(CACHE/'play_by_play_2026.csv.gz', usecols=cols, low_memory=False)
    p = p[(p.season_type=='REG') & (p.week<=through) & p.play_type.isin(['run','pass'])
          & p.posteam.notna() & p.qb_kneel.ne(1) & p.qb_spike.ne(1)].copy()
    p['team'] = p.posteam.replace(TEAM)
    p['id'] = p.receiver_player_id.fillna(p.rusher_player_id)
    target = p.receiver_player_id.notna()
    p['targets'] = target.astype(int)
    p['air'] = p.air_yards.fillna(0).clip(lower=0)
    p['gap'] = (.32*(~target & (p.yardline_100<=5)) + .34*(target & (p.air_yards>=p.yardline_100))
                + .12*(target & (p.yardline_100<=10)) - p.pass_touchdown.fillna(0) - p.rush_touchdown.fillna(0))
    by = ['week','team']
    total = p.groupby(by).agg(attempts=('targets','sum'), teamAir=('air','sum'))
    individual = p.groupby(by+['id'])[['gap','air']].sum()
    te = roles[roles.pos=='TE'].join(total,on=by,how='inner').join(individual,on=by+['id'])
    result = {}
    for r in te.fillna(0).itertuples():
        share = 1.5*r.target/max(12,r.attempts) + .7*r.air/max(100,r.teamAir)
        gap = r.gap + .018*r.target + .012*r.carry
        result.setdefault(r.team,{}).setdefault(key(r.name),{})[int(r.week)] = [round(gap,6),round(share,6)]
    return result


def build(week):
    if not week or week<=1:
        return {}
    data=games(2026,week-1,players())
    teams={}
    for r in data.itertuples():
        t=teams.setdefault(r.team,{'weeks':set(),'players':{}})
        t['weeks'].add(int(r.week))
        t['players'].setdefault(key(r.name),{})[int(r.week)]=[int(getattr(r,f)) for f in ROLE_FIELDS]
    for t in teams.values():
        t['weeks']=sorted(t['weeks'])
    result = {'week':week,'fields':ROLE_FIELDS,'teams':teams}
    try:
        result['teChances'] = te_chances(week-1, data)
    except (OSError,ValueError,KeyError) as exc:
        # Missing columns in an older play file must not disable regular usage.
        import sys
        print(f'WARN TE comparison unavailable ({exc})',file=sys.stderr)
    return result


if __name__=='__main__':
    import sys
    print(json.dumps(build(int(sys.argv[1])),separators=(',',':')))
