"""Season ranges: which way of building floor/ceiling is best calibrated? Everything fit on earlier out-of-sample forecasts."""
from core import *
X,R=setup(); Pj=pd.read_parquet(OUT+'proj.parquet'); QS=np.array([.05,.1,.2,.25,.5,.75,.8,.9,.95])
D=X[['season','pid','name','pos','coh','age','exp','lpick','p1_miss','p1_hurt_end','p1_g','p1_ts','p1_cs','rm_top','rm_sum','rm_rank','p1_sd','c_seasons','g3','p1_half','k_left','y_tot','y_g','listed','p1_ppg','h_ppg','p1_l_ppg','p1_e_ppg']].join(Pj).dropna(subset=['ens5'])
D=D[(D.ens5>=25)&~((X.loc[D.index].A_status.isin(['RET'])))].copy(); D['y']=D.y_tot.fillna(0)*np.where(D.season==2026,16/14,1); D['a']=D.ens5.clip(lower=5); D['yg']=D.y_g.fillna(0)
D=D[~((D.season==2026)&False)]
print('rows',len(D),'zero seasons',(D.yg==0).mean().round(3),'mean y/a',(D.y.sum()/D.a.sum()).round(3)); print(D.groupby(pd.cut(D.a,[25,50,80,120,160,400])).agg(n=('y','size'),zero=('yg',lambda s:(s==0).mean()),proj=('a','mean'),act=('y','mean')).round(2).to_string())
def pin(y,q): 
    e=y[:,None]-q; return np.maximum(QS*e,(QS-1)*e)
def wq(v,w,qs):
    o=np.argsort(v); v=v[o];w=w[o]; c=(np.cumsum(w)-.5*w)/w.sum(); return np.interp(qs,c,v)
S=['p1_miss','p1_hurt_end','age_old','young','thin','share','comp','one']
def sig(d):
    z=pd.DataFrame(index=d.index); z['p1_miss']=(d.p1_miss.fillna(4)/8).clip(0,1.5); z['p1_hurt_end']=d.p1_hurt_end.fillna(0); lim=d.pos.map({'QB':33,'RB':27,'WR':29,'TE':30}); z['age_old']=((d.age-lim)/4).clip(0,1.5).fillna(0); z['young']=(d.exp<=1).astype(float); z['rook']=(d.exp==0).astype(float)
    z['thin']=1/(1+d.g3.fillna(0)/8); sh=np.where(d.pos.eq('RB'),d.p1_cs,d.p1_ts); z['share']=pd.Series(sh,index=d.index).groupby([d.season,d.pos]).rank(pct=True).fillna(.4)-.5; z['comp']=((d.rm_top.fillna(0)-d.h_ppg.fillna(5))/8).clip(-1,1.5); z['wk']=(d.p1_sd/(d.p1_ppg+4)).clip(0,1.5).fillna(.7)-.7
    return z
Z=sig(D); SC=list(Z.columns)
def pooled(tr,te,k=.25,bypos=True):
    q=np.zeros((len(te),len(QS)))
    for i,(p,a) in enumerate(zip(te.pos,te.a)):
        t=tr[tr.pos==p] if bypos else tr; w=np.exp(-.5*((np.log(t.a.to_numpy())-np.log(a))/k)**2)+1e-9; q[i]=wq(t.y.to_numpy()/t.a.to_numpy(),w,QS)*a
    return q
def simlike(tr,te,n=4000):
    """current style: draw games from the pool, times ppg ratio draws from players with 4+ games"""
    rng=np.random.default_rng(1); q=np.zeros((len(te),len(QS)))
    for i,(p,a) in enumerate(zip(te.pos,te.a)):
        t=tr[tr.pos==p]; w=np.exp(-.5*((np.log(t.a)-np.log(a))/.35)**2); w=w/w.sum(); g=rng.choice(t.yg.to_numpy(),n,p=w); u=t[t.yg>=4]; w2=np.exp(-.5*((np.log(u.a)-np.log(a))/.35)**2); w2=w2/w2.sum(); mg=(u.a/16).to_numpy(); r=rng.choice((u.y/u.yg).to_numpy()/mg,n,p=w2); x=g*r*a/16; x*=(t.y.to_numpy()*w).sum()/((t.a.to_numpy()*w).sum())*a/x.mean(); q[i]=np.quantile(x,QS)
    return q
def knnd(tr,te,k=120):
    q=np.zeros((len(te),len(QS))); zt=Z.loc[tr.index].to_numpy(); ze=Z.loc[te.index].to_numpy(); sd=zt.std(0)+1e-6
    for i,(ix,p,a) in enumerate(zip(te.index,te.pos,te.a)):
        m=(tr.pos==p).to_numpy(); t=tr[m]; d=((np.log(t.a.to_numpy())-np.log(a))/.35)**2+.25*(((zt[m]-ze[i])/sd)**2).sum(1)/2; h=np.sort(d)[min(k,len(d)-1)]; w=np.exp(-.5*d/h*2); q[i]=wq(t.y.to_numpy()/t.a.to_numpy(),w,QS)*a
    return q
