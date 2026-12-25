"""Projected volume for 2027 and the final board files."""
from paths import *
from season_model import *
import os
X,R=setup('c15'); N=pd.read_parquet(OUT+'board27.parquet'); W=pd.read_parquet(OUT+'W2.parquet'); W=W[(W.played==1)&(W.week<=np.where(W.season>=2021,17,16))]
g=W.groupby(['season','pid']); Y=pd.DataFrame(dict(gg=g.size(),tg=g.targets.sum(),ca=g.carries.sum(),at=g.attempts.sum(),tt=g.t_tgt.sum(),tc=g.t_car.sum())).reset_index(); Y['z_tsh']=Y.tg/Y.tt.replace(0,np.nan); Y['z_csh']=Y.ca/Y.tc.replace(0,np.nan); Y['z_tt']=Y.tt/Y.gg; Y['z_tc']=Y.tc/Y.gg; Y['z_at']=Y['at']/Y.gg; Y['z_n']=Y.gg
X=X.reset_index().merge(Y[['season','pid']+[c for c in Y if c.startswith('z_')]],on=['season','pid'],how='left').set_index('index'); D=pool(X); cols=[c for c in BASE if c in D]; TMC=['tm_pf','tm_pepa','tm_pr','tm_plays','qb1_epa']
def lg(tr,te,y):
    t=tr[tr[y].notna()&(tr.z_n>=4)]; return pd.Series(lgb.LGBMRegressor(num_leaves=6,n_estimators=250,learning_rate=.03,min_child_samples=30,colsample_bytree=.5,subsample=.7,subsample_freq=1,reg_lambda=10,random_state=7,verbosity=-1,n_jobs=2).fit(t[cols].astype(float),t[y],sample_weight=t.z_n*.5**((2026-t.season)/6)).predict(te[cols].astype(float)),index=te.index)
def rg(tr,te,y): t=tr[tr[y].notna()&(tr.z_n>=4)]; c=cols+TMC; A,B=fillz(t,te,c); return pd.Series(RidgeCV(alphas=(300,1000,3000)).fit(A,t[y],sample_weight=t.z_n).predict(B),index=te.index)
o=[]
for p in('QB','RB','WR','TE'):
    tr=D[(D.season<2027)&(D.pos==p)]; te=X[(X.season==2027)&(X.pos==p)&X.pid.isin(N.pid)]; z=te[['pid']].copy(); tt=rg(tr,te,'z_tt'); tc=rg(tr,te,'z_tc')
    if p=='QB': z['att']=lg(tr,te,'z_at').clip(0); z['car']=(lg(tr,te,'z_csh')*tc).clip(0); z['tgt']=0.
    else: z['ts']=lg(tr,te,'z_tsh').clip(0); z['tgt']=z.ts*tt; z['car']=(lg(tr,te,'z_csh').clip(0)*tc) if p=='RB' else 0.
    o.append(z)
Vv=pd.concat(o); E=pd.read_parquet(OUT+'why27.parquet')[['pid','helps','hurts']]; N=N.drop(columns=[c for c in('tgt','car','att','ts','helps','hurts') if c in N]).merge(Vv,on='pid',how='left').merge(E,on='pid',how='left')
e=pd.read_csv((SL+'preseason2027/output/2027_inhouse_early.csv'),low_memory=False); N['tm']=N.ih_team; k=N.tm.isna()&(N.rookie==0); N.loc[k,'tm']=N[k].pid.map(X[X.season==2027].drop_duplicates('pid').set_index('pid').p1_team)
N['yr']=N.coh.map({'R':'Rookie','Y2':'Year 2','Y3':'Year 3','V':'Prime','O':'Older'}); N.to_parquet(OUT+'board27_full.parquet')
c=dict(draft_rank='Draft rank',name='Player',pos='Pos',tm='Team (2026)',yr='Stage',age='Age',sim_rank='Sims rank',pos_rank='Sims pos rank',mean='Sims points (Wk 1-17, half PPR)',p10='Floor (1 in 10 worse)',p50='Middle',p90='Ceiling (1 in 10 better)',games='Games',top5='Top-5 odds',top12='Top-12 odds',top24='Top-24 odds',price_rank='Expected draft price (est.)',m_y_tot='Points that price usually returns',edge='Edge vs price (pts)',bust='Bust odds',bust0='Usual bust odds at that price',call='Call',tgt='Targets/g',car='Carries/g',att='Pass att/g',helps='Helps',hurts='Hurts',src='Source')
F=N[(N.sim_rank<=400)|(N.price_rank<=200)].sort_values('draft_rank')[list(c)].rename(columns=c); 
for q in F.select_dtypes('number'): F[q]=F[q].round(2 if 'odds' in q else (0 if 'rank' in q or 'price (est' in q else 1))
F.to_csv(OUT+'2027_board.csv',index=False); os.makedirs(SHIP+'../2027',exist_ok=True); F.to_csv(SHIP+'../2027/2027_board.csv',index=False); print(F.shape); print('TARGETS'); t=N[(N.price_rank<=170)]; v=['name','pos','tm','age','price_rank','sim_rank','mean','m_y_tot','edge','bust','bust0','top12']; print(t[t.edge>=6].sort_values('edge',ascending=False)[v].head(26).round(2).to_string(index=False)); print('FADES'); print(t[(t.rookie==0)&(t.edge<=-4)].sort_values('edge')[v].head(26).round(2).to_string(index=False)); print('BUST'); print(t[(t.price_rank<=100)].sort_values('bust',ascending=False)[v].head(14).round(2).to_string(index=False))
print(N[N.name.isin(['Jahmyr Gibbs','Jaxon Smith-Njigba','Josh Allen','Trey McBride','Lamar Jackson'])][['name','tgt','car','att','ts']].round(2).to_string(index=False))
