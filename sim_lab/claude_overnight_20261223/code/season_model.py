"""Final independent season projection (no ADP, no outside projections). Five members averaged.
   1 pooled boosted trees  2 trees per position  3 points-per-game model x share-of-games model  4 lasso per position  5 similar players per position"""
from core import *
import lightgbm as lgb
def boost(tr,te,cols,y,w,leaves,n,seeds=2,mcs=30):
    p=0
    for s in range(seeds):
        m=lgb.LGBMRegressor(num_leaves=leaves,n_estimators=n,learning_rate=.03,min_child_samples=mcs,colsample_bytree=.5,subsample=.7,subsample_freq=1,reg_lambda=10,random_state=RNG+s,verbosity=-1,n_jobs=2); m.fit(tr[cols].astype(float),tr[y],sample_weight=w); p=p+m.predict(te[cols].astype(float))
    return p/seeds
def members(X,T,last_train=2025,T0=2010,seeds=2,scale26=False,half=None,other=.35):
    """train on forecast seasons before T, predict everyone relevant in T"""
    P=pool(X,T0); P['_w']=np.where(P.listed,1.,other)*(1. if half is None else .5**((T-1-P.season).clip(lower=0)/half)); tr=P[(P.season<T)&(P.season<=last_train)].copy(); te=P[P.season==T]
    if scale26: k=tr.season==2026; tr.loc[k,'y_tot']*=16/14; tr.loc[k,'_w']*=.75
    B=[c for c in BASE+POSF if tr[c].notna().mean()>.05]; o=pd.DataFrame(index=te.index)
    o['pool']=boost(tr,te,B,'y_tot',tr._w.to_numpy(),6,900,seeds)
    a=tr[tr.y_g>=3]; o['ppg']=boost(a,te,B,'y_ppg',(a._w*a.y_g.clip(0,16)/16).to_numpy(),6,900,seeds); o['gs']=boost(tr,te,B,'y_share',tr._w.to_numpy(),6,900,seeds); G=16 if T>=2021 else 15
    if T==2026: G=14
    o['pg']=o.ppg*o.gs.clip(0,1)*G
    for p in ('QB','RB','WR','TE'):
        x=tr[tr.pos==p]; z=te[te.pos==p]; c=[k for k in BASE if x[k].notna().mean()>.05]; w=x._w.to_numpy()
        o.loc[z.index,'pos']=boost(x,z,c,'y_tot',w,7,350,seeds); o.loc[z.index,'lasso']=m_enet(x,z,c,'y_tot',w); o.loc[z.index,'knn']=m_knn(x,z,c,'y_tot',w)
    o['ens5']=o[['pool','pos','pg','lasso','knn']].mean(axis=1); return o
if __name__=='__main__':
    kind=sys.argv[1]; half=float(sys.argv[2]) if len(sys.argv)>2 and sys.argv[2]!='0' else None; oth=float(sys.argv[3]) if len(sys.argv)>3 else .35; tag=f"{kind}{'' if half is None else '_h'+sys.argv[2]}{'' if oth==.35 else '_o'+sys.argv[3]}"
    X,R=setup(kind); t=time.time(); r=[]
    for T in range(2014,2027): r.append(members(X,T,seeds=1,half=half,other=oth))
    Z=pd.concat(r); Z.to_parquet(OUT+f'final_{tag}.parquet'); dv(X,Z.ens5,R,f'five-member {tag}')
    for c in ('pool','pos','pg','lasso','knn'): dv(X,Z[c],R,'   '+c)
