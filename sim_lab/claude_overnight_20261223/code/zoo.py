import warnings; warnings.filterwarnings('ignore')
import pandas as pd, numpy as np, time, sys
from base import OUT
from market import add_value,games_in
import lightgbm as lgb
from sklearn.linear_model import RidgeCV,Ridge,HuberRegressor,LassoCV,ElasticNetCV
from sklearn.ensemble import ExtraTreesRegressor,RandomForestRegressor
from sklearn.neighbors import NearestNeighbors
RNG=7
def load(kind='full'):
    X=add_value(pd.read_parquet(OUT+f'panel_{kind}.parquet'))
    for l in (1,2,3):
        bad=(X.season-l)<2009
        for c in ('tsh','ash','wopr','tpg','ypt','adot','fdpt','ept','xppg','fpoe','tdoe','tgt','l_tsh','e_tsh','l_xppg','e_xppg','opp'):
            if f'p{l}_{c}' in X: X.loc[bad,f'p{l}_{c}']=np.nan
    X.loc[(X.season-1)<2009,['p1_ts','h_tsh','h_xppg']]=np.nan
    X['dppg']=X.p1_ppg-X.p2_ppg; X['dx']=X.p1_xppg-X.p2_xppg; X['dtsh']=X.p1_tsh-X.p2_tsh; X['dcsh']=X.p1_csh-X.p2_csh; X['dsnap']=X.p1_snap-X.p2_snap
    X['late_ppg']=X.p1_l_ppg-X.p1_e_ppg; X['late_tsh']=X.p1_l_tsh-X.p1_e_tsh; X['late_csh']=X.p1_l_csh-X.p1_e_csh; X['late_x']=X.p1_l_xppg-X.p1_e_xppg; X['late_snap']=X.p1_l_snap-X.p1_snap
    X['best_gap']=X.c_best-X.h_ppg; X['g3']=X[['p1_g','p2_g','p3_g']].fillna(0).sum(axis=1); X['miss3']=X[['p1_hurt','p2_hurt','p3_hurt']].fillna(0).sum(axis=1)
    X['cyr']=(X.k_left==0).astype(float); X['cyr_A']=(X.k_left_A==0).astype(float); X['exp_deal']=(X.k_left<0).astype(float); X['new_A']=((X.k_sign_A==0)&(X.exp>=3)).astype(float)
    X['A_vnet_t']=X.A_vac_t-X.A_arr_t; X['A_vnet_c']=X.A_vac_c-X.A_arr_c; X['room_gap']=X.h_ppg-X.rm_top; X['A_room_gap']=X.h_ppg-X.A_rm_top
    X['no1']=X.p1_g.isna().astype(float); X['age2']=(X.age-26)**2; X['old_rb']=(X.age-26.5).clip(lower=0); X['old_wr']=(X.age-29).clip(lower=0); X['old_qb']=(X.age-35).clip(lower=0)
    X['G']=X.season.map(games_in); X['y_share']=X.y_g/np.where(X.season==2026,14,X.G)
    X['listed']=X.adp.notna()
    X['coh']=np.select([X.exp==0,X.exp==1,X.exp==2,(X.exp<=7)&(X.age<30)],['R','Y2','Y3','V'],'O')
    X['ppgw']=np.where(X.y_g>0,X.y_g,0.)
    return X
BASE=['age','age2','exp','lpick','old_rb','old_wr','old_qb','p1_g','p1_ppg','p1_xppg','p1_fpoe','p1_tsh','p1_csh','p1_ash','p1_tpg','p1_cpg','p1_apg','p1_ypt','p1_ypc','p1_ypa','p1_yptpa','p1_adot','p1_fdprr_t','p1_tdoe','p1_ptdoe','p1_tdpg','p1_epa_db','p1_epc','p1_ept','p1_sd','p1_b15','p1_b20','p1_bust5','p1_snap','p1_rt','p1_l_ppg','p1_l_xppg','p1_l_tsh','p1_l_csh','p1_l_g','p1_miss','p1_mx','p1_cs','p1_ts',
 'p2_g','p2_ppg','p2_xppg','p2_tsh','p2_csh','p2_yptpa','p2_snap','p3_g','p3_ppg','h_ppg','h_xppg','h_tsh','h_csh','h_yptpa','h_w','c_best','c_bestx','c_g','c_seasons','c_since','c_opp','dppg','dx','dtsh','dcsh','late_ppg','late_tsh','late_csh','late_x','best_gap','g3','miss3','p1_hurt','p1_hurt_end','p2_hurt','p1_i_knee','p1_i_soft','p1_i_foot','p1_i_conc','k_apy','k_left','k_sign','k_gtd','cyr','exp_deal','rm_rank','rm_top','rm_sum','room_gap','tm_pf','tm_pa','tm_pepa','tm_repa','tm_pr','tm_plays','qb1_epa','no1']
