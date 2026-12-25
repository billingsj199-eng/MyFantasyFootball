"""Upcoming week: 50/50 of new model and current sim, real-game floor and ceiling, one row per player."""
from wk_model import *
import pickle,sys,json; WK=int(sys.argv[1]); G=pickle.load(open(OUT+'wk_ranges.pkl','rb')); o=pd.read_parquet(OUT+f'wk{WK}_forecast.parquet')
for y,s in (('half','sim'),('ppr','sim_ppr'),('std','sim_std')): o['final_'+y]=(o['new_'+y]+o[s])/2
o['if_plays']=np.where(o.play<.9,(o.act_half+o.sim/o.play.clip(lower=.2))/2,np.nan); o['note']=np.where(o.play<.9,(o.play*100).round(0).astype(int).astype(str)+'% to play',''); hold=o.play<.9
rng=lambda p,m:[np.interp(m,G[p][0],G[p][1][:,k]) for k in range(5)]
q=np.array([rng(p,m) for p,m in zip(o.pos,o.if_plays.fillna(o.final_half))]); o[['floor','q25','median','q75','ceiling']]=q; o['rank']=o.groupby('pos').final_half.rank(ascending=False,method='first').astype(int); o['sim_rank']=o.groupby('pos').sim.rank(ascending=False,method='first').astype(int); o['move']=o.sim_rank-o['rank']
o=o.sort_values(['pos','rank']); o.to_parquet(OUT+f'wk{WK}_final.parquet'); print(o[hold&(o.if_plays>=5)][['site_name','pos','team','play','sim','new_half','final_half','if_plays']].round(1).to_string(index=False))
for p,n in (('QB',16),('RB',30),('WR',36),('TE',14)): print(o[(o.pos==p)&(o['rank']<=n)][['rank','site_name','team','opp','sim','new_half','final_half','floor','ceiling','move']].round(1).to_string(index=False))
