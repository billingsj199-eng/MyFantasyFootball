"""Estimate next August's price from December information, tested on 2020-2026 drafts, then applied to 2027."""
from core import *
from sklearn.linear_model import RidgeCV
E=pd.read_parquet(OUT+'ecr_all.parquet'); E=E[E.page.isin(['dynasty-overall','ros-ppr-overall','ppr-cheatsheets'])]
o=[]
for T in range(2020,2028):
    for pg in ('dynasty-overall',):
        x=E[(E.page==pg)&(E.date>=f'{T-1}-12-01')&(E.date<=f'{T-1}-12-24')]
        if x.empty: x=E[(E.page==pg)&(E.date>=f'{T-1}-11-15')&(E.date<=f'{T}-01-15')]
        if x.empty: print('none',T); continue
        x=x[x.date==x.date.max()].drop_duplicates('pid'); o.append(x[['pid','ecr']].rename(columns={'ecr':'dyn'}).assign(season=T,asof=x.date.max()))
Y=pd.concat(o); print(Y.groupby('season').agg(n=('pid','size'),asof=('asof','first')).T.to_string())
X,R=setup('c15'); D=X[X.season.between(2019,2027)&(X.exp>=1)].copy()
D=D.merge(Y,on=['season','pid'],how='left'); D['ldyn']=np.log(D.dyn.fillna(400)); D['nodyn']=D.dyn.isna().astype(float)
Zc=pd.read_parquet(OUT+'final_c15_h6.parquet')
A=pd.read_parquet(OUT+'adp.parquet'); print(A.columns.tolist()[:12])
D['tot1']=(D.p1_ppg*D.p1_g).fillna(0); D['totr']=D.groupby(['season','pos']).tot1.rank(ascending=False); D['ppgr']=D[D.p1_g>=5].groupby(['season','pos']).p1_ppg.rank(ascending=False); D['ppgr']=D.ppgr.fillna(80); D['l_totr']=np.log(D.totr.clip(upper=150)); D['l_ppgr']=np.log(D.ppgr.clip(upper=100)); D['lh']=np.log(D.groupby(['season','pos']).h_ppg.rank(ascending=False).clip(upper=150))
D['last_ov']=np.log(D.groupby('season').p1_ppg.rank(ascending=False).clip(upper=300))
F=['ldyn','nodyn','l_totr','l_ppgr','lh','last_ov','age','exp','p1_ppg','h_ppg','p1_l_ppg','p1_miss','p1_hurt_end','lpick','p1_g','is_QB','is_RB','is_WR','is_TE','c_best','p1_ts','p1_snap']
D['la']=np.log(D.adp); M=D[D.season.between(2020,2026)]
# learn on players who ended up with a price, plus undrafted ones at a nominal 230
M['la2']=M.la.fillna(np.log(230.)); L=M[(M.la.notna())|(M.tot1>=60)|(M.dyn<=250)]
def fit(tr,te,seeds=5):
    p=0
    for s in range(seeds): p=p+lgb.LGBMRegressor(num_leaves=8,n_estimators=250,learning_rate=.04,min_child_samples=20,colsample_bytree=.6,subsample=.8,subsample_freq=1,reg_lambda=5,random_state=s,verbosity=-1,n_jobs=2).fit(tr[F].astype(float),tr.la2).predict(te[F].astype(float))
    med=tr[F].astype(float).median(); mu=tr[F].astype(float).fillna(med).mean(); sd=tr[F].astype(float).fillna(med).std()+1e-6; f=lambda d:((d[F].astype(float).fillna(med)-mu)/sd).clip(-4,4); xt=f(tr); xe=f(te)
    for q in('QB','RB','WR','TE'):
        for c in('ldyn','l_totr','last_ov','age'): xt[c+q]=xt[c]*tr['is_'+q]; xe[c+q]=xe[c]*te['is_'+q]
    r=RidgeCV(alphas=(1,3,10,30)).fit(xt,tr.la2).predict(xe); return .6*p/seeds+.4*r
out=[]
for T in range(2020,2027): te=L[L.season==T]; out.append(pd.Series(fit(L[L.season!=T],te),index=te.index))
L['pla']=pd.concat(out); L['pr']=L.groupby('season').pla.rank(); L['ar']=L.groupby('season').la2.rank()
for lab,m in (('all with a real price',L.adp.notna()),('real price inside 100',L.adp<=100)):
    q=L[m]; print(lab,'n',len(q),'rank corr by year',q.groupby('season').apply(lambda d:d.pla.corr(d.la,method='spearman')).round(2).to_dict(),'typical miss (picks)',(np.exp(q.pla)-q.adp).abs().groupby(q.season).median().round(0).to_dict())
q=L[L.adp.notna()]; q['er']=np.log(q.adp)-q.pla; print('sd of log error by expected price',q.er.groupby(pd.cut(np.exp(q.pla),[0,12,24,48,84,120,170,300])).agg(['size','mean','std']).round(2).to_string())
N=D[(D.season==2027)&((D.tot1>=40)|(D.dyn<=300))].copy(); N['pla']=fit(L,N,8); N['eadp']=np.exp(N.pla); N=N.sort_values('eadp'); N['e_rank']=np.arange(1,len(N)+1)
N[['pid','name','pos','age','exp','dyn','p1_ppg','p1_g','eadp','e_rank']].to_parquet(OUT+'price27.parquet'); L[['season','pid','pla','adp']].to_parquet(OUT+'price_back.parquet')
print(N[['name','pos','age','dyn','p1_ppg','p1_g','eadp','e_rank']].head(70).round(1).to_string(index=False))
