"""Private pre-free-agency forecasts. Keep Sims, Blend and the upload file untouched."""
from pathlib import Path
import json
import numpy as np
import pandas as pd
from preseason_model import tm, CACHE, nrm
from december_roles import live_roles
from december_growth import live_paths,add_watchlist
from december_ranges import empirical
from december_events import profile,talent

ROOT = Path(__file__).resolve().parent
OUT = ROOT/'output'
FIT = ROOT/'data'/'december_2027.json'
SCORES = ROOT/'data'/'december_starter.json'
SLOTS = {'QB':12,'RB':31,'WR':41,'TE':12}
FORMATS = {'half':'', 'ppr':'_ppr', 'std':'_std'}
GROUPS = {
    'Projection':('total','games','pg'),
    'Age':('older',),
    'Participation':('seasonMiss','lateMissing','core'),
    'Role':('depth','d_share','wo'),
    'Production':('clean','gap'),
    'Receiving':('tpr','fdRate'),
}


def player_games(w):
    """A lost return fumble can be recorded on another team's row. Count one game, keep the points."""
    keys=['season','week','pid']
    dup=w.duplicated(keys,False)
    if not dup.any():return w
    rows=w.loc[dup].copy()
    rows['_volume']=rows.att+rows.car+rows.tgt
    if (rows._volume.gt(0).groupby([rows[k] for k in keys]).sum()>1).any():
        raise ValueError('Ambiguous offensive team for a player-week')
    for k in ['half','ppr']:
        rows[k]=rows.groupby(keys)[k].transform('sum')
    rows=rows.sort_values('_volume',ascending=False,kind='stable').drop_duplicates(keys)
    return pd.concat([w.loc[~dup],rows.drop(columns='_volume')]).sort_values(['season','week'])


