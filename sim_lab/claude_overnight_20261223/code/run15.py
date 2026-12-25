"""December-only information: new model, the existing in-house model as it stood in November, and their average."""
from paths import *
from core import *
X,R=setup('c15'); Z=pd.read_parquet(OUT+'final_c15_h6.parquet'); P2=(SL+'preseason2027/data/')
V=pd.read_parquet(P2+'a17_vet_rows.parquet')[['season','pid','tot_asis','tot_nov','tot_blind']]
D=X[['season','pid','coh']].join(Z[['ens5','pool','pg']]).dropna(subset=['ens5']).merge(R[['season','pid','pos','adp','y_tot','m_y_tot','e_y_tot','e_v','y_g','y_ppg']],on=['season','pid']).merge(V,on=['season','pid'],how='left'); D=D[(D.adp<=170)&D.season.between(2015,2025)]
def pc(c,S):
    z=S.dropna(subset=[c]).assign(p=lambda q:q[c]); r=partial(z); f=lambda q:np.average(q.pc,weights=q.n); y=r.groupby('season').apply(f)
    rho=np.average([g[c].corr(g.y_tot,method='spearman') for _,g in z.groupby(['season','pos']) if len(g)>=8],weights=[len(g) for _,g in z.groupby(['season','pos']) if len(g)>=8])
    k=z[c]-z[c].groupby([z.season,z.pos]).transform('mean')+z.y_tot.groupby([z.season,z.pos]).transform('mean'); print(f"{c:12s} n{len(z)} rank corr {rho:.3f} | beyond ADP {f(r):+.3f} (t{y.mean()/(y.std(ddof=1)/np.sqrt(len(y))):.1f}) | "+' '.join(f"{q}{f(r[r.pos==q]):+.2f}" for q in ('QB','RB','WR','TE'))+f" | MAE level-free {(k-z.y_tot).abs().mean():.2f}")
S=D[D.tot_nov.notna()].copy()
for a in ('tot_nov','tot_asis','tot_blind'): 
    S['avg_'+a]=S.ens5/S.groupby(['season','pos']).ens5.transform('mean')+S[a]/S.groupby(['season','pos'])[a].transform('mean'); S['avg_'+a]*=S.groupby(['season','pos']).ens5.transform('mean')/2
S['adpn']=-S.adp
for c in ('ens5','pool','tot_nov','tot_blind','tot_asis','avg_tot_nov','avg_tot_blind','avg_tot_asis','m_y_tot'): pc(c,S)
