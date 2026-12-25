"""League winners and busts against price, 2010-25, with an honest walk-forward check of every pattern found."""
from core import *
X,R=setup(); C=[c for c in X.columns if c.startswith(('p1_','p2_','h_','c_','rm_','tm_')) and X[c].dtype!=object]+['age','exp','lpick','k_left','k_apy','A_moved','A_dqb','A_newhc','A_vac_t','A_vac_c','A_vnet_t','A_vnet_c','A_rm_top','A_wt','A_tm_pf','A_dc','p3_g','dppg','dx','late_ppg','late_x','late_tsh']
C=[c for c in dict.fromkeys(C) if c in X]
D=X[['season','pid','coh']+C].merge(R[R.adp<=170][['season','pid','name','pos','adp','m_y_tot','e_y_tot','e_v','x_v','v','s_v','y_tot','fin']],on=['season','pid']); D=D[(D.season>=2011)&(D.season<=2026)]
D['win']=((D.v-D.s_v)>=45).astype(float); D['bust']=(D.y_tot<.6*D.m_y_tot).astype(float); D['lad']=np.log(D.adp)
print('base rates',D[['win','bust']].mean().round(3).to_dict(),'n',len(D)); 
print('league-winner rate by price band and position'); D['band']=pd.cut(D.adp,[0,12,24,48,72,100,140,170]); print((D.pivot_table(index='band',columns='pos',values='win')*100).round(0).to_string()); print('bust'); print((D.pivot_table(index='band',columns='pos',values='bust')*100).round(0).to_string())
print('by career stage'); D['st']=D.coh; print((D.pivot_table(index='coh',columns='pos',values='win')*100).round(0).to_string()); print((D.pivot_table(index='coh',columns='pos',values='bust')*100).round(0).to_string()); 
rows=[]
for y in('win','bust'):
    for p in('RB','WR','TE','QB'):
        d=D[D.pos==p]
        for f in C:
            z=d[[f,y,'lad','season']].dropna()
            if len(z)<200 or z[f].nunique()<4: continue
            a=z.groupby('season')[f].rank(pct=True)-.5; l=z.lad; ra=a-np.polyval(np.polyfit(l,a,2),l); b=z[y]; rb=b-np.polyval(np.polyfit(l,b,2),l); e=z.season<=2017; v=(z.season>2017)&(z.season<2026); w=z.season==2026
            c=lambda m:np.corrcoef(ra[m],rb[m])[0,1]
            q1=ra[e].quantile(.75); q0=ra[e].quantile(.25)
            rows.append((y,p,f,len(z),c(e),c(e)*np.sqrt(e.sum()),c(v),c(v)*np.sqrt(v.sum()),c(w),b[v&(ra>=q1)].mean(),b[v&(ra<=q0)].mean()))
O=pd.DataFrame(rows,columns=['what','pos','feature','n','r 11-17','t early','r 18-25','t late','r 26','rate high','rate low'])
O.to_parquet(OUT+'outlier_screen.parquet')
for y in('win','bust'):
    for p in('RB','WR','TE','QB'):
        o=O[(O.what==y)&(O.pos==p)]; k=o[o['t early'].abs()>=2]; same=(np.sign(k['r 11-17'])==np.sign(k['r 18-25'])).mean(); conf=(np.sign(k['r 11-17'])*k['t late']>=1.65).mean()
        print(f"\n{y.upper()} {p}: {len(o)} facts tested, {len(k)} looked real in 2011-17, {same:.0%} kept the same direction in 2018-25, {conf:.0%} confirmed (5% would be luck)")
        s=k[np.sign(k['r 11-17'])*k['t late']>=1.3]; s=s.assign(sc=np.minimum(s['t early'].abs(),s['t late'].abs())).sort_values('sc',ascending=False).drop(columns=['sc','what','pos']); print(s.head(8).round(2).to_string(index=False))
