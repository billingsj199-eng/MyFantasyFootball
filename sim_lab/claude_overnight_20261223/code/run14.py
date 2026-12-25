"""More ways to squeeze the base model: what to predict, how far back to learn, how much recent years count, learning the market's error directly."""
from season_model import *
X,R=setup(); t0=time.time()
X['t_v']=X.v.fillna(0); X['t_sqrt']=np.sqrt(X.y_tot.clip(lower=0).fillna(0)); X['t_log']=np.log1p(X.y_tot.clip(lower=0).fillna(0)/20); X['t_rank']=X.groupby(['season','pos']).y_tot.rank(pct=True); X['t_cap']=X.y_tot.clip(upper=X.pos.map({'QB':330,'RB':240,'WR':220,'TE':170}))
hv=X.r*np.where(X.season>=2021,16,15); X['t_vor']=np.maximum(X.y_tot-hv,-60)
def go(target='y_tot',T0=2010,half=None,leaves=6,n=900,extra=None,listedonly=False,lab='',hub=None):
    o=[]
    for T in range(2014,2027):
        P=pool(X,T0); P['_w']=np.where(P.listed,1.,0. if listedonly else .35); tr=P[(P.season<T)&(P.season<=2025)&P[target].notna()]; te=P[P.season==T]; w=tr._w.to_numpy()
        if listedonly: tr=tr[tr.listed]; w=np.ones(len(tr))
        if half: w=w*.5**((T-1-tr.season.to_numpy())/half)
        B=[c for c in BASE+POSF+(extra or []) if tr[c].notna().mean()>.05]; p=boost(tr,te,B,target,w,leaves,n,1); o.append(pd.Series(p,index=te.index))
    s=pd.concat(o); r=dv(X,s,R,lab); return s
S={}
S['tot']=go(lab='season points (current)')
for t,l in (('t_v','usable value above replacement'),('t_vor','points above replacement, floored'),('t_sqrt','square root of points'),('t_log','log points'),('t_rank','rank within position'),('t_cap','points, booms capped')): S[t]=go(t,lab='predict: '+l)
S['old']=go(T0=2004,lab='learn from 2004 on'); S['r5']=go(half=5,lab='recent years count more (half-life 5)'); S['r10']=go(half=10,lab='recent years count more (half-life 10)'); S['lo']=go(listedonly=True,lab='learn from drafted players only')
Q=pd.DataFrame(S); Q.to_parquet(OUT+'zoo14.parquet'); print(round(time.time()-t0),'s')
z=lambda s:(s-s.groupby([X.season.reindex(s.index),X.pos.reindex(s.index)]).transform('mean'))/s.groupby([X.season.reindex(s.index),X.pos.reindex(s.index)]).transform('std')
for lab,c in (('tot+sqrt',['tot','t_sqrt']),('tot+rank',['tot','t_rank']),('tot+log+rank',['tot','t_log','t_rank']),('tot+old+r10',['tot','old','r10']),('all targets',['tot','t_v','t_vor','t_sqrt','t_log','t_rank','t_cap'])):
    s=sum(z(Q[k].dropna()) for k in c)/len(c); sd=Q.tot.groupby([X.season.reindex(Q.index),X.pos.reindex(Q.index)]).transform('std'); mu=Q.tot.groupby([X.season.reindex(Q.index),X.pos.reindex(Q.index)]).transform('mean'); dv(X,(s*sd+mu).dropna(),R,'mix '+lab)
