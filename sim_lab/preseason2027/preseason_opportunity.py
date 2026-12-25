"""Local preseason comparison of first-time starter candidates, independent of 10,000-point grades."""
from pathlib import Path
import pandas as pd
import numpy as np
from december_roles import MIN_LIFT

def point_rates(weeks,year):
    # Five prior regular seasons. Do not use one play from the outcome year.
    past=weeks.loc[weeks.season.between(year-5,year-1)].copy()
    past=past[past.week.lt(np.where(past.season.le(2020),17,18))]
    if 'pos' not in past:past['pos']=past.position.replace({'FB':'RB'})
    past=past[past.pos.isin(MIN_LIFT)]
    if past.season.nunique()!=5:raise ValueError('Need five earlier seasons')
    volume=past.car+past.att.where(past.pos.eq('QB'),past.tgt)
    rate=past.groupby('pos').half.sum()/volume.groupby(past.pos).sum()
    if set(rate.index)!=set(MIN_LIFT) or not rate.between(.1,3).all():raise ValueError('Check half-PPR rates')
    return rate

def signals(rows,totals,rates,year):
    """Rank the room for growth suggested by projected points. Missing projections remain unknown."""
    games=16 if year<=2020 else 17
    limit=rows.pos.map(MIN_LIFT)
    base=rows.current
    units=totals/games/rows.pos.map(rates)
    return pd.DataFrame(dict(level=units/limit,change=(units-base)/limit),index=rows.index)

def prior_points(weekly,year):
    w=weekly[weekly.season.eq(year-1)&weekly.week.le(15)].copy()
    if 'pos' not in w:w['pos']=w.position.replace({'FB':'RB'})
    return w[w.pos.isin(MIN_LIFT)].groupby('pid').half.sum()/14

def projected_score_change(rows,totals,rates,year,previous):
    # Efficiency sensitivity. Measure both endpoints in position-adjusted scoring units.
    return (totals/(16 if year<=2020 else 17)-rows.pid.map(previous))/(rows.pos.map(rates)*rows.pos.map(MIN_LIFT))

def joint_rank(relative_change,draft_pick):
    # Both ranks are relative to the frozen cohort. Keep missing sources at the bottom.
    r=relative_change.rank(ascending=False,na_option='bottom')
    a=draft_pick.rank(ascending=True,na_option='bottom')
    return (r+a)/2

def ranked(frame,field,ascending=False):
    order=frame.loc[frame[field].notna()].sort_values([field,'pid'],ascending=[ascending,True]).index
    return pd.Series(np.arange(1,len(order)+1),index=order).reindex(frame.index)

def compare(snapshot,forecasts,weekly,year,kickoff):
    """The snapshot is the frozen December CSV. Supply one row per player with projected half-PPR totals."""
    if pd.Timestamp(kickoff).tzinfo is None:raise ValueError('Need time zone for first kickoff')
    if pd.Timestamp(kickoff).year!=year:raise ValueError('Kickoff year mismatch')
    if forecasts.pid.duplicated().any() or forecasts.pid.isna().any():raise ValueError('Invalid player IDs')
    if not forecasts.pid.isin(snapshot.pid).any():raise ValueError('No frozen players matched')
    if not forecasts.season.eq(year).all():raise ValueError('Invalid forecast year')
    if not forecasts.as_of.map(lambda x:pd.Timestamp(x).tzinfo is not None).all():raise ValueError('Need forecast time zones')
    times=pd.to_datetime(forecasts.as_of,utc=True)
    if times.isna().any() or times.ge(pd.Timestamp(kickoff)).any() or not times.dt.year.eq(year).all():
        raise ValueError('Need same-year, pre-kickoff projections')
    if not np.isfinite(forecasts.half_points.dropna()).all() or forecasts.half_points.lt(0).any():raise ValueError('Invalid point totals')
    rates=point_rates(weekly,year)
    previous=prior_points(weekly,year)
    if 'adp' in forecasts and (forecasts.adp.dropna().le(0).any() or not np.isfinite(forecasts.adp.dropna()).all()):
        raise ValueError('Invalid draft pick')
    out=[]
    for fmt,x in snapshot.groupby('format'):
        d=x.copy()
        if d.pid.duplicated().any() or not d.pos.isin(MIN_LIFT).all():raise ValueError('Invalid cohort')
        if not np.allclose(d.current+d.pos.map(MIN_LIFT),d.target):raise ValueError('Invalid target')
        d['preseason_half']=d.pid.map(forecasts.set_index('pid').half_points)
        d['as_of']=d.pid.map(forecasts.set_index('pid').as_of)
        d['relative_change']=signals(d,d.preseason_half,rates,year).change
        d['points_change']=projected_score_change(d,d.preseason_half,rates,year,previous)
        d['adp']=d.pid.map(forecasts.set_index('pid').adp) if 'adp' in forecasts else np.nan
        d['points_rank']=ranked(d,'points_change')
        d['market_rank']=ranked(d,'adp',True)
        d['status']=d.pid.map(forecasts.set_index('pid').status) if 'status' in forecasts else ''
        d['check_status']=d.status.fillna('').str.contains(r'\b(?:IR|PUP|NFI|OUT)\b',case=False)
        d['joint_rank']=np.nan
        if d.adp.notna().sum()>=5 and d.preseason_half.notna().sum()>=5:
            d['average_rank']=joint_rank(d.relative_change,d.adp)
            order=d.sort_values(['average_rank','pid']).index
            d.loc[order,'joint_rank']=np.arange(1,len(d)+1)
        d=d.sort_values(['relative_change','pid'],ascending=[False,True])
        d['preseason_rank']=np.where(d.relative_change.notna(),np.arange(1,len(d)+1),np.nan)
        d['review']=np.select([d.check_status,d.preseason_half.isna(),d.points_rank.le(5),d.watch.le(5)],
            ['Check availability','Verify missing projection','Scoring change top five','Recheck December pick'],'')
        if 'gain_active_work' in d:
            d['more_games_could_suffice']=d.gain_active_work.ge(d.target)
        out.append(d)
    return pd.concat(out,ignore_index=True)

if __name__=='__main__':
    import argparse
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--forecasts',type=Path,required=True,help='CSV with pid,season,as_of (latest input time with offset),half_points, optional adp and status')
    parser.add_argument('--kickoff',required=True,help='First NFL kickoff, ISO time and UTC offset')
    args=parser.parse_args()
    base=Path(__file__).resolve().parent
    lock=base/'research'/'2026-12-22'/'december-replay'/'young'/'2027-week15.csv'
    output=base/'output'/'2027_preseason_opportunity.csv'
    r=compare(pd.read_csv(lock),pd.read_csv(args.forecasts),pd.read_parquet(base/'output'/'_work'/'player_weeks.parquet'),2027,args.kickoff)
    r.to_csv(output,index=False)
    print(output)
