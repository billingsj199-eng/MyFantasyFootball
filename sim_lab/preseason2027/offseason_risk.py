"""Private season-ahead risk research and scoring. Use only features available before the target season."""
from pathlib import Path
import numpy as np
import pandas as pd
from scipy.special import expit

HERE=Path(__file__).resolve().parent
CACHE=HERE.parents[1]/'pbp_cache'
def deals():
    columns=['gsis_id','team','year_signed','years','value','guaranteed','apy_cap_pct','draft_round','draft_year','position','contract_history','apy']
    c=pd.read_parquet(CACHE/'otc'/'historical_contracts.parquet',columns=columns)
    c=c[c.position.isin(['QB','RB','WR','TE','FB']) & c.gsis_id.notna() & (c.years>=1) & (c.value>0)].copy()
    def kind(r):
        for v in (r.contract_history if r.contract_history is not None else []):
            if v.get('year_signed')==r.year_signed and abs((v.get('total') or 0)-r.value)<.05 and v.get('team')==r.team:
                return v.get('contract_type') or 'Other'
        return 'Other'
    c['kind']=[kind(r) for r in c.itertuples()]
    c=c.sort_values(['year_signed','apy','value']).drop_duplicates(['gsis_id','year_signed'],keep='last')
    c['end']=c.year_signed+c.years-1
    # An extension often adds new years after the current deal. Retain a lower-bound
    # estimate instead of inferring from future cash/restructured salary schedules.
    prior=c.groupby('gsis_id').end.shift(1)
    same=c.team.eq(c.groupby('gsis_id').team.shift(1))
    ex=c.kind.eq('Extension')&same&(prior>=c.year_signed)
    c.loc[ex,'end']=prior[ex]+c.years[ex]
    c['gshare']=(c.guaranteed/c.value).clip(0,1)
    return c.drop(columns='contract_history')
def contract_features(rows,c):
    parts=[]
    for year,g in rows.groupby('season'):
        dc=c[c.year_signed<year].drop_duplicates('gsis_id',keep='last').set_index('gsis_id')
        z=g.join(dc[['end','kind','year_signed','draft_round','apy_cap_pct','gshare','draft_year']],on='pid',rsuffix='_contract')
        signed=z.end>=year
        option=z.kind.eq('Drafted')&(z.draft_round==1)&(z.draft_year+4==year)
        exp=z.end.eq(year-1)&~option
        z['bucket']=np.select([option,exp,signed&z.kind.eq('Drafted'),signed&z.kind.eq('Extension'),signed&z.gshare.lt(.30),signed],
                               ['option','expiring','drafted','extension','low_gtd','other_signed'],'unknown')
        z['left']=(z.end-year+1).clip(0,4).fillna(0)
        parts.append(z)
    return pd.concat(parts).sort_index()

def history(profiles,c):
    import board_blend as bb
    gm=pd.read_parquet(HERE/'data/games_model_rows.parquet',columns=['season','pid','age','inj_m_now','role_m_now','inj_hist','moved'])
    v=bb.vets(pd.read_parquet(bb.HIST),profiles).merge(gm,on=['pid','season'],validate='one_to_one')
    v=contract_features(v,c)
    v['risk_event']=(v.act_total<.7*v.tot_nov).astype(float)
    v['up_event']=(v.act_total>1.3*v.tot_nov).astype(float)
    v['inj_event']=(v.inj_m_now>=4).astype(float).where(v.inj_m_now.notna())
    v['unavailable']=(v.act_games<4).astype(float)
    v['err']=(v.act_total-v.tot_nov).abs()
    v['age_band']=pd.cut(v.age,[0,25,28,30,70],right=False,labels=['under25','25-27','28-29','30+'])
    return v

def features(rows,age=False,contract=False,inj=False):
    def col(x): return np.asarray(x,dtype=float)[:,None]
    x=col(np.log((rows.tot_nov.clip(lower=0)+20)/130))
    games=col((rows.g_use-.7)*5)
    skill=col((rows.skill.fillna(50)-60)/25)
    work=col((rows.history-18)/12)
    pos=np.column_stack([rows.pos.eq(k) for k in ['RB','WR','TE','QB']]).astype(float)
    data=[np.ones_like(x),pos,x,x*x,games,skill,work,pos*x,pos*games]
    if age:
        years=col((rows.age.fillna(27)-27)/3).clip(-3,4)
        data.extend([years,pos*years,np.maximum(years,0),pos*np.maximum(years,0)])
    if contract:
        data.extend([col(rows.bucket.eq(k)) for k in ['expiring','drafted','extension','low_gtd','option','unknown']])
        data.extend([col(rows.left/2),col((rows.apy_cap_pct.fillna(.03)/.06).clip(0,3)),col(rows.gshare.fillna(.3))])
    if inj:data.append(col((rows.inj_hist.fillna(.1)-.1)*5))
    return np.hstack(data)
def logistic(X,y,T):
    ok=np.isfinite(y)
    X=X[ok];y=y[ok]
    b=np.zeros(X.shape[1]);pen=np.eye(len(b))*12
    pen[0,0]=.001
    for _ in range(12):
        p=expit(X@b)
        change=np.linalg.solve(X.T@(X*(p*(1-p))[:,None])+pen,X.T@(p-y)+pen@b)
        b-=change
        if np.max(np.abs(change))<1e-7:break
    return expit(T@b)
def fit(train,test,age,contract,inj=False):
    X=features(train,age,contract,inj);T=features(test,age,contract,inj)
    return np.column_stack([logistic(X,train[k].values,T) for k in ['risk_event','up_event','inj_event']])

