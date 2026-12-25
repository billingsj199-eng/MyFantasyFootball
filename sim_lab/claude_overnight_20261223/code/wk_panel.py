"""Weekly panel 2013-2026: only what was known before each game."""
from base import *
import warnings; warnings.filterwarnings('ignore')
import pandas as pd, numpy as np, time
t0=time.time(); W=pd.read_parquet(OUT+'W2.parquet'); W=W[(W.season>=2011)&(W.played==1)&W.pos.isin(['QB','RB','WR','TE'])].copy()
import os,sys
LIVE=int(os.environ.get('LIVE_WEEK','0')); LSEAS=int(os.environ.get('LIVE_SEASON','2026')); DEST=os.environ.get('WK_OUT',OUT+'wk.parquet')
if LIVE:
    LA=pd.read_csv(os.environ['LIVE_ACTIVE']); LA['season']=LSEAS; LA['week']=LIVE; LA['played']=1; W=pd.concat([W[~((W.season==LSEAS)&(W.week>=LIVE))],LA[['season','week','pid','name','pos','team','played']]],ignore_index=True); print('live rows',len(LA))
G=pd.read_parquet(NV+'games.parquet'); G=G[(G.season>=2011)&(G.game_type=='REG')]
g1=G[['season','week','home_team','away_team','gameday','weekday','spread_line','total_line','roof','wind','temp','home_rest','away_rest','div_game','home_score','away_score']]
h=g1.rename(columns={'home_team':'team','away_team':'opp','home_rest':'rest','away_rest':'orest','home_score':'pf','away_score':'pa'}).assign(home=1); h['spr']=h.spread_line; a=g1.rename(columns={'away_team':'team','home_team':'opp','away_rest':'rest','home_rest':'orest','away_score':'pf','home_score':'pa'}).assign(home=0); a['spr']=-a.spread_line
K=pd.concat([h,a]); K['team']=K.team.map(tm); K['opp']=K.opp.map(tm); K['imp']=K.total_line/2+K.spr/2; K['oimp']=K.total_line/2-K.spr/2; K['dome']=K.roof.isin(['dome','closed']).astype(float); K['wnd']=np.where(K.dome==1,0,K.wind.fillna(7)); K['tnf']=(K.weekday=='Thursday').astype(float)
W['team']=W.team.map(tm); W=W.drop(columns=['opp']).merge(K[['season','week','team','opp','home','spr','total_line','imp','oimp','dome','wnd','rest','orest','div_game','tnf','gameday','pf']],on=['season','week','team'],how='left'); print('no game match',W.opp.isna().mean().round(4))
W['t']=W.season*100+W.week; W=W.sort_values(['pid','t']).reset_index(drop=True)
fz=lambda c:W[c].fillna(0)
W['tsh']=(fz('targets')/W.t_tgt.replace(0,np.nan)).fillna(0); W['csh']=(fz('carries')/W.t_car.replace(0,np.nan)).fillna(0); W['ash']=(fz('receiving_air_yards')/W.t_air.replace(0,np.nan)).clip(-.2,1).fillna(0); W['tgt']=fz('targets'); W['car']=fz('carries'); W['att']=fz('attempts'); W['snp']=W.snap; W['tds']=fz('rushing_tds')+fz('receiving_tds'); W['ntd']=W.half-6*W.tds-4*fz('passing_tds'); W['xf']=W.xfp; W['yds']=fz('rushing_yards')+fz('receiving_yards'); W['xtdv']=W.xtd; W['ryd']=fz('rushing_yards'); W['pyd']=fz('passing_yards')
ST=['half','xf','tsh','csh','ash','tgt','car','att','snp','ntd','yds','tds','ryd']
gp=W.groupby('pid',sort=False)
for hl in (2,5,12):
    e=gp[ST].ewm(halflife=hl,min_periods=1).mean().reset_index(level=0,drop=True).sort_index(); e=e.groupby(W.pid).shift(1); W[[f'e{hl}_{c}' for c in ST]]=e
