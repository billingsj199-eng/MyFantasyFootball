from run9 import *
A=D[(D.season>=2014)&(D.adp<=170)].copy(); A['gap']=A.g_ens5; h=A[A.season<=2025]
def slope(g,k=0):
    x=g.gap;y=g.e_c; b=(x*y).sum()/((x**2).sum()); 
    # season-clustered error
    u=[(z.gap*(z.e_c-b*z.gap)).sum() for _,z in g.groupby('season')]; se=np.sqrt(np.sum(np.square(u)))/(x**2).sum(); return pd.Series(dict(n=len(g),b=b,se=se,t=b/se))
print('how far to move from price toward the projection'); print(h.groupby('pos').apply(slope).round(2).to_string()); print(h.groupby('coh').apply(slope).round(2).to_string()); 
sk=h[h.pos!='QB']; print('skill only by stage'); print(sk.groupby('coh').apply(slope).round(2).to_string()); print(sk.groupby(['pos','coh']).apply(slope).round(2).to_string())
sk['side']=np.where(sk.gap>0,'projection higher','projection lower'); print(sk.groupby('side').apply(slope).round(2).to_string())
sk['band']=pd.cut(sk.adp,[0,24,48,84,120,170]); print(sk.groupby('band').apply(slope).round(2).to_string())
sk['era']=np.where(sk.season<2020,'14-19','20-25'); print(sk.groupby('era').apply(slope).round(2).to_string()); q=A[(A.season==2026)&(A.pos!='QB')]; print('2026',slope(q).round(2).to_dict())
print('QB 2026',slope(A[(A.season==2026)&(A.pos=='QB')]).round(2).to_dict())
