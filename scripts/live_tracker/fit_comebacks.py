"""Fit the fourth-quarter matchup adjustment, or grade a replay of the site.

Run from the site root. See comebacks.md for data preparation and checks.
"""
import argparse
import json
from pathlib import Path

import numpy as np
import pandas as pd
from scipy.special import logit
from sklearn.ensemble import HistGradientBoostingClassifier
from fit_situations import INPUTS, build, features, pack, prepare


def single_player(d,need):
    # Clock management, catch value and the extra passing opportunities of
    # a trailing offense. Keep the last two features monotone in the deficit.
    direction=2*d.ball-1
    advantage=direction*d.margin
    clock=(4-d.down-d.dtos).clip(lower=0)*40-d.secs
    return d[INPUTS].assign(
        holds=(advantage>0)*(clock+40).clip(lower=0)*direction,
        throws=((d.ball==1)&d.margin.between(-8,-1))*d.pre,
        early=d.down*d.ball,time=d.secs*direction,offmargin=advantage,
        adv=d.dtos*direction,need=need,receiving=need-d.ppr)


def fit_single(args):
    data=prepare(build(args))
    fit=data[(data.year<=2024)&(data.secs<=900)]
    rng=np.random.default_rng(662)
    q=len(fit)
    fit=features(fit,rng.choice([1.,.5,0.],size=q,p=[.6,.2,.2]),rng)
    fit=pd.concat([fit]*3,ignore_index=True)
    need=rng.choice(np.arange(-20,180)/10,len(fit))
    need[:q]=rng.choice([-1.,-.5,0.,.5,1.,1.5,2.,2.5,3.],q)
    need[q:2*q]=rng.integers(1,51,q)/10
    won=(fit.left>need)|((fit.left==need)&(rng.random(len(fit))<.5))
    x=single_player(fit,need)
    model=HistGradientBoostingClassifier(learning_rate=.11,max_leaf_nodes=15,min_samples_leaf=300,
        l2_regularization=6,early_stopping=False,random_state=9,max_iter=125,
        monotonic_cst=[0]*(x.shape[1]-2)+[-1,-1])
    model.fit(x,won)
    return model


def write_model(key,model):
    path=Path('data/live_situations.js')
    prefix='window.MFF_SITUATIONS.'+key+'='
    lines=[s for s in path.read_text(encoding='utf8').splitlines() if not s.startswith(prefix)]
    lines.append(prefix+json.dumps(pack(model),separators=(',',':'))+';')
    path.write_text('\n'.join(lines)+'\n',encoding='utf8')


def inputs(d):
    # Mirror _comebackSide and _matchupProbability. The first six features
    # reverse sign. The relationships stay fixed and the player groups swap.
    a = d.filter(regex='^a_').to_numpy()
    b = d.filter(regex='^b_').to_numpy()
    signed = np.c_[d.lead,logit(d.new.clip(.00001,.99999)),d.z,d.x4,d.x5,d.x6]
    shared = np.c_[d['stack'],d['cross'],d.split=='same']
    return np.c_[signed,shared,a,b],np.c_[-signed,shared,b,a]


def train(d):
    left,right=inputs(d)
    # Represent a tie by equal weight on both outcomes. Fit both orientations
    # of a matchup and constrain every feature that changes with the lead.
    y = d.result.to_numpy()
    rows = np.r_[np.arange(len(y)), np.flatnonzero(y==.5)]
    labels = np.r_[y==1, np.ones((y==.5).sum(),bool)]
    w = np.where(y[rows]==.5,.5,1.)
    constraints = [1,1,1,0,0,0,0,0,0]+[1]+[0]*17+[-1]+[0]*17
    model = HistGradientBoostingClassifier(learning_rate=.105,max_leaf_nodes=13,min_samples_leaf=300,
        l2_regularization=8,early_stopping=False,random_state=9,max_iter=95,monotonic_cst=constraints)
    model.fit(np.vstack([left[rows],right[rows]]),np.r_[labels,~labels],sample_weight=np.tile(w,2))
    return model


def grades(year,groups):
    print(year,'  n  Brier before/after  win rate before/after/actual')
    for key,g in groups:
        if g.empty: continue
        errors=[round(float(((g[k]-g.result)**2).mean()),6) for k in ['new','after']]
        print(key,len(g),*errors,*g[['new','after','result']].mean().round(4).tolist())


