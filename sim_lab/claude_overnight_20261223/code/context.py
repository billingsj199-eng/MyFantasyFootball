"""Team/roster/contract/injury context per forecast season T. Everything is dated: _A = known at Week 1 of T, others = known at end of T-1."""
import pandas as pd, numpy as np
from base import *
pl=pd.read_parquet(NV+'players.parquet')
PX={'FB':'RB','HB':'RB'}
# ---- week-1 rosters and weekly status
ros=[];st=[]
for y in range(2002,2027):
    r=pd.read_parquet(f'{NV}rw_{y}.parquet'); r=r[(r.game_type=='REG')|r.game_type.isna()] if 'game_type' in r else r
    r=r.dropna(subset=['gsis_id']); r['team']=tm(r.team); r['pos']=r.position.replace(PX)
    r=r[r.pos.isin(['QB','RB','WR','TE'])]
    w1=r[r.week==r.week.min()][['season','gsis_id','team','pos','status']].drop_duplicates('gsis_id'); ros.append(w1)
    st.append(r[['season','week','gsis_id','team','status']])
ros=pd.concat(ros).rename(columns={'gsis_id':'pid','status':'status1'}); st=pd.concat(st).rename(columns={'gsis_id':'pid'})
ros.to_parquet(OUT+'roster1.parquet')
inj=[]
for y in range(2009,2027):
    i=pd.read_parquet(f'{NV}inj_{y}.parquet'); i=i[i.game_type=='REG'] if 'game_type' in i else i
    inj.append(i[['season','week','gsis_id','report_status','report_primary_injury','practice_primary_injury']])
inj=pd.concat(inj).rename(columns={'gsis_id':'pid'}).dropna(subset=['pid']); inj['season']=inj.season.astype(int); inj['week']=inj.week.astype(int)
inj.to_parquet(OUT+'inj.parquet')
st=st.merge(inj.drop_duplicates(['season','week','pid']),on=['season','week','pid'],how='left')
st['hurt']=(st.status.isin(['RES','PUP','NON','RSN','NFI'])|st.report_status.isin(['Out'])).astype(int)
st['ques']=st.report_status.isin(['Questionable','Doubtful','Probable']).astype(int)
H=st.groupby(['season','pid']).agg(hurt=('hurt','sum'),ques=('ques','sum'),rw=('week','nunique'),sus=('status',lambda s:(s=='SUS').sum())).reset_index()
last=st.sort_values('week').groupby(['season','pid']).tail(3).groupby(['season','pid']).hurt.mean().rename('hurt_end').reset_index()
H=H.merge(last,on=['season','pid'],how='left')
# serious lower-body tags
inj['body']=inj.report_primary_injury.fillna(inj.practice_primary_injury).fillna('').str.lower()
for k,rx in dict(knee='knee|acl|mcl',ham='hamstring',ankle='ankle',foot='foot|toe|achilles|lisfranc',conc='concussion|head',back='back',soft='hamstring|groin|calf|quad|hip').items():
    x=inj[inj.body.str.contains(rx)&inj.report_status.isin(['Out','Doubtful','Questionable'])].groupby(['season','pid']).week.nunique().rename('i_'+k).reset_index()
    H=H.merge(x,on=['season','pid'],how='left')
H=H.fillna({c:0 for c in H if c.startswith('i_')}); H.to_parquet(OUT+'health.parquet')
# ---- depth chart at week 1
D=[]
for y in range(2001,2025):
    d=pd.read_parquet(f'{NV}dc_{y}.parquet'); d=d[(d.week==1)&d.game_type.isin(['REG'])] if 'game_type' in d else d[d.week==1]
    d=d[d.formation.fillna('Offense').str.contains('Off')]; d['pos']=d.position.replace(PX); d=d[d.pos.isin(['QB','RB','WR','TE'])]
    d['dc']=pd.to_numeric(d.depth_team,errors='coerce'); d['team']=tm(d.club_code)
    D.append(d.groupby(['gsis_id']).agg(dc=('dc','min'),team=('team','first'),pos=('pos','first')).reset_index().assign(season=y))
for y,cut in ((2025,'2025-09-04'),(2026,'2026-09-09')):
    d=pd.read_parquet(f'{NV}dc_{y}.parquet'); d['dt']=pd.to_datetime(d.dt,utc=True); d=d[d.dt<=pd.Timestamp(cut,tz='UTC')+pd.Timedelta(days=1)]
    d=d[d.dt==d.groupby('team').dt.transform('max')]; d['pos']=d.pos_abb.replace(PX); d=d[d.pos.isin(['QB','RB','WR','TE'])]; d['team']=tm(d.team)
    d['dc']=d.pos_rank.astype(float)
    # ESPN ranks each WR slot separately; order within the room by rank then slot
    D.append(d.groupby('gsis_id').agg(dc=('dc','min'),team=('team','first'),pos=('pos','first')).reset_index().assign(season=y))
D=pd.concat(D).rename(columns={'gsis_id':'pid'}); D.to_parquet(OUT+'depth1.parquet')
# ---- contracts: state at the start of season T (signed<=T) and at the end of T-1 (signed<=T-1)
c=pd.read_parquet(NV+'contracts.parquet').drop(columns=['season_history','contract_history','player_page'])
c=c.dropna(subset=['gsis_id']); c=c[(c.year_signed>1990)&(c.years>0)]; c=c.sort_values(['gsis_id','year_signed','apy_cap_pct'])
rows=[]
g={k:v for k,v in c.groupby('gsis_id')}
def state(d,asof,T):
    d=d[d.year_signed<=asof]
    if d.empty: return (np.nan,)*6
    x=d.iloc[-1]; end=x.year_signed+x.years-1
    prev=d.iloc[-2].apy_cap_pct if len(d)>1 else np.nan
    return x.apy_cap_pct, end-T, x.year_signed-T, (x.guaranteed/x.value if x.value else np.nan), prev, len(d)
for pid,d in g.items():
    for T in range(2006,2028):
        if d.year_signed.min()>T or d.year_signed.max()<T-8: continue
        a=state(d,T,T); b=state(d,T-1,T); rows.append((T,pid)+a+b)
C=pd.DataFrame(rows,columns=['season','pid','k_apy_A','k_left_A','k_sign_A','k_gtd_A','k_prev_A','k_n_A','k_apy','k_left','k_sign','k_gtd','k_prev','k_n']); C.to_parquet(OUT+'contracts_state.parquet')
print(ros.groupby('season').size().tail(3), H.shape, D.groupby('season').size().tail(3), C.shape)
print(C[(C.season==2025)&C.pid.isin(['00-0036358'])].T)
