"""If we name targets in December against our ESTIMATE of next summer's price, how do they do against the REAL August price?"""
from final_stage import *
from market import market_fit
D=rows(); P=pd.read_parquet(OUT+'price_back.parquet'); D=D.merge(P[['season','pid','pla']],on=['season','pid'],how='left'); D['eadp']=np.exp(D.pla); _,B=stage2(D)
X,R=setup('c15'); o=[]
for T in range(2020,2027):
    te=D[(D.season==T)&D.eadp.notna()].copy(); tr=R[(R.season<T)&R.adp.notna()&(R.season>=2010)]; q=te.copy(); q['adp']=q.eadp.clip(1,250); te['m_est']=market_fit(tr,q,'y_tot')*(16/15 if T>=2021 and False else 1)*(14/16 if T==2026 else 1)
    te['g']=te.proj-te.m_est; te['g']-=te.groupby('pos').g.transform('mean'); te['g_rook']=te.g*(te.coh=='R'); te['g_old']=te.g*(te.coh=='O'); te['g_top']=te.g*(te.eadp<=24); te['edge']=te[COL].fillna(0).to_numpy()@B[T]; o.append(te)
E=pd.concat(o); h=E[(E.season<=2025)&(E.adp<=170)]; print('n',len(h)); 
for lab,q in (('2020-25',h),('2026',E[(E.season==2026)&(E.adp<=170)])):
    x=q.edge;y=q.e_c; print(lab,'slope of real result on December edge',round((x*y).sum()/(x*x).sum(),2)); tg=q[q.eadp<=150].sort_values('edge',ascending=False).groupby('season').head(20); fd=q[q.eadp<=150].sort_values('edge').groupby('season').head(20); print('  top 20 December targets',tg.e_c.mean().round(1),'pts vs real price, beat',(tg.e_c>0).mean().round(2),'by yr',tg.groupby('season').e_c.mean().round(0).to_dict(),'| price moved from est',tg.eadp.median().round(0),'to',tg.adp.median().round(0)); print('  bottom 20',fd.e_c.mean().round(1),(fd.e_c>0).mean().round(2))
    s=q[(q.edge.abs()>=10)&(q.eadp<=150)]; print('  strong targets',(s.edge>0).sum(),s[s.edge>0].e_c.mean().round(1),(s[s.edge>0].e_c>0).mean().round(2),'strong fades',(s.edge<0).sum(),s[s.edge<0].e_c.mean().round(1),(s[s.edge<0].e_c>0).mean().round(2))
