from core import *
from run9 import D as D0
C=pd.read_parquet(OUT+'college.parquet').rename(columns={'gsis_id':'pid','pick':'pk'}); X,R=setup()
cf=[c for c in C.columns if c[:2] in('cL','cB','rL','rB','qL','qB','c_','r_','q_')]+['jm_now','jm','h','wt','forty','vertical','speed','bmi']
A=['A_dc','A_rm_top','A_rm_sum','A_vac_t','A_vac_c','A_vnet_t','A_vnet_c','A_wt','A_tm_pf','A_tm_pr','A_qb_epa','A_dqb','A_newhc','age','lpick']
D=R[R.season>=2015].merge(C[['pid','yr']+cf],on='pid',how='left'); D['ladp']=np.log(D.adp); D['e_c']=D.e_y_tot-D.groupby(['season','pos']).e_y_tot.transform('mean')
def pooledpc(d,feats,y='e_c',minn=40):
    """price-adjusted correlation pooled over seasons, within position"""
    o=[]
    for f in feats:
        z=d[[f,y,'ladp','season','pos']].dropna()
        if len(z)<minn: continue
        g=z.groupby('pos'); a=g[f].rank(pct=True)-.5; b=g[y].rank(pct=True)-.5; l=g.ladp.rank(pct=True)-.5
        ra=a-np.polyval(np.polyfit(l,a,1),l); rb=b-np.polyval(np.polyfit(l,b,1),l); r=np.corrcoef(ra,rb)[0,1]
        e=z.season<2021; s=lambda m:np.corrcoef(ra[m],rb[m])[0,1] if m.sum()>15 else np.nan
        o.append((f,len(z),r,r*np.sqrt(len(z)-3)/np.sqrt(1-r*r),s(e),s(~e)))
    o=pd.DataFrame(o,columns=['feat','n','r','t','15-20','21-26']); return o.reindex(o.t.abs().sort_values(ascending=False).index).round(2)
for lab,m in (('ROOKIE season',D.exp==0),('YEAR 2',D.exp==1),('YEAR 3',D.exp==2)):
    d=D[m&(D.adp<=180)]; print('\n====',lab,'n',len(d),'mean vs price',d.e_y_tot.mean().round(1),'beat',(d.e_y_tot>0).mean().round(2))
    for p,ft in (('RB',[c for c in cf if c[0] in 'rc' or c in('jm_now','jm','h','wt','forty','vertical','speed','bmi')]+A),('WR',[c for c in cf if c[0]=='c' or c in('jm_now','jm','h','wt','forty','vertical','speed','bmi')]+A)):
        q=d[d.pos==p]; o=pooledpc(q,ft,minn=35); print(p,len(q),'tests',len(o),'|t|>2 seen',(o.t.abs()>2).sum(),'expected',round(.05*len(o),1)); print(o.head(9).to_string(index=False))
    q=pooledpc(d,['jm_now','jm','lpick','age','A_dc','A_rm_top','A_dqb','A_vnet_t','A_wt'],minn=40); print('all positions'); print(q.to_string(index=False))
