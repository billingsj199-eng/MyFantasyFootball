"""Build private comparison boards after free agency or from full simulated seasons.
Leave the live pre-FA board alone. Publish a later version only after inspecting its inputs.
"""
from pathlib import Path
import argparse,json,datetime,shutil
import numpy as np
import pandas as pd
import a15_rookies as ro

ROOT=Path(__file__).resolve().parent
STAGES=ROOT/'output'/'stages'
STATS=['QB','WR','RB','TE']
NAME='2027_inhouse_early.csv'

def validate_chart(teams):
    if len(teams)!=32 or len({ro.PM.tm(t) for t in teams})!=32:
        raise ValueError('Expected 32 distinct teams')
    if any(not isinstance(room.get(pos),list) or not room[pos] for room in teams.values() for pos in STATS):
        raise ValueError('A team is missing a position room')

def chart_roles(teams,idx,recent,last,mapper,posof):
    validate_chart(teams)
    depth,qbs=mapper(teams,idx,recent)
    if len(qbs)<28 or len(depth)<350:
        raise ValueError('Too few matched veterans to replace prior depth chart')
    # Team depth strings match the veteran training rows. Never send unsigned players
    # back to a former club by falling through the historical last-team fallback.
    depth={g:(t,(i+1)//2 if posof.get(g)=='WR' else i) for g,(t,i) in depth.items()}
    clubs={g:t for g,(t,r) in depth.items()}
    for g in last:clubs.setdefault(g,'TBD')
    return depth,qbs,clubs

def free_agency(chart,work):
    import output_rankings as out
    js=chart.read_text(encoding='utf-8-sig')
    if 'window.SIM_DEPTH_2027' not in js:raise ValueError('Missing 2027 depth chart')
    payload=json.JSONDecoder().raw_decode(js.split('window.SIM_DEPTH_2027',1)[1].split('=',1)[1].strip())[0]
    teams=payload['teams']
    if str(payload['updated'])[:7]<'2027-03' or not str(payload['updated']).startswith('2027-'):
        raise ValueError('Need a dated chart after 2027 free agency')
    validate_chart(teams)
    out.OUT=str(work);out.WORK=str(work/'_work')
    Path(out.WORK).mkdir(exist_ok=True)
    shutil.copy2(ROOT/'output/_work/depth_charts_2026_preseason.js',out.WORK)
    out.LAST_WK=18
    out.main(post_fa_chart=teams)
    ro.OUT=str(work)
    b=ro.insert(str(work/NAME),str(work/'2027_inhouse_early.md'))
    scores=json.loads(Path(ro.JM_FILE).read_text(encoding='utf8'))
    if scores.get('basis')!='prospect-page':raise ValueError('Need current JM export')
    for r in b[b.provisional==1].itertuples():
        j=scores['scores'][r.name]
        if j['jm']!=r.jm:raise ValueError('JM mismatch')
        b.at[r.Index,'pick']=str(j.get('projected_pick') or '')
        b.at[r.Index,'pick_source']=j.get('pick_source','')
        b.at[r.Index,'rookie_method']='curve'
    b['jm_at']=scores['exported_at']
    b['picks_at']=scores.get('pick_as_of','')
    b['through_week']=18
    return b

def from_draws(draws,picks):
    # Each simulation includes a zero row for any absent player. No survivor-only means.
    key=['name','pos']
    req=key+['team','season','sim','games','standard','rec','rookie']
    if not set(req).issubset(draws) or draws[req].isna().any().any():raise ValueError('Incomplete sim inputs')
    if not draws.season.eq(2027).all() or draws.team.nunique()!=32 or not draws.pos.isin(STATS).all():
        raise ValueError('Need a full 32-team 2027 simulation')
    if not draws.rookie.isin([0,1]).all() or not draws.games.between(0,17).all() or (draws.rec<0).any():
        raise ValueError('Bad season values')
    if not np.isfinite(draws[['standard','rec','games']]).all().all():raise ValueError('Invalid numeric input')
    if draws.duplicated(key+['sim']).any():raise ValueError('Duplicate player and simulation')
    g=draws.groupby(key,sort=False)
    if (g['sim'].size()!=draws.sim.nunique()).any() or draws.sim.nunique()<2 or (g[['team','rookie']].nunique()>1).any().any():
        raise ValueError('Every player must be present in every trial with consistent identity')
    b=g.agg(team=('team','first'),games=('games','mean'),provisional=('rookie','first'))
    b['rec_pg']=g.rec.mean().div(b.games.where(b.games>0)).fillna(0)
    for suffix,rate in [('',.5),('_ppr',1.),('_std',0.)]:
        pts=draws.standard+rate*draws.rec
        stats=pts.groupby([draws.name,draws.pos],sort=False)
        b['total'+suffix]=stats.mean()
        b['ppg'+suffix]=stats.mean().div(b.games.where(b.games>0)).fillna(0)
        b['tot_p10'+suffix]=stats.quantile(.1)
        b['tot_p90'+suffix]=stats.quantile(.9)
    b=b.reset_index()
    picks=picks[picks.season.eq(2027)&picks.position.isin(STATS)].copy()
    if picks.empty or not b.provisional.any():raise ValueError('Actual 2027 draft data required')
    picks['key']=picks.pfr_player_name.map(ro.PM.nrm)
    if picks.duplicated(['key','position']).any():raise ValueError('Ambiguous draft names')
    actual=picks.set_index(['key','position']).pick.to_dict()
    matched=set()
    for r in b[b.provisional==1].itertuples():
        player=(ro.PM.nrm(r.name),r.pos)
        if player in actual:
            matched.add(player)
            b.at[r.Index,'pick']=str(int(actual[player]))
            b.at[r.Index,'pick_source']='draft'
    if set(actual)-matched:raise ValueError('Resolve unmatched draft picks before using a full board')
    return ro.rank_all(b)

def archive(b,tag,work):
    b['board_stage']=tag
    b.to_csv(work/NAME,index=False)
    earlier=STAGES/('post_fa' if tag=='post_draft' else 'pre_fa')/NAME
    if earlier.exists():
        fields=['name','pos','team','rank_ppr','total_ppr']
        j=pd.read_csv(earlier)[fields].merge(b[fields],on=['name','pos'],how='outer',suffixes=('_before','_after'),validate='one_to_one')
        j['points_change']=j.total_ppr_after-j.total_ppr_before
        j['ranks_gained']=j.rank_ppr_before-j.rank_ppr_after
        j.to_csv(work/'changes.csv',index=False)
    for name in [NAME,'changes.csv']:
        if (work/name).exists():shutil.copy2(work/name,work.parent/name)

if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('stage',choices=['post_fa','post_draft'])
    p.add_argument('source',type=Path)
    args=p.parse_args()
    work=STAGES/args.stage/datetime.datetime.now().strftime('%Y-%m-%d_%H%M%S')
    work.mkdir(parents=True)
    if args.stage=='post_fa':
        board=free_agency(args.source,work)
    else:
        draws=pd.read_parquet(args.source)
        board=from_draws(draws,pd.read_parquet(Path(ro.PM.CACHE)/'draft_picks.parquet'))
    archive(board,args.stage,work)
    print(work/NAME)

