"""College film (PFF) by season + production -> rookie features for draft classes 2015-2026."""
from paths import *
import warnings; warnings.filterwarnings('ignore')
import pandas as pd, numpy as np, glob
from base import *
P=(WORK+'raw/pff/')
c=pd.read_csv(P+'college_stats_season.csv'); c['key']=c.player_name.map(norm)
def season_of(f,ycol,cy):
    x=pd.read_csv(f); x['key']=x.player.map(norm); x=x.sort_values('yards',ascending=False).head(150); best=(0,None)
    for y,g in c.groupby('season'):
        m=x.merge(g[['key',cy]].dropna(),on='key'); s=((m['yards']-m[cy]).abs()<=12).sum()
        if s>best[0]: best=(s,y)
    return best
out={}
for d,cy,lab in (('WR Advanced','receiving_YDS','rec'),('RBAdvanced','rushing_YDS','rush'),('QBAdvanced','passing_YDS','pass')):
    fr=[]
    for f in sorted(glob.glob(f'{P}{d}/*.csv')):
        n,y=season_of(f,'yards',cy); x=pd.read_csv(f); x['season']=y; fr.append(x); print(lab,f.split('/')[-1],y,n)
    z=pd.concat(fr).drop_duplicates(['player_id','season']); out[lab]=z
rec,rush,pas=out['rec'],out['rush'],out['pass']
dp=pd.read_parquet(NV+'draft_picks.parquet'); dp=dp[(dp.season>=2014)&dp.position.isin(['QB','RB','WR','TE','FB'])].dropna(subset=['gsis_id']); 
pl=pd.read_parquet(NV+'players.parquet'); un=pl[(pl.rookie_season>=2014)&pl.position.isin(['QB','RB','WR','TE','FB'])&~pl.gsis_id.isin(dp.gsis_id)]
R=pd.concat([dp[['gsis_id','pfr_player_name','position','season','pick','college']].rename(columns={'pfr_player_name':'name','season':'yr'}),un[['gsis_id','display_name','position','rookie_season','college_name']].rename(columns={'display_name':'name','rookie_season':'yr','college_name':'college'})])
R['key']=R.name.map(norm); R['pos']=R.position.replace({'FB':'RB'})
for z,cols,pre,vol in ((rec,['grades_offense','grades_pass_route','yprr','targets','routes','yards','touchdowns','avoided_tackles','receptions','contested_catch_rate','drop_rate','avg_depth_of_target','player_game_count','yards_after_catch_per_reception','first_downs'],'c','routes'),(rush,['grades_run','grades_offense','attempts','yards','touchdowns','yco_attempt','avoided_tackles','elusive_rating','breakaway_percent','yprr','routes','grades_pass_route','explosive','player_game_count','rec_yards','receptions'],'r','attempts'),(pas,['grades_pass','grades_run','btt_rate','twp_rate','accuracy_percent','ypa','dropbacks','pressure_to_sack_rate','player_game_count','avg_time_to_throw'],'q','dropbacks')):
    z=z.copy(); z['key']=z.player.map(norm); z['p']=z.position.replace({'HB':'RB','FB':'RB'}); 
    tm_=z.groupby(['team_name','season'])[vol].transform('sum')
    if pre=='c': z['c_tshare']=z.targets/z.groupby(['team_name','season']).targets.transform('sum'); z['c_yshare']=z.yards/z.groupby(['team_name','season']).yards.transform('sum'); cols=cols+['c_tshare','c_yshare']
    rows=[]
    g=z.groupby('key')
    for t in R.itertuples():
        if t.key not in g.groups: continue
        h=g.get_group(t.key); h=h[(h.season<t.yr)&(h.season>=t.yr-6)]
        if t.pos!='QB' and pre=='q' or t.pos=='QB' and pre=='c': continue
        if len(h.player_id.unique())>1:  # same names: keep the one whose last season is the draft year minus one and right position
            k=h[h.season==t.yr-1]; k=k if len(k) else h; k=k.sort_values(vol).iloc[-1].player_id; h=h[h.player_id==k]
        if h.empty or h.season.max()<t.yr-2: continue
        l=h.sort_values('season').iloc[-1]; b=h[h[vol]>=(100 if pre=='c' else 60)]; b=b if len(b) else h
        d={'pid':t.gsis_id}; 
        for cc in cols: d[f'{pre}L_{cc}']=l[cc]
        for cc in [q for q in cols if 'grade' in q or q in('yprr','elusive_rating','yco_attempt','c_tshare','c_yshare','btt_rate','accuracy_percent')]: d[f'{pre}B_{cc}']=b[cc].max()
        d[f'{pre}_n']=len(h); rows.append(d)
    R=R.merge(pd.DataFrame(rows),left_on='gsis_id',right_on='pid',how='left').drop(columns='pid')
cb=pd.read_parquet(NV+'combine.parquet'); cb['key']=cb.player_name.map(norm); hh=cb.ht.astype(str).str.extract(r'(\d+)-(\d+)').astype(float); cb['h']=hh[0]*12+hh[1]
R=R.merge(cb.drop_duplicates(['key','season'])[['key','season','h','wt','forty','vertical','broad_jump']].rename(columns={'season':'yr'}),on=['key','yr'],how='left')
R['speed']=R.wt*200/R.forty**4; R['bmi']=R.wt/R.h**2*703
import json
j=json.load(open(SL+'preseason2027/data/a16_jm_rows.json'))['real']; J=pd.DataFrame([r[:5] for r in j],columns=['n','pos','yr','jm','pk']); J['key']=J.n.map(norm)
s=json.load(open(SL+'preseason2027/data/jm_scores.json'))['scores']; S=pd.DataFrame([(norm(k),v['pos'],v['yr'],v['jm']) for k,v in s.items()],columns=['key','pos','yr','jm_now'])
S['yr']=pd.to_numeric(S.yr,errors='coerce'); R=R.merge(S.drop_duplicates(['key','yr']),on=['key','yr'],how='left',suffixes=('','_s')).merge(J.drop_duplicates(['key','yr'])[['key','yr','jm']],on=['key','yr'],how='left')
R=R.drop(columns=[c for c in R if c.endswith('_s')]); R.to_parquet(OUT+'college.parquet'); print(R.shape); print(R[R.pick<=140].groupby(['yr','pos'])[['cL_yprr','rL_grades_run','qL_grades_pass','jm_now','forty']].apply(lambda d:d.notna().mean()).unstack().round(2).iloc[-4:].to_string())
