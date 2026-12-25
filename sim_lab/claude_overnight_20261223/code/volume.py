"""Team-first volume model: share x team volume x efficiency x games, compared with projecting points directly."""
from core import *
X,R=setup(); W=pd.read_parquet(OUT+'W2.parquet'); W=W[(W.played==1)&(W.week<=np.where(W.season>=2021,17,16))]
W['fp_rec']=.5*W.receptions.fillna(0)+.1*W.receiving_yards.fillna(0)+6*W.receiving_tds.fillna(0); W['fp_rush']=.1*W.rushing_yards.fillna(0)+6*W.rushing_tds.fillna(0); W['fp_pass']=.04*W.passing_yards.fillna(0)+4*W.passing_tds.fillna(0)-W.passing_interceptions.fillna(0)
g=W.groupby(['season','pid']); Y=pd.DataFrame(dict(gg=g.size(),tg=g.targets.sum(),ca=g.carries.sum(),at=g.attempts.sum(),tt=g.t_tgt.sum(),tc=g.t_car.sum(),fr=g.fp_rec.sum(),fu=g.fp_rush.sum(),fp=g.fp_pass.sum())).reset_index()
Y['z_tsh']=Y.tg/Y.tt.replace(0,np.nan); Y['z_csh']=Y.ca/Y.tc.replace(0,np.nan); Y['z_tt']=Y.tt/Y.gg; Y['z_tc']=Y.tc/Y.gg; Y['z_at']=Y['at']/Y.gg; Y['z_fr']=(Y.fr/Y.tg).where(Y.tg>=15); Y['z_fu']=(Y.fu/Y.ca).where(Y.ca>=15); Y['z_fp']=(Y.fp/Y['at']).where(Y['at']>=60)
X=X.reset_index(drop=False).merge(Y[['season','pid']+[c for c in Y if c.startswith('z_')]],on=['season','pid'],how='left').set_index('index')
D=pool(X); cols=[c for c in BASE if c in D]; TMC=['tm_pf','tm_pepa','tm_pr','tm_plays','qb1_epa']
Pj=pd.read_parquet(OUT+'proj.parquet'); out={}
def lg(tr,te,y,cc,n=250,leaves=6,w=None):
    t=tr[tr[y].notna()]; ww=None if w is None else t[w].fillna(1); m=lgb.LGBMRegressor(num_leaves=leaves,n_estimators=n,learning_rate=.03,min_child_samples=30,colsample_bytree=.5,subsample=.7,subsample_freq=1,reg_lambda=10,random_state=7,verbosity=-1,n_jobs=2); m.fit(t[cc].astype(float),t[y],sample_weight=ww); return pd.Series(m.predict(te[cc].astype(float)),index=te.index)
def rg(tr,te,y,cc,w=None,al=(300,1000,3000)):
    t=tr[tr[y].notna()]; A,B=fillz(t,te,cc); m=RidgeCV(alphas=al).fit(A,t[y],sample_weight=None if w is None else t[w].fillna(1)); return pd.Series(m.predict(B),index=te.index)
res=[]
for T in range(2014,2027):
    tr=D[(D.season<T)&(D.season<=2025)&(D.y_g.fillna(0)>=1)]; te=D[D.season==T]
    for p in('QB','RB','WR','TE'):
        a=tr[tr.pos==p]; b=te[te.pos==p]
        if b.empty: continue
        gm=lg(D[(D.season<T)&(D.pos==p)],b,'y_g',cols,n=200)*1.0
        o=pd.DataFrame(index=b.index); o['games']=gm.clip(0,16)
        if p=='QB':
            o['pt']=lg(a,b,'z_at',cols)*rg(a,b,'z_fp',cols+TMC,'y_g')+lg(a,b,'z_csh',cols)*rg(a,b,'z_tc',cols+TMC,'y_g')*rg(a,b,'z_fu',cols,'y_g')
        else:
            o['pt']=lg(a,b,'z_tsh',cols).clip(0)*rg(a,b,'z_tt',cols+TMC,'y_g')*rg(a,b,'z_fr',cols,'y_g')
            if p=='RB': o['pt']+=lg(a,b,'z_csh',cols).clip(0)*rg(a,b,'z_tc',cols+TMC,'y_g')*rg(a,b,'z_fu',cols,'y_g')
        res.append(o)
Z=pd.concat(res); Z['vol']=Z.pt*Z.games; Z.to_parquet(OUT+'volproj.parquet')
P=Pj.join(Z[['vol','pt','games']],how='left')
for lab,s in (('direct points ensemble (ens5)',P.ens5),('team-first volume x efficiency x games',P.vol),('average of both',.5*P.ens5+.5*P.vol),('75/25',.75*P.ens5+.25*P.vol)):
    dv(X,s.dropna(),R,lab)
q=tab(X,P.ens5.dropna(),R)[['season','pid','pos','y_tot','p','m_y_tot','adp']].merge(tab(X,P.vol.dropna(),R)[['season','pid','p']],on=['season','pid'],suffixes=('','_v')); q=q[q.season<=2025]
print('MAE direct',(q.p-q.y_tot).abs().mean().round(2),'volume',(q.p_v-q.y_tot).abs().mean().round(2),'avg',((q.p+q.p_v)/2-q.y_tot).abs().mean().round(2),'market',(q.m_y_tot-q.y_tot).abs().mean().round(2))
