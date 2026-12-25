"""Are the simulated season odds honest? Rebuild them for 2018-2026 using only earlier seasons and compare said vs happened."""
from season_model import *
from market import lowess_curve
from final_stage import P2
X,R=setup('c15'); Z=pd.read_parquet(OUT+'final_c15_h6.parquet'); V=pd.read_parquet(P2+'a17_vet_rows.parquet')[['season','pid','tot_nov']]
H=X[['season','pid','name','pos','coh','y_tot','y_g','y_ppg','adp']].join(Z[['ens5']]).dropna(subset=['ens5']).merge(V,on=['season','pid'],how='left'); H=H[H.season.between(2014,2026)]
s=np.where(H.season==2026,16/14,1.); H['y']=H.y_tot.fillna(0)*s; H['g']=(H.y_g.fillna(0)*s).clip(upper=16); H['Gm']=np.where(H.season>=2021,16,15); H['ppg']=H.y_ppg.fillna(0)
m=H.tot_nov.notna(); a=H.ens5.where(m); b=H.tot_nov.where(m); top=H.groupby(['season','pos']).ens5.rank(ascending=False)<=H.pos.map({'QB':32,'RB':60,'WR':70,'TE':30}); lev=lambda s:s.where(top&m).groupby([H.season,H.pos]).transform('mean'); H['raw']=np.where(m,(a+b*lev(a)/lev(b))/2,H.ens5)
rng=np.random.default_rng(1); NS=2000; out=[]
for T in range(2018,2027):
    h0=H[(H.season<T)]; te=H[H.season==T].copy()
    for p in('QB','RB','WR','TE'):
        h=h0[(h0.pos==p)&(h0.raw>=8)].copy(); z=te[te.pos==p].copy(); gx=np.arange(10,341,10.); c=lowess_curve(h.raw.to_numpy(),h.y.to_numpy(),gx,frac=.35); hi=np.sort(h.raw)[-12]; sl=np.clip(np.interp(hi,gx,c)/hi,.8,1.05); c=np.maximum.accumulate(np.clip(np.where(gx>hi,np.interp(hi,gx,c)+(gx-hi)*sl,c),1,None)); hm=np.interp(h.raw,gx,c); mu=np.interp(z.raw.clip(lower=10),gx,c); S=np.zeros((len(z),NS))
        for i,u in enumerate(mu): w=np.exp(-.5*((np.log(hm)-np.log(max(u,6)))/.22)**2); w/=w.sum(); f=u/hm; f=f*u/(w*h.y.to_numpy()*f).sum(); S[i]=(h.y.to_numpy()*f)[rng.choice(len(h),NS,p=w)]
        rk=(-S).argsort(0).argsort(0)+1; act=z.y.rank(ascending=False,method='first').to_numpy()
        for k in((5,12) if p in('QB','TE') else (12,24)): out.append(pd.DataFrame(dict(season=T,pos=p,k=k,said=(rk<=k).mean(1),hit=(act<=k).astype(float),adp=z.adp.to_numpy(),mu=mu)))
        q=np.quantile(S,[.1,.25,.75,.9],axis=1); out.append(pd.DataFrame(dict(season=T,pos=p,k=-1,said=((z.y>=q[0])&(z.y<=q[3])).to_numpy().astype(float),hit=((z.y>=q[1])&(z.y<=q[2])).to_numpy().astype(float),adp=z.adp.to_numpy(),mu=mu)))
O=pd.concat(out); A=O[O.k>0]; A['bin']=pd.cut(A.said,[-.01,.05,.1,.2,.3,.4,.5,.65,1]); print('top-5/12/24 finish odds, all positions 2018-26'); print(A.groupby('bin').agg(n=('hit','size'),said=('said','mean'),happened=('hit','mean')).round(2).T.to_string())
print('separation (AUC)',{(p,k):round(__import__('sklearn.metrics').metrics.roc_auc_score(z.hit,z.said),3) for (p,k),z in A.groupby(['pos','k'])}); C=O[(O.k==-1)&(O.mu>=60)]; print('season ranges, projected 60+: 80% range held',C.said.mean().round(3),'50% range held',C.hit.mean().round(3),C.groupby('season').said.mean().round(2).to_dict())
