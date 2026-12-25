"""Blend tests on 2021-25: model mixes, consensus weight by position, and stability by season."""
from wk_tune import *
P=pd.read_parquet(OUT+'wk_tune.parquet'); E=pd.read_parquet(OUT+'wk_pred1.parquet')['ecrpts']; S=range(2021,2026)
P['ens']=P[['base trees 15x400','slower 15x900 lr .012','per position','linear per position']].mean(axis=1); ref,_=grade(P['base trees 15x400'],'trees',seasons=S); grade(P['ens'],'four-model average',ref,seasons=S); grade(P[['base trees 15x400','linear per position']].mean(axis=1),'trees + linear',ref,seasons=S); grade(E,'consensus as points',ref,seasons=S)
for w in (.1,.2,.3,.4,.5,.6,.7): grade((1-w)*P['ens']+w*E,f'four-model + {w:.0%} consensus',ref,seasons=S)
print('best consensus weight by position (error / rank)')
for p in LIM:
    q=Q[(Q.pos==p)&Q.season.isin(S)]; r=[]
    for w in np.arange(0,1.01,.1):
        z=((1-w)*P['ens']+w*E).reindex(q.index); d=q.assign(p=z); r.append(((z-q.half).abs().mean(),d.groupby(['season','week']).apply(lambda g:g.p.corr(g.half,method='spearman')).mean()))
    r=np.array(r); print(p,'error',r[:,0].round(3),'rank',r[:,1].round(3))
# start/sit calls: two players ranked within 6 spots by consensus at the same position; how often is each source right
def ss(p,S=S,win=6):
    d=Q[Q.season.isin(S)][['season','week','pos','half','erk']].assign(p=p.reindex(Q.index)).dropna(subset=['p']); n=k=0; big=[0,0]
    for _,g in d.groupby(['season','week','pos']):
        e=g.erk.to_numpy();y=g.half.to_numpy();q=g.p.to_numpy(); i,j=np.triu_indices(len(g),1); m=(np.abs(e[i]-e[j])<=win)&(y[i]!=y[j]); i=i[m];j=j[m]; c=np.sign(q[i]-q[j])==np.sign(y[i]-y[j]); k+=c.sum();n+=len(c); b=np.abs(q[i]-q[j])>=2; big[0]+=c[b].sum(); big[1]+=b.sum()
    return k/n,big[0]/max(big[1],1),big[1]/n
for lab,p in (('consensus',-Q.erk.astype(float)),('four-model',P['ens']),('four-model + 40% consensus',.6*P['ens']+.4*E)): a=ss(p); print(f"close start/sit calls (within 6 spots) {lab:28s} right {a[0]:.1%}"+(f" | when it sees a 2+ point gap ({a[2]:.0%} of pairs) {a[1]:.1%}" if 'cons' not in lab or '+' in lab else ''))
P.to_parquet(OUT+'wk_tune2.parquet')
