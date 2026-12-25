"""Rebuild Sim Lab kicker inputs from the latest completed regular-season weeks.

The 2026 fit is fixed through 2025. The exporter supplies live totals, opponents,
availability and each player's legacy forecast. No precomputed Week 16 scores.
"""
import json
import re
from collections import Counter, defaultdict
from datetime import datetime, timezone
from pathlib import Path

import numpy as np
import pandas as pd

HERE = Path(__file__).resolve().parent
SITE = HERE.parent / 'MyFantasyFootball Files' / 'data'
CACHE = HERE.parent / 'pbp_cache' / 'play_by_play_2026.csv.gz'
OUT = HERE / 'data' / 'sim_kickers.js'
ALIAS = {'LA':'LAR','OAK':'LV','SD':'LAC','STL':'LAR','JAC':'JAX','WSH':'WAS'}
KEY = ['game_id', 'posteam']
COLS = """game_id week season_type posteam home_team away_team total_line roof play_type
          field_goal_result extra_point_result kick_distance kicker_player_name kicker_player_id
          down yardline_100 ydstogo fixed_drive touchdown td_team two_point_attempt
          half_seconds_remaining game_seconds_remaining score_differential qtr""".split()


def read_json(path):
    return json.loads(path.read_text(encoding='utf-8-sig'))


def history(p, archive, weather):
    """Keep zero-kick sides. Distinguish ordinary stalled drives, deep and late FGs."""
    for k in ['posteam', 'home_team', 'away_team', 'td_team']:
        p[k] = p[k].replace(ALIAS)
    games = p.drop_duplicates('game_id').set_index('game_id')
    archived = games.week <= archive['through']
    if archived.sum()*2 != archive['sides']:
        raise ValueError('incomplete play-by-play for the archived weeks')
    games['dome'] = games.index.isin(archive['indoor'])
    line_sum = archive['summedLine']
    for key, game in games[~archived].iterrows():
        wh = weather['weeks'].get(str(game.week), {}).get(game.home_team, {})
        games.loc[key,'dome'] = wh.get('indoor', game.roof in ['closed','dome'])
        line_sum += game.total_line
    sides = pd.concat([
        games.assign(posteam=games.home_team, opp=games.away_team),
        games.assign(posteam=games.away_team, opp=games.home_team)
    ]).reset_index().set_index(KEY)[['week','opp']]

    kicks = p[p.play_type.isin(['field_goal','extra_point']) &
              (p.field_goal_result.notna() | p.extra_point_result.notna())].copy()
    kicks['fg'] = kicks.field_goal_result.notna().astype(int)
    kicks['xp'] = kicks.extra_point_result.notna().astype(int)
    kicks['long'] = (kicks.fg.eq(1) & kicks.kick_distance.ge(50)).astype(int)
    kicks['made'] = (kicks.field_goal_result.eq('made') | kicks.extra_point_result.eq('good')).astype(int)
    kicks['bucket'] = np.where(kicks.xp, 6, np.digitize(kicks.kick_distance, [30,40,50,55,60]))
    kicks['dome'] = kicks.game_id.map(games.dome)
    sides = sides.join(kicks.groupby(KEY)[['fg','xp','long']].sum())
    sides['two'] = p[p.two_point_attempt.eq(1) & p.play_type.ne('no_play')].groupby(KEY).size()

    a = p[p.play_type.isin(['run','pass','punt','field_goal']) & p.posteam.notna()].copy()
    a['td'] = (a.touchdown.eq(1) & a.td_team.eq(a.posteam)).astype(int)
    a['att'] = a.play_type.eq('field_goal').astype(int)
    fg = a.att.eq(1) & a.field_goal_result.notna()
    close = ((a.qtr.eq(4) & a.game_seconds_remaining.le(300) & a.score_differential.abs().le(8)) |
             a.qtr.gt(4))
    a['late'] = (fg & close).astype(int)
    a['regular'] = (fg & ~close).astype(int)
    a['long'] = (fg & a.kick_distance.ge(50)).astype(int)
    a['late_snap'] = close.astype(int)
    d = a.groupby(KEY+['fixed_drive']).agg(spot=('yardline_100','min'),td=('td','max'),att=('att','max'),
            regular=('regular','sum'), late=('late','sum'), long=('long','sum'), late_drive=('late_snap','max'))
    d['drives'] = 1
    d['in40'] = d.spot.le(40).astype(int)
    d['rz'] = d.spot.le(20).astype(int)
    d['rztd'] = d.rz*d.td
    d['rzfg'] = d.rz*d.att
    d['inside35'] = d.spot.le(35).astype(int)
    d['td35'] = d.inside35*d.td
    d['stall35'] = d.inside35-d.td35
    d['from_stall'] = d.stall35*d.regular
    d['deep'] = (1-d.inside35)*d.regular
    d['regular_short'] = d.regular-np.minimum(d.regular,d.long)
    sides = sides.join(d.groupby(level=KEY)[
        'drives in40 rz rztd rzfg inside35 td35 stall35 from_stall deep late late_drive regular_short'.split()
    ].sum())

    f = a[a.down.eq(4) & a.yardline_100.between(1,40)].copy()
    f['chances'] = 1
    f['kick'] = f.att
    f['short'] = f.ydstogo.le(2).astype(int)
    f['far'] = f.yardline_100.ge(33).astype(int)
    f['neutral'] = (f.qtr.le(3) & f.score_differential.abs().le(10) & f.half_seconds_remaining.ge(120)).astype(int)
    f['shortkick'] = f.short*f.kick
    f['farkick'] = f.far*f.kick
    f['nkick'] = f.neutral*f.kick
    f['fourth'] = (~close.loc[f.index]).astype(int)
    f['fourth_k'] = f.fourth*fg.loc[f.index]
    f['short_yd'] = f.fourth*f.short
    f['short_k'] = f.fourth_k*f.short
    f['deep_yd'] = f.fourth*f.far
    f['deep_k'] = f.fourth_k*f.far
    sides = sides.join(f.groupby(KEY)[
        'chances kick short shortkick far farkick neutral nkick fourth fourth_k short_yd short_k deep_yd deep_k'.split()
    ].sum()).fillna(0).reset_index().sort_values('week')
    sides['n'] = 1
    sides['tries'] = sides.xp+sides.two
    sides['other_tries'] = sides.tries-sides.td35
    if (sides.duplicated(['week','posteam']).any() or not (sides.drives > 0).all() or
            not (sides.fg == sides.from_stall+sides.deep+sides.late).all()):
        raise ValueError('inconsistent game or drive counts')
    return sides, kicks, line_sum