AUG=['A_moved','A_dc','A_rm_rank','A_rm_top','A_rm_sum','A_room_gap','A_qb_epa','A_dqb','A_newqb','A_vac_t','A_vac_c','A_arr_t','A_arr_c','A_vnet_t','A_vnet_c','A_rook','A_newhc','A_wt','A_tm_pf','A_tm_pepa','A_tm_pr','A_tm_plays','k_apy_A','k_left_A','k_sign_A','cyr_A','new_A']
FILM=['f1_grd','f1_rgr','f1_recg','f1_yprr','f1_tprr','f1_rtp','f1_btt','f1_twp','f1_yco','f1_mtf','f1_elu','f1_suc','f1_hvt','f1_slot','f1_fdr','f1_croe','f1_gpr','f1_gnr','f2_grd','f2_yprr','f2_rgr']
def pool(X,T0=2010):
    """fantasy-relevant rows to learn from"""
    m=(X.season>=T0)&((X.listed)|(X.h_ppg>=5)|((X.exp==0)&(X.pick<=140))|((X.exp<=2)&(X.pick<=75)))
    return X[m].copy()
def fillz(tr,te,cols):
    a=tr[cols].astype(float); b=te[cols].astype(float); med=a.median().fillna(0); mu=a.fillna(med).mean(); sd=a.fillna(med).std().replace(0,1)
    f=lambda d:((d.fillna(med)-mu)/sd).clip(-4,4).fillna(0).to_numpy()
    return f(a),f(b)
def m_ridge(tr,te,cols,y,w,alphas=(30,100,300,1000)):
    A,B=fillz(tr,te,cols); m=RidgeCV(alphas=alphas).fit(A,tr[y],sample_weight=w); return m.predict(B)
def m_enet(tr,te,cols,y,w):
    A,B=fillz(tr,te,cols); m=LassoCV(alphas=20,cv=5,max_iter=3000).fit(A,tr[y],sample_weight=w); return m.predict(B)
def m_lgb(tr,te,cols,y,w,leaves=7,n=350,lr=.03,mcs=30,obj='l2',ff=.5,l2=10,seeds=2,mono=None):
    p=0
    for s in range(seeds):
        m=lgb.LGBMRegressor(objective=obj,num_leaves=leaves,n_estimators=n,learning_rate=lr,min_child_samples=mcs,colsample_bytree=ff,subsample=.7,subsample_freq=1,reg_lambda=l2,random_state=RNG+s,verbosity=-1,n_jobs=2,monotone_constraints=mono)
        m.fit(tr[cols].astype(float),tr[y],sample_weight=w); p=p+m.predict(te[cols].astype(float))
    return p/seeds
def m_et(tr,te,cols,y,w,n=300,leaf=6,mf=.33):
    med=tr[cols].astype(float).median().fillna(0); A=tr[cols].astype(float).fillna(med); B=te[cols].astype(float).fillna(med)
    return ExtraTreesRegressor(n,min_samples_leaf=leaf,max_features=mf,random_state=RNG,n_jobs=2).fit(A,tr[y],sample_weight=w).predict(B)
def m_rf(tr,te,cols,y,w,n=300,leaf=8,mf=.25):
    med=tr[cols].astype(float).median().fillna(0); A=tr[cols].astype(float).fillna(med); B=te[cols].astype(float).fillna(med)
    return RandomForestRegressor(n,min_samples_leaf=leaf,max_features=mf,random_state=RNG,n_jobs=2).fit(A,tr[y],sample_weight=w).predict(B)
def m_knn(tr,te,cols,y,w,k=40):
    A,B=fillz(tr,te,cols); c=np.array([abs(np.corrcoef(A[:,j],tr[y])[0,1]) if A[:,j].std()>0 else 0 for j in range(A.shape[1])]); A=A*c;B=B*c
    k=min(k,len(A)-1); d,i=NearestNeighbors(n_neighbors=k).fit(A).kneighbors(B); ww=np.exp(-(d/d.mean(axis=1,keepdims=True))**2)*np.asarray(w)[i]; return (ww*tr[y].to_numpy()[i]).sum(1)/ww.sum(1)
