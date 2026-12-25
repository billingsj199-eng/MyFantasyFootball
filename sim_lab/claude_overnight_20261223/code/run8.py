from core import *
from signals import prep
X,R=setup(); Z6=pd.read_parquet(OUT+'zoo6.parquet')
# finish the best single models again (run7 stopped before saving)
P=dict(by=('one',),leaves=6,n=900,seeds=2); B=BASE+POSF
G=pd.Series(np.where(X.season==2026,14,X.G),index=X.index)
import os
if not os.path.exists(OUT+'zoo8base.parquet'):
    a=run(X,B,'lgb',target='y_ppg',**P); b=run(X,B,'lgb',target='y_share',**P); F=pd.DataFrame({'ppg':a,'gs':b}); F['pg']=F.ppg*F.gs.clip(0,1)*G.reindex(F.index)
    F['film']=run(X,B+FILM,'lgb',target='y_tot',**P); F['film_ppg']=run(X,B+FILM,'lgb',target='y_ppg',**P); F.to_parquet(OUT+'zoo8base.parquet')
F=pd.read_parquet(OUT+'zoo8base.parquet')
Q=pd.concat([Z6['pooled leaves 6 n900'],Z6['ref lgb7x350'],Z6['lasso'],Z6['knn'],F.pg,F.film],axis=1); Q.columns=['pool','pos','lasso','knn','pg','film']
ens=(Q.pool+Q.pos+Q.pg)/3; dv(X,ens.dropna(),R,'ENS pool+pos+ppgxg'); e2=Q[['pool','pos','pg','lasso','knn']].mean(axis=1); dv(X,e2.dropna(),R,'ENS 5'); e3=(Q.pool+Q.pos+Q.pg+Q.film)/4; dv(X,e3.dropna(),R,'ENS pool+pos+pg+film')
# rookies from separate rookie models
Z2=pd.read_parquet(OUT+'zoo2.parquet')['dec lgb tot pos x stage(R/Y2-3/V)']; rk=X.exp.eq(0)
mix=ens.copy(); i=mix.index[rk.reindex(mix.index)]; mix.loc[i]=(ens.loc[i]+2*Z2.reindex(i))/3; dv(X,mix.dropna(),R,'ENS + separate rookie model')
pd.DataFrame({'ens':ens,'ens5':e2,'ensf':e3,'mix':mix,'ppg':F.ppg,'gs':F.gs}).to_parquet(OUT+'proj.parquet')
# --- second stage: residual from market on (projection gap + a few structural terms)
D=prep(X,R); D['p']=mix.reindex(range(len(X))).to_numpy()[0] if False else np.nan
k=X.reset_index().set_index(['season','pid'])['index']; ix=k.reindex(pd.MultiIndex.from_arrays([D.season,D.pid])).to_numpy()
for n,s in (('p',mix),('ppgm',F.ppg),('gsm',F.gs)): D[n]=s.reindex(ix).to_numpy()
D['p']*=np.where(D.season==2026,14/16,1); D=D[D.p.notna()].copy()
D['gap']=D.p-D.m_y_tot
for c in ('gap','e_y_tot'): D[c+'_c']=D[c]-D.groupby(['season','pos'])[c].transform('mean')
D['t']=np.where(D.season==2026,16/14,1)
rz=lambda f:(D.groupby(['season','pos'])[f].rank(pct=True)-.5).fillna(0)
S=pd.DataFrame({'gap':D.gap_c/40,'ts':rz('p1_ts'),'rk_tot':rz('rk_tot'),'dqb':D.A_dqb.clip(-.2,.2).fillna(0)*5,'hurt_end':D.p1_hurt_end.fillna(0),'miss':D.p1_miss.fillna(0)/8,'moved':D.A_moved.fillna(0),'dc':-(D.lpick-4)/1.5,'yptpa':rz('h_yptpa'),'rookie':(D.exp==0)*1.,'y2':(D.exp==1)*1.,'y3':(D.exp==2)*1.,'old':((D.age>=30)|((D.pos=='RB')&(D.age>=28)))*1.,'ladp':np.log(D.adp)-4},index=D.index)
def second(cols,byp=(),lam=60,label=''):
    A=S[cols].copy()
    for c in byp:
        for q in ('QB','TE','RB'): A[f'{c}_{q}']=A[c]*(D.pos==q)
    out=[]
    for T in range(2017,2027):
        tr=(D.season<T)&(D.season<=2025); te=D.season==T; M=A[tr].to_numpy(); mu=M.mean(0); y=D.e_y_tot_c[tr].to_numpy()/40
        b=np.linalg.solve((M-mu).T@(M-mu)+lam*np.eye(M.shape[1]),(M-mu).T@y); out.append(pd.Series((A[te].to_numpy()-mu)@b*40,index=D.index[te])); 
    e=pd.concat(out); d=D.loc[e.index].assign(edge=e); d['pp']=d.p; d['p']=d.edge+d.m_y_tot; r=partial(d[d.season<=2025]); f=lambda q:np.average(q.pc,weights=q.n); y=r.groupby('season').apply(f)
    h=d[(d.adp<=150)&(d.season<=2025)]; tg=h.sort_values('edge',ascending=False).groupby('season').head(20); fd=h.sort_values('edge').groupby('season').head(20); r26=partial(d[d.season==2026]); yy=tg.groupby('season').e_y_tot_c.mean()
    print(f"{label:34s} pc {f(r):.3f} t{y.mean()/(y.std(ddof=1)/np.sqrt(len(y))):.1f} 26 {f(r26):+.2f} | "+' '.join(f"{q}{f(r[r.pos==q]):+.2f}" for q in ('QB','RB','WR','TE'))+f" | top20 {tg.e_y_tot_c.mean():+.1f}pts {tg.e_v.mean():+.1f}val {(yy>0).sum()}/{len(yy)} beat {(tg.e_y_tot_c>0).mean():.0%} +50 {(tg.e_y_tot_c>50).mean():.0%} | bot20 {fd.e_y_tot_c.mean():+.1f} beat {(fd.e_y_tot_c>0).mean():.0%} -50 {(fd.e_y_tot_c<-50).mean():.0%} | coef "+' '.join(f'{c}{v:+.2f}' for c,v in list(zip(A.columns,b))[:8]),flush=True)
    return d
print('base rates: beat',(D[(D.adp<=150)&D.season.between(2017,2025)].e_y_tot_c>0).mean().round(2),'+50',(D[(D.adp<=150)&D.season.between(2017,2025)].e_y_tot_c>50).mean().round(2),'-50',(D[(D.adp<=150)&D.season.between(2017,2025)].e_y_tot_c<-50).mean().round(2))
a=second(['gap'],label='gap only'); second(['gap'],byp=['gap'],label='gap by position')
second(['gap','ts','rk_tot'],label='+target share, rank vs last yr'); second(['gap','dqb'],label='+QB change'); second(['gap','hurt_end','miss'],label='+injury'); second(['gap','moved','dc'],label='+moved, draft capital')
second(['gap','rookie','y2','y3','old','ladp'],label='+career stage'); b=second(['gap','ts','rk_tot','dqb','hurt_end','miss','dc','yptpa','rookie','y2','y3','old'],label='all terms'); second(['ts','rk_tot','dqb','hurt_end','miss','dc','yptpa'],label='signals without projection')
a.to_parquet(OUT+'stage2_gap.parquet'); b.to_parquet(OUT+'stage2_all.parquet')
