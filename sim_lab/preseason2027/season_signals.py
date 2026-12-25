"""Season-ahead explanatory inputs. No new-season chart, ADP, teammates or outcomes."""
from pathlib import Path
import numpy as np
import pandas as pd
import a15_rookies as ro
from offseason_risk import CACHE, HERE
WORK=HERE/'output'/'_work'
KEY=['season','pid']
def signals(week):
    w=pd.read_parquet(WORK/'player_weeks.parquet')
    w=w[w.week<=np.where(w.season==2026,week,np.where(w.season>=2021,18,17))].copy()
    w=w.sort_values(['season','week'])
    ids=pd.read_csv(CACHE/'players.csv',usecols=['pfr_id','pff_id','gsis_id'])
    def mapping(key):
        z=ids.dropna(subset=[key,'gsis_id']).drop_duplicates(key,keep=False)
        return z.set_index(key).gsis_id
    snap=[];ir=[]
    for y in sorted(w.season.unique()):
        f=CACHE/f'snap_counts_{y}.parquet'
        if f.exists():
            g=pd.read_parquet(f,columns=['season','game_type','week','pfr_player_id','offense_pct','offense_snaps'])
            g=g[(g.game_type=='REG')&(g.week<=(week if y==2026 else 18))]
            g['pid']=g.pfr_player_id.map(mapping('pfr_id'))
            snap.append(g.dropna(subset=['pid']))
        f=CACHE/f'roster_weekly_{y}.parquet'
        if f.exists() and y<2026:
            g=pd.read_parquet(f,columns=['season','week','game_type','gsis_id','status','status_description_abbr'])
            g=g[(g.game_type=='REG')&g.status.isin(['RES','PUP','NFI','RSN'])]
            g['end_ir']=g.week.ge(17 if y>=2021 else 16)
            ir.append(g.rename(columns={'gsis_id':'pid'}).groupby(KEY).agg(end_ir=('end_ir','max'),ir_weeks=('week','nunique')))
    team=pd.read_parquet(WORK/'team_games.parquet').sort_values(['season','week'])
    team=team[team.week<=np.where(team.season==2026,week,np.where(team.season>=2021,18,17))].copy()
    team['late']=(team.groupby(['season','team']).cumcount(ascending=False)<5)
    team['off']=team.pf-team.groupby('season').pf.transform('mean')
    team['pass_rate']=team.passatt/(team.passatt+team.rushatt).clip(lower=1)
    team['pace']=team.plays-team.groupby('season').plays.transform('mean')
    tm=team.groupby(['season','team']).agg(off=('off','mean'),pace=('pace','mean'),pass_rate=('pass_rate','mean'),tgames=('week','nunique'))
    tm['prior_off']=tm.reset_index().assign(season=lambda x:x.season+1).set_index(['season','team']).off
    # Team regression / improvement forecast from past seasons only.
    tm['future']=tm.reset_index().assign(season=lambda x:x.season-1).set_index(['season','team']).off
    tm['change']=np.nan
    for y in tm.index.levels[0]:
        yy=tm.index.get_level_values(0)
        past=tm[(yy<y)&tm.future.notna()]
        if len(past)<60:continue
        def X(g):return g[['off','prior_off','pace','pass_rate']].assign(const=1).fillna(0).to_numpy()
        tm.loc[yy==y,'change']=X(tm[yy==y])@np.linalg.lstsq(X(past),past.future,rcond=None)[0]-tm[yy==y].off
    w=w.merge(team[['season','team','week','late']],on=['season','team','week'],how='left',validate='many_to_one')
    if w.late.isna().mean()>.01:raise ValueError('Missing team schedule')
    w['late']=w.late.eq(True)
    w['tdpts']=6*(w.ctd+w.rtd)+4*w.ptd
    w['opp']=w.tgt+.45*w.car+.13*w.att
    w['share']=w.tgt/w.team_tgt.clip(lower=1)+.6*w.car/w.team_car.clip(lower=1)+.3*w.att/w.team_tgt.clip(lower=1)
    w['non_td']=w.half-w.tdpts
    p=w.groupby(KEY).agg(prior_team=('team','last'),entry=('rookie_season','last'),dc_pick=('draft_pick','last'),dp=('dp_pick','last'),player=('display_name','last'),prior_games=('week','nunique'),prior_ppg=('half','mean'),prior_opp=('opp','mean'),prior_share=('share','mean'),prior_td=('tdpts','mean'),prior_total=('half','sum'),prior_tgt=('tgt','sum'),prior_car=('car','sum'))
    p=p.join(tm.drop(columns='future'),on=['season','prior_team'])
    p['absence']=1-(p.prior_games/p.tgames).clip(0,1)
    p['season_gap']=p.absence
    for lag in [1,2]:
        prev=p.reset_index().assign(season=lambda x:x.season+lag).set_index(KEY)
        p['gap'+str(lag)]=prev.absence
        p['pg'+str(lag)]=prev.prior_ppg
    p['prior_ir']=pd.concat(ir).reset_index().assign(season=lambda x:x.season+1).set_index(KEY).ir_weeks
    p['prior_ir']=p.prior_ir.fillna(0)
    p['end_ir']=pd.concat(ir).end_ir.astype(float)
    p.loc[p.index.get_level_values(0)<2026,'end_ir']=p.end_ir.fillna(0)
    p['gap_hist']=p[['gap1','gap2']].mean(axis=1)
    p['older_ppg']=p[['pg1','pg2']].mean(axis=1)
    def delta(frame,k):
        late=frame[frame.late].groupby(KEY)[k].agg(['mean','count'])
        early=frame[~frame.late].groupby(KEY)[k].agg(['mean','count'])
        # Regress short stints. No hot or cold label for a single game.
        return (late['mean']-early['mean']).where((late['count']>=2)&(early['count']>=3))*(late['count']/5).clip(0,1)
    for k in ['half','tdpts','non_td','opp','share']:
        p['delta_'+k]=delta(w,k)
    p['late_games']=w[w.late].groupby(KEY).week.nunique().reindex(p.index).fillna(0)
    p['late_miss']=1-p.late_games/5
    s=pd.concat(snap).groupby(KEY+['week'],as_index=False).agg(snap=('offense_pct','max'),plays=('offense_snaps','sum'))
    # Mark final five team games even for players without a recorded touch.
    s=s.join(p.prior_team,on=KEY).merge(team[['season','week','team','late']],left_on=['season','week','prior_team'],right_on=['season','week','team'],how='inner')
    p['snap_share']=s.groupby(KEY).snap.mean()
    p['delta_snap']=delta(s,'snap')
    p['late_snap']=s[s.late].groupby(KEY).snap.mean()
    p['snaps']=s.groupby(KEY).plays.sum()
    route=[]
    for y in range(2019,2027):
        files=([CACHE/'pff'/f'pff_receiving_{y}.csv'] if y<2026 else [CACHE/'pff'/'weekly'/f'pff_receiving_2026_w{i}.csv' for i in range(1,week+1)])
        for f in files:
            if f.exists():
                r=pd.read_csv(f,usecols=['season','player_id','routes','targets','yards','player_game_count'])
                r['pid']=r.player_id.map(mapping('pff_id'))
                route.append(r)
    r=pd.concat(route).groupby(KEY)[['routes','targets','yards','player_game_count']].sum()
    p['routes_pg']=r.routes/r.player_game_count.clip(lower=1)
    p['tprr']=r.targets/(r.routes+50)
    p['yprr']=r.yards/(r.routes+50)
    p['entry']=p.entry.fillna(pd.Series(p.index.get_level_values(0),index=p.index).groupby(level=1).transform('min'))
    p['dc_pick']=p.dc_pick.fillna(p.dp)
    j,_=ro.load_jm()
    k=j.drop_duplicates(['yr','key'],keep=False).set_index(['yr','key']).jm
    p['old_jm']=pd.MultiIndex.from_arrays([p.entry,p.player.fillna('').map(ro.PM.nrm)]).map(k)
    p=p.reset_index();p.season+=1
    return p

