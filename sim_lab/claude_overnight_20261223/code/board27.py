"""Final 2027 season sims + draft board (December 2026 edition)."""
from paths import *
from season_model import *
import os
from base import norm
from final_stage import COL,LAM,P2
from market import market_fit,lowess_curve
P27=(SL+'preseason2027/output/'); NSIM=10000; rng=np.random.default_rng(2027)
X,R=setup('c15'); N=pd.read_parquet(OUT+'n27.parquet'); Z=pd.read_parquet(OUT+'final_c15_h6.parquet'); V=pd.read_parquet(P2+'a17_vet_rows.parquet')[['season','pid','tot_nov']]
# ---------- history of out-of-sample forecasts, same recipe
H=X[['season','pid','name','pos','coh','y_tot','y_g','y_ppg','adp']].join(Z[['ens5']]).dropna(subset=['ens5']).merge(V,on=['season','pid'],how='left'); H=H[H.season.between(2014,2026)]
s=np.where(H.season==2026,16/14,1.); H['y']=H.y_tot.fillna(0)*s; H['g']=(H.y_g.fillna(0)*s).clip(upper=16); H['Gm']=np.where(H.season>=2021,16,15); H['ppg']=H.y_ppg.fillna(0)
m=H.tot_nov.notna(); a=H.ens5.where(m); b=H.tot_nov.where(m); top=H.groupby(['season','pos']).ens5.rank(ascending=False)<=H.pos.map({'QB':32,'RB':60,'WR':70,'TE':30}); lev=lambda s:s.where(top&m).groupby([H.season,H.pos]).transform('mean'); H['raw']=np.where(m,(a+b*lev(a)/lev(b))/2,H.ens5); H['raw']=H.raw*16/H.Gm
# ---------- 2027 raw = average of new model and existing in-house, same level by position
e=pd.read_csv(P27+'2027_inhouse_early.csv',low_memory=False); d=pd.read_csv(P27+'2027_december.csv',low_memory=False); key=['name','pos']
e=e[key+['total','games','provisional','jm','school','implied_round','p_drafted','age','team']].rename(columns={'total':'ih','games':'ih_g','age':'ih_age','team':'ih_team'}); pidmap=d[d.provisional==0][['name','pos','pid']].drop_duplicates(key); e=e.merge(pidmap,on=key,how='left')
vet=e[e.provisional!=1].dropna(subset=['pid']).drop_duplicates('pid'); N=N.drop(columns=[c for c in N if c.startswith(('ih_','half_'))]+['pg_y','team'],errors='ignore').merge(vet[['pid','ih','ih_g','ih_age','ih_team','name','pos']].rename(columns={'name':'n2','pos':'p2'}),on='pid',how='outer'); N['name']=N.name.fillna(N.n2); N['pos']=N.pos.fillna(N.p2)
ros=X[X.season==2027].drop_duplicates('pid').set_index('pid'); 
for c in ('p1_hurt_end','p1_g','p1_ppg','age','exp','coh','p1_team','p1_ts','p1_cs','p1_miss','k_left','h_ppg','lpick','c_best','p1_xppg','p1_l_ppg','p1_snap'): N[c]=N[c].fillna(N.pid.map(ros[c])) if c in N else N.pid.map(ros[c])
lv={}
for p,k in {'QB':32,'RB':60,'WR':70,'TE':30}.items(): z=N[(N.pos==p)&N.ens5.notna()&N.ih.notna()].nlargest(k,'ens5'); lv[p]=z.ens5.mean()/z.ih.mean()
print('level factors',{k:round(v,3) for k,v in lv.items()}); N['ihl']=N.ih*N.pos.map(lv)
irqb=(N.pos=='QB')&(N.p1_hurt_end==1)&(N.ih_g<11)&(N.h_ppg>=14); print('quarterbacks on injured reserve misread as benched:',N[irqb][['name','ih','ih_g','ens5']].round(0).to_string(index=False)); N['ir_fix']=irqb
N['raw']=np.where(N.ens5.notna()&N.ihl.notna()&~irqb,(N.ens5+N.ihl)/2,N.ens5.fillna(N.ihl)); N['src']=np.where(N.ens5.notna()&N.ihl.notna()&~irqb,'both',np.where(N.ens5.notna(),'new model','in-house')); N['rookie']=0
rk=e[(e.provisional==1)].copy(); rk['raw']=rk.ih*rk.pos.map(lv); rk['rookie']=1; rk['src']='rookie curve'; rk['pid']='R27-'+rk.name.str.replace(' ','_'); rk['coh']='R'; rk['age']=rk.ih_age; rk['exp']=0
N=pd.concat([N,rk[['name','pos','pid','raw','rookie','src','coh','jm','school','implied_round','p_drafted','age','exp']]],ignore_index=True); N=N[N.raw.notna()&N.pos.isin(['QB','RB','WR','TE'])].reset_index(drop=True)
# ---------- calibrate level: what players with this forecast really averaged
cal={}
for p in('QB','RB','WR','TE'):
    h=H[(H.pos==p)&(H.raw>=8)]; gx=np.arange(10,341,10.); c=lowess_curve(h.raw.to_numpy(),h.y.to_numpy(),gx,frac=.35); hi=np.sort(h.raw)[-12]; sl=np.clip(np.interp(hi,gx,c)/hi,.8,1.05); c=np.where(gx>hi,np.interp(hi,gx,c)+(gx-hi)*sl,c); c=np.maximum.accumulate(np.clip(c,1,None)); cal[p]=(gx,c); print(p,'forecast 60/100/140/200/250 ->',np.interp([60,100,140,200,250],gx,c).round(0))
