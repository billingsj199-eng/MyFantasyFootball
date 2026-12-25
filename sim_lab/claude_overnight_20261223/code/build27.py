"""2027 season sims from Week 15 of 2026: new five-member model + the existing in-house December forecast, ranges, risk, expected price, targets and fades."""
from paths import *
from season_model import *
from final_stage import *
from valuelib import *
P27=(SL+'preseason2027/output/')
X,R=setup('c15'); t=time.time()
f=OUT+'members27.parquet'
import os
if not os.path.exists(f) or '--fresh' in sys.argv: M=members(X,2027,last_train=2026,scale26=True,half=6,seeds=4); M.to_parquet(f)
M=pd.read_parquet(f).rename(columns={'pos':'bypos'}); print('members',round(time.time()-t)); 
N=X.loc[M.index,['pid','name','pos','age','exp','coh','lpick','p1_ppg','p1_g','p1_ts','p1_cs','p1_hurt_end','p1_miss','k_left','p1_xppg','h_ppg','p1_l_ppg','p1_team']].join(M)
ih=pd.read_csv(P27+'2027_december.csv',low_memory=False); print('in-house rows',len(ih),'veterans',(ih.provisional==0).sum()); print([c for c in ih.columns if 'half' in c or c in('pid','pg','games','Projection')][:30])
V=ih[ih.provisional==0][['pid','name','pos','team','half_points','half_p10','half_p90','pg','games','half_score_rank']].rename(columns={'name':'ih_name','pos':'ih_pos','games':'ih_games'}); N=N.merge(V,on='pid',how='outer'); N['name']=N.name.fillna(N.ih_name); N['pos']=N.pos.fillna(N.ih_pos)
print('both',(N.ens5.notna()&N.half_points.notna()).sum(),'only new',(N.ens5.notna()&N.half_points.isna()).sum(),'only in-house',(N.ens5.isna()&N.half_points.notna()).sum())
print('only new, top',N[N.half_points.isna()].nlargest(12,'ens5')[['name','pos','age','ens5','p1_ppg','p1_g']].round(1).to_string(index=False)); print('only in-house, top',N[N.ens5.isna()].nlargest(12,'half_points')[['name','pos','half_points']].round(1).to_string(index=False))
for p in('QB','RB','WR','TE'):
    z=N[(N.pos==p)&N.ens5.notna()&N.half_points.notna()].nlargest({'QB':32,'RB':50,'WR':60,'TE':24}[p],'ens5'); print(p,'level new',z.ens5.mean().round(1),'in-house',z.half_points.mean().round(1),'rank corr',z.ens5.corr(z.half_points,method='spearman').round(2))
N.to_parquet(OUT+'n27.parquet')
print(N.nlargest(45,'ens5')[['name','pos','age','ens5','pool','bypos','pg_x','lasso','knn','half_points','p1_ppg','p1_g']].round(0).to_string(index=False))
