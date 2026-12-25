"""Independent rookie projection: draft slot, prospect score, college film, landing spot. All drafted QB/RB/WR/TE, walk-forward."""
from core import *
from sklearn.linear_model import RidgeCV
C=pd.read_parquet(OUT+'college.parquet').rename(columns={'gsis_id':'pid','pick':'pk'}); X=load('full'); R=pd.read_parquet(OUT+'R2_full.parquet')
cf=[c for c in C.columns if c[:2] in('cL','cB','rL','rB','qL','qB')]+['jm_now','jm','h','wt','forty','speed','bmi']
D=X[(X.exp==0)&(X.season>=2015)&(X.season<=2026)].merge(C[['pid','yr']+cf].drop_duplicates('pid'),on='pid',how='left'); D=D[(D.pick<=262)].copy(); D['lp']=np.log(D.pick); D['y']=D.y_tot.fillna(0)*np.where(D.season==2026,16/14,1); 
print('n',D.groupby('pos').size().to_dict(),'score coverage',D.groupby('season').jm_now.count().to_dict())
for p in('QB','RB','WR','TE'): D['is'+p]=(D.pos==p).astype(float); D['lp'+p]=D.lp*D['is'+p]; D['jm'+p]=D.jm_now*D['is'+p]
FS={'draft slot':['lp']+['lp'+p for p in('QB','RB','WR','TE')],'prospect score (pre-draft info)':['jm_now']+['jm'+p for p in('QB','RB','WR','TE')]}
FS['slot + score']=FS['draft slot']+FS['prospect score (pre-draft info)']
FS['slot + score + landing spot']=FS['slot + score']+['A_dc','A_rm_top','A_vac_t','A_vac_c','A_wt','A_tm_pf','A_qb_epa']
FS['slot + score + college film']=FS['slot + score']+['cB_yprr','cB_grades_pass_route','cB_c_tshare','rB_grades_run','rB_yco_attempt','rB_elusive_rating','qB_grades_pass','qB_btt_rate','speed','age']
P=['isQB','isRB','isWR','isTE']
def go(cols,model,first=2019):
    o=[]
    for T in range(first,2027):
        tr=D[(D.season<T)&(D.season>=2017)&(D.season<=2025)]; te=D[D.season==T]; cc=cols+P
        if model=='ridge': A,B=fillz(tr,te,cc); y=np.sqrt(tr.y.clip(0)); m=RidgeCV(alphas=(3,10,30,100)).fit(A,y); s2=((y-m.predict(A))**2).mean(); p=m.predict(B).clip(0)**2+s2
        else: m=lgb.LGBMRegressor(num_leaves=4,n_estimators=120,learning_rate=.05,min_child_samples=20,colsample_bytree=.5,subsample=.7,subsample_freq=1,reg_lambda=10,random_state=3,verbosity=-1).fit(tr[cc].astype(float),tr.y); p=m.predict(te[cc].astype(float))
        o.append(pd.Series(p,index=te.index))
    return pd.concat(o)
def ev(p,lab):
    d=D.loc[p.index].assign(p=p); r=[]
    for (T,q),g in d[d.season<=2025].groupby(['season','pos']):
        if len(g)>=6: r.append((T,q,len(g),g.p.corr(g.y,method='spearman')))
    r=pd.DataFrame(r,columns=['T','q','n','r']); f=lambda z:np.average(z.r,weights=z.n); z=d[(d.season==2026)]; r26=np.mean([g.p.corr(g.y,method='spearman') for _,g in z.groupby('pos') if len(g)>=6]); mae=lambda s:(s.p-s.y).abs().mean(); h=d[(d.season<=2025)]
    top=h[h.p>=60]
    print(f"{lab:46s} rank corr {f(r):.3f} | "+' '.join(f"{q} {f(r[r.q==q]):.2f}" for q in('QB','RB','WR','TE'))+f" | MAE {mae(h):.1f} (projected 60+: {mae(top):.1f}, n{len(top)}) | 2026 {r26:.3f} MAE {mae(z):.1f}")
    return r
for k,c in FS.items():
    for m in('ridge','lgb'): ev(go(c,m),k+' '+m)
a=go(FS['draft slot'],'ridge'); b=go(FS['slot + score'],'ridge'); ev((a+b)/2,'avg')
# market: for listed rookies compare with ADP
L=D.merge(R[['season','pid','adp']],on=['season','pid'],suffixes=('','_r')); print('listed rookies',len(L))