def team_features(c,prev):
    def adj(a,b,v,w):return (c[a]-v*c[b])/(w+c[b])
    return dict(att=adj('fg','n',2,7),recent=(sum(prev)-2*len(prev))/(len(prev)+5),long=adj('long','n',.43,6),
       pat=adj('xp','n',2.3,7),pass40=adj('in40','n',5,7),choice=adj('kick','chances',.7,20),
       shortchoice=adj('shortkick','short',.32,10),longchoice=adj('farkick','far',.60,10),neutralchoice=adj('nkick','neutral',.75,12),
       rzrate=adj('rztd','rz',.58,20),rzstall=adj('rzfg','rz',.29,20),pace=adj('drives','n',10.65,7))

def profile(league,venue,player,side,offense,personal=True):
    # 6 FG buckets and one PAT row. Exposure and makes are stored separately.
    prior=np.array([.975,.93,.805,.67,.54,.26,.945])
    n,m=league.T
    league_acc=(m+prior*30)/(n+30)
    league_mix=(n[:6]+np.array([22,28,30,13,6,1]))/(n[:6].sum()+100)
    v,vm=venue.T
    accuracy=(vm+130*league_acc)/(v+130)
    mix=(v[:6]+500*league_mix)/(v[:6].sum()+500)
    sn=side[:6,0]
    mix=(sn+105*mix)/(sn.sum()+105)
    if personal:
        pn,pm=player.T
        # Some information carries across ranges. The bin-specific rate uses little weight on sparse samples.
        miss=pm-pn*league_acc
        common=miss[:6].sum()/(pn[:6].sum()+95)
        correction=.45*miss/(pn+np.array([75,60,50,36,35,30,90]))
        correction[:6]+=common*np.array([.20,.45,.85,1.05,1.05,.55])
        accuracy=accuracy+correction
        mix=(pn[:6]+180*mix)/(pn[:6].sum()+180)
    accuracy=np.clip(accuracy,.08,.995)
    twop=(offense['two']+.095*55)/(offense['two']+offense['xp']+55)
    return dict(mix=mix.tolist(), accuracy=accuracy[:6].tolist(), pat=accuracy[6], goTwo=twop)


def normalize(name):
    return re.sub('[^a-z]', '', name.lower())