W['ng']=gp.cumcount(); W['l_half']=gp.half.shift(1); W['l_snp']=gp.snp.shift(1); W['l_tsh']=gp.tsh.shift(1); W['l_csh']=gp.csh.shift(1); W['l_xf']=gp.xf.shift(1); W['l_t']=gp.t.shift(1); W['l_team']=gp.team.shift(1); W['newteam']=((W.l_team!=W.team)&W.l_team.notna()).astype(float)
W['l_season']=W.l_t//100; W['weeks_off']=np.where(W.l_season==W.season,W.t-W.l_t,99); W['first_back']=((W.weeks_off>=3)&(W.weeks_off<99)).astype(float); W['prv_part']=np.where(W.first_back==1,1,0)
sg=W.groupby(['pid','season'],sort=False); W['sg']=sg.cumcount()
for c in ('half','xf','tsh','csh','snp','tgt','car','ntd'): z0=W[c].fillna(0); W['s_'+c]=(z0.groupby([W.pid,W.season]).cumsum()-z0)/W.sg.replace(0,np.nan)
W['s_sd']=sg.half.transform(lambda s:s.expanding().std().shift(1))
# last season
L=W.groupby(['pid','season']).agg(q_half=('half','mean'),q_xf=('xf','mean'),q_tsh=('tsh','mean'),q_csh=('csh','mean'),q_snp=('snp','mean'),q_g=('half','size')).reset_index(); L['season']+=1; W=W.merge(L,on=['pid','season'],how='left')
# preseason market expectation
A=pd.read_parquet(OUT+'R2_full.parquet')[['season','pid','adp','m_y_ppg0','m_y_tot']].drop_duplicates(['season','pid']); W=W.merge(A,on=['season','pid'],how='left'); W['ladp']=np.log(W.adp.fillna(300))
X=pd.read_parquet(OUT+'panel_full.parquet',columns=['season','pid','age','exp','lpick']).drop_duplicates(['season','pid']); W=W.merge(X,on=['season','pid'],how='left')
base=W.q_half.fillna(W.m_y_ppg0).fillna(4); base=np.where(W.m_y_ppg0.notna(),.45*base+.55*W.m_y_ppg0,base); W['shr']=(5*base+W.s_half.fillna(0)*W.sg)/(5+W.sg); bx=W.q_xf.fillna(W.m_y_ppg0).fillna(4); W['shx']=(4*bx+W.s_xf.fillna(0)*W.sg)/(4+W.sg)
# opponent: points allowed to the position beyond each player's own level
W=W.sort_values(['season','week']).reset_index(drop=True); W['ex']=W.half-W.shr; D=W.groupby(['opp','season','week','pos']).ex.sum().unstack().fillna(0).reset_index(); D.columns.name=None; D=D.sort_values(['opp','season','week'])
for p in('QB','RB','WR','TE'):
    s=D.groupby(['opp','season'])[p]; n=s.cumcount(); D['d_'+p]=(s.cumsum()-D[p])/(n+5)
D=D.melt(id_vars=['opp','season','week'],value_vars=['d_QB','d_RB','d_WR','d_TE'],var_name='vv',value_name='dvp'); D['pos']=D.vv.str[2:]; W=W.merge(D[['opp','season','week','pos','dvp']],on=['opp','season','week','pos'],how='left')
T=W.drop_duplicates(['team','season','week'])[['team','season','week','t_att','t_car','t_pts','t_pepa','t_pyd','t_ryd','pf']].sort_values(['team','season','week']); g=T.groupby('team')
for c in('t_att','t_car','pf','t_pepa','t_pyd','t_ryd'): T['m_'+c]=g[c].transform(lambda s:s.ewm(halflife=5,min_periods=1).mean().shift(1))
W=W.merge(T[['team','season','week']+['m_'+c for c in('t_att','t_car','pf','t_pepa','t_pyd','t_ryd')]],on=['team','season','week'],how='left')
Z=T[['team','season','week','t_pyd','t_ryd','pf']].merge(K[['season','week','team','opp']],on=['season','week','team']).sort_values(['opp','season','week']); 
for c in('t_pyd','t_ryd','pf'): Z['o_'+c]=Z.groupby('opp')[c].transform(lambda s:s.ewm(halflife=6,min_periods=1).mean().shift(1))
W=W.merge(Z[['opp','season','week','o_t_pyd','o_t_ryd','o_pf']].drop_duplicates(['opp','season','week']),on=['opp','season','week'],how='left')
# teammates missing this week: usual share of players who played for the team in the last 3 weeks but are not playing now
W['wk']=W.season*20+W.week; act=W[['season','week','team','pid','pos','e5_tsh','e5_csh','e5_half','tsh','csh','half','wk','e5_att']].copy(); miss=[]
last=act.copy()
for k in (1,2,3):
    z=last[['pid','pos','team','season','week','tsh','csh','half','e5_tsh','e5_csh','e5_half','e5_att']].copy(); z['week']+=k; miss.append(z.assign(k=k))
