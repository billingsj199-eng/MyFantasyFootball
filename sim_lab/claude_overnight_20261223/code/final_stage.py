"""December board engine: average of new + in-house, then trust-weighted move from price, by kind of player. Walk-forward test."""
from paths import *
from core import *
P2=(SL+'preseason2027/data/')
COL=['g','g_rook','g_old','g_top','g_qb','s_ts','s_hurt']; LAM=np.array([20,60,60,60,20,20,20.])
def rows(kind='c15',tag='c15_h6',ih='tot_nov'):
    X,R=setup(kind); Z=pd.read_parquet(OUT+f'final_{tag}.parquet'); V=pd.read_parquet(P2+'a17_vet_rows.parquet')[['season','pid','tot_asis','tot_nov','tot_blind']]
    D=X[['season','pid','coh','age','exp','lpick','p1_ts','p1_hurt_end','p1_miss','k_left','p1_ppg','h_ppg']].join(Z[['ens5']]).dropna(subset=['ens5']).merge(R[['season','pid','name','pos','adp','y_tot','m_y_tot','m_y_ppg0','e_y_tot','e_v','y_g','y_ppg','v','m_v','s_v','x_v','r']],on=['season','pid']).merge(V,on=['season','pid'],how='left')
    D=D[(D.season>=2014)&(D.adp<=200)].copy(); k=['season','pos']
    if ih:
        m=D[ih].notna(); lev=lambda s:s.groupby([D.season,D.pos]).transform('mean'); a=D.ens5.where(m); b=D[ih].where(m); avg=(a/lev(a)+b/lev(b))/2*lev(a); D['proj']=np.where(m,avg,D.ens5)
    else: D['proj']=D.ens5
    return prep2(D)
def prep2(D):
    k=['season','pos']; D['g']=D.proj-D.m_y_tot; D['g']-=D.groupby(k).g.transform('mean'); D['e_c']=D.e_y_tot-D.groupby(k).e_y_tot.transform('mean')
    D['s_ts']=(D.groupby(k).p1_ts.rank(pct=True)-.5).fillna(0)*40*(D.pos!='QB'); D['s_hurt']=D.p1_hurt_end.fillna(0)*40
    D['g_rook']=D.g*(D.coh=='R'); D['g_old']=D.g*(D.coh=='O'); D['g_top']=D.g*(D.adp<=24); D['g_qb']=D.g*(D.pos=='QB'); return D
def stage2(D,cols=COL,lam=LAM,first=2018,start=2014):
    out=pd.Series(np.nan,index=D.index); B={}; M=D[cols].fillna(0).to_numpy()/40; y=D.e_c.to_numpy()/40; ok=(D.adp<=170).to_numpy()
    for T in range(first,2028):
        tr=((D.season<T)&(D.season<=2025)&(D.season>=start)).to_numpy()&ok; te=(D.season==T).to_numpy(); b=np.linalg.solve(M[tr].T@M[tr]+np.diag(lam),M[tr].T@y[tr]); B[T]=b
        if te.any(): out[te]=M[te]@b*40
    return out,B
def report(D,e,label,K=20,amax=150):
    z=D.assign(edge=e); z=z[z.edge.notna()&(z.adp<=170)]; z['p']=z.edge+z.m_y_tot; r=partial(z[z.season<=2025]); f=lambda q:np.average(q.pc,weights=q.n) if len(q) else np.nan; yr=r.groupby('season').apply(f); h=z[(z.adp<=amax)&(z.season<=2025)]; tg=h.sort_values('edge',ascending=False).groupby('season').head(K); fd=h.sort_values('edge').groupby('season').head(K); yy=tg.groupby('season').e_c.mean(); q=partial(z[z.season==2026]); w=z[(z.season==2026)&(z.adp<=amax)]; t26=w.nlargest(K,'edge'); f26=w.nsmallest(K,'edge')
    from pairs_lib import pairs
    pr=pairs(z,out='y_tot',same_pos=True); g=pr[pr.gap>=20]; p26=pairs(z,out='y_tot',same_pos=True,seasons=[2026]); g26=p26[p26.gap>=20]
    print(f"{label:34s} pc {f(r):.3f} t{yr.mean()/(yr.std(ddof=1)/np.sqrt(len(yr))):4.1f} 26 {f(q):+.2f} | "+' '.join(f"{k}{f(r[r.pos==k]):+.2f}" for k in ('QB','RB','WR','TE'))+f" | top{K} {tg.e_c.mean():+5.1f}pts {tg.e_v.mean():+5.1f}val {(yy>0).sum()}/{len(yy)} beat {(tg.e_c>0).mean():.0%} (26 {t26.e_c.mean():+.0f}, {(t26.e_c>0).mean():.0%}) | fades {fd.e_c.mean():+5.1f} beat {(fd.e_c>0).mean():.0%} (26 {f26.e_c.mean():+.0f}, {(f26.e_c>0).mean():.0%}) | pairs20+ {g.win.mean():.0%} n{len(g)} (26 {g26.win.mean():.0%} n{len(g26)})",flush=True); return z
if __name__=='__main__':
    D=rows(); O=[c for c in COL if c!='g_qb']; e,_=stage2(D,O,np.array([20,60,60,60,20,20.])); report(D,e,'Dec, no QB term'); e,B=stage2(D); report(D,e,'Dec, QB term'); print(dict(zip(COL,B[2027].round(2)))); sys.exit()
    for lab,kw in (('Dec: new only',dict(ih=None)),('Dec: new + in-house(Nov)',dict(ih='tot_nov')),('Dec: new + in-house(blind)',dict(ih='tot_blind')),('full: new only',dict(kind='full',tag='full_h6',ih=None)),('full: new + in-house',dict(kind='full',tag='full_h6',ih='tot_asis')),('full(no recency): new+in-house',dict(kind='full',tag='full',ih='tot_asis'))):
        D=rows(**kw); e,B=stage2(D); z=report(D,e,lab)
        e1,_=stage2(D,['g'],np.array([20.])); report(D,e1,'    gap only')
        if 'Nov' in lab: z.to_parquet(OUT+'dec_board_test.parquet'); print({c:B[2027][i].round(2) for i,c in enumerate(COL)})