N['mean']=[np.interp(r,*cal[p]) if r>=10 else r*.5 for r,p in zip(N.raw,N.pos)]; H['mean']=[np.interp(r,*cal[p]) for r,p in zip(H.raw.clip(lower=10),H.pos)]
# ---------- simulate: each run copies a real past season of a similar forecast (games and points per game together)
repl=X[X.season.between(2021,2026)].drop_duplicates(['season','pos']).groupby('pos').r.mean(); print('weekly replacement',repl.round(1).to_dict())
T_=np.zeros((len(N),NSIM),np.float32); U=T_.copy(); Gs=T_.copy(); HH={p:H[(H.pos==p)&(H.raw>=8)] for p in repl.index}
for i,(p,mu,co) in enumerate(zip(N.pos,N['mean'],N.coh)):
    h=HH[p]; w=np.array(np.exp(-.5*((np.log(h['mean'])-np.log(max(mu,6)))/.22)**2),dtype=float); 
    if co=='R': w=w*np.where(h.coh=='R',4.,1.)          # rookies lean on past rookies
    w/=w.sum(); f=mu/h['mean'].to_numpy(); f=f*mu/max((w*h.y.to_numpy()*f).sum(),1e-6); j=rng.choice(len(h),NSIM,p=w); g=h.g.to_numpy()[j]; q=h.ppg.to_numpy()[j]*np.clip(f[j],0,6)*np.exp(rng.normal(0,.06,NSIM)); T_[i]=g*q; Gs[i]=g; U[i]=np.clip(q-repl[p],0,None)*g
qs=np.quantile(T_,[.1,.25,.5,.75,.9],axis=1); N['p10'],N['p25'],N['p50'],N['p75'],N['p90']=qs; N['games']=Gs.mean(1); N['usable']=U.mean(1); N['g9']=(Gs<=9).mean(1)
for p in repl.index:
    ix=np.where(N.pos==p)[0]; rkp=(-T_[ix]).argsort(0).argsort(0)+1; N.loc[ix,'avg_fin']=np.median(rkp,axis=1)
    for k in((1,5,12) if p in('QB','TE') else (1,5,12,24,36)): N.loc[ix,f'top{k}']=(rkp<=k).mean(1)
ov=(-U).argsort(0).argsort(0)+1; N['ov12']=(ov<=12).mean(1); N['ov24']=(ov<=24).mean(1)
N['sim_rank']=N.usable.add(N['mean']/1e4).rank(ascending=False,method='first').astype(int); N['pos_rank']=N.groupby('pos')['mean'].rank(ascending=False,method='first').astype(int)
np.savez_compressed(OUT+'sims27.npz',T=T_[:400].astype(np.float16)); 
# ---------- expected price: December dynasty rank + 2026 results; rookies from prospect score only
P=pd.read_parquet(OUT+'price27.parquet')[['pid','eadp','dyn']]; N=N.merge(P,on='pid',how='left'); C=pd.read_parquet(OUT+'college.parquet').rename(columns={'gsis_id':'pid'})[['pid','jm_now']].drop_duplicates('pid'); r=X[(X.exp==0)&X.season.between(2018,2026)].merge(C,on='pid').dropna(subset=['jm_now']); r['la']=np.log(r.adp.fillna(260).clip(upper=260))
for p in('QB','RB','WR','TE'):
    z=r[r.pos==p]; k=(N.rookie==1)&(N.pos==p); jj=N.jm[k].astype(float); N.loc[k,'eadp']=np.exp([np.average(z.la,weights=np.exp(-.5*((z.jm_now-j)/4)**2)+1e-9) for j in jj])
