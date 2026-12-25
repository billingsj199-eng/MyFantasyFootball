"""Shared preseason indicators. No outcomes or next-season rosters enter these functions."""
from pathlib import Path
import numpy as np
import pandas as pd
from december_roles import MIN_LIFT

def evidence(x,stage='december'):
    """Fixed, comparable units. Saturate large swings so a short injury fill-in cannot dominate."""
    activity=x.closing_delta.clip(-2,2)
    participation=(x.snap_change/.10).clip(-2,2)
    opening=(x.vacancy/.20).clip(0,2)
    if stage in ('january','draft'):
        activity=(activity*5+2*x.january.clip(-2,2))/7
    if stage=='draft':
        opening=opening*(1-x.draft.clip(0,1))
    if stage=='usage':return (activity+participation)/2
    return (activity+participation+opening)/3

# Express the four positions in units of a meaningful workload increase.
def features(players,weekly,snaps,games,cut=15):
    a=players.copy()
    if a.season.nunique()!=1 or a.pid.duplicated().any():raise ValueError('Expected one forecast per player')
    prior=int(a.season.iloc[0])-1
    def prior_rows(f):
        return f.loc[f.season.eq(prior)&f.week.le(cut)].copy()
    s=prior_rows(snaps)
    w=prior_rows(weekly)
    g=prior_rows(games).sort_values('week').drop_duplicates(['team','week'])
    if g.team.nunique()!=32 or g.week.max()!=cut:raise ValueError('Incomplete prior schedule')
    g['closing']=g.groupby('team').cumcount(ascending=False)<5
    w=w.merge(g[['team','week','closing']],on=['team','week'],how='left',validate='m:1')
    if w.closing.isna().any():raise ValueError('Mismatched games')
    w['opps']=w.car+np.where(w.pos.eq('QB'),w.att,w.tgt)
    size=a.pos.map(MIN_LIFT)
    active=w.groupby('pid')
    last=active.week.max()
    team=w.sort_values('week').groupby('pid').team.last()
    nteam=a.pid.map(team).map(g.groupby('team').week.nunique())
    a['gain_team']=a.pid.map(team)
    a['basis']=a.pid.map(active.opps.sum())/nteam
    if not np.allclose(a.basis,a.current,atol=1e-4):raise ValueError('Workload baseline changed')
    a['units']=a.basis/size
    a['on_field']=(a.pid.map(active.opps.mean())-a.basis)/size
    a['closing_work']=a.pid.map(w.loc[w.closing].groupby('pid').opps.sum()).fillna(0)/5
    a['closing_delta']=(a.closing_work-a.basis)/size
    a['best3']=a.pid.map(w.sort_values('opps',ascending=False).groupby('pid').head(3).groupby('pid').opps.sum())/3
    a['peak_delta']=(a.best3-a.basis)/size
    a['gain_last']=cut-a.pid.map(last)
    a['first_year']=a.exp.eq(1).astype(float)
    a['capital']=(np.log(262)-a.lpick)/np.log(262)
    a['grade']=((a.jmPrior-55)/25).fillna(0)
    if 'pg' in a:a['rate']=a.pg/a.pos.map({'QB':18,'RB':10,'WR':9,'TE':7})
    for p in ['QB','RB','TE']:a['is_'+p]=a.pos.eq(p).astype(float)
    s=s[s.offense_snaps.gt(0)].drop_duplicates(['pid','week','team'])
    s=s.merge(g[['team','week','closing']],on=['team','week'],how='inner',validate='m:1')
    a['snap_games']=a.pid.map(s.groupby('pid').week.nunique()).fillna(0)
    a['snaps_seen']=a.pid.map(s.groupby('pid').offense_snaps.sum()).fillna(0)
    a['share_played']=a.pid.map(s.groupby('pid').offense_pct.mean())
    a['snap_mean']=a.pid.map(s.groupby('pid').offense_pct.sum()).fillna(0)/nteam
    a['snap_late']=a.pid.map(s[s.closing].groupby('pid').offense_pct.sum()).fillna(0)/5
    a['snap_change']=a.snap_late-a.snap_mean
    a['snap_opps']=a.basis*nteam
    a['pos_rate']=(a.snap_opps+100*a.pos.map({'QB':.56,'RB':.36,'WR':.12,'TE':.09}))/(100+a.snaps_seen)
    a['pos_rate']=a.pos_rate/a.pos.map({'QB':.56,'RB':.36,'WR':.12,'TE':.09})
    a.loc[a.snaps_seen.eq(0),'pos_rate']=1.
    a['room_to_grow']=a.pos_rate*(1-a.snap_mean).clip(0,1)
    a['raw_rate']=a.snap_opps/a.snaps_seen.replace(0,np.nan)
    return a

