"""Draft-room test: two players going within 12 picks of each other. Does the one we prefer score more?"""
from run11 import *
def pairs(z,window=12,same_pos=None,col='edge',out='e_v',lo=0,seasons=range(2018,2026),amax=150):
    r=[]
    for T,g in z[(z.adp<=amax)].groupby('season'):
        if T not in seasons: continue
        a=g.adp.to_numpy(); e=g[col].to_numpy(); v=g[out].to_numpy(); p=g.pos.to_numpy(); i,j=np.triu_indices(len(g),1); m=np.abs(a[i]-a[j])<=window
        if same_pos is True: m&=p[i]==p[j]
        if same_pos is False: m&=p[i]!=p[j]
        i=i[m];j=j[m]; de=e[i]-e[j]; dv=v[i]-v[j]; s=np.sign(de); r.append(pd.DataFrame(dict(season=T,gap=np.abs(de),win=(s*dv>0)+.5*(dv==0),gain=s*dv)))
    r=pd.concat(r); return r
if __name__=='__main__':
    A=D[D.season>=2014].copy()
    e1,_=fit_predict(A,['g','s_ts','s_hurt'],{'*':20}); z1,_=score(A,e1,'simple')
    cols=['g','g_rook','g_old','g_top','s_ts','s_hurt']; e2,_=fit_predict(A,cols,{'*':20,'g_rook':60,'g_old':60,'g_top':60}); z2,_=score(A,e2,'by group')
    for lab,z in (('simple',z1),('by group',z2)):
        for out,nm in (('y_tot','season points'),('v','usable points above replacement')):
            r=pairs(z,out=out,same_pos=True); print(lab,'| same position within 12 picks |',nm,end=' | ')
            for lo,hi in ((0,5),(5,10),(10,20),(20,99)):
                q=r[(r.gap>=lo)&(r.gap<hi)]; print(f"gap {lo}-{hi}: {q.win.mean():.1%} (+{q.gain.mean():.0f}, n{len(q)})",end='  ')
            yr=r[r.gap>=10].groupby('season').win.mean(); print('| 10+ by year',(yr*100).round(0).astype(int).to_dict()); r26=pairs(z,out=out,same_pos=True,seasons=[2026]); q=r26[r26.gap>=10]; print(f"      2026 gap10+: {q.win.mean():.1%} n{len(q)}")
    # ADP itself: how often does the earlier pick win such a pair
    z1['na']=-z1.adp; r=pairs(z1,col='na',out='y_tot',same_pos=True); print('earlier ADP wins',r.win.mean().round(3))