MODELS=dict(ridge=m_ridge,lasso=m_enet,lgb=m_lgb,et=m_et,rf=m_rf,knn=m_knn)
def run(X,cols,model,target='y_ppg',by=('pos',),tests=range(2014,2027),T0=2010,listed_w=1.,other_w=.35,minrows=60,**kw):
    P=pool(X,T0); P['_w']=np.where(P.listed,listed_w,other_w)
    if target in('y_ppg',): P['_w']*=P.y_g.clip(0,16)/16
    out=[]
    for T in tests:
        tr0=P[(P.season<T)&(P.season<=2025)]; te0=P[(P.season==T)]
        if target=='y_ppg': tr0=tr0[tr0.y_g>=3]
        for key,te in te0.groupby(list(by)):
            key=key if isinstance(key,tuple) else (key,)
            tr=tr0
            for b,k in zip(by,key): tr=tr[tr[b]==k]
            if len(tr)<minrows: tr=tr0[tr0.pos==te.pos.iloc[0]]
            use=[c for c in cols if tr[c].notna().mean()>.05]
            p=MODELS[model](tr,te,use,target,tr._w.to_numpy(),**kw)
            out.append(pd.Series(p,index=te.index))
    return pd.concat(out)
def evaluate(X,pred,R,adpmax=170,seasons=range(2014,2026),target='y_tot'):
    """pred: Series on X index. R: market table (index-aligned by season,pid)."""
    d=X.loc[pred.index,['season','pid','pos','coh','adp','y_tot','y_ppg','y_g','v']].assign(p=pred.to_numpy())
    d=d.merge(R[['season','pid','m_y_tot','m_y_ppg0','m_v','e_v','x_v','e_y_tot']],on=['season','pid'],how='inner'); d=d[(d.adp<=adpmax)&d.season.isin(seasons)]
    return d
def scores(d,label=''):
    r=[]
    for (T,p),g in d.groupby(['season','pos']):
        if len(g)<8: continue
        la=np.log(g.adp).rank(); a=g.p.rank(); b=g.y_tot.rank(); bv=g.e_v.rank()
        ra=a-np.polyval(np.polyfit(la,a,1),la); rb=b-np.polyval(np.polyfit(la,b,1),la)
        pc=np.corrcoef(ra,rb)[0,1] if ra.std()>1e-9 else 0
        h=g[g.y_g>=6]
        r.append((T,p,len(g),g.p.corr(g.y_tot,method='spearman'),-g.adp.corr(g.y_tot,method='spearman'),pc,h.p.corr(h.y_ppg,method='spearman'),-h.adp.corr(h.y_ppg,method='spearman')))
    r=pd.DataFrame(r,columns=['T','pos','n','rho','rho_adp','partial','rho_ppg','rho_adp_ppg'])
    f=lambda q:pd.Series({k:np.average(q[k],weights=q.n) for k in ['rho','rho_adp','partial','rho_ppg','rho_adp_ppg']})
    s=r.groupby('pos').apply(f); s.loc['ALL']=f(r); yr=r.groupby('T').apply(f); s['part_t']=np.nan
    s.loc['ALL','part_t']=yr.partial.mean()/(yr.partial.std(ddof=1)/np.sqrt(len(yr))); s.insert(0,'model',label)
    for p,q in r.groupby('pos'): s.loc[p,'part_t']=q.partial.mean()/(q.partial.std(ddof=1)/np.sqrt(len(q)))
    return s.round(3)
AUG=[c for c in AUG if c not in('k_apy_A','k_left_A','k_sign_A','cyr_A','new_A')]   # year-only signing dates can include in-season extensions
def line(X,p,R,label,**k):
    s=scores(evaluate(X,p,R,**k),label); a=s.loc['ALL']
    print(f"{label:34s} rho {a.rho:.3f} | beyond ADP {a.partial:.3f} (t {a.part_t:4.1f}) | "+' '.join(f"{q} {s.loc[q].partial:+.3f}({s.loc[q].part_t:+.1f})" for q in ['QB','RB','WR','TE'] if q in s.index),flush=True); return s
def cohline(X,p,R,label):
    d=evaluate(X,p,R); o=[]
    for c in ['R','Y2','Y3','V','O']:
        g=d[d.coh==c]; rs=[];ns=[]
        for (T,q),z in g.groupby(['season','pos']):
            if len(z)<6: continue
            la=np.log(z.adp).rank();a=z.p.rank();b=z.y_tot.rank(); ra=a-np.polyval(np.polyfit(la,a,1),la); rb=b-np.polyval(np.polyfit(la,b,1),la)
            if ra.std()>1e-9 and rb.std()>1e-9: rs.append(np.corrcoef(ra,rb)[0,1]);ns.append(len(z))
        if ns: o.append(f"{c} {np.average(rs,weights=ns):+.3f}(n{sum(ns)})")
    print(' '*34,'by stage:',' '.join(o),flush=True)
