"""Player-season summaries. cut = last week used (99 = full regular season)."""
import warnings; warnings.filterwarnings('ignore')
import pandas as pd, numpy as np, json, sys, subprocess
from base import *
W=pd.read_parquet(OUT+'W.parquet')
ov=pd.read_csv(SL+'preseason2027/data/position_overrides.csv')
for r in ov.itertuples():
    W.loc[(W.pid==r.gsis_id)&W.season.between(r.from_season,r.to_season),'pos']=r.position
# expected points (ffopportunity) -> site half scoring
ep=[]
for y in range(2006,2027):
    e=pd.read_parquet(f'{NV}ep_{y}.parquet'); e['season']=e.season.astype(int); e['week']=e.week.astype(int)
    f=lambda c: e[c].fillna(0) if c in e else 0
    e['x_rec']=.5*f('receptions_exp')+.1*f('rec_yards_gained_exp')+6*f('rec_touchdown_exp')+2*f('rec_two_point_conv_exp')
    e['x_rush']=.1*f('rush_yards_gained_exp')+6*f('rush_touchdown_exp')+2*f('rush_two_point_conv_exp')
    e['x_pass']=.04*f('pass_yards_gained_exp')+4*f('pass_touchdown_exp')-f('pass_interception_exp')+2*f('pass_two_point_conv_exp')
    e['xtd']=f('rec_touchdown_exp')+f('rush_touchdown_exp'); e['xptd']=f('pass_touchdown_exp'); e['xrecs']=f('receptions_exp')
    e['x_rtd']=f('rush_touchdown_exp'); e['x_ctd']=f('rec_touchdown_exp')
    e['e_tgt_']=f('rec_attempt'); e['e_air_']=f('rec_air_yards')
    ep.append(e[['season','week','player_id','e_tgt_','e_air_','x_rec','x_rush','x_pass','xtd','xptd','xrecs','x_rtd','x_ctd']].rename(columns={'player_id':'pid'}))
ep=pd.concat(ep).groupby(['season','week','pid'],as_index=False).sum()
W=W.merge(ep,on=['season','week','pid'],how='left')
m=(W.season<2009)&W.e_tgt_.notna()&(W.targets==0); W.loc[m,'targets']=W.e_tgt_[m]; W.loc[m&(W.receiving_air_yards==0),'receiving_air_yards']=W.e_air_[m]
W['targets']=W[['targets','receptions']].max(axis=1); W=W.drop(columns=['e_tgt_','e_air_'])
W['xfp']=W.x_rec+W.x_rush+W.x_pass
# team volume
T=W.groupby(['season','week','team']).agg(t_att=('attempts','sum'),t_car=('carries','sum'),t_tgt=('targets','sum'),t_air=('receiving_air_yards','sum'),t_pts=('half','sum'),t_pepa=('passing_epa','sum'),t_repa=('rushing_epa','sum'),t_sk=('sacks_suffered','sum'),t_pyd=('passing_yards','sum'),t_ryd=('rushing_yards','sum'),t_ptd=('passing_tds','sum'),t_rtd=('rushing_tds','sum')).reset_index()
W=W.merge(T,on=['season','week','team'],how='left')
# snaps
pl=pd.read_parquet(NV+'players.parquet'); p2g=pl.dropna(subset=['pfr_id']).drop_duplicates('pfr_id').set_index('pfr_id').gsis_id
sn=[]
for y in range(2012,2027):
    s=pd.read_parquet(f'{NV}snap_{y}.parquet'); s=s[(s.game_type=='REG')]
    s['pid']=s.pfr_player_id.map(p2g); s['team']=tm(s.team); sn.append(s[['season','week','pid','team','offense_snaps','offense_pct']].dropna(subset=['pid']))
