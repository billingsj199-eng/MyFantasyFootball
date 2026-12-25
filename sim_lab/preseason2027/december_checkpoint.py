"""Local Week 4 comparison only. Never writes December rankings or treats early points as outcomes.
Input must be a complete Weeks 1–4 player_weeks snapshot and Week 1 rosters mapped to player IDs.
"""
from pathlib import Path
import argparse
import numpy as np
import pandas as pd
from scipy.special import expit,logit
from december_roles import MIN_LIFT
from preseason_model import tm

# Fixed ridge-logistic offsets fitted on forecast years 2020–22 only (see early_roles.py).
COEFFICIENTS={'bias':0.004769062673972048,'pace4':0.2800663027669398,
              'lift4':0.2864434591615721,'changed':-0.10429301393966618}

def update(prior,points,work,expected,baseline,pos,changed):
    """Weeks 1–4 evidence applied to the prior odds of a first starter finish."""
    p=np.clip(np.asarray(prior,dtype=float),1e-5,1-1e-5)
    pace=((np.asarray(points)/4-np.asarray(expected)/17)/5).clip(-2,2)
    delta=((np.asarray(work)/4-np.asarray(baseline))/np.array([MIN_LIFT[k] for k in pos])).clip(-2,2)
    b=COEFFICIENTS
    return expit(logit(p)+b['bias']+b['pace4']*pace+b['lift4']*delta+b['changed']*np.asarray(changed,dtype=float))

def checkpoint(board,weeks,roster,year=2027):
    w=weeks[(weeks.season==year)&weeks.week.between(1,4)].copy()
    if w.team.nunique()!=32 or set(w.week)!={1,2,3,4} or w.groupby('team').week.nunique().min()<3:
        raise ValueError('Need the complete first four NFL weeks for all teams')
    if w[['half','rec','car','tgt','att']].isna().any().any():
        raise ValueError('Missing weekly statistics')
    # Missing Week 1 placements get no transfer adjustment, as in the historical replay.
    r=roster[(roster.season==year)&(roster.week==1)&roster.status.isin(['ACT','INA','RES','PUP','NFI'])].dropna(subset=['gsis_id'])
    if r.team.nunique()!=32:raise ValueError('Week 1 roster coverage must include all teams')
    destination=r.drop_duplicates('gsis_id',keep=False).set_index('gsis_id').team.map(tm)
    totals=w.groupby('pid')[['half','rec','car','tgt','att']].sum()
    rows=[]
    for f,offset in [('half',0),('ppr',.5),('std',-.5)]:
        a=board[(board[f+'_rank']<=180)&board[f+'_path'].eq('Breakout')].copy()
        if a.pid.isna().any() or a.pid.duplicated().any():raise ValueError('Player ID mismatch')
        z=totals.reindex(a.pid).fillna(0).set_axis(a.index)
        a['destination']=a.pid.map(destination)
        a['changed']=a.destination.notna()&a.destination.ne(a.team_at_cut)
        a['format']=f
        a['points4']=z.half+offset*z.rec
        a['opportunities4']=z.car+np.where(a.pos.eq('QB'),z.att,z.tgt)
        a['december_score']=a[f+'_score']
        a['week4_score']=np.rint(10000*update(a.december_score/10000,a.points4,a.opportunities4,
                                      a[f+'_points'],a.current,a.pos,a.changed)).astype(int)
        a['change']=a.week4_score-a.december_score
        rows.append(a[['format','pid','name','pos','team_at_cut','destination','points4','opportunities4',
                       'december_score','week4_score','change']].sort_values('week4_score',ascending=False))
    return pd.concat(rows,ignore_index=True)

if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--weeks',type=Path,required=True)
    parser.add_argument('--rosters',type=Path,required=True)
    args=parser.parse_args()
    root=Path(__file__).resolve().parent/'output'
    board=pd.read_csv(root/'2027_december.csv')
    result=checkpoint(board,pd.read_parquet(args.weeks),pd.read_parquet(args.rosters))
    result.to_csv(root/'2027_week4_comparison.csv',index=False)