def build(now=None, assignments=None):
    now = now or datetime.now(timezone.utc)
    fit = read_json(HERE / 'kicker_fit_2026.json')
    weather = read_json(SITE / 'weather_2026.json')
    chart = read_json(SITE / 'depth_charts_2026.json')['teams']
    if weather['season'] != fit['season'] or len(chart) != 32:
        raise ValueError('missing depth chart or wrong weather season')
    # Do not learn from Thursday or Sunday results while that slate is open.
    schedule = read_json(HERE / 'data' / 'kickoffs_2026.json')
    completed = 0
    for week in range(1, 19):
        times = schedule.get(str(week), {})
        if not times or max(datetime.fromisoformat(t).timestamp() for t in times.values()) + 21600 > now.timestamp():
            break
        completed = week
    p = pd.read_csv(CACHE, usecols=COLS, low_memory=False)
    p = p[p.season_type.eq('REG') & p.week.le(completed)].copy()
    # PBP can arrive in batches. Carry forward the last full week until all games land.
    for w in range(fit['archive']['through']+1, completed+1):
        if 2*p.loc[p.week.eq(w),'game_id'].nunique() != len(schedule[str(w)]):
            p = p[p.week < w].copy()
            break
    sides, kicks, line_sum = history(p, fit['archive'], weather)
    through = int(sides.week.max())
    if not fit['archive']['through'] <= through <= completed:
        raise ValueError('invalid history window')
    old = fit['previous']
    cur = sides.sum(numeric_only=True).to_dict()
    cur['line'] = line_sum
    avg = {}
    for k,seed in zip(['drives','fg','tries','line'],[10.7,1.97,2.55,22.5]):
        previous = (old[k]+seed*10)/(old['n']+10)
        avg[k] = (cur[k]+previous*240)/(cur['n']+240)
    for k,(a,b,seed,_) in fit['rates'].items():
        prev = (old[a]+10*seed)/(old[b]+10)
        exposure = 240*old[b]/old['n']
        avg[k] = (cur[a]+prev*exposure)/(cur[b]+exposure)

    counts = defaultdict(lambda: np.zeros((7,2)))
    counts.update({k:np.array(v,float) for k,v in fit['counts'].items()})
    ids = defaultdict(set)
    for kick in kicks.itertuples():
        ids[normalize(kick.kicker_player_name)].add(kick.kicker_player_id)
        for key in ['league','roof'+str(int(kick.dome)),kick.kicker_player_id,kick.posteam]:
            counts[key][kick.bucket] += (1,kick.made)
    teams = {}
    matched = 0
    for tm, depth in chart.items():
        own = sides[sides.posteam.eq(tm)]
        allowed = sides[sides.opp.eq(tm)]
        off = Counter(own.sum(numeric_only=True).to_dict())
        defense = Counter(allowed.sum(numeric_only=True).to_dict())
        x = team_features(off, own.fg.tail(4).tolist())
        y = {'def'+k:v for k,v in team_features(defense,[]).items()}
        for k,(a,b,_,shrink) in fit['rates'].items():
            for z, prefix, c in ((x,'off_',off),(y,'opp_',defense)):
                z[prefix+k] = (c[a]-avg[k]*c[b])/(c[b]+shrink)
        profiles = {}
        replacement = (assignments or {}).get('teams', {}).get(tm, {}).get('name')
        names = [''] + depth.get('K', [])
        if replacement and replacement not in names:
            names.append(replacement)
        for name in names:
            short = normalize(name[0]+name.split()[-1]) if name else ''
            candidates = ids.get(short, set())
            kid = next(iter(candidates)) if len(candidates)==1 else None
            if kid and name == depth['K'][0]:
                matched += 1
            profiles[normalize(name)] = [
                profile(counts['league'],counts['roof'+str(roof)],counts[kid],counts[tm],off,kid is not None)
                for roof in [0,1]]
        teams[tm] = dict(off=x, defense=y, profiles=profiles)

    forecasts, indoor = {}, {}
    for w,games in sorted(weather['weeks'].items(),key=lambda kv:int(kv[0])):
        for home, g in games.items():
            if int(w) <= through:
                indoor[home] = int(bool(g.get('indoor')))
                continue
            fc = g.get('fc') or weather['updated']
            lead = (datetime.fromisoformat(g['kick'])-datetime.fromisoformat(fc)).total_seconds()/86400
            forecasts[f'W{w}_{g["away"]}_{home}'] = dict(
                dome=int(bool(g.get('indoor'))), days=lead, wind=g.get('wind'), temp=g.get('temp'))
    data = dict(season=fit['season'], through=through, avg=avg, models=fit['models'],
                teams=teams, forecasts=forecasts, indoor=indoor, weatherUpdated=weather['updated'])
    out = 'window.SIM_KICKERS_2026 = '+json.dumps(data,allow_nan=False,separators=(',',':'))+';\n'
    tmp = OUT.with_suffix('.tmp')
    tmp.write_text(out, encoding='utf8')
    tmp.replace(OUT)
    print(f'K inputs through W{through}: {len(sides)} sides, {len(kicks)} kicks, '
          f'{matched}/32 K1 histories, {len(forecasts)} forecasts')
    return data


if __name__ == '__main__':
    build()
