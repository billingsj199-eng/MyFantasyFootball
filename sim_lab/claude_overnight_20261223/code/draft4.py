"""How far to reach for a target, and how far to let a fade fall."""
from draft2 import *
E=pd.read_parquet(OUT+'draft2.parquet').copy(); E['rk']=E.groupby('season').adp.rank(method='first'); mv=E.rk-E.groupby('season').b_edge.rank(method='first')   # + = our board has him earlier
boards={'ADP':'adp'}
def add(nm,s): E['x'+str(len(boards))]=s; boards[nm]='x'+str(len(boards))
e=E.edge; 
add('reach up to 6 spots, fades fall fully',E.rk-mv.clip(upper=6)); add('reach up to 3 spots, fades fall fully',E.rk-mv.clip(upper=3)); add('no reach, fades fall fully',E.rk-mv.clip(upper=0)); add('no reach, fades fall 2x',E.rk-(2*mv).clip(upper=0)); add('reach 6, fades 2x',E.rk-np.where(mv>0,mv.clip(upper=6),2*mv)); add('reach 10, fades fall fully',E.rk-mv.clip(upper=10))
u=E.groupby('season').b_use.rank(ascending=False); m=E.groupby('season').m_use.rank(ascending=False)
add('half ADP/half value, reach max 6',np.maximum(.5*E.rk+.5*u,E.rk-6)); add('value order, reach max 6',np.maximum(u,E.rk-6)); add('value order, reach max 12',np.maximum(u,E.rk-12)); add('market value order (no edge), reach 12',np.maximum(m,E.rk-12)); add('half ADP/half market value',.5*E.rk+.5*m)
r=compare(E,boards,range(2018,2027),nsim=60)
r26=r[r.season==2026].groupby('board').adv.mean()-r[(r.season==2026)&(r.board=='ADP')].adv.mean(); p=r.pivot_table(index='season',columns='board',values='adv'); p=p.sub(p['ADP'],axis=0); print(p.round(0).astype(int)[[c for c in boards if c!='ADP']].T.to_string())
