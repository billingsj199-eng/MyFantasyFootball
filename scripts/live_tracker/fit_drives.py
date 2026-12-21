"""Fit late-game opportunity models and generate inputs for the site replays."""
import argparse
from collections import Counter, defaultdict, deque
import json
from pathlib import Path
import re

import numpy as np
import pandas as pd
from sklearn.ensemble import HistGradientBoostingClassifier, HistGradientBoostingRegressor
from fit_situations import pack, prepare, build, features, INPUTS

KEY = ['game','team','secs']
DRIVE = 'secs margin ball down dist goal otos dtos field pace'.split()
EXTRA = 'field pace attempts clutch'.split()


def normalize(name):
    return re.sub('[^a-z0-9]', '', re.sub(r'\s+(jr\.?|sr\.?|ii|iii|iv|v)$','',str(name).lower()))


def profiles(cache, work):
    # Only use a QB's prior games. Shrink his hurry-up rate toward the league
    # prior and receiver-specific late targets toward his normal target mix.
    history = defaultdict(lambda: deque(maxlen=16))
    def prior(qb):
        z = Counter()
        for sample in history[qb]:
            z.update(sample)
        pace = (z['hurry']+20)/(z['late']+40)
        profile = {pid:round((z['late:'+pid]+45*z[pid]/(z['all']+40))/(z['late']+45),4)
                   for pid in z if pid.startswith('00-')}
        return round(pace,4), profile

    columns = ('game_id season_type week qtr game_seconds_remaining down ydstogo goal_to_go yardline_100 '
               'posteam defteam score_differential posteam_timeouts_remaining defteam_timeouts_remaining '
               'fixed_drive play_type pass_attempt no_huddle passer_player_id receiver_player_id').split()
    for year in range(2018,2027):
        frame=pd.read_csv(cache/f'play_by_play_{year}.csv.gz',usecols=columns,low_memory=False)
        frame=frame[(frame.season_type=='REG') & frame.posteam.notna()]
        observations=[]
        receivers=[]
        for game,rows in frame.groupby('game_id',sort=True):
            pairs=defaultdict(Counter)
            pregame={}
            totals=defaultdict(Counter)
            counts=Counter()
            snaps=Counter()
            series=defaultdict(set)
            overtime=int(rows.qtr.max()>4)
            # Enumerate later offensive plays only for the training labels.
            for p in reversed(list(rows.itertuples(index=False))):
                if p.play_type in ['pass','run','qb_kneel','qb_spike']:
                    snaps[p.posteam]+=1
                    if pd.notna(p.fixed_drive):
                        series[p.posteam].add(p.fixed_drive)
                        counts[p.posteam,p.fixed_drive]+=1
            seen=set()
            for p in rows.itertuples(index=False):
                team=p.posteam
                s=p.game_seconds_remaining
                if p.qtr==4 and 0<s<=900 and 1<=p.down<=4 and pd.notna(p.score_differential) and s not in seen:
                    seen.add(s)
                    for side in [team,p.defteam]:
                        if not isinstance(side,str): continue
                        qb=pairs[side].most_common(1)
                        if qb and qb[0][0] not in pregame: pregame[qb[0][0]]=prior(qb[0][0])
                        pace,mix=pregame[qb[0][0]] if qb else (.5,{})
                        sign=1 if side==team else -1
                        observations.append([game,side,int(s),sign*p.score_differential,int(side==team),
                            p.down,p.ydstogo,p.goal_to_go,p.posteam_timeouts_remaining,
                            p.defteam_timeouts_remaining,p.yardline_100,pace,sum(pairs[side].values()),
                            snaps[side],len(series[side]),overtime])
                        if qb: receivers.append((game,side,int(s),qb[0][0],mix))
                if p.pass_attempt==1 and isinstance(p.passer_player_id,str):
                    qb=p.passer_player_id
                    pairs[team][qb]+=1
                    agg=totals[qb]
                    agg['all']+=1
                    late=p.qtr in (2,4) and 0<p.game_seconds_remaining%1800<=120
                    if late:
                        agg['late']+=1
                        agg['hurry']+=int(p.no_huddle==1)
                    if isinstance(p.receiver_player_id,str):
                        agg[p.receiver_player_id]+=1
                        if late: agg['late:'+p.receiver_player_id]+=1
                if p.play_type in ['pass','run','qb_kneel','qb_spike']:
                    snaps[team]-=1
                    # Use a count of remaining plays in the current series.
                    if pd.notna(p.fixed_drive):
                        counts[team,p.fixed_drive]-=1
                        if not counts[team,p.fixed_drive]: series[team].discard(p.fixed_drive)
            for qb,sample in totals.items():
                if sample['all']>=4: history[qb].append(sample)
        if year<2019: continue
        ref=pd.DataFrame(observations,columns=KEY+DRIVE[1:]+['attempts','snapsLeft','drivesLeft','ot'])
        ref.to_parquet(work/f'drive-{year}.parquet',index=False)
        saved={tuple(r[:3]):r[4] for r in receivers}
        snaps=pd.read_parquet(work/f'{year}.parquet',columns=KEY+['pid'])
        snaps=snaps[snaps.secs<=900].copy()
        snaps['clutch']=[saved.get((g,t,s),{}).get(i,0) for g,t,s,i in snaps.itertuples(index=False)]
        snaps.to_parquet(work/f'targets-{year}.parquet',index=False)
        print('Situations',year,len(ref),flush=True)
    names=pd.read_csv(cache/'players.csv',usecols=['gsis_id','display_name']).set_index('gsis_id').display_name.to_dict()
    lookup={}
    for qb in history:
        if qb not in names or sum(u['all'] for u in history[qb])<20: continue
        pace,mix=prior(qb)
        lookup[normalize(names[qb])]=[pace,{normalize(names[k]):v for k,v in mix.items() if k in names and v>0}]
    (work/'qb-priors.json').write_text(json.dumps(lookup))


