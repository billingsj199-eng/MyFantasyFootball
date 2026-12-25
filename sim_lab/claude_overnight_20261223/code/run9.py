from paths import *
from core import *
X,R=setup(); Pj=pd.read_parquet(OUT+'proj.parquet'); P2=(SL+'preseason2027/data/')
V=pd.read_parquet(P2+'a17_vet_rows.parquet')[['season','pid','tot_asis','tot_nov']]; G=pd.read_parquet(P2+'games_model_rows.parquet')[['season','pid','inhouse_newG']]; B=pd.read_parquet(P2+'preseason_backtest_rows.parquet')[['season','pid','clay_total_half']]
d=X[['season','pid','coh','age','exp','lpick','p1_ts','p1_hurt_end','p1_miss','A_dqb','h_yptpa']].join(Pj).dropna(subset=['ens'])
D=d.merge(R[['season','pid','name','pos','adp','y_tot','m_y_tot','e_y_tot','e_v','y_g','y_ppg','v','m_v','s_v','x_v','r']],on=['season','pid']); D=D[(D.adp<=170)]
D=D.merge(V,on=['season','pid'],how='left').merge(G,on=['season','pid'],how='left').merge(B,on=['season','pid'],how='left')
D['ih']=D.tot_asis.fillna(D.inhouse_newG); D['ih_nov']=D.tot_nov.fillna(D.inhouse_newG); sc=np.where(D.season==2026,14/16,1); 
# totals in the in-house files are 17-game style; put every source on the same mean per season and position
for c in ('ens5','ih','ih_nov','clay_total_half'):
    D[c]=D[c]*sc; D['g_'+c]=D[c]-D.m_y_tot; D['g_'+c]-=D.groupby(['season','pos'])['g_'+c].transform('mean')
D['e_c']=D.e_y_tot-D.groupby(['season','pos']).e_y_tot.transform('mean')
rz=lambda f:(D.groupby(['season','pos'])[f].rank(pct=True)-.5).fillna(0)
D['s_ts']=rz('p1_ts')*40; D['s_hurt']=D.p1_hurt_end.fillna(0)*40; D['s_dqb']=D.A_dqb.clip(-.2,.2).fillna(0)*200
def second(D,cols,lam=20,first=2018,label='',adpmax=150,K=20,ret=False):
    out=[]
    for T in range(first,2027):
        tr=(D.season<T)&(D.season<=2025); te=D.season==T
        if tr.sum()<150 or te.sum()==0: continue
        M=D.loc[tr,cols].fillna(0).to_numpy()/40; y=D.e_c[tr].to_numpy()/40; b=np.linalg.solve(M.T@M+lam*np.eye(len(cols)),M.T@y); out.append(pd.Series(D.loc[te,cols].fillna(0).to_numpy()@b,index=D.index[te]))
    e=pd.concat(out); z=D.loc[e.index].assign(edge=e); z['p']=z.edge+z.m_y_tot; r=partial(z[z.season<=2025]); f=lambda q:np.average(q.pc,weights=q.n) if len(q) else np.nan; yr=r.groupby('season').apply(f)
    h=z[(z.adp<=adpmax)&(z.season<=2025)]; tg=h.sort_values('edge',ascending=False).groupby('season').head(K); fd=h.sort_values('edge').groupby('season').head(K); yy=tg.groupby('season').e_c.mean(); q=partial(z[z.season==2026])
    print(f"{label:36s} n{len(z)} pc {f(r):.3f} t{yr.mean()/(yr.std(ddof=1)/np.sqrt(len(yr))):.1f} 26 {f(q):+.2f} | "+' '.join(f"{k}{f(r[r.pos==k]):+.2f}" for k in ('QB','RB','WR','TE'))+f" | top{K} {tg.e_c.mean():+.1f}pts {tg.e_v.mean():+.1f}val {(yy>0).sum()}/{len(yy)} beat {(tg.e_c>0).mean():.0%} +50 {(tg.e_c>50).mean():.0%} | bot{K} {fd.e_c.mean():+.1f} beat {(fd.e_c>0).mean():.0%} -50 {(fd.e_c<-50).mean():.0%} | "+' '.join(f'{c[2:]}{v:+.2f}' for c,v in zip(cols,b)),flush=True)
    return z
if __name__=='__main__':
    A=D[D.season>=2015]
    second(A,['g_ens5'],label='new model only'); second(A,['g_ih'],label='current in-house only'); second(A,['g_ih_nov'],label='in-house, November chart'); second(A,['g_ens5','g_ih'],label='new + in-house'); second(A,['g_ens5','g_ih_nov'],label='new + in-house(Nov)')
    z=second(A,['g_ens5','g_ih_nov','s_ts','s_hurt'],label='new+IH(Nov)+share+hurt'); z2=second(A,['g_ens5','g_ih','s_ts','s_hurt','s_dqb'],label='new+IH+share+hurt+QB change')
    C=D[D.clay_total_half.notna()|(D.season==2026)]; print('Clay seasons',sorted(C.season.unique()))
    F=D[D.season.isin(C[C.season<2026].season.unique())]
    second(F[F.clay_total_half.notna()],['g_ens5','g_ih'],label='[Clay rows] new + in-house',first=2021); second(F[F.clay_total_half.notna()],['g_clay_total_half'],label='[Clay rows] Clay only',first=2021); second(F[F.clay_total_half.notna()],['g_ens5','g_ih','g_clay_total_half'],label='[Clay rows] new + in-house + Clay',first=2021)
    z.to_parquet(OUT+'stage2_final_dec.parquet'); z2.to_parquet(OUT+'stage2_final_aug.parquet')
