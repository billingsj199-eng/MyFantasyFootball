from paths import *
from core import *
X,R=setup(); Pj=pd.read_parquet(OUT+'proj.parquet')
V=pd.read_parquet(SL+'preseason2027/data/a17_vet_rows.parquet') if False else pd.read_parquet((SL+'preseason2027/data/a17_vet_rows.parquet'))
G=pd.read_parquet((SL+'preseason2027/data/games_model_rows.parquet')); B=pd.read_parquet((SL+'preseason2027/data/preseason_backtest_rows.parquet')); PG=pd.read_parquet((SL+'preseason2027/data/pergame_rows.parquet'))
print('vet',V.columns.tolist()); print([c for c in PG.columns if c not in G.columns][:60])
d=X[['season','pid']].join(Pj).dropna(subset=['ens'])
M=d.merge(R[['season','pid','pos','adp','y_tot','m_y_tot','e_y_tot','e_v','y_g','y_ppg']],on=['season','pid']); M=M[(M.adp<=170)&M.season.between(2015,2025)]
M=M.merge(V[['season','pid','tot_asis','tot_blind','tot_nov','pg_asis']],on=['season','pid'],how='left').merge(B[['season','pid','total_pred','total_anchor','ens','clay_total_half','naive']].rename(columns={'ens':'ih_ppg'}),on=['season','pid'],how='left').merge(G[['season','pid','inhouse_newG']],on=['season','pid'],how='left')
def pc(c,S):
    z=S.dropna(subset=[c]).assign(p=lambda q:q[c]); r=partial(z); f=lambda q:np.average(q.pc,weights=q.n); y=r.groupby('season').apply(f)
    rho=np.average([g[c].corr(g.y_tot,method='spearman') for _,g in z.groupby(['season','pos']) if len(g)>=8],weights=[len(g) for _,g in z.groupby(['season','pos']) if len(g)>=8])
    return f"{c:16s} n{len(z)} rank corr {rho:.3f} | beyond ADP {f(r):+.3f} (t{y.mean()/(y.std(ddof=1)/np.sqrt(len(y))):.1f}) | "+' '.join(f"{q}{f(r[r.pos==q]):+.2f}" for q in ('QB','RB','WR','TE'))
for nm,S in (('veterans with an in-house forecast',M[M.tot_asis.notna()]),('all listed with in-house rows',M[M.inhouse_newG.notna()]),('with Clay',M[M.clay_total_half.notna()])):
    print('\n',nm); 
    for c in ['ens','ens5','mix','tot_asis','tot_blind','tot_nov','inhouse_newG','total_pred','clay_total_half','naive']: 
        if S[c].notna().sum()>.8*len(S): print('  ',pc(c,S))
    S=S.assign(adpneg=-S.adp); print('   ADP rank corr',round(np.average([-g.adp.corr(g.y_tot,method='spearman') for _,g in S.groupby(['season','pos']) if len(g)>=8],weights=[len(g) for _,g in S.groupby(['season','pos']) if len(g)>=8]),3))
    S['avg']=S.groupby('season').ens.rank(pct=True)+S.groupby('season').tot_asis.rank(pct=True); print('  ',pc('avg',S))