def closing_update(a,weekly,games,final_week):
    # Only after the prior season closes. Use the same prior-season weeks across histories.
    y=int(a.season.iloc[0])-1
    def period(df):
        return df.loc[df.season.eq(y)&df.week.gt(15)&df.week.lt(final_week)].copy()
    late=period(weekly)
    game_count=period(games).groupby('team').week.nunique()
    late['n']=late.car+np.where(late.pos.eq('QB'),late.att,late.tgt)
    q=a.pid.map(late.groupby('pid').n.sum()).fillna(0)
    return (q/a.gain_team.map(game_count)-a.basis)/a.pos.map(MIN_LIFT)

def draft_update(a,picks,normalize):
    # Only the player's December club. Never look up his eventual destination.
    year=int(a.season.iloc[0])
    d=picks.loc[picks.season.eq(year),['pick','team','position']].copy()
    if d.pick.nunique()<220 or d.pick.duplicated().any():raise ValueError('Need the completed NFL draft')
    d['team']=d.team.map(normalize)
    d['position']=d.position.replace({'FB':'RB'})
    d['cost']=np.log(262/d.pick.clip(1,262))/np.log(262)
    pressure=d.groupby(['team','position']).cost.sum()
    return pressure.reindex(pd.MultiIndex.from_arrays([a.gain_team,a.pos])).fillna(0).set_axis(a.index)

def live_paths(players,w,s,games,cut):
    """Periods, contract classifications and denominators match the historical replay."""
    import json
    meta=json.loads((Path(__file__).parent/'data/december_growth.json').read_text())
    if meta['year']!=2027:raise ValueError('Unknown contract snapshot')
    x=features(players.reset_index(),w,s,games,cut)
    volume=w.car+np.where(w.pos.eq('QB'),w.att,w.tgt)
    rooms=pd.DataFrame({'work':volume,'lost':volume*w.pid.isin(meta['expiring'])})
    sums=rooms.groupby([w.team,w.pos]).sum()
    q=sums.reindex(pd.MultiIndex.from_arrays([x.gain_team,x.pos])).set_axis(x.index)
    own=x.snap_opps*x.pid.isin(meta['expiring'])
    x['vacancy']=((q.lost-own)/q.work.clip(lower=1)).clip(0,1)
    x['gain_evidence']=evidence(x)
    x['gain_error']=x.pos.map(meta['mae'])
    x['gain_limit']=x.pos.map(MIN_LIFT)
    # Record every offensive appearance, even if he saw zero carries or targets.
    active=pd.concat([s.loc[s.offense_snaps.gt(0),['pid','week']],w.loc[volume.gt(0),['pid','week']]])
    x['gain_active_games']=x.pid.map(active.groupby('pid').week.nunique()).fillna(0)
    x['gain_active_work']=x.snap_opps/x.gain_active_games.replace(0,np.nan)
    # Diagnostic only. A missing appearance could mean injury, depth or a roster change.
    x['gain_route']=np.where(x.gain_active_work.ge(x.basis+x.gain_limit),
        'More games could suffice','Needs more work per appearance')
    x['gain_vacancy']=x.vacancy
    x['gain_closing']=x.closing_work
    x['gain_snap']=x.snap_mean
    x['gain_snap_late']=x.snap_late
    x['gain_snap_games']=x.snap_games
    fields=['gain_evidence','gain_error','gain_limit','gain_active_work','gain_active_games','gain_vacancy','gain_route',
            'gain_closing','gain_snap','gain_snap_late','gain_snap_games']
    return x.set_index('pid')[fields]

def add_watchlist(x,result,label):
    """Order the eligible young draft pool once per format. No effect on starter odds."""
    ok=(result[label+'_path'].eq('Breakout') & result[label+'_rank'].le(180)
        & x.exp.between(1,2) & x.provisional.eq(0))
    v=x.loc[ok].sort_values(['gain_evidence','pid'],ascending=[False,True])
    if v.gain_evidence.isna().any():raise ValueError('Incomplete young player evidence')
    rank=label+'_gain_rank'
    result[rank]=np.nan
    result.loc[v.index,rank]=np.arange(1,len(v)+1)
    result[label+'_gain_pool']=len(v)
