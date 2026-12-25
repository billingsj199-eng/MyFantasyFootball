"""Which single ranking number is best? Projection, projection above replacement, or the average of simulated usable value (busts floored at the bench, booms counted in full)."""
from core import *
from scipy.optimize import minimize
kind=sys.argv[1] if len(sys.argv)>1 else 'full'
X,R=setup(kind); Z=pd.read_parquet(OUT+f'final_{kind}.parquet')
D=X[['season','pid','coh','age','exp','lpick','p1_ts','p1_hurt_end','p1_miss','k_left']].join(Z[['ens5']]).dropna(subset=['ens5']).merge(R[['season','pid','name','pos','adp','y_tot','m_y_tot','m_y_ppg0','e_y_tot','e_v','y_g','y_ppg','v','m_v','s_v','x_v','r']],on=['season','pid']); D=D[(D.season>=2014)&(D.adp<=200)].copy()
sc=np.where(D.season==2026,1.0,1.0)   # ens5 for 2026 already uses 14 games in one member only
D['g']=D.ens5-D.m_y_tot; D['g']-=D.groupby(['season','pos']).g.transform('mean'); D['e_c']=D.e_y_tot-D.groupby(['season','pos']).e_y_tot.transform('mean')
D['s_ts']=(D.groupby(['season','pos']).p1_ts.rank(pct=True)-.5).fillna(0)*40; D['s_hurt']=D.p1_hurt_end.fillna(0)*40
D['g_rook']=D.g*(D.coh=='R'); D['g_old']=D.g*(D.coh=='O'); D['g_top']=D.g*(D.adp<=24); D['s_ts']*=(D.pos!='QB')
COL=['g','g_rook','g_old','g_top','s_ts','s_hurt']; LAM=np.array([20,60,60,60,20,20.])
def stage2(D,first=2017,start=2014):
    out=pd.Series(np.nan,index=D.index); B={}; M=D[COL].fillna(0).to_numpy()/40; y=D.e_c.to_numpy()/40; ok=(D.adp<=170).to_numpy()
    for T in range(first,2028):
        tr=((D.season<T)&(D.season<=2025)&(D.season>=start)).to_numpy()&ok; te=(D.season==T).to_numpy()
        b=np.linalg.solve(M[tr].T@M[tr]+np.diag(LAM),M[tr].T@y[tr]); B[T]=b
        if te.any(): out[te]=M[te]@b*40
    return out,B
D['edge'],B=stage2(D); D['mean']=(D.m_y_tot+D.edge.fillna(0)).clip(lower=3)
print('stage 2 weights',dict(zip(COL,B[2026].round(2))))
GMAX=lambda T:16 if T>=2021 else (14 if T==2026 else 15)
def usable(H,te,acol,k=.22,extra=None):
    """simulate each player from past players of his position with a similar forecast; keep games and points per game together"""
    rows=[]
    for i,(p,a,r,T,mt,sv) in enumerate(zip(te.pos,te[acol],te.r,te.season,te.m_y_tot,te.s_v)):
        h=H[p]; w=np.exp(-.5*((h['la']-np.log(a))/k)**2); w/=w.sum(); f=a/h['a']; f=f/((w*h['tot']*f).sum()/a)  # keep the mean at the forecast
        ppg=h['ppg']*f; gs=h['g']*GMAX(T)/h['G']; tot=h['tot']*f; val=np.clip(ppg-r,0,None)*gs; rows.append(((w*val).sum(),(w*(tot<.6*mt)).sum(),(w*((val-sv)>=45)).sum(),(w*(gs<=9)).sum(),(w*np.clip(ppg-r,-3,None)*gs).sum()))
    return np.array(rows)
def hist(D,acol,T,start):
    H={}
    for p in('QB','RB','WR','TE'):
        h=D[(D.pos==p)&(D.season<T)&(D.season>=start)&(D.season<=2025)]; H[p]=dict(la=np.log(h[acol].clip(lower=3)).to_numpy(),a=h[acol].clip(lower=3).to_numpy(),tot=h.y_tot.fillna(0).to_numpy(),g=h.y_g.fillna(0).to_numpy(float),ppg=h.y_ppg.fillna(0).to_numpy(),G=h.season.map(GMAX).to_numpy(float))
    return H
