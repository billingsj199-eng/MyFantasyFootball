"""How good a player is vs how good he is in fantasy. NFL film grades/efficiency 2019+ plus full-history efficiency."""
from core import *
import statsmodels.api as sm
X=load('full'); R=pd.read_parquet(OUT+'R2_full.parquet'); rb=X.pos=='RB'; X['f1_grd']=X.f1_grd.where(~rb,.6*X.f1_rgr+.4*X.f1_recg)
print('film rows by season',X[X.f1_grd.notna()].groupby('season').size().to_dict())
main={'WR':['f1_grd','f1_yprr','f1_tprr','f1_rgr','p1_yptpa'],'TE':['f1_grd','f1_yprr','f1_tprr','f1_rgr','p1_yptpa'],'RB':['f1_grd','f1_rgr','f1_yco','f1_elu','f1_mtf','p1_ypc'],'QB':['f1_grd','f1_btt','f1_twp','p1_epa_db','p1_cpoe']}
vol={'WR':['p1_tpg'],'TE':['p1_tpg'],'RB':['p1_cpg','p1_tpg'],'QB':['p1_apg','p1_cpg']}
def r2(d,cols,y):
    z=d[cols+[y]].dropna(); 
    if len(z)<60: return np.nan
    return sm.OLS(z[y],sm.add_constant(z[cols])).fit().rsquared
print('\nWhat explains fantasy points per game in the SAME season (share of differences between players, 8+ games)')
rows=[]
for p in main:
    d=X[(X.pos==p)&(X.p1_g>=8)&X.f1_grd.notna()&(((X.p1_g*X.p1_opp)>=(60 if p!="QB" else 200)))]
    rows.append(dict(pos=p,n=len(d),volume=r2(d,vol[p],'p1_ppg'),film_grade=r2(d,['f1_grd'],'p1_ppg'),best_eff=r2(d,[main[p][1]],'p1_ppg'),offense=r2(d,['tm_pf'],'p1_ppg'),vol_plus_grade=r2(d,vol[p]+['f1_grd'],'p1_ppg'),vol_grade_off=r2(d,vol[p]+['f1_grd','tm_pf'],'p1_ppg')))
print(pd.DataFrame(rows).round(2).to_string(index=False))
print('\nWhat predicts NEXT season points per game (6+ games), correlation; then added value after last-season ppg')
rows=[]
for p in main:
    d=X[(X.pos==p)&(X.p1_g>=8)&(X.season<=2026)&(X.y_g>=6)&((X.p1_g*X.p1_opp)>=(60 if p!="QB" else 200))]
    for f in ['p1_ppg','p1_xppg']+main[p]+['p1_ts','tm_pf']:
        z=d[list(dict.fromkeys([f,'p1_ppg','y_ppg']))].dropna()
        if len(z)<60: continue
        a=z[f].rank(pct=True);b=z.y_ppg.rank(pct=True); l=z.p1_ppg.rank(pct=True); r=a.corr(b); ra=a-np.polyval(np.polyfit(l,a,1),l); rb=b-np.polyval(np.polyfit(l,b,1),l); pr=np.corrcoef(ra,rb)[0,1] if f!='p1_ppg' else np.nan
        rows.append((p,f,len(z),r,pr,pr*np.sqrt(len(z)) if pr==pr else np.nan))
print(pd.DataFrame(rows,columns=['pos','measure','n','corr next ppg','after last ppg','t']).round(2).to_string(index=False))
# mismatch groups
print('\nMISMATCH: talent rank minus fantasy rank within season-position (film grade), next season change and result vs draft price')
d=X[(X.p1_g>=8)&X.f1_grd.notna()&((X.p1_g*X.p1_opp)>=60)&(X.season<=2026)].copy(); d['tal']=d.groupby(['season','pos']).f1_grd.rank(pct=True); d['fan']=d.groupby(['season','pos']).p1_ppg.rank(pct=True); d['mis']=d.tal-d.fan
d['grp']=np.select([(d.tal>=.6)&(d.fan<.5),(d.tal<.45)&(d.fan>=.6),(d.tal>=.6)&(d.fan>=.6)],['good film, low fantasy','poor film, high fantasy','good film, high fantasy'],'other')
d=d.merge(R[['season','pid','e_y_tot','e_v','m_y_tot']],on=['season','pid'],how='left',suffixes=('','_r')); d['dp']=d.y_ppg.where(d.y_g>=4)-d.p1_ppg
print(d[d.pos!='QB'].groupby('grp').agg(n=('dp','size'),last_ppg=('p1_ppg','mean'),next_change=('dp','mean'),drafted=('e_y_tot','count'),vs_price=('e_y_tot','mean'),beat=('e_y_tot',lambda s:(s.dropna()>0).mean())).round(2).to_string())
print(d[d.pos!='QB'].groupby(['pos','grp']).agg(n=('dp','size'),last_ppg=('p1_ppg','mean'),next_change=('dp','mean'),drafted=('e_y_tot','count'),vs_price=('e_y_tot','mean'),beat=('e_y_tot',lambda s:(s.dropna()>0).mean())).round(2).to_string())
# offense mismatch: good player on a bad offense, full history using yards per team attempt
print('\nTEAM: last-season efficiency per team pass (WR/TE) split by team offense (points per game), 2010-25, result vs price')
e=X[(X.pos.isin(['WR','TE']))&(X.p1_g>=8)&(X.season>=2010)].merge(R[['season','pid','e_y_tot','e_v']],on=['season','pid']); e['eff']=e.groupby(['season','pos']).h_yptpa.rank(pct=True); e['off']=e.groupby('season').tm_pf.rank(pct=True)
e['E']=pd.cut(e.eff,[0,.33,.67,1],labels=['low eff','mid','high eff']); e['O']=pd.cut(e.off,[0,.33,.67,1],labels=['bad offense','mid','good offense'])
print(e.pivot_table(index='E',columns='O',values='e_y_tot',aggfunc=['mean','size']).round(1).to_string())
q=X[(X.pos=='RB')&(X.p1_g>=8)&(X.season>=2010)].merge(R[['season','pid','e_y_tot','e_v']],on=['season','pid']); q['eff']=q.groupby('season').p1_xppg.rank(pct=True); q['off']=q.groupby('season').tm_pf.rank(pct=True); q['E']=pd.cut(q.eff,[0,.33,.67,1],labels=['low usage','mid','high usage']); q['O']=pd.cut(q.off,[0,.33,.67,1],labels=['bad offense','mid','good offense']); print('RB usage x offense'); print(q.pivot_table(index='E',columns='O',values='e_y_tot',aggfunc=['mean','size']).round(1).to_string())