N['eadp']=N.eadp.fillna(300)
if os.environ.get('MFF_ADP'):   # real drafts: use them instead of the December estimate
    a=pd.read_csv(os.environ['MFF_ADP']); a['k']=a.name.map(norm)+a.pos; mp=a.drop_duplicates('k').set_index('k').adp; r=(N.name.map(norm)+N.pos).map(mp); print('real prices matched',r.notna().sum(),'of',len(a)); N['eadp']=r.fillna(N.eadp.clip(lower=float(a.adp.max())+5))
N['price_rank']=N.eadp.rank(method='first').astype(int)
# ---------- move from price toward the projection, by kind of player
tr=R[R.adp.notna()&R.season.between(2012,2026)].copy(); k=tr.season==2026; tr.loc[k,['y_tot','v']]*=16/14; f=tr.season.map(lambda t:16/(16 if t>=2021 else 15)); tr['y_tot']*=f; tr['v']*=f
q=N[['pos']].copy(); q['adp']=N.price_rank.astype(float); N['m_y_tot']=market_fit(tr,q,'y_tot'); N['s_v']=market_fit(tr,q,'v',by_pos=False)
from final_stage import rows,stage2
D=rows(); _,B=stage2(D); b=B[2027]; W=dict(zip(COL,b.round(3))); print('weights',W)
L=N.price_rank<=200; g=N.raw-N.m_y_tot; g=g-g.where(L).groupby(N.pos).transform('mean'); N['gap0']=g   # same scale as the tested version
# early prices are estimates: strip out any position-wide tilt by price level and put back the tilt seen in past Augusts
hb=D[(D.season<=2025)&(D.adp<=200)]; g2=g.copy()
for p in('QB','RB','WR','TE'):
    i=N.index[L&(N.pos==p)&(N.rookie==0)]; x=np.log(N.price_rank[i].to_numpy(float)); b0=np.polyfit(x,g[i],2); h_=hb[hb.pos==p]; b1=np.polyfit(np.log(h_.adp),h_.g,2); g2[i]=g[i]-np.polyval(b0,x)+np.polyval(b1,x)
g=g2; N['gap']=g
ts=N.p1_ts.where(L).groupby(N.pos).rank(pct=True).sub(.5).fillna(0)*40*(N.pos!='QB'); M=np.c_[g,g*(N.coh=='R'),g*(N.coh=='O'),g*(N.price_rank<=24),g*(N.pos=='QB'),ts,N.p1_hurt_end.fillna(0)*40]; N['edge']=np.where(L,M@b,np.nan); N.loc[N.rookie==1,'edge']=0
N['blend']=(N.m_y_tot+N.edge.fillna(0)).clip(lower=3)
def dist(mu,p,mt,sv):
    h=HH[p]; w=np.array(np.exp(-.5*((np.log(h['mean'])-np.log(max(mu,6)))/.22)**2),dtype=float); w/=w.sum(); f=mu/h['mean'].to_numpy(); f=f*mu/(w*h.y.to_numpy()*f).sum(); t=h.y.to_numpy()*f; u=np.clip(h.ppg.to_numpy()*f-repl[p],0,None)*h.g.to_numpy(); return (w*u).sum(),(w*(t<.6*mt)).sum(),(w*(u-sv>=45)).sum()
o=np.array([dist(x,p,mt,sv) for x,p,mt,sv in zip(N.blend,N.pos,N.m_y_tot.fillna(20),N.s_v.fillna(0))]); N['b_use'],N['bust'],N['win']=o.T; o=np.array([dist(x,p,mt,sv) for x,p,mt,sv in zip(N.m_y_tot.fillna(20),N.pos,N.m_y_tot.fillna(20),N.s_v.fillna(0))]); N['m_use'],N['bust0'],N['win0']=o.T
b_=N.price_rank*np.exp(np.clip(-(N.b_use-N.m_use)/(12+.35*N.s_v.clip(lower=0)),-.9,.9)); mv=N.price_rank-b_.where(L).rank(method='first'); N['move']=mv; N['draft_num']=np.where(L,N.price_rank-mv.clip(upper=10),N.price_rank+0.); N['draft_rank']=N.draft_num.rank(method='first').astype(int)
N['ir']=((N.p1_hurt_end==1)).astype(int); N['call']=np.select([(N.edge>=10),(N.edge<=-12)],['TARGET','FADE'],'')   # smaller gaps meant nothing in the tests; N.loc[N.rookie==1,'call']='rookie'
N.to_parquet(OUT+'board27.parquet'); print('done',len(N))
c=['draft_rank','name','pos','coh','price_rank','mean','p10','p90','games','sim_rank','m_y_tot','edge','bust','win','call','src']; print(N.sort_values('sim_rank')[['sim_rank']+[x for x in c if x!='sim_rank']].head(60).round(2).to_string(index=False))
