import pandas as pd, numpy as np
def pairs(z,window=12,same_pos=None,col='edge',out='e_v',seasons=range(2018,2026),amax=150):
    r=[]
    for T,g in z[(z.adp<=amax)].groupby('season'):
        if T not in seasons: continue
        a=g.adp.to_numpy(); e=g[col].to_numpy(); v=g[out].to_numpy(); p=g.pos.to_numpy(); i,j=np.triu_indices(len(g),1); m=np.abs(a[i]-a[j])<=window
        if same_pos is True: m&=p[i]==p[j]
        i=i[m];j=j[m]; de=e[i]-e[j]; dv=v[i]-v[j]; s=np.sign(de); r.append(pd.DataFrame(dict(season=T,gap=np.abs(de),win=(s*dv>0)+.5*(dv==0),gain=s*dv)))
    return pd.concat(r) if r else pd.DataFrame(dict(season=[],gap=[],win=[],gain=[]))