sn=pd.concat(sn).sort_values('offense_snaps',ascending=False).drop_duplicates(['season','week','pid'])
sn=sn.rename(columns=dict(offense_snaps='snaps',offense_pct='snap'))
W=W.merge(sn[['season','week','pid','snaps','snap']],on=['season','week','pid'],how='left')
# players with offensive snaps and no stat row
have=set(zip(W.season,W.week,W.pid)); posm=W.sort_values('season').drop_duplicates('pid',keep='last').set_index('pid').pos.to_dict(); nam=W.drop_duplicates('pid',keep='last').set_index('pid').name.to_dict()
pp=pl.set_index('gsis_id').position.replace({'FB':'RB','HB':'RB'}).to_dict(); pn=pl.set_index('gsis_id').display_name.to_dict()
ex=sn[(sn.snaps>0)].copy(); ex=ex[[k not in have for k in zip(ex.season,ex.week,ex.pid)]]
ex['pos']=ex.pid.map(lambda p:posm.get(p,pp.get(p))); ex=ex[ex.pos.isin(['QB','RB','WR','TE'])]; ex['name']=ex.pid.map(lambda p:nam.get(p,pn.get(p)))
ex=ex.merge(T,on=['season','week','team'],how='left')
W=pd.concat([W,ex],ignore_index=True)
num=[c for c in W.columns if c not in ('season','week','pid','name','position','team','opp','game_id','pos','snaps','snap','passing_cpoe','xfp','x_rec','x_rush','x_pass','xtd','xptd','xrecs','x_rtd','x_ctd','target_share','air_yards_share')]
W[num]=W[num].fillna(0)
# routes (participation, PFF in 2026) : season and week %
js=subprocess.run(['node','-e','const fs=require("fs");global.window={};eval(fs.readFileSync("%sdata/route_pct.js","utf8"));const R=window.ROUTE_PCT;const o=[];for(const n in R)for(const y in R[n]){for(const w in (R[n][y].w||{}))o.push([JSON.stringify(n),y,w,R[n][y].w[w]].join(","))}process.stdout.write("name,season,week,rt\\n"+o.join("\\n"))'%REPO],capture_output=True,text=True,check=True).stdout
import io
rt=pd.read_csv(io.StringIO(js)); rt['key']=rt.name.map(norm)
W['key']=W.name.map(norm)
rt=rt[rt.week<=18].drop_duplicates(['key','season','week'])
W=W.merge(rt[['key','season','week','rt']],on=['key','season','week'],how='left')
W.loc[~W.pos.isin(['RB','WR','TE']),'rt']=np.nan
W['played']=((W.attempts+W.carries+W.targets+W.receptions+W.sacks_suffered>0)|(W.half!=0)|(W.snaps.fillna(0)>0)).astype(int)
W.to_parquet(OUT+'W2.parquet')
g=pd.read_parquet(NV+'games.parquet'); g=g[g.game_type=='REG']
tg=pd.concat([g[['season','week','home_team','home_score','away_score','home_coach','spread_line','total_line']].rename(columns=dict(home_team='team',home_score='pf',away_score='pa',home_coach='coach')).assign(sg=1),g[['season','week','away_team','away_score','home_score','away_coach','spread_line','total_line']].rename(columns=dict(away_team='team',away_score='pf',home_score='pa',away_coach='coach')).assign(sg=-1)])
tg['team']=tm(tg.team); tg['implied']=tg.total_line/2+tg.sg*tg.spread_line/2
tg.to_parquet(OUT+'TG.parquet')
def summarize(cut):
    w=W[(W.week<=cut)&(W.played==1)].copy()
    last={(s,t):d.week.sort_values().tail(5).min() for (s,t),d in tg[(tg.week<=cut)&tg.pf.notna()].groupby(['season','team'])}
    w['late']=[wk>=last.get((s,t),99) for s,t,wk in zip(w.season,w.team,w.week)]
    w=w.sort_values(['season','pid','week'])
    w['opp_']=w.attempts+w.carries+w.targets
    G=w.groupby(['season','pid'])
    a=G.agg(name=('name','last'),pos=('pos','last'),team=('team','last'),n_teams=('team','nunique'),g=('week','nunique'),last_wk=('week','max'),
        att=('attempts','sum'),cmp=('completions','sum'),pyd=('passing_yards','sum'),ptd=('passing_tds','sum'),ints=('passing_interceptions','sum'),pepa=('passing_epa','sum'),sk=('sacks_suffered','sum'),cpoe=('passing_cpoe','mean'),
        car=('carries','sum'),ryd=('rushing_yards','sum'),rtd=('rushing_tds','sum'),repa=('rushing_epa','sum'),r1d=('rushing_first_downs','sum'),r10=('rushing_10','sum'),r20=('rushing_20','sum'),
        tgt=('targets','sum'),rec=('receptions','sum'),cyd=('receiving_yards','sum'),ctd=('receiving_tds','sum'),air=('receiving_air_yards','sum'),yac=('receiving_yards_after_catch','sum'),c1d=('receiving_first_downs','sum'),cepa=('receiving_epa','sum'),c20=('receiving_20','sum'),
        half=('half','sum'),ppr=('ppr','sum'),std=('std','sum'),sd=('half','std'),xfp=('xfp','sum'),xfn=('xfp','count'),xtd=('xtd','sum'),xptd=('xptd','sum'),x_rec=('x_rec','sum'),x_rush=('x_rush','sum'),x_pass=('x_pass','sum'),
        t_att=('t_att','sum'),t_car=('t_car','sum'),t_tgt=('t_tgt','sum'),t_air=('t_air','sum'),snap=('snap','mean'),snaps=('snaps','sum'),snapn=('snap','count'),rt=('rt','mean'),mx=('half','max'))
    for k,th in (('b12',12),('b15',15),('b20',20),('b25',25)): a[k]=G.half.apply(lambda s,th=th:(s>=th).mean())
    a['bust5']=G.half.apply(lambda s:(s<5).mean())
    a['xfp']=a.xfp.where(a.xfn>0)
    L=w[w.late].groupby(['season','pid']).agg(l_g=('week','nunique'),l_half=('half','sum'),l_tgt=('targets','sum'),l_car=('carries','sum'),l_att=('attempts','sum'),l_ttgt=('t_tgt','sum'),l_tcar=('t_car','sum'),l_xfp=('xfp','sum'),l_snap=('snap','mean'),l_rt=('rt','mean'))
    E=w[~w.late].groupby(['season','pid']).agg(e_g=('week','nunique'),e_half=('half','sum'),e_tgt=('targets','sum'),e_car=('carries','sum'),e_ttgt=('t_tgt','sum'),e_tcar=('t_car','sum'),e_xfp=('xfp','sum'),e_snap=('snap','mean'),e_rt=('rt','mean'))
    a=a.join(L).join(E).reset_index()
    a['half_px']=np.nan
    tgm=tg[(tg.week<=cut)&tg.pf.notna()].groupby(['season','team']).agg(tm_g=('week','nunique'),tm_pf=('pf','mean'),tm_impl=('implied','mean')).reset_index()
    a=a.merge(tgm,on=['season','team'],how='left')
    d=a.g.clip(lower=1)
    a['ppg']=a.half/d; a['ppg_ppr']=a.ppr/d; a['ppg_std']=a['std']/d; a['xppg']=a.xfp/d; a['fpoe']=a.ppg-a.xppg
    a['tsh']=a.tgt/a.t_tgt.clip(lower=1); a['csh']=a.car/a.t_car.clip(lower=1); a['ash']=(a.air/a.t_air.where(a.t_air>50)); a['wopr']=1.5*a.tsh+.7*a.ash
    a['tpg']=a.tgt/d; a['cpg']=a.car/d; a['apg']=a.att/d
    a['ypt']=a.cyd/a.tgt.where(a.tgt>=15); a['ypc']=a.ryd/a.car.where(a.car>=30); a['ypa']=a.pyd/a.att.where(a.att>=80)
    a['yptpa']=a.cyd/a.t_att.clip(lower=1); a['adot']=a.air/a.tgt.where(a.tgt>=15); a['fdpt']=a.c1d/a.tgt.where(a.tgt>=15); a['fdprr_t']=a.c1d/a.t_att.clip(lower=1)
    a['tdoe']=(a.rtd+a.ctd-a.xtd)/d; a['ptdoe']=(a.ptd-a.xptd)/d; a['tdpg']=(a.rtd+a.ctd)/d; a['epa_db']=a.pepa/(a.att+a.sk).where(a.att>=80)
    a['epc']=a.repa/a.car.where(a.car>=30); a['ept']=a.cepa/a.tgt.where(a.tgt>=15); a['yacr']=a.yac/a.rec.where(a.rec>=10)
    a['opp']=(a.att+a.car+a.tgt)/d; a['cv']=a.sd/a.ppg.where(a.ppg>3)
    a['l_ppg']=a.l_half/a.l_g; a['e_ppg']=a.e_half/a.e_g; a['l_xppg']=a.l_xfp/a.l_g; a['e_xppg']=a.e_xfp/a.e_g
    a['l_tsh']=a.l_tgt/a.l_ttgt.clip(lower=1); a['e_tsh']=a.e_tgt/a.e_ttgt.clip(lower=1); a['l_csh']=a.l_car/a.l_tcar.clip(lower=1); a['e_csh']=a.e_car/a.e_tcar.clip(lower=1)
    a['miss']=(a.tm_g-a.g).clip(lower=0)
    return a
if __name__=='__main__':
    for c,n in ((99,'full'),(15,'c15')):
        a=summarize(c); a.to_parquet(OUT+f'PS_{n}.parquet'); print(n,a.shape,a.season.max())
    x=a[(a.season==2026)&(a.pos=='WR')].sort_values('ppg',ascending=False).query('g>8'); print(x[['name','team','g','ppg','xppg','tsh','yptpa','rt','snap','l_ppg']].head(12).to_string())