def report(d,forecast,single=False):
    # Grade the displayed percentages and orient every non-tie toward the
    # trailing side so opposing biases can't cancel each other out.
    d=d.copy()
    d['after']=forecast
    d[['new','after']]=d[['new','after']].clip(.01,.99).round(2)
    cols=['new','after','result']
    if not single:
        d.loc[d.lead>0,cols]=1-d.loc[d.lead>0,cols]
    for year,season in d.groupby('year'):
        if single:
            late=season[(season.secs<=240)&season.need.between(1,3)]
            # One observation per receiver and game in each situation.
            top=season[(season.pos=='WR')&(season.pre>=14)&(season.ball==1)&
                       (season.need==2)&(season.secs>60)&(season.secs<=300)]
            top=top.sort_values('secs',ascending=False)
            grades(year,[('Q4',season),('down 1-3',late),('last minute',late[late.secs<=60]),
                         ('tied',season[season.need==0]),('ahead 1',season[season.need<0]),
                         ('down 2',late[late.need==2]),('WR down 2',late[(late.need==2)&(late.pos=='WR')]),
                         ('WR14+ chasing',top[top.margin.between(-8,-1)].drop_duplicates(['game','pid'])),
                         ('WR14+ ahead',top[top.margin>0].drop_duplicates(['game','pid']))])
            continue
        two=season[(season.countA>=2)&(season.countB>=2)&(season.split!='offset')]
        late=two[(two.secs<=240)&(two.lead.abs().between(.01,3))]
        close=late[late.lead.abs()>=1]
        grades(year,[('Q4',two),('last4',two[two.secs<=240]),('down 0-3',late),
                      ('down 1-3',close),('last minute',late[late.secs<=60]),
                      ('down 2',late[late.lead.abs()==2]),
                      ('2x2 down 2',late[(late.lead.abs()==2)&(late.countA==2)&(late.countB==2)]),
                      ('tied',two[two.lead==0]),('uneven',late[late.countA!=late.countB]),
                      ('10 or more',two[two.lead.abs()>=10]),
                      ('1x2',season[season.countA==1]),('offset',season[season.split=='offset'])])
        errors=close[['new','after']].sub(close.result,axis=0).pow(2).groupby(close.week).mean()
        print('Weeks with lower Brier down 1-3:',(errors.after<errors.new).sum(),'of',len(errors))


if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('--work',type=Path,required=True)
    p.add_argument('--format',type=float,choices=[0,.5,1],default=1)
    p.add_argument('--fit',action='store_true')
    p.add_argument('--fit-single',action='store_true')
    p.add_argument('--single',action='store_true',help='Grade the last-player replay')
    p.add_argument('--drives',action='store_true',help='Compare drive model against close-game calibration')
    p.add_argument('--resample',action='store_true',help='Grade a second draw of teams and margins')
    p.add_argument('--cache',type=Path)
    p.set_defaults(prepare=False,check=2026)
    args=p.parse_args()
    if args.single or args.resample or args.drives:
        if args.fit or args.fit_single or (args.single and args.resample):
            p.error('Grade one replay mode at a time after fitting')
        name=('drives-' if args.drives else '')+('single' if args.single else 'resampled' if args.resample else 'close')
        d=pd.read_csv(args.work/f'{name}-{args.format:g}.csv')
        report(d,d.current,single=args.single)
        raise SystemExit()
    if args.fit_single:
        if not args.cache: p.error('Specify the nflverse folder with --cache')
        write_model('single',fit_single(args))
        print('Wrote last-player model')
        if not args.fit: raise SystemExit()
    d=pd.read_csv(args.work/f'close-{args.format:g}.csv')
    if args.fit:
        if args.format!=1: p.error('Fit once on PPR and reuse the coefficients for other formats')
        fit=d[d.year<=2024]
        print('Training scenarios',len(fit))
        model=train(fit)
        write_model('comeback',model)
        print('Wrote matchup model. Rerun the JavaScript replay with --close before grading.')
    else:
        test=d[d.year>=2025]
        report(test,test.current)
