"""Weekly model zoo, walk-forward by season (train on all earlier seasons), graded against expert consensus 2020-26."""
from paths import *
import warnings; warnings.filterwarnings('ignore')
import pandas as pd, numpy as np, time, sys, lightgbm as lgb
from sklearn.linear_model import RidgeCV
OUT=(WORK+'out/')
W=pd.read_parquet(OUT+'wk.parquet').reset_index(drop=True); W=W[W.week<=np.where(W.season>=2021,18,17)].reset_index(drop=True)
ST=['half','xf','tsh','csh','ash','tgt','car','att','snp','ntd','yds','tds','ryd']
FORM=[f'e{h}_{c}' for h in(2,5,12) for c in ST]+['l_half','l_snp','l_tsh','l_csh','l_xf','s_half','s_xf','s_tsh','s_csh','s_snp','s_tgt','s_car','s_ntd','s_sd','sg','ng','shr','shx','weeks_off','first_back','newteam']
PRE=['q_half','q_xf','q_tsh','q_csh','q_snp','q_g','ladp','m_y_ppg0','m_y_tot','age','exp','lpick']
GAME=['home','spr','total_line','imp','oimp','dome','wnd','rest','orest','div_game','tnf','dvp','o_t_pyd','o_t_ryd','o_pf']
TEAM=['m_t_att','m_t_car','m_pf','m_t_pepa','m_t_pyd','m_t_ryd','va_t','va_c','vp_t','vp_c','vp_top','q_shr','q_usual','q_new','q_dif','rk','rk_x','top_mate','room']
INJ=['quest','dnp','lim']; POSF=['is_QB','is_RB','is_WR','is_TE']; ALL=FORM+PRE+GAME+TEAM+INJ+['week']
def boost(tr,te,cols,y='half',leaves=15,n=400,lr=.03,mcs=80,seeds=1,w=None,obj='l2',ff=.4,l2=20):
    p=0
    for s in range(seeds): p=p+lgb.LGBMRegressor(objective=obj,num_leaves=leaves,n_estimators=n,learning_rate=lr,min_child_samples=mcs,colsample_bytree=ff,subsample=.7,subsample_freq=1,reg_lambda=l2,random_state=s,verbosity=-1,n_jobs=2).fit(tr[cols].astype(float),tr[y],sample_weight=w).predict(te[cols].astype(float))
    return p/seeds
def ridge(tr,te,cols,y='half',w=None):
    med=tr[cols].astype(float).median().fillna(0); A=tr[cols].astype(float).fillna(med); mu=A.mean(); sd=A.std()+1e-6; f=lambda d:((d[cols].astype(float).fillna(med)-mu)/sd).clip(-4,4).to_numpy(); return RidgeCV(alphas=(100,300,1000,3000)).fit(f(tr),tr[y],sample_weight=w).predict(f(te))
def walk(fn,tests=range(2019,2027),by=None,start=2013):
    o=[]
    for T in tests:
        tr=W[(W.season<T)&(W.season>=start)]; te=W[W.season==T]
        if by is None: o.append(pd.Series(fn(tr,te),index=te.index))
        else:
            for p,z in te.groupby(by): o.append(pd.Series(fn(tr[tr[by]==p],z),index=z.index))
    return pd.concat(o).sort_index()
LIM={'QB':24,'RB':45,'WR':60,'TE':20}
Q=W[(W.season>=2020)&W.ecr.notna()&(W.week<=17)&(W.erk<=W.pos.map(LIM))]
def grade(p,label='',ref=None,show=True,seasons=range(2020,2026)):
    d=Q[['season','week','pos','half','erk']].assign(p=p.reindex(Q.index)).dropna(subset=['p']); g=d.groupby(['season','week','pos']); a=g.p.rank(); b=g.half.rank(); n=g.p.transform('size'); d['ra']=a-(n+1)/2; d['rb']=b-(n+1)/2
    r=d.assign(ab=d.ra*d.rb,aa=d.ra**2,bb=d.rb**2).groupby(['season','week','pos'])[['ab','aa','bb']].sum(); r['rho']=r.ab/np.sqrt(r.aa*r.bb); r=r.reset_index(); d['ae']=(d.p-d.half).abs(); s=r[r.season.isin(seasons)]; x=r[r.season==2026]; m=d[d.season.isin(seasons)]; m6=d[d.season==2026]
    o=dict(all=s.groupby('pos').rho.mean().mean(),**{q:s[s.pos==q].rho.mean() for q in('QB','RB','WR','TE')},y26=x.groupby('pos').rho.mean().mean(),mae=m.ae.mean(),mae26=m6.ae.mean()); by=s.groupby(['season','pos']).rho.mean().groupby('season').mean()
    if show: print(f"{label:44s} rank {o['all']:.4f}"+(f" ({(by>ref).sum()}/{len(by)} yrs)" if ref is not None else '         ')+' | '+' '.join(f"{q} {o[q]:.3f}" for q in('QB','RB','WR','TE'))+f" | error {o['mae']:.3f} | 2026 rank {o['y26']:.4f} error {o['mae26']:.3f}",flush=True)
    return by,o
if __name__=='__main__':
    t0=time.time(); P={}
    ecr=-Q.erk; ref,_=grade(ecr.astype(float),'expert consensus (rank only)')
    # consensus rank turned into points using earlier seasons
    o=[]
    for T in range(2021,2027):
        for p in LIM: tr=Q[(Q.season<T)&(Q.pos==p)]; te=Q[(Q.season==T)&(Q.pos==p)]; k=np.arange(1,LIM[p]+1); c=np.array([np.average(tr.half,weights=np.exp(-.5*((tr.erk-j)/3)**2)) for j in k]); o.append(pd.Series(np.interp(te.erk,k,c),index=te.index))
    P['ecrpts']=pd.concat(o); grade(P['ecrpts'],'consensus as points (2021+)',seasons=range(2021,2026))
    grade(W.s_half.fillna(W.q_half),'season average',ref); grade(W.shr,'season average blended with preseason',ref); grade(W.shx,'expected points, blended',ref)
    P['lgb_pool']=walk(lambda a,b:boost(a,b,ALL+POSF)); grade(P['lgb_pool'],'trees, all positions',ref); print(round(time.time()-t0),'s')
    P['lgb_pos']=walk(lambda a,b:boost(a,b,ALL,leaves=10,n=300,mcs=60),by='pos'); grade(P['lgb_pos'],'trees, per position',ref)
    P['ridge_pos']=walk(lambda a,b:ridge(a,b,ALL),by='pos'); grade(P['ridge_pos'],'linear, per position',ref); print(round(time.time()-t0),'s')
    P['avg3']=(P['lgb_pool']+P['lgb_pos']+P['ridge_pos'])/3; grade(P['avg3'],'average of three',ref)
    pd.DataFrame(P).to_parquet(OUT+'wk_pred1.parquet')
