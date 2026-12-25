"""August version, with and without an outside projection (Clay): player-level and draft-room."""
from draft2 import *
from final_stage import *
D=rows(kind='full',tag='full_h6',ih='tot_asis'); B=pd.read_parquet(P2+'preseason_backtest_rows.parquet')[['season','pid','clay_total_half']]; D=D.merge(B,on=['season','pid'],how='left')
D['c_gap']=D.clay_total_half-D.m_y_tot; D['c_gap']-=D.groupby(['season','pos']).c_gap.transform('mean'); k=D.season.between(2019,2025); D=D[k&(D.clay_total_half.notna())].copy()
fillr=D.groupby(['season','pos']).r.transform('median'); D['r']=D.r.fillna(fillr); D['m_y_tot']=D.m_y_tot.clip(lower=3)
res={}
for lab,c,l in (('own models',COL,LAM),('Clay only',['c_gap'],np.array([20.])),('own + Clay',COL+['c_gap'],np.r_[LAM,20.])):
    e,_=stage2(D,c,l,first=2021,start=2019); z=report(D[D.season>=2021],e[D.season>=2021],lab); res[lab]=e
H0=rows(kind='full',tag='full_h6',ih='tot_asis'); H0['m_y_tot']=H0.m_y_tot.clip(lower=3); H0['mean']=H0.m_y_tot
o=[]
for T in range(2021,2026):
    te=D[D.season==T].copy(); te['m_use']=usable(hist(H0,'m_y_tot',T,2014),te,'m_y_tot')[:,0]
    te['rk']=te.adp.rank(method='first'); la=np.log(te.adp)
    for i,(lab,e) in enumerate(res.items()):
        te['edge']=e.reindex(te.index).fillna(0); te['mean']=(te.m_y_tot+te.edge).clip(lower=3); u=usable(hist(H0,'m_y_tot',T,2014),te,'mean')[:,0]; b=te.adp*np.exp(np.clip(-(u-te.m_use)/(12+.35*te.s_v.clip(lower=0)),-.9,.9)); mv=te.rk-b.rank(method='first'); te[f'b{i}']=te.rk-mv.clip(upper=10)
    o.append(te)
E=pd.concat(o,ignore_index=True); compare(E,{'ADP':'adp','own models':'b0','Clay only':'b1','own + Clay':'b2'},range(2021,2026),nsim=60)