def lgbq(tr,te):
    q=[]; c=['a','ens5']; A=pd.concat([tr[['a']],Z.loc[tr.index]],axis=1); B=pd.concat([te[['a']],Z.loc[te.index]],axis=1)
    for p in('QB','RB','WR','TE'): A['is'+p]=(tr.pos==p).astype(float); B['is'+p]=(te.pos==p).astype(float)
    for t in QS: m=lgb.LGBMRegressor(objective='quantile',alpha=t,num_leaves=5,n_estimators=150,learning_rate=.05,min_child_samples=60,colsample_bytree=.6,reg_lambda=10,verbosity=-1,n_jobs=2,random_state=1).fit(A,tr.y/tr.a); q.append(m.predict(B)*te.a.to_numpy())
    return np.sort(np.array(q).T,axis=1).clip(-5)
def linq(tr,te,lam=30,cols=None):
    """pooled shape by position and level, then each side stretched by signals (exp(b*x)); b by ridge pinball at 10 and 90"""
    from scipy.optimize import minimize
    cols=cols or SC; base_tr=[]; 
    # in-sample leave-one-season-out pooled quantiles for the stretch fit
    bt=np.zeros((len(tr),len(QS)))
    for s in tr.season.unique(): m=(tr.season==s).to_numpy(); bt[m]=pooled(tr[~m],tr[m])
    be=pooled(tr,te); md=bt[:,4]; y=tr.y.to_numpy(); a=tr.a.to_numpy(); ZT=Z.loc[tr.index,cols].to_numpy(); mu=ZT.mean(0); ZT=ZT-mu; ZE=Z.loc[te.index,cols].to_numpy()-mu
    B=[]
    for j,(side) in enumerate(('lo','mid','hi')):
        k={'lo':1,'mid':4,'hi':7}[side]; t=QS[k]
        def f(b):
            s=np.exp(np.clip(ZT@b[1:]+b[0],-.7,.7)) if side!='mid' else None
            q=md-(md-bt[:,k])*s if side=='lo' else (md+(bt[:,k]-md)*s if side=='hi' else md*np.exp(np.clip(ZT@b[1:]+b[0],-.4,.4))); e=(y-q)/np.sqrt(a); return (np.maximum(t*e,(t-1)*e)).sum()+lam*(b[1:]**2).sum()
        B.append(minimize(f,np.zeros(1+len(cols)),method='Powell',options=dict(maxiter=4000,xtol=1e-3,ftol=1e-5)).x)
    lo,mi,hi=B; me=be[:,4]*np.exp(np.clip(ZE@mi[1:]+mi[0],-.4,.4)); q=np.zeros_like(be); sl=np.exp(np.clip(ZE@lo[1:]+lo[0],-.7,.7)); sh=np.exp(np.clip(ZE@hi[1:]+hi[0],-.7,.7))
    for k in range(len(QS)): q[:,k]=me+(be[:,k]-be[:,4])*(sl if k<4 else sh if k>4 else 1)
    linq.last={c:(lo[1+i].round(2),mi[1+i].round(2),hi[1+i].round(2)) for i,c in enumerate(cols)}
    return np.sort(q,axis=1).clip(-3)
if __name__=='__main__':
    ME={'current style (games x ppg draws)':simlike,'pooled by position and level':pooled,'pooled, all positions':lambda a,b:pooled(a,b,bypos=False),'similar players':knnd,'boosted quantiles':lgbq,'pooled + stretch by risk signals':linq}
    res={m:[] for m in ME}; tag=[]
    for T in range(2017,2027):
        tr=D[(D.season<T)&(D.season<=2025)]; te=D[D.season==T]; tag.append(te)
        for m,f in ME.items(): res[m].append(f(tr,te))
    E=pd.concat(tag); y=E.y.to_numpy(); yr=E.season.to_numpy(); base=None; np.save(OUT+'rq.npy',{m:np.vstack(v) for m,v in res.items()},allow_pickle=True); E.to_parquet(OUT+'rq_rows.parquet')
    for sub,mk in (('all',np.ones(len(E),bool)),('projected 100+',E.a.to_numpy()>=100)):
        print('\n',sub); base=None
        for m,v in res.items():
            q=np.vstack(v); l=pin(y,q); i=mk&(yr<=2025); L=l[i].mean(); s=pd.Series(l[i].mean(1)).groupby(yr[i]).mean(); base=s if base is None else base; d=100*(1-s/base); c80=((y[i]>=q[i,1])&(y[i]<=q[i,7])).mean(); c50=((y[i]>=q[i,3])&(y[i]<=q[i,5])).mean(); lo=(y[i]<q[i,1]).mean(); hi=(y[i]>q[i,7]).mean(); w=mk&(yr==2026)
            print(f"{m:36s} loss {L:.3f} | vs current {100*(1-L/res0):+.1f}% ({(d>0).sum()}/{len(d)} yrs)" if base is not s else f"{m:36s} loss {L:.3f} |",f"| 80% range holds {c80:.0%} (below {lo:.0%}, above {hi:.0%}) 50% range holds {c50:.0%} | width80 {(q[i,7]-q[i,1]).mean():.0f} | 2026 loss {l[w].mean():.3f}")
            if base is s: res0=L
    print(linq.last)