def context(week, work=OUT/'_work', cache=Path(CACHE)):
    """Only games available at the cutoff. Join each player to his team in that game."""
    if not 15 <= week <= 18:
        raise ValueError('December cutoffs are Weeks 15–18')
    games = pd.read_parquet(work/'team_games.parquet')
    games = games[(games.season==2026)&(games.week<=week)].sort_values('week').copy()
    if games.team.nunique()!=32 or games.week.max()!=week:
        raise ValueError('Incomplete team data')
    games['late'] = games.groupby('team').cumcount(ascending=False)<5
    history = pd.read_parquet(work/'player_weeks.parquet')
    history=history[(history.season<2026)|((history.season==2026)&(history.week<=week))]
    w = history[(history.season==2026)&history.position.isin(['QB','RB','WR','FB','TE'])].sort_values('week').copy()
    w['pos'] = w.position.replace({'FB':'RB'})
    w = player_games(w)
    w = w.merge(games[['week','team','late']],on=['week','team'],how='left',validate='m:1')
    if w.late.isna().any(): raise ValueError('Team schedule does not match player games')
    people = pd.read_csv(cache/'players.csv',usecols=['pfr_id','gsis_id']).dropna()
    ids = people.drop_duplicates('pfr_id',keep=False).set_index('pfr_id').gsis_id
    s = pd.read_parquet(cache/'snap_counts_2026.parquet')
    s = s[(s.week<=week)&(s.game_type=='REG')&(s.offense_snaps>0)].copy()
    s['team'] = s.team.map(tm)
    s['pid'] = s.pfr_player_id.map(ids)
    keys = ['week','team','pid']
    snaps = s.groupby(keys).offense_pct.max().rename('snap')
    w = w.join(snaps,on=keys)
    if set(games.game_id)-set(s.game_id) or w.snap.notna().mean()<.95:
        raise ValueError('Incomplete offensive snap data')
    cols = ('week season_type posteam play_type receiver_player_id rusher_player_id '
            'qb_kneel qb_spike air_yards qb_dropback first_down yardline_100 game_id').split()
    p = pd.read_csv(cache/'play_by_play_2026.csv.gz',usecols=cols,low_memory=False)
    p = p[(p.week<=week)&(p.season_type=='REG')&p.posteam.notna()&p.play_type.isin(['run','pass'])
          & p.qb_kneel.ne(1)&p.qb_spike.ne(1)].copy()
    if set(p.game_id)!=set(games.game_id): raise ValueError('Incomplete play data')
    target = p.receiver_player_id.notna()
    p['pid'] = p.receiver_player_id.fillna(p.rusher_player_id)
    p['team'] = p.posteam.map(tm)
    p['air'] = p.air_yards.fillna(0).clip(lower=0)
    p['teamAir'] = p.groupby(['week','team']).air.transform('sum')
    p['dropbacks'] = p.groupby(['week','team']).qb_dropback.transform('sum')
    p['fd'] = p.first_down*target
    p['chances'] = (.32*(~target & p.yardline_100.le(5)) + .34*(target & p.air_yards.ge(p.yardline_100))
                    + .12*(target & p.yardline_100.le(10)))
    opportunities = p.groupby(keys).agg(air=('air','sum'),fd=('fd','sum'),chances=('chances','sum'),
                                      teamAir=('teamAir','first'),dropbacks=('dropbacks','first'))
    w = w.join(opportunities,on=keys)
    if w.loc[w.tgt>0,'teamAir'].notna().mean()<.97: raise ValueError('Missing target context')
    w['share'] = w.tgt/w.team_tgt.clip(lower=12)+.45*w.car/w.team_car.clip(lower=10)
    w['wo'] = 1.5*w.tgt/w.team_tgt.clip(lower=12)+.7*w.air.fillna(0)/w.teamAir.fillna(100).clip(lower=100)
    td = w.rtd+w.ctd+4*w.ptd/6
    w['gap'] = w.chances.fillna(0)+.018*w.tgt+.012*w.car-td
    w['clean'] = w.half-6*td
    w['core'] = w.snap.gt(.60)
    # Exposure proxy, not a charted route count. Keep the historical definition.
    w['exposure'] = w.snap.fillna(0)*w.dropbacks.fillna(w.team_tgt)
    group = w.groupby('pid')
    a = group.agg(name=('display_name','last'),pos=('pos','last'),core=('core','mean'),gap=('gap','mean'),
                  clean=('clean','mean'),wo=('wo','mean'),played=('week','nunique'))
    late = w[w.late].groupby('pid')
    a['lateN'] = late.week.nunique().reindex(a.index).fillna(0)
    a['lateMissing'] = 1-a.lateN/5
    final_team = w.sort_values('week').groupby('pid').team.last()
    a['seasonMiss'] = 1-(a.played/final_team.map(games.groupby('team').week.nunique())).clip(0,1)
    delta = late.share.mean()-w[~w.late].groupby('pid').share.mean()
    a['d_share'] = (delta*a.lateN/5).where((a.lateN>=2)&(a.played-a.lateN>=3),0).fillna(0)
    den = group.exposure.sum()+50
    a['tpr'] = (group.tgt.sum()+7)/den
    a['fdRate'] = (group.fd.sum()+4)/den
    a['half'] = group.half.mean()
    a['current'] = (group.car.sum()+np.where(a.pos.eq('QB'),group.att.sum(),group.tgt.sum()))/final_team.map(games.groupby('team').week.nunique())
    a['exp'] = 2027-group.rookie_season.first()
    a['lpick'] = np.log(group.draft_pick.first().fillna(262).clip(lower=1))
    a['season'] = 2027
    past=profile(player_games(history),week)
    a = a.join(past[past.season.eq(2027)].drop(columns='season').set_index('pid'))
    a=talent(a)
    a=a.join(live_paths(a,w,s,games,week))
    role=live_roles(w,s,games,ROOT.parent/'data'/'practice_seq_2026.json',week,nrm,tm)
    a=a.join(role)
    if a.role_evidence.isna().any():raise ValueError('Missing role evidence')
    if a.duplicated(['name','pos']).any(): raise ValueError('Ambiguous player names')
    return a.reset_index()


