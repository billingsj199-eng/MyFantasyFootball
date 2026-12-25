"""Separate Week 8 role forecast for incumbent backfields. Does not change the December board.
Uses local player_weeks, snap_counts and the PFR crosswalk. Only Week 1–8 rows are visible.
"""
from pathlib import Path
import argparse
import numpy as np
import pandas as pd
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler
from sklearn.linear_model import Ridge

HOME=Path(__file__).resolve().parent
DATA=HOME/'research'/'2026-12-22'/'december-replay'/'corum'
CACHE=HOME.parents[1]/'pbp_cache'
BASE=['ytd_avg','ytd_share','prior_avg','prior_share']
EXTRA=['recent_avg','recent_share']
KEY=['season','team','pid']
def summary(s):
    a=s.groupby(KEY).agg(n=('week','size'),played=('active','sum'),avg=('work','mean'),tot=('work','sum'),vol=('team_work','sum'))
    a['share']=a.tot/a.vol
    return a
def current(prior,observed,cut):
    """Inputs have already been restricted to incumbent games. Use at most five calendar weeks."""
    assert observed.week.max()<=cut
    ref=summary(prior).add_prefix('prior_')
    work=observed[observed.week.gt(cut-5)].sort_values('week').groupby(KEY).tail(4)
    allweeks=summary(observed).add_prefix('ytd_')
    last=summary(work).add_prefix('recent_')
    t=ref.join(last).join(allweeks)
    t=t[(t.prior_n>=8)&(t.recent_n==4)&(t.recent_played>0)].copy()
    v=work.join(t.prior_share,on=KEY)
    t['repeats']=(v.work/v.team_work>=v.prior_share+.05-1e-10).groupby([v[k] for k in KEY]).sum()
    t['change']=t.recent_avg-t.prior_avg
    t['shift']=t.recent_share-t.prior_share
    t['volume']=t.change.ge(3-1e-10)
    t['repeat_only']=t.repeats.ge(3)
    t['consistent']=t.volume&t.repeat_only
    t['average']=t.volume&t['shift'].ge(.05-1e-10)
    t['ytd10']=t.ytd_share.ge(t.prior_share+.10-1e-10)
    return t

def games(weekly,snaps,players,pairs,year):
    def restrict(s):
        f=s[s.season.eq(year)&s.week.between(1,8)].copy()
        f['team']=f.team.replace({'LA':'LAR','OAK':'LV','SD':'LAC','STL':'LAR'})
        return f
    w=restrict(weekly)
    sn=restrict(snaps)
    sn=sn[sn.game_type.eq('REG')&sn.offense_snaps.gt(0)]
    calendar=w[['week','team']].drop_duplicates()
    if (calendar.team.nunique()!=32 or set(calendar.week)!=set(range(1,9)) or
        calendar.groupby('team').size().min()<7 or
        set(calendar.itertuples(index=False,name=None))!=set(sn[['week','team']].itertuples(index=False,name=None))):
        raise ValueError('Complete Week 1–8 player and snap coverage required. No forecast written.')
    ids=players.dropna(subset=['pfr_id','gsis_id']).drop_duplicates('pfr_id',keep=False).set_index('pfr_id').gsis_id
    sn=sn.assign(pid=sn.pfr_player_id.map(ids))
    w=w[w.position.isin(['RB','FB'])].copy()
    w['work']=w.car+w.tgt
    if w.work.isna().any() or w.work.lt(0).any():raise ValueError('Invalid RB opportunity counts')
    rooms=w.groupby(['team','week']).work.sum().rename('team_work').reset_index()
    if len(rooms)!=len(calendar) or rooms.team_work.min()<=0:raise ValueError('Missing backfield totals')
    keys=['team','week','pid']
    active=pd.concat([w.loc[w.work.gt(0),keys],sn[keys]]).dropna().drop_duplicates()
    lead=active.rename(columns={'pid':'lead'})
    q=pairs.merge(rooms,on='team').merge(lead,on=['team','week','lead'])
    q=q.merge(active.assign(active=1),on=keys,how='left')
    q=q.merge(w.groupby(keys).work.sum().reset_index(),on=keys,how='left')
    return q.fillna({'work':0,'active':0})
def estimate(training,t,fields):
    r=t.copy()
    for outcome in ('avg','share'):
        fit=make_pipeline(StandardScaler(),Ridge(alpha=10))
        fit.fit(training[fields],training['future_'+outcome])
        r['projected_'+outcome]=fit.predict(t[fields])
    return r
def checkpoint(weekly,snaps,players,year=2027,folder=DATA):
    ref=pd.read_parquet(folder/'weeks.parquet')
    meta=pd.read_parquet(folder/'design.parquet',columns=KEY+['name','lead','incumbent','slot'])
    pairs=meta[meta.season.eq(year)&meta.slot.eq(2)][KEY+['lead','name','incumbent']]
    if pairs.empty:raise ValueError('Missing December pairs')
    before=ref[(ref.period=='before')&(ref.season==year)&(ref.week<=15)].merge(pairs[KEY],on=KEY)
    observed=games(weekly,snaps,players,pairs,year)
    t=current(before,observed,8)
    if t.empty:raise ValueError('No observable incumbent pairs')
    prior=pd.read_csv(folder/'rolling.csv')
    train=prior[(prior.cut==8)&(prior.block=='present')&prior.tested&(prior.season<min(year,2026))]
    if len(train)<10:raise ValueError('Insufficient history')
    pred=estimate(train,t,BASE+EXTRA)
    # Retain both estimates. The extra weekly count is descriptive only.
    if year>=2026:
        errors=pd.read_csv(folder/'repeat_predictions.csv')
        test=errors[(errors.method=='four')&(errors.block=='present')&(errors.cut==8)&(errors.season<year)]
        if not len(test):raise ValueError('Missing historical validation')
        radius=test.avg_error.quantile(.8)
        pred['low_reference']=(pred.projected_avg-radius).clip(lower=0)
        pred['high_reference']=pred.projected_avg+radius
    else:
        pred['low_reference']=pred['high_reference']=np.nan
    pred['projected_gain']=pred.projected_avg-pred.prior_avg
    pred['projected_share_change']=pred.projected_share-pred.prior_share
    pred['recent_role_signal']=pred.consistent
    pred['volume_neutral_gain']=pred['shift']*pred.prior_vol/pred.prior_n
    keep=['prior_avg','prior_share','ytd_avg','ytd_share','recent_avg','recent_share','repeats','recent_role_signal',
          'volume_neutral_gain','projected_avg','low_reference','high_reference','projected_gain','projected_share','projected_share_change']
    out=pairs.merge(pred[keep].reset_index(),on=KEY,how='left',validate='1:1')
    out['status']=np.where(out.projected_avg.isna(),'Insufficient shared games or changed backfield','Conditional on lead playing')
    return out
if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--weeks',type=Path,default=HOME/'output'/'_work'/'player_weeks.parquet')
    parser.add_argument('--snaps',type=Path,default=CACHE/'snap_counts_2027.parquet')
    parser.add_argument('--players',type=Path,default=CACHE/'players.csv')
    args=parser.parse_args()
    result=checkpoint(pd.read_parquet(args.weeks),pd.read_parquet(args.snaps),pd.read_csv(args.players,low_memory=False))
    result.to_csv(HOME/'output'/'2027_week8_roles.csv',index=False,float_format='%.6f')