M=pd.concat(miss).sort_values('k').drop_duplicates(['pid','team','season','week']); M=M.merge(act[['pid','season','week']].assign(here=1),on=['pid','season','week'],how='left'); M=M[M.here.isna()]; M=M.merge(K[['season','week','team']],on=['season','week','team']); M['ts']=M.e5_tsh.fillna(M.tsh); M['cs']=M.e5_csh.fillna(M.csh); M['hp']=M.e5_half.fillna(M.half)
v=M.groupby(['team','season','week']).agg(va_t=('ts','sum'),va_c=('cs','sum')).reset_index(); vp=M.groupby(['team','season','week','pos']).agg(vp_t=('ts','sum'),vp_c=('cs','sum'),vp_top=('hp','max')).reset_index(); W=W.merge(v,on=['team','season','week'],how='left').merge(vp,on=['team','season','week','pos'],how='left'); W[['va_t','va_c','vp_t','vp_c','vp_top']]=W[['va_t','va_c','vp_t','vp_c','vp_top']].fillna(0)
# this week's quarterback vs the usual one
sq=pd.concat([G[['season','week','home_team','home_qb_id']].set_axis(['season','week','team','pid'],axis=1),G[['season','week','away_team','away_qb_id']].set_axis(['season','week','team','pid'],axis=1)]); sq['team']=sq.team.map(tm)

if LIVE:
    z=LA[LA.pos=='QB'].sort_values('sim',ascending=False).drop_duplicates('team')[['season','week','team','pid']]; z['team']=z.team.map(tm); sq=pd.concat([sq[~((sq.season==LSEAS)&(sq.week==LIVE))],z])
q=sq.merge(W[W.pos=='QB'][['season','week','pid','shr','ng']],on=['season','week','pid'],how='left').rename(columns={'pid':'qpid','shr':'q_shr','ng':'q_ng'}); print('starting QB matched',q[q.season>=2013].q_shr.notna().mean().round(3)); q=q.sort_values(['team','season','week']); q['q_usual']=q.groupby(['team','season']).q_shr.transform(lambda s:s.expanding().mean().shift(1)); q['q_new']=(q.qpid!=q.groupby(['team','season']).qpid.shift(1)).astype(float); W=W.merge(q[['team','season','week','q_shr','q_usual','q_new','q_ng']],on=['team','season','week'],how='left'); W['q_dif']=W.q_shr-W.q_usual
# room rank among players active this week
W['rk']=W.groupby(['team','season','week','pos']).shr.rank(ascending=False,method='first'); W['rk_x']=W.groupby(['team','season','week','pos']).e5_xf.rank(ascending=False,method='first'); W['top_mate']=W.groupby(['team','season','week','pos']).shr.transform('max'); W['room']=W.groupby(['team','season','week','pos']).shr.transform('sum')
I=[]
for y in range(2011,2027):
    try: i=pd.read_parquet(NV+f'inj_{y}.parquet')
    except Exception: continue
    I.append(i[['season','week','gsis_id','report_status','practice_status']])
I=pd.concat(I).drop_duplicates(['season','week','gsis_id'],keep='last').rename(columns={'gsis_id':'pid'}); W=W.merge(I,on=['season','week','pid'],how='left'); W['is_start_qb']=0.; W['quest']=W.report_status.isin(['Questionable','Doubtful','Probable']).astype(float); W['dnp']=W.practice_status.astype(str).str.contains('Did Not').astype(float); W['lim']=W.practice_status.astype(str).str.contains('Limited').astype(float)
for p in('QB','RB','WR','TE'): W['is_'+p]=(W.pos==p).astype(float)
if os.path.exists(OUT+'ecr_all.parquet'):
    E=pd.read_parquet(OUT+'ecr_all.parquet'); E=E[E.page.isin(['ppr-wr','ppr-rb','ppr-te','qb'])]; days=G.groupby(['season','week']).gameday.agg(lambda s:pd.to_datetime(s).max()).reset_index().rename(columns={'gameday':'last'}); o=[]
    for r in days[days.season>=2020].itertuples():
        x=E[(E.date<=r.last)&(E.date>=r.last-pd.Timedelta(days=6))]
        if x.empty: continue
        x=x[x.date==x.date.max()].drop_duplicates('pid'); o.append(x[['pid','ecr','sd']].rename(columns={'sd':'ecr_sd'}).assign(season=r.season,week=r.week))
    W=W.merge(pd.concat(o),on=['season','week','pid'],how='left'); W['erk']=W.groupby(['season','week','pos']).ecr.rank()
else: W['ecr']=np.nan; W['ecr_sd']=np.nan; W['erk']=np.nan   # expert ranks are only needed for grading
W=W[W.season>=2013]; W['qstart']=((W.pos=='QB')&(W.pid==W.set_index(['season','week','team']).index.map(q.drop_duplicates(['season','week','team']).set_index(['season','week','team']).qpid))).astype(float); W.to_parquet(DEST); print(W.shape,round(time.time()-t0),'s'); print(W[W.season>=2020].groupby('season').agg(n=('half','size'),wk=('week','max'),ecr=('ecr',lambda s:s.notna().sum()),wks=('week',lambda s:W.loc[s.index][W.loc[s.index].ecr.notna()].week.nunique())).T.to_string())