def adjust(x, model):
    """Predict season points left unexplained by the baseline. No blend or ADP inputs."""
    out = pd.DataFrame(0.,index=x.index,columns=['Baseline',*GROUPS,'Limit','change'])
    for pos,params in model['fit'].items():
        a = x[x.pos.eq(pos)&x.total.ge(25)&x.pg.between(0,23)&x.provisional.eq(0)]
        if a.empty: continue
        out.loc[a.index,'Baseline'] = params['intercept']
        for label,keys in GROUPS.items():
            for key in keys:
                mean,scale,coef = params['terms'][key]
                out.loc[a.index,label] += ((a[key]-mean)/scale).clip(-3,3).fillna(0)*coef
        raw = out.loc[a.index,['Baseline',*GROUPS]].sum(axis=1)
        cap = (.20*a.total).clip(upper=25.)
        out.loc[a.index,'change'] = raw.clip(-cap,cap)
        out.loc[a.index,'Limit'] = out.loc[a.index,'change']-raw
    return out


def linear(x, params):
    z = pd.Series(params['intercept'],index=x.index)
    for k,(mean,scale,coef) in params['terms'].items():
        z += ((x[k]-mean)/scale).clip(-3,3).fillna(0)*coef
    return z


def tier_breaks(scores, span=1000):
    """Start a new tier at the largest nearby score gap. Keep equal scores together."""
    y=np.asarray(scores)
    if span<=0 or (np.diff(y)>0).any():raise ValueError('Expected descending scores and a positive span')
    n=len(y)
    tier=np.zeros(n,dtype=int)
    i=0
    group=1
    while i<n:
        width=max(.12*span,min(span,.4*y[i]))
        # Consider breaks whose midpoints are near one span below the tier leader.
        end=n
        best=None
        for j in range(i+1,n):
            gap=y[j-1]-y[j]
            if not gap:continue
            mid=y[i]-(y[j-1]+y[j])/2
            if mid<.65*width and gap<.5*width:continue
            if mid>1.30*width and best is not None:break
            key=(gap,-abs(mid-width))
            if best is None or key>best:best,end=key,j
            if mid>1.30*width:break
        tier[i:end]=group
        group+=1
        i=end
    return tier


