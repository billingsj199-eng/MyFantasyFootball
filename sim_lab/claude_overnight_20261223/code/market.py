import warnings; warnings.filterwarnings('ignore')
import pandas as pd, numpy as np
from base import OUT
REPL={'QB':13,'RB':32,'WR':42,'TE':13}
def games_in(T): return 16 if T>=2021 else 15
def add_value(X):
    """r = weekly replacement score at the position that season; v = usable points above replacement."""
    X=X.copy(); X['wk_scale']=np.where(X.season==2026,14/16,1.0)
    r={}
    for (T,p),d in X[X.season<=2026].groupby(['season','pos']):
        n=games_in(T) if T!=2026 else 14
        r[(T,p)]=d.y_tot.nlargest(REPL[p]).min()/n
    X['r']=[r.get((t,p),np.nan) for t,p in zip(X.season,X.pos)]
    X['v']=((X.y_ppg.fillna(0)-X.r).clip(lower=0)*X.y_g)
    X['vor']=X.y_tot-X.r*np.where(X.season==2026,14,X.season.map(games_in))
    # finish ranks
    X['fin']=X.groupby(['season','pos']).y_tot.rank(ascending=False,method='min')
    X['finppg']=X[X.y_g>=8].groupby(['season','pos']).y_ppg.rank(ascending=False,method='min')
    return X
def lowess_curve(la,y,grid,frac=.35,w=None):
    """local linear, tricube, in log ADP"""
    la=np.asarray(la);y=np.asarray(y);out=[]
    n=len(la);k=max(int(frac*n),12)
    for g in grid:
        d=np.abs(la-g); h=np.sort(d)[min(k,n-1)]+1e-6; ww=np.clip(1-(d/h)**3,0,None)**3
        if w is not None: ww=ww*w
        A=np.c_[np.ones(n),la-g]; W=ww[:,None]; b=np.linalg.lstsq((A*W).T@A+1e-8*np.eye(2),(A*W).T@y,rcond=None)[0]; out.append(b[0])
    return np.array(out)
def market_fit(tr,te,col,by_pos=True,iso=True):
    """expected outcome at ADP from earlier seasons only"""
    out=pd.Series(np.nan,index=te.index)
    grid=np.log(np.r_[np.arange(1,24,1),np.arange(24,260,6)])
    for p,d in (te.groupby('pos') if by_pos else [(None,te)]):
        t=tr[tr.pos==p] if by_pos else tr
        c=lowess_curve(np.log(t.adp),t[col],grid,frac=.4 if by_pos else .25)
        if iso:
            from sklearn.isotonic import IsotonicRegression
            c=IsotonicRegression(increasing=False).fit_transform(grid,c)
        out.loc[d.index]=np.interp(np.log(d.adp),grid,c)
    return out
def with_market(X,start=2010,cols=('y_tot','y_ppg0','v')):
    D=X[X.adp.notna()&X.season.between(2007,2026)].copy(); D['y_ppg0']=D.y_ppg.fillna(0)
    res=[]
    for T in range(start,2027):
        te=D[D.season==T].copy(); tr=D[(D.season<T)]
        if T<2013: tr=D[(D.season!=T)&(D.season<=2016)]   # early years: leave-one-out inside 2007-16, never used for testing
        sc=np.where(T==2026,14/16,1.0)*(games_in(T)/tr.season.map(games_in).mean())
        for c in cols:
            f=1.0 if c=='y_ppg0' else sc
            te['m_'+c]=market_fit(tr,te,c)*f; te['s_'+c]=market_fit(tr,te,c,by_pos=False)*f
        res.append(te)
    R=pd.concat(res)
    for c in cols: R['e_'+c]=R[c]-R['m_'+c]; R['x_'+c]=R[c]-R['s_'+c]
    return R
if __name__=='__main__':
    X=add_value(pd.read_parquet(OUT+'panel_full.parquet')); R=with_market(X); R.to_parquet(OUT+'mkt_full.parquet')
    Xc=add_value(pd.read_parquet(OUT+'panel_c15.parquet')); Rc=with_market(Xc); Rc.to_parquet(OUT+'mkt_c15.parquet')
    print(R.groupby('season')[['e_y_tot','e_v','x_v']].mean().round(1).T.to_string())
    R['band']=pd.cut(R.adp,[0,12,24,48,72,100,140,180,300])
    print(R[R.season<=2025].pivot_table(index='band',columns='pos',values='v',aggfunc=['mean','size']).round(1).to_string())
    print('slot edge by position and band (realized v minus slot-expected v)'); print(R[R.season<=2025].pivot_table(index='band',columns='pos',values='x_v',aggfunc='mean').round(1).to_string())
    print(R[R.season.between(2018,2025)].pivot_table(index='band',columns='pos',values='x_v',aggfunc='mean').round(1).to_string())
    print('repl',X.drop_duplicates(['season','pos']).pivot(index='season',columns='pos',values='r').round(1).tail(8).to_string())
