"""Plain-English reasons, projected volume, and comparable players for the 2027 board."""
from season_model import *
X,R=setup('c15'); N=pd.read_parquet(OUT+'board27.parquet'); D=pool(X); B=[c for c in BASE+POSF if c in D]
tr=D[(D.season<2027)].copy(); k=tr.season==2026; tr.loc[k,'y_tot']*=16/14; w=(np.where(tr.listed,1.,.35)*.5**((2026-tr.season)/6)); te=X[(X.season==2027)&X.pid.isin(N.pid)]
con=0
for s in range(3): m=lgb.LGBMRegressor(num_leaves=6,n_estimators=900,learning_rate=.03,min_child_samples=30,colsample_bytree=.5,subsample=.7,subsample_freq=1,reg_lambda=10,random_state=s,verbosity=-1,n_jobs=2).fit(tr[B].astype(float),tr.y_tot,sample_weight=w); con=con+m.predict(te[B].astype(float),pred_contrib=True)
C=pd.DataFrame(con[:,:-1]/3,columns=B,index=te.index); g={}
def grp(c):
    if c in('age','age2','exp','old_rb','old_wr','old_qb','c_seasons','c_g'): return 'age and experience'
    if c in('lpick',): return 'draft slot'
    if c.startswith('k_') or c in('cyr','exp_deal'): return 'contract'
    if any(t in c for t in('miss','hurt','_i_','p1_g','p2_g','p3_g','g3','miss3','sus','last_wk','l_g','no1')): return 'health and games'
    if c.startswith(('rm_','room')): return 'depth-chart competition'
    if c.startswith(('tm_','qb1_','p1_qb','p1_team')): return 'team offense'
    if any(t in c for t in('tsh','csh','ash','tpg','cpg','apg','snap','rt','opp','wopr','_ts','_cs','xppg','_x','att','tgt','car','c20','r20','late_x','bestx')): return 'workload'
    if any(t in c for t in('ypt','ypc','ypa','yptpa','epa','epc','ept','fpoe','tdoe','cpoe','fdp','adot','tdpg','pepa','repa','cepa')): return 'efficiency'
    if any(t in c for t in('ppg','b15','b20','b12','b25','bust5','mx','sd','cv','best','half','std')): return 'recent and career scoring'
    if c.startswith('is_'): return 'position'
    return 'other'
G=C.T.groupby([grp(c) for c in C.columns]).sum().T; print('other features',[c for c in B if grp(c)=='other']); P=X.loc[te.index,['pid','pos']]; top=N[N.price_rank<=170].pid
G['pos']=P.pos; G['pid']=P.pid; ref=G[G.pid.isin(top)].groupby('pos').mean(numeric_only=True)
cols=[c for c in G.columns if c not in('pos','pid','position','other')]; E=G[cols]-ref.reindex(G.pos)[cols].to_numpy(); E['pid']=G.pid
def txt(r):
    s=r[cols].astype(float).sort_values(); up=[f"{k} +{v:.0f}" for k,v in s[::-1].items() if v>=4][:3]; dn=[f"{k} {v:.0f}" for k,v in s.items() if v<=-4][:3]; return ', '.join(up),', '.join(dn)
E[['helps','hurts']]=[txt(r) for _,r in E.iterrows()]; E.rename(columns={c:'w_'+c.replace(' ','_') for c in cols}).to_parquet(OUT+'why27.parquet')
print(E.merge(N[['pid','name','sim_rank']],on='pid').sort_values('sim_rank')[['name','helps','hurts']].head(25).to_string(index=False)[:4500])