def evaluate_players(x,result,engine):
    """Model starter odds independently from the change in expected points."""
    veteran=x.provisional.eq(0)
    if not x.provisional.isin([0,1]).all() or x.loc[~veteran,'jm'].isna().any():
        raise ValueError('Incomplete rookie grades')
    x['fade']=x.older*x.seasonMiss
    x['back']=x.lateMissing-x.seasonMiss
    x['level']=x.total
    for pos,a in x[veteran].groupby('pos'):
        result.loc[a.index,'workload']=linear(a,engine['volume'][pos]).clip(lower=0)
    result['workload_delta']=result.workload-x.current
    result['growth_watch']=result.workload_delta.ge(x.pos.map({'QB':6,'RB':3,'WR':2,'TE':2}))
    qb=x[veteran&x.pos.eq('QB')&x.total.ge(25)&x.pg.between(0,23)]
    result['qb_games_scenario']=np.nan
    if not qb.empty:
        qb_range=empirical(pd.read_csv(ROOT/'data'/'december_qb.csv'),qb,True)
        change=linear(qb,engine['qb']).clip(-2.,2.)
        result.loc[qb.index,'qb_games_scenario']=(qb.games+change).clip(0.,17.)
    for j,(label,suffix) in enumerate(FORMATS.items()):
        x['level']=x['total'+suffix]
        for (pos,rook),a in x.groupby(['pos','provisional']):
            key='.'.join(['rookie' if rook else 'vet',pos,label,''])
            for name,arm in [('score','grade' if rook else 'usage'),('simple','flat' if rook else 'level')]:
                z=linear(a,engine['starter'][key+arm])
                result.loc[a.index,label+'_'+name]=10000/(1+np.exp(-z))
            if rook:continue
            # Apply JM only to the first-starter candidates. Do not add separate risk points.
            prefix=pos+'.'+label+'.'
            first=a[label+'_prior_rank'].gt(engine['cuts'][pos]) & a[label+'_past_star'].eq(False)
            z=linear(a,engine['events'][prefix+'starter.jm'])
            result.loc[a.index[first],label+'_score']=10000/(1+np.exp(-z[first]))
            for event,key in [('risk','risk.capital'),('upside','upside.usage')]:
                take=a[a.total.ge(25)&a.pg.between(0,23)]
                result.loc[take.index,label+'_'+event]=1/(1+np.exp(-linear(take,engine['events'][prefix+key])))
        score=label+'_score'
        value=result[label+'_points']
        for i,k in enumerate(['p10','p90']):
            b=(x['tot_'+k+suffix]+x.change).clip(lower=0)
            if not qb.empty:b.loc[qb.index]=qb_range[:,i,j]
            result[label+'_'+k]=np.minimum(b,value) if i==0 else np.maximum(b,value)
        if not np.isfinite(result[[score,label+'_p10',label+'_p90']]).all().all():
            raise ValueError('Incomplete player scores')
        for k in (score,label+'_simple'):result[k]=result[k].round().astype(int)
        result[label+'_prior_rank']=x[label+'_prior_rank']
        outside=x[label+'_prior_rank'].gt(x.pos.map(engine['cuts']))
        back=x[label+'_past_star'].eq(True)
        result[label+'_path']=np.select([~veteran,~outside,back],['Rookie','Starter','Rebound'],'Breakout')
        add_watchlist(x,result,label)
        signal=result[score].ge(3500)
        # Early-pick downside tags failed in both development and later draft replays.
        high=x.total.ge(75)&result[label+'_risk'].ge(.50)&result[label+'_rank'].gt(60)
        big=x.total.ge(75)&result[label+'_upside'].ge(.35)
        tags=[]
        for i in result.index:
            row=[]
            if signal[i] and outside[i] and not back[i]:row.append('High breakout')
            if signal[i] and outside[i] and back[i]:row.append('Rebound watch')
            if not veteran[i]:row.append('Rookie')
            if high[i]:row.append('High risk')
            if big[i]:row.append('Upside watch')
            if result.at[i,'growth_watch']:row.append('Volume watch')
            tags.append(' | '.join(row))
        result[label+'_tags']=tags
        # A score tie breaks by value rank, which already has stable tie-breakers.
        order=result.sort_values([score,label+'_rank'],ascending=[False,True]).index
        result[label+'_score_rank']=pd.Series(np.arange(1,len(x)+1),index=order)
        result[label+'_position_rank']=result.loc[order].groupby('pos').cumcount()+1
        s=result.loc[order,score]
        result[label+'_tier']=pd.Series(tier_breaks(s),index=order)
        result[label+'_gap']=s-s.shift(-1)
        pos=result.loc[order].groupby('pos')[score]
        result[label+'_pos_tier']=pos.transform(tier_breaks)
        result[label+'_pos_gap']=s-pos.shift(-1)


