"""2026 preseason: every source against what happened through Week 15, beyond Underdog ADP."""
from paths import *
from core import *
import json
from base import norm
p=json.load(open((REPO+'accuracy/data/preseason_2026.json')))
r=pd.DataFrame(p['ranks']).T; r.columns=['rk_'+c for c in r.columns]; q=pd.DataFrame(p['proj']).T; q.columns=['pp_'+c for c in q.columns]; A=r.join(q,how='outer'); A['key']=[norm(n) for n in A.index]
X,R=setup('full'); D=R[(R.season==2026)&(R.adp<=170)][['season','pid','name','pos','adp','y_tot','y_g','y_ppg','m_y_tot','e_y_tot']].copy(); D['key']=D.name.map(norm); D=D.merge(A.drop_duplicates('key'),on='key',how='left'); Z=pd.read_parquet(OUT+'final_c15_h6.parquet'); D=D.merge(X[['season','pid']].join(Z[['ens5']]).dropna(),on=['season','pid'],how='left'); T=pd.read_parquet(OUT+'dec_board_test.parquet'); D=D.merge(T[T.season==2026][['pid','edge','proj']],on='pid',how='left'); D['ours']=D.m_y_tot+D.edge
print('matched',D.pp_clay.notna().mean().round(2),len(D))
def f(c,sgn=1):
    z=D.dropna(subset=[c]).assign(p=lambda d:sgn*pd.to_numeric(d[c])); r=partial(z); a=np.average(r.pc,weights=r.n); rho=np.average([g.p.corr(g.y_tot,method='spearman') for _,g in z.groupby('pos')],weights=[len(g) for _,g in z.groupby('pos')]); b=np.average([(-g.adp).corr(g.y_tot,method='spearman') for _,g in z.groupby('pos')],weights=[len(g) for _,g in z.groupby('pos')]); return f"{c:10s} n{len(z)} rank corr with season points {rho:.3f} (ADP on same players {b:.3f}) | beyond ADP {a:+.3f} | "+' '.join(f"{k}{v:+.2f}" for k,v in zip(r.pos,r.pc))
for c in ['pp_sl','pp_espn','pp_cbs','pp_sim','pp_clay','ens5','proj','ours']: print(f(c))
for c in ['rk_sl','rk_fp','rk_ud','rk_espn','rk_cbs','rk_yahoo']: print(f(c,-1))