def frame(work):
    return pd.concat([pd.read_parquet(work/f'drive-{year}.parquet') for year in range(2019,2027)],ignore_index=True)


def train_opportunities(work):
    data=frame(work)
    train=data.game.str[:4].astype(int)<=2024
    # Out-of-season predictions for training the second stage.
    seasons=data.game.str[:4].astype(int)
    models={}
    for i,label in enumerate(['snapsLeft','drivesLeft','ot']):
        for fold in range(4):
            mask=(seasons%3==fold)&train if fold<3 else ~train
            fit=data[train&~mask]
            clf=HistGradientBoostingClassifier if label=='ot' else HistGradientBoostingRegressor
            model=clf(max_iter=55,max_leaf_nodes=12,l2_regularization=5,max_bins=128,
                      min_samples_leaf=150,early_stopping=False,random_state=101)
            model.fit(fit[DRIVE],fit[label])
            data.loc[mask,'e'+label]=model.predict_proba(data.loc[mask,DRIVE])[:,1] if label=='ot' else np.maximum(0,model.predict(data.loc[mask,DRIVE]))
        models[label]=pack(model)
        q=data[seasons==2026]
        print(label,'error',np.mean((q[label]-q['e'+label])**2)**.5,flush=True)
    data.to_parquet(work/'opportunities.parquet',index=False)
    return models


def add(x):
    urgency=(x.secs<=120)&(x.margin<=0)
    share=(x.targets+8*x.clutch)/(x.attempts+8)
    return x[INPUTS].assign(field=x.field,pace=x.pace,teamPass=x.attempts,clutch=x.clutch,
        shareNow=share,remainingPlays=x.esnapsLeft,possessions=x.edrivesLeft,
        overtime=x.eot,volume=x.esnapsLeft*share,lateRate=x.pace*urgency,
        star=x.pre*urgency*(x.ball==1),drive=x.esnapsLeft*x.pre,receiving=x.pre*x.clutch)


