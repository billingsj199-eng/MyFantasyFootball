"""Fair test bed: players who were active and on a Week 1 depth chart. Market curves refit on that same pool, earlier seasons only."""
from zoo import *
from market import with_market
def bad_mask(X): return (X.A_status.isin(['RES','SUS','PUP','NON','CUT','RET','DEV','EXE','NWT','RSR','TRC','INA'])|X.A_dc.isna())
def setup(kind='full'):
    X=load(kind); f=OUT+f'R2_{kind}.parquet'
    import os
    if not os.path.exists(f):
        D=X[~bad_mask(X)|(X.season<2007)]; R=with_market(D); R.to_parquet(f)
    R=pd.read_parquet(f)
    for q in ('QB','RB','WR','TE'): X['is_'+q]=(X.pos==q).astype(float)
    X['one']=1; X['stage3']=np.where(X.exp==0,'R',np.where(X.exp<=2,'Y','V'))
    return X,R
POSF=['is_QB','is_RB','is_WR','is_TE']
def partial(d,y='y_tot',by=('season','pos'),minn=8):
    r=[]
    for k,g in d.groupby(list(by)):
        g=g.dropna(subset=['p',y])
        if len(g)<minn: continue
        la=np.log(g.adp).rank().to_numpy(float); a=g.p.rank().to_numpy(float); b=g[y].rank().to_numpy(float)
        ra=a-np.polyval(np.polyfit(la,a,1),la); rb=b-np.polyval(np.polyfit(la,b,1),la)
        if ra.std()>1e-9 and rb.std()>1e-9: r.append(k+(len(g),np.corrcoef(ra,rb)[0,1]))
    return pd.DataFrame(r,columns=list(by)+['n','pc'])
def tab(X,p,R,adpmax=170):
    d=X.loc[p.index,['season','pid','name','coh','age','exp']].assign(p=p.to_numpy()).merge(R[['season','pid','pos','adp','y_tot','y_ppg','y_g','v','m_y_tot','m_y_ppg0','m_v','e_v','x_v','e_y_tot','s_v','r','fin']],on=['season','pid'],how='inner')
    sc=np.where(d.season==2026,14/16,1.0); d['p']=d.p*sc
    return d[d.adp<=adpmax]
def edge(d,first=2016,lo=2014,k=40,cap=1.0):
    out=[]
    for T in sorted(d.season.unique()):
        if T<first: continue
        tr=d[(d.season<T)&(d.season>=lo)&(d.season<=2025)]; te=d[d.season==T].copy()
        for q,g in te.groupby('pos'):
            z=tr[tr.pos==q]; x=z.p-z.m_y_tot; y=z.y_tot-z.m_y_tot; x0=x.mean(); xc=x-x0
            b=(xc*(y-y.mean())).sum()/((xc**2).sum()+xc.var()*k); te.loc[g.index,'b']=b; te.loc[g.index,'edge']=np.clip(b,0,cap)*(g.p-g.m_y_tot-x0)
        out.append(te)
    return pd.concat(out)
def dv(X,p,R,label,K=15,quiet=False):
    d=tab(X,p,R); r=partial(d[d.season<=2025]); f=lambda q:np.average(q.pc,weights=q.n) if len(q) else np.nan
    y=r.groupby('season').apply(f); t=y.mean()/(y.std(ddof=1)/np.sqrt(len(y))); e=edge(d); e1=e[(e.adp<=150)&(e.season<=2025)]
    tg=e1.sort_values('edge',ascending=False).groupby('season').head(K); fd=e1.sort_values('edge').groupby('season').head(K); yy=tg.groupby('season').e_v.mean()
    r26=partial(d[d.season==2026]); 
    o=dict(model=label,pc=f(r),t=t,dev=f(r[r.season<2020]),val=f(r[r.season>=2020]),QB=f(r[r.pos=='QB']),RB=f(r[r.pos=='RB']),WR=f(r[r.pos=='WR']),TE=f(r[r.pos=='TE']),y26=f(r26),tg_pts=tg.e_y_tot.mean(),tg_val=tg.e_v.mean(),yrs=f"{int((yy>0).sum())}/{len(yy)}",beat=(tg.e_y_tot>0).mean(),fd_pts=fd.e_y_tot.mean(),fd_beat=(fd.e_y_tot>0).mean())
    if not quiet: print(f"{label:38s} pc {o['pc']:.3f} t{t:4.1f} | 14-19 {o['dev']:.3f} 20-25 {o['val']:.3f} 26 {o['y26']:+.2f} | QB{o['QB']:+.2f} RB{o['RB']:+.2f} WR{o['WR']:+.2f} TE{o['TE']:+.2f} | tgt {o['tg_pts']:+5.1f}pts {o['tg_val']:+5.1f}val {o['yrs']} beat {o['beat']:.0%} | fade {o['fd_pts']:+5.1f} beat {o['fd_beat']:.0%}",flush=True)
    return o