o=[]
for T in range(2018,2027):
    te=D[D.season==T].copy()
    for a,nm in (('mean','b'),('m_y_tot','m')):
        u=usable(hist(D.assign(m_y_tot=D.m_y_tot.clip(lower=3)),a,T,2014),te.assign(m_y_tot=te.m_y_tot.clip(lower=3)),a); te[[nm+'_use',nm+'_bust',nm+'_win',nm+'_short',nm+'_soft']]=u
    o.append(te)
E=pd.concat(o); g=E.season.map(GMAX); E['vor']=E['mean']-E.r*g; E['vor0']=E.vor.clip(lower=0)+E['mean']/1000; E['adpn']=-E.adp; E['mvor']=E.m_y_tot-E.r*g; E['total']=E['mean']
E.to_parquet(OUT+f'board_{kind}.parquet')
def rate(col,label,S=range(2018,2026)):
    a=[];tops={k:[] for k in(24,48,100)}
    for T in S:
        z=E[(E.season==T)]; z=z[z.adp<=170]; a.append(z[col].corr(z.v,method='spearman')); s=z.sort_values(col,ascending=False)
        for k in tops: tops[k].append(s.v.head(k).sum())
    return a,tops
base=None; print(f"{'ranking number':44s} rank corr with usable points | total usable points captured by its top 24 / 48 / 100 (vs ADP order)")
E['use_up']=E.b_use+25*(E.b_win-E.m_win); E['use_bust']=E.b_use-15*(E.b_bust-E.m_bust); E['half']=-(.5*E.groupby('season').adp.rank()+.5*E.groupby('season').b_use.rank(ascending=False)); E['third']=-(.67*E.groupby('season').adp.rank()+.33*E.groupby('season').b_use.rank(ascending=False)); E['shift']=-(E.adp+E.groupby('season').b_use.rank(ascending=False)-E.groupby('season').m_use.rank(ascending=False))
for c,l in (('adpn','ADP'),('total','projected points only'),('mvor','price-implied points above replacement'),('vor','projected points above replacement'),('m_use','price only, simulated usable value'),('b_use','OUR simulated usable value'),('b_soft','usable value, half-penalty for bad weeks'),('use_up','+ bonus for league-winner odds'),('use_bust','- penalty for bust odds'),('half','half ADP order, half usable value'),('third','two-thirds ADP, one-third usable'),('shift','ADP moved by our disagreement')):
    a,t=rate(c,l); 
    if base is None: base=(a,t)
    d=np.array(a)-np.array(base[0]); s=' / '.join(f"{100*(np.sum(t[k])/np.sum(base[1][k])-1):+.1f}% ({(np.array(t[k])>np.array(base[1][k])).sum()}/8)" for k in t); a26,t26=rate(c,l,[2026]); b26=rate('adpn','',[2026])[1]
    print(f"{l:44s} {np.mean(a):.3f} ({(d>0).sum()}/8) | {s} | 2026 {a26[0]:.3f} "+' / '.join(f"{100*(t26[k][0]/b26[k][0]-1):+.0f}%" for k in t26))
# bust and winner odds
h=E[(E.adp<=150)]; h['bust']=(h.y_tot<.6*h.m_y_tot).astype(float); h['win']=((h.v-h.s_v)>=45).astype(float)
for y,cs in (('bust',['m_bust','b_bust']),('win',['m_win','b_win'])):
    for nm,q in (('2018-25',h[h.season<=2025]),('2026',h[h.season==2026])):
        b0=((q[y]-q[cs[0]])**2).mean(); b1=((q[y]-q[cs[1]])**2).mean(); 
        from sklearn.metrics import roc_auc_score
        print(y,nm,'rate',q[y].mean().round(3),'price-only avg',q[cs[0]].mean().round(3),'ours avg',q[cs[1]].mean().round(3),'| error',round(b0,4),'->',round(b1,4),f'({100*(1-b1/b0):+.1f}%) | separation {roc_auc_score(q[y],q[cs[0]]):.3f} -> {roc_auc_score(q[y],q[cs[1]]):.3f}')
q=h[h.season<=2025]; q['bin']=pd.cut(q.b_bust,[0,.1,.15,.2,.25,.3,.4,1]); print(q.groupby('bin').agg(n=('bust','size'),said=('b_bust','mean'),happened=('bust','mean')).round(2).T.to_string()); q['bin']=pd.cut(q.b_win,[0,.03,.06,.1,.15,.2,.3,1]); print(q.groupby('bin').agg(n=('win','size'),said=('b_win','mean'),happened=('win','mean')).round(2).T.to_string())
