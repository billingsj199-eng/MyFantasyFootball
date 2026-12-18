"""Replay pre-snap game states against subsequent fantasy points.

Run from the site root with --cache pointing to nflverse season files and
--work pointing outside the published site. No postgame participation or
final score is used as a feature. 2025 is reserved for evaluation.
"""
import argparse
import json
from pathlib import Path

import numpy as np
import pandas as pd

POSITIONS = ['QB', 'RB', 'WR', 'TE']


def samples(cache, year):
    cols = """game_id play_id week season_type posteam defteam qtr game_seconds_remaining
        down ydstogo goal_to_go score_differential posteam_timeouts_remaining defteam_timeouts_remaining
        play_type pass_attempt rush_attempt passer_player_id rusher_player_id receiver_player_id
        passing_yards rushing_yards receiving_yards pass_touchdown rush_touchdown
        complete_pass interception fumble_lost fumbled_1_player_id two_point_conv_result""".split()
    data = pd.read_csv(cache / f'play_by_play_{year}.csv.gz', usecols=cols, low_memory=False)
    data = data[data.season_type.eq('REG') & data.posteam.notna()].reset_index(drop=True)
    if year == 2026:
        # Separate forward test with no in-game participation feed. Only
        # identify a player as playing once a visible opportunity arrives.
        data['offense_players'] = None
        roster = pd.read_csv(cache/'players.csv',usecols=['gsis_id','position'])
    else:
        part = pd.read_parquet(cache / f'pbp_participation_{year}.parquet',
                               columns=['nflverse_game_id','play_id','offense_players'])
        part = part.rename(columns={'nflverse_game_id':'game_id'}).drop_duplicates(['game_id','play_id'])
        data = data.merge(part, how='left', on=['game_id','play_id'], sort=False)
        roster = pd.read_parquet(cache / f'roster_weekly_{year}.parquet', columns=['gsis_id','position'])
    games = data.game_id.unique()
    pos = roster.drop_duplicates('gsis_id').set_index('gsis_id').position.to_dict()
    records = []
    for gid, game in data.groupby('game_id',sort=False):
        counters = {}
        team_plays = {}
        last = None

        def player(pid):
            if pid not in counters:
                counters[pid] = [0.,0,0,0,0,0]  # PPR, catches, targets, carries, snaps, attempts
            return counters[pid]

        snapshots = []
        for p in game.fillna({'pass_touchdown':0,'rush_touchdown':0,'passing_yards':0,
                              'rushing_yards':0,'receiving_yards':0,'interception':0,
                              'complete_pass':0}).itertuples():
            team = p.posteam
            s = p.game_seconds_remaining
            regular = p.qtr <= 4 and 0 < s <= 3300 and 1 <= p.down <= 4 and pd.notna(p.score_differential)
            if regular:
                # Take the first down-bearing clock observation in each interval.
                # Keep punts, kneels and penalties. Don't condition on play outcome.
                bucket = int(s//(300 if s>900 else 120 if s>240 else 30)), s>900, s>240
                if bucket != last:
                    last = bucket
                    for side,offense in [(team,1),(p.defteam,0)]:
                        for pid in team_plays.get(side,{}).get('ids',()):
                            snapshots.append((pid,side,int(s),offense,p.score_differential*(1 if offense else -1),
                                              p.down,p.ydstogo,p.goal_to_go,p.posteam_timeouts_remaining,
                                              p.defteam_timeouts_remaining,team_plays[side]['plays'],*player(pid)))
            two = p.two_point_conv_result == 'success'
            if p.play_type in ('pass','run','qb_kneel','qb_spike') and isinstance(p.offense_players,str):
                tm = team_plays.setdefault(team,{'plays':0,'ids':set()})
                tm['plays'] += 1
                for pid in p.offense_players.split(';'):
                    if pos.get(pid) in POSITIONS:
                        player(pid)[4] += 1
                        tm['ids'].add(pid)
            if year == 2026 and (p.pass_attempt == 1 or p.rush_attempt == 1):
                tm = team_plays.setdefault(team,{'plays':0,'ids':set()})
                for pid in [p.passer_player_id,p.receiver_player_id,p.rusher_player_id]:
                    if pos.get(pid) in POSITIONS:
                        tm['ids'].add(pid)
            if isinstance(p.passer_player_id,str) and p.pass_attempt == 1:
                v = player(p.passer_player_id)
                v[0] += .04*p.passing_yards + 4*p.pass_touchdown - p.interception + 2*two
                v[5] += 1
            if isinstance(p.rusher_player_id,str) and p.rush_attempt == 1:
                v = player(p.rusher_player_id)
                v[0] += .1*p.rushing_yards + 6*p.rush_touchdown + 2*two
                v[3] += 1
            if isinstance(p.receiver_player_id,str) and p.pass_attempt == 1:
                v = player(p.receiver_player_id)
                v[0] += .1*p.receiving_yards + p.complete_pass*(1 + 6*p.pass_touchdown) + 2*two
                v[1] += p.complete_pass
                v[2] += 1
            if p.fumble_lost == 1 and isinstance(p.fumbled_1_player_id,str):
                player(p.fumbled_1_player_id)[0] -= 2
        week = game.week.iat[0]
        for row in snapshots:
            pid = row[0]
            records.append((gid,year,week,pos[pid],*row,*counters[pid][:2]))
    frame = pd.DataFrame(records,columns="""game year week pos pid team secs ball margin down dist goal otos dtos
                          plays pts rec targets carries snaps passes final catches""".split())
    print(year, len(games),'games, sampled',frame.game.nunique(),len(frame),flush=True)
    return frame


def build(args):
    args.work.mkdir(exist_ok=True)
    paths = []
    for year in range(2019, max(args.check,2025)+1):
        path = args.work / f'{year}.parquet'
        if not path.exists():
            samples(args.cache, year).to_parquet(path,index=False)
        paths.append(path)
    return pd.concat([pd.read_parquet(path) for path in paths],ignore_index=True)


def prepare(frame):
    # Historical pregame proxy: prior six appearances only, never future weeks.
    history = frame.drop_duplicates(['pid','game']).sort_values(['year','week'])
    cols = ['final','catches']
    prior = history.groupby('pid')[cols].transform(lambda x:x.shift().rolling(6,min_periods=3).mean())
    history = history.assign(expect=prior.final, receptions=prior.catches)
    keys = ['pid','game']
    data = frame.merge(history[keys+['expect','receptions']].dropna(),on=keys)
    return data[data.expect >= 3].reset_index(drop=True)


def features(df, ppr, rng=None, mask_snaps=False):
    df = df.copy()
    df['ppr'] = ppr
    df['pre'] = df.expect - (1-df.ppr)*df.receptions
    df['now'] = df.pts - (1-df.ppr)*df.rec
    df['left'] = (df.final - (1-df.ppr)*df.catches - df.now).round(3)
    # The previous site forecast, including the late-game clock clamp.
    model = json.loads(Path('scripts/live_tracker/live_model.json').read_text())
    df['prior'] = 0.
    for kind,group in df.groupby('pos'):
        f = np.minimum(.99,1-group.secs/3600)
        rows = model['pos']['REC' if kind in ['WR','TE'] else kind]
        a,b,m = [np.interp(f,model['grid'],col) for col in zip(*rows)]
        rate = a*group.pre + b*group.now/np.maximum(f,.1) + m*group.pre*group.margin/10
        df.loc[group.index,'prior'] = np.maximum(0,(1-f)*rate)
    df['plays'] = df.plays.where((df.plays>0)&(df.snaps>0)&(df.snaps<=df.plays))
    df['share'] = df.snaps / df.plays
    df['air'] = df.targets / df.plays
    df['ground'] = df.carries / df.plays
    df['opp'] = df.targets + df.carries
    df['script'] = df.margin * df.ball
    for kind in POSITIONS:
        df[kind] = (df.pos == kind).astype(int)
    # Train on delayed feeds too. A missing snap count is not a zero.
    if rng is not None or mask_snaps:
        absent = np.ones(len(df),bool) if mask_snaps else rng.random(len(df))<.22
        df.loc[absent,['share','air','ground','plays']] = np.nan
    if rng is not None:
        df.loc[rng.random(len(df))<.12,['ball','script','down','dist','goal','otos','dtos']] = np.nan
        df.loc[rng.random(len(df))<.15,['otos','dtos']] = np.nan
    return df


INPUTS = 'QB RB WR TE secs pre now prior ppr margin ball script down dist goal otos dtos targets carries passes opp plays share air ground'.split()


def pack(model):
    # Compact, dependency-free tree traversal in the browser. All trained
    # features are numerical. Negative right-child index means NaN goes left.
    def node(n):
        if n['is_leaf']:
            return round(float(n['value']),7)
        right = int(n['right'])
        return [int(n['feature_idx']),float(n['num_threshold']),-right if n['missing_go_to_left'] else right]
    return [float(model._baseline_prediction[0,0]),[[node(n) for n in tree[0].nodes] for tree in model._predictors]]


def grade_points(model, test, label):
    pred = np.maximum(0,test.prior + model.predict(test[INPUTS]))
    pred = pred.where((test.pre>=3)&(test.share.notna() | (test.pre>=10)),test.prior)
    for name,mask in [('all',test.secs>0),('Q4',test.secs<=900),('starters',test.pre>=10),
                      ('WR',test.WR==1),('RB',test.RB==1),('QB',test.QB==1),('TE',test.TE==1)]:
        if name!='all' and label!='PPR' and not (label=='missing snaps' and name in ('Q4','starters')): continue
        def mae(x):
            return round(float((x-test.left).abs()[mask].mean()),4)
        def rmse(x):
            return round(float(np.sqrt(((x-test.left)**2)[mask].mean())),4)
        print(label,name,int(mask.sum()),'MAE old/new',mae(test.prior),mae(pred),'RMSE',rmse(test.prior),rmse(pred))


def grade_win(model, test):
    test = test[test.secs<=900].copy()
    test['need'] = 2.
    test['win'] = (test.left>2).astype(float) + .5*(test.left==2)
    test['old'] = 1/(1+np.exp(-1.702*(test.prior-2)/(28*np.sqrt(np.maximum(.01,test.secs/3600)/9))))
    test['new'] = model.predict_proba(test[INPUTS+['need']])[:,1]
    for name,mask in [('all',test.secs>0),('starters',test.pre>=10),('WR',test.WR==1)]:
        scores = [round(float(((test[k]-test.win)**2)[mask].mean()),4) for k in ['old','new']]
        print('Q4 down 2',name,int(mask.sum()),'Brier old/new',scores)
    # One observation per player-game per situation so long drives don't dominate.
    top = test[(test.WR==1)&(test.pre>=14)&(test.secs<=300)&(test.secs>60)].copy()
    top['situation'] = np.select([top.margin.between(-8,-1),top.margin>0],['trailing','ahead'],'other')
    top = top.drop_duplicates(['game','pid','ball','situation'])
    print(top.groupby(['ball','situation']).agg(n=('pid','size'),win=('left',lambda x:(x>2).mean()),
          tie=('left',lambda x:(x==2).mean()),old=('old','mean'),new=('new','mean')).round(4))
    for need in [0,1,3,5,10]:
        test['need'] = need
        win = (test.left>need).astype(float) + .5*(test.left==need)
        old = 1/(1+np.exp(-1.702*(test.prior-need)/(28*np.sqrt(np.maximum(.01,test.secs/3600)/9))))
        new = model.predict_proba(test[INPUTS+['need']])[:,1]
        print('deficit',need,'Brier old/new',*[round(float(((p-win)**2).mean()),4) for p in [old,new]])


def train(frame, check):
    from sklearn.ensemble import HistGradientBoostingRegressor, HistGradientBoostingClassifier
    data = prepare(frame)
    rng = np.random.default_rng(1218)
    fit = data[data.year<min(check,2025)]
    train = features(fit,rng.choice([1.,.5,0.],size=len(fit),p=[.6,.2,.2]),rng)
    params = dict(learning_rate=.105,max_leaf_nodes=15,min_samples_leaf=150,l2_regularization=4,
                  early_stopping=False,random_state=18)
    points = HistGradientBoostingRegressor(max_iter=80,**params)
    points.fit(train[INPUTS],train.left-train.prior)
    hold = data[data.year==check]
    test = features(hold,1.)
    grade_points(points,test,'PPR')
    if check!=2026:
        grade_points(points,features(hold,1.,mask_snaps=True),'missing snaps')
    grade_points(points,features(hold,.5),'half')
    grade_points(points,features(hold,0.),'standard')
    # Distribution of points still to come, conditional on the deficit.
    # A tie counts half, for a complementary two-way odds display.
    late = train[train.secs<=900]
    cases = pd.concat([late]*3,ignore_index=True)
    cases['need'] = np.concatenate([rng.choice([-1.,-.5,0.,.5,1.,1.5,2.,2.5,3.],len(late)),
                                  rng.integers(1,61,len(late))/10,rng.integers(1,181,len(late))/10])
    good = (cases.left>cases.need) | ((cases.left==cases.need)&(rng.random(len(cases))<.5))
    win = HistGradientBoostingClassifier(max_iter=105,monotonic_cst=[0]*len(INPUTS)+[-1],**params)
    win.fit(cases[INPUTS+['need']],good)
    grade_win(win,test)
    if check!=2025:
        return
    out = dict(features=INPUTS+['need'],points=pack(points),win=pack(win))
    path=Path('data/live_situations.js')
    # Preserve the fourth-quarter adjustments updated by fit_comebacks.py.
    prior=path.read_text(encoding='utf8') if path.exists() else ''
    team=''.join(line for line in prior.splitlines(True) if line.startswith('window.MFF_SITUATIONS.'))
    path.write_text('// Generated by scripts/live_tracker/fit_situations.py\nwindow.MFF_SITUATIONS='+
                    json.dumps(out,separators=(',',':'))+';\n'+team,encoding='utf8')


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--cache',type=Path,required=True)
    parser.add_argument('--work',type=Path,required=True)
    parser.add_argument('--prepare',action='store_true')
    parser.add_argument('--check',type=int,choices=[2024,2025,2026],default=2025)
    args = parser.parse_args()
    frame = build(args)
    if not args.prepare:
        train(frame,args.check)