def receiver_curve(data):
    # Empirical remaining-point survival curves for a receiver on a
    # one-score drive. Count a player once per game in each time band.
    subset=data[(data.year<=2024)&(data.pos=='WR')&(data.expect>=14)&(data.ball==1)&
                data.margin.between(-8,-1)&(data.secs<=480)].copy()
    subset=subset.sort_values('secs',ascending=False)
    times=[0,30,60,90,120,180,240,360,480]
    needs=[-2,-1,-.5,-.1,0,.1,.5,1,1.5,2,2.5,3,4,5,6,7,8,10,12,15,18,24]
    rows=[]
    for a,b in zip(times,times[1:]):
        g=subset[(subset.secs>a)&(subset.secs<=b)].drop_duplicates(['game','pid'])
        if len(g)<60: continue
        pts=(g.final-g.pts).round(3).to_numpy()[:,None]
        prob=((pts>needs)+.5*(pts==needs)).mean(axis=0)
        rows.append([float(g.secs.mean()),prob.round(5).tolist()])
    return [needs,rows]


def train(args):
    models=train_opportunities(args.work)
    ref=pd.read_parquet(args.work/'opportunities.parquet')
    recv=pd.concat([pd.read_parquet(args.work/f'targets-{y}.parquet') for y in range(2019,2027)])
    data=prepare(build(args)).sort_values(['year','week','game','secs','pid'])
    data=data.merge(ref[KEY+EXTRA[:3]+['esnapsLeft','edrivesLeft','eot']],on=KEY,how='left',validate='m:1')
    data=data.merge(recv.drop_duplicates(KEY+['pid']),on=KEY+['pid'],how='left',validate='m:1')
    cols='year week game secs team pid pos expect receptions pts rec final catches margin ball down dist goal otos dtos targets carries passes snaps plays'.split()
    path=args.work/'drives'
    path.mkdir(exist_ok=True)
    data.loc[data.expect>=6,cols+EXTRA].to_csv(path/'players.csv',index=False,na_rep='NaN')
    fit=data[(data.year<=2024)&(data.secs<=900)&data.esnapsLeft.notna()].copy()
    rng=np.random.default_rng(652)
    fit=features(fit,rng.choice([1.,.5,0.],size=len(fit),p=[.6,.2,.2]),rng)
    # Simulate unavailable updates. Recompute the derived opportunities where
    # one of the situation inputs has gone missing.
    absent=rng.random(len(fit))<.2
    fit.loc[absent,'field']=np.nan
    fit.loc[fit[DRIVE].isna().any(axis=1),['esnapsLeft','edrivesLeft','eot']]=np.nan
    fit.loc[rng.random(len(fit))<.15,['attempts','clutch','pace']]=np.nan
    x=add(fit)
    params=dict(max_iter=110,max_leaf_nodes=15,learning_rate=.11,min_samples_leaf=240,
                early_stopping=False,l2_regularization=6,random_state=97)
    points=HistGradientBoostingRegressor(**params).fit(x,fit.left-fit.prior)
    models['points']=pack(points)
    repeat=pd.concat([fit]*3,ignore_index=True)
    xx=pd.concat([x]*3,ignore_index=True)
    k=len(fit)
    need=np.r_[rng.choice([-1.,-.5,0.,.5,1.,1.5,2.,2.5,3.],k),rng.integers(1,51,k)/10,rng.integers(-20,180,k)/10]
    won=(repeat.left>need)|((repeat.left==need)&(rng.random(len(repeat))<.5))
    xx=xx.assign(need=need,catchValue=need-repeat.ppr)
    model=HistGradientBoostingClassifier(**params,monotonic_cst=[0]*(xx.shape[1]-2)+[-1,-1])
    model.fit(xx,won)
    models['win']=pack(model)
    models['receiver']=receiver_curve(data)
    models['qb']=json.loads((args.work/'qb-priors.json').read_text())
    out=Path('data/live_situations.js')
    prefix='window.MFF_SITUATIONS.drives='
    source='\n'.join(s for s in out.read_text().splitlines() if not s.startswith(prefix))
    out.write_text(source+'\n'+prefix+json.dumps(models,separators=(',',':'))+';\n')
    print('Wrote opportunity models',len(fit),len(models['qb']),flush=True)


if __name__=='__main__':
    ap=argparse.ArgumentParser()
    ap.add_argument('--cache',type=Path,required=True)
    ap.add_argument('--work',type=Path,required=True)
    ap.add_argument('--extract',action='store_true')
    ap.set_defaults(check=2026,prepare=False)
    args=ap.parse_args()
    if args.extract:
        build(args)
        profiles(args.cache,args.work)
    train(args)