def calculate(board, ctx, model, engine=None):
    if engine is None:engine=json.loads(SCORES.read_text(encoding='utf8'))
    if (engine['season'],engine['through'],engine['cutoff'])!=(2027,2025,15):
        raise ValueError('Incompatible starter model')
    if model['season']!=2027 or model['through']!=2025 or model['cutoff']!=15:
        raise ValueError('Incompatible December fit')
    if not board.board_stage.eq('pre_fa').all() or board.through_week.nunique()!=1:
        raise ValueError('Expected one pre-free-agency board')
    x = board.merge(ctx,on=['name','pos'],how='left',validate='m:1',sort=False)
    candidates = x.provisional.eq(0)
    if x.loc[candidates,'pid'].isna().any(): raise ValueError('Veteran identity mismatch')
    x['pg'] = x.ppg
    x['earlyCareer']=x.exp.between(1,2).astype(float)
    x['depth'] = x.dc.fillna(5).clip(1,5)
    x['older'] = (x.age-x.pos.map({'QB':32,'RB':26,'WR':27,'TE':28})).clip(lower=0)
    x = x.join(adjust(x,model))
    result = x[['name','team','pos','pid','provisional','through_week','age','jm','school','games','pg',
                'played','lateN','core','d_share','seasonMiss','lateMissing','older','depth','wo','gap',
                'clean','tpr','fdRate','jmPrior','jmFade','earlyCareer','exp','current','box_tgt','box_car',
                'box_att','Baseline',*GROUPS,'Limit','change','reports_seen','team_at_cut','early_work',
                'late_work','top_peer','peer_played','recent_with_peer',
                *[key for key in ctx if key.startswith('gain_')],
                *[key for key in ctx if key.startswith('role_') or '_role_' in key]]].copy()
    for label,suffix in FORMATS.items():
        total = x['total'+suffix]
        value = (total+x.change).clip(lower=0)
        repl = {p:value[x.pos==p].nlargest(n+1).min() for p,n in SLOTS.items()}
        vor = value-x.pos.map(repl)
        keys = pd.DataFrame(dict(vor=vor,value=value,name=x.name))
        order = keys.sort_values(['vor','value','name'],ascending=[False,False,True],kind='stable').index
        result[label+'_points'] = value
        result[label+'_sim'] = total
        result[label+'_vor'] = vor
        result[label+'_rank'] = pd.Series(np.arange(1,len(x)+1),index=order)
        result[label+'_sim_rank'] = x['rank'+suffix].astype(int)
        result[label+'_blend_rank'] = x['blend'+suffix].astype(int)
        if not np.isfinite(vor).all():raise ValueError('Incomplete projected points')
    evaluate_players(x,result,engine)
    first=['half_score_rank','name','pos','team','half_score','half_tier','half_gap','half_position_rank',
           'half_pos_tier','half_pos_gap','half_points','half_p10','half_p90','half_rank','half_sim_rank']
    return result[first+[k for k in result if k not in first]].sort_values('half_score_rank')


def build(board, output=OUT):
    week = int(board.through_week.iloc[0])
    model = json.loads(FIT.read_text(encoding='utf8'))
    engine=json.loads(SCORES.read_text(encoding='utf8'))
    data = calculate(board,context(week),model,engine)
    from december_view import render
    html = render(data.drop(columns='pid'),week,engine)
    priority=data[data.half_rank.le(180)].copy()
    priority.insert(0,'draft_score_rank',np.arange(1,len(priority)+1))
    priority.insert(1,'draft_tier',tier_breaks(priority.half_score))
    priority.insert(2,'draft_gap',priority.half_score-priority.half_score.shift(-1))
    priority.loc[priority.half_rank.le(60),'half_risk']=np.nan
    priority['jm_grade']=priority.jm.fillna(priority.jmPrior)
    priority=priority[['draft_score_rank','draft_tier','draft_gap','name','pos','team','half_score',
                       'half_tags','half_path','half_points','half_p10','half_p90','half_risk','half_upside',
                       'half_rank','half_sim_rank','half_blend_rank','half_prior_rank','current','workload',
                       'workload_delta','jm_grade','exp','played','lateN','through_week','early_work','late_work',
                       'half_gain_rank','gain_limit','gain_closing','gain_snap','gain_snap_late','gain_vacancy',
                       'gain_active_games','gain_active_work','gain_route','top_peer','peer_played','recent_with_peer',
                       'role_evidence','role_lead','role_pre_work','role_out_work','role_after_work',
                       'role_pre_ppg','role_out_ppg','role_after_ppg','role_after_games','role_hits']]
    young=priority.dropna(subset=['half_gain_rank']).sort_values('half_gain_rank')
    for ext,body in [('csv',data.to_csv(index=False,float_format='%.5f')),('html',html),
                     ('young.csv',young.to_csv(index=False,float_format='%.5f')),
                     ('top180.csv',priority.to_csv(index=False,float_format='%.5f'))]:
        dest = output/f'2027_december.{ext}'
        temp = dest.with_suffix('.'+ext+'.tmp')
        temp.write_text(body,encoding='utf8',newline='')
        temp.replace(dest)
    return data


if __name__=='__main__':
    rows = build(pd.read_csv(OUT/'2027_inhouse_early.csv'))
    print(len(rows),'players,',int(rows.change.ne(0).sum()),'season adjustments')
