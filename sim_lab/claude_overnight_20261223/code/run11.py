"""How much should each kind of player move from price toward the projection? Walk-forward, shrunken by group."""
from run9 import *
def design(D):
    M=pd.DataFrame(index=D.index); g=D.g_ens5
    M['g']=g
    M['g_top']=g*(D.adp<=24); M['g_rook']=g*(D.coh=='R'); M['g_old']=g*(D.coh=='O'); M['g_y23']=g*D.coh.isin(['Y2','Y3']); M['g_qb']=g*(D.pos=='QB'); M['g_rb']=g*(D.pos=='RB'); M['g_te']=g*(D.pos=='TE')
    M['g_pos']=g.clip(lower=0); 
    M['s_ts']=D.s_ts; M['s_hurt']=D.s_hurt; M['s_ts_qbout']=D.s_ts*(D.pos!='QB')
    return M
def fit_predict(D,cols,lams,first=2018,start=2014):
    M=design(D)[cols].fillna(0)/40; L=np.array([lams.get(c,lams['*']) for c in cols]); out=[];B={}
    for T in range(first,2027):
        tr=(D.season<T)&(D.season<=2025)&(D.season>=start); te=D.season==T
        A=M[tr].to_numpy(); y=D.e_c[tr].to_numpy()/40; b=np.linalg.solve(A.T@A+np.diag(L),A.T@y); out.append(pd.Series(M[te].to_numpy()@b*40,index=D.index[te])); B[T]=b
    return pd.concat(out),B
def score(D,e,label,K=20,adpmax=150,show=True):
    z=D.loc[e.index].assign(edge=e); z['p']=z.edge+z.m_y_tot; r=partial(z[z.season<=2025]); f=lambda q:np.average(q.pc,weights=q.n) if len(q) else np.nan; yr=r.groupby('season').apply(f)
    h=z[(z.adp<=adpmax)&(z.season<=2025)]; tg=h.sort_values('edge',ascending=False).groupby('season').head(K); fd=h.sort_values('edge').groupby('season').head(K); yy=tg.groupby('season').e_c.mean(); q=partial(z[z.season==2026]); t26=z[(z.season==2026)&(z.adp<=adpmax)].nlargest(K,'edge')
    mae=lambda a:np.abs(a).mean(); i=z.season<=2025; m0=mae(z.e_c[i]); m1=mae(z.e_c[i]-(z.edge-z.groupby(['season','pos']).edge.transform('mean'))[i])
    if show: print(f"{label:40s} pc {f(r):.3f} t{yr.mean()/(yr.std(ddof=1)/np.sqrt(len(yr))):4.1f} 26 {f(q):+.2f} | "+' '.join(f"{k}{f(r[r.pos==k]):+.2f}" for k in ('QB','RB','WR','TE'))+f" | top{K} {tg.e_c.mean():+5.1f}pts {tg.e_v.mean():+5.1f}val {(yy>0).sum()}/{len(yy)} beat {(tg.e_c>0).mean():.0%} 26 {t26.e_c.mean():+.0f} | bot {fd.e_c.mean():+5.1f} beat {(fd.e_c>0).mean():.0%} | mae {m0:.2f}->{m1:.2f}",flush=True)
    return z,yr
if __name__=='__main__':
    A=D[D.season>=2014].copy()
    for lab,cols,l in (('gap',['g'],{'*':20}),('gap+share+hurt',['g','s_ts','s_hurt'],{'*':20}),
        ('+rookie,old',['g','g_rook','g_old','s_ts','s_hurt'],{'*':20,'g_rook':60,'g_old':60}),('+top24',['g','g_top','s_ts','s_hurt'],{'*':20,'g_top':60}),('+pos',['g','g_qb','g_rb','g_te','s_ts','s_hurt'],{'*':20,'g_qb':60,'g_rb':60,'g_te':60}),
        ('+rookie,old,top24',['g','g_rook','g_old','g_top','s_ts','s_hurt'],{'*':20,'g_rook':60,'g_old':60,'g_top':60}),('+all groups',['g','g_rook','g_old','g_top','g_qb','g_rb','g_te','s_ts','s_hurt'],{'*':20,'g_rook':60,'g_old':60,'g_top':60,'g_qb':60,'g_rb':60,'g_te':60}),
        ('+all groups light',['g','g_rook','g_old','g_top','g_qb','g_rb','g_te','s_ts','s_hurt'],{'*':20,'g_rook':15,'g_old':15,'g_top':15,'g_qb':15,'g_rb':15,'g_te':15})):
        e,B=fit_predict(A,cols,l); z,yr=score(A,e,lab)
    print('last coefficients',dict(zip(cols,B[2026].round(2))))
