"""Private 2027 supplementary draft view. The baseline ranks and projections are immutable."""
import json,os
from pathlib import Path
import numpy as np
import pandas as pd
import a15_rookies as rook
from rookie_curve import RookieCurve
import sf_view_a10 as sf

HERE=Path(__file__).resolve().parent
LIST=HERE/'output/2027_inhouse_early.csv'
HIST=HERE/'data/a17_vet_rows.parquet'

def profiles():
    """Use only observed prior seasons. No ADP, draft rank, assumed role or team moves."""
    w=pd.read_parquet(HERE/'output/_work/player_weeks.parquet')
    w=w[w.week<=np.where(w.season>=2021,18,17)].copy()
    w['pos']=w.position.replace({'FB':'RB'})
    w=w[w.pos.isin(rook.POS4)]
    cur=w[w.season==2026].drop_duplicates(['display_name','pos','pid'])
    lookup=cur.rename(columns={'display_name':'name'}).set_index(['name','pos']).pid
    if lookup.index.has_duplicates: raise ValueError('Ambiguous current player names')
    fields=['att','car','tgt','pyd','ptd','int_','ryd','cyd','rec']
    s=w.groupby(['season','pos','pid'])[fields].sum()
    s['games']=w.groupby(['season','pos','pid']).week.nunique()
    # Per-opportunity credit vs same-position season averages, separating pass, rush and target.
    # Omit high-variance rushing/receiving TDs. Passing value uses yards, TDs and interceptions.
    s['pass_value']=.04*s.pyd+4*s.ptd-2*s.int_
    s['rush_value']=.1*s.ryd
    s['target_value']=.1*s.cyd+.5*s.rec
    s['excess']=0.
    sums=s.groupby(['season','pos']).transform('sum')
    for volume,value in [('att','pass_value'),('car','rush_value'),('tgt','target_value')]:
        rate=(sums[value]/sums[volume].replace(0,np.nan)).fillna(0)
        s['excess']+=s[value]-s[volume]*rate
    s['volume']=s.att+s.car+s.tgt
    # Receiving opportunities and QB runs are valuable even without a known 2027 depth chart.
    s['earned']=s.tgt+np.where(s.index.get_level_values('pos')=='QB',s.car+s.att*.15,s.car*.4)
    s=s[['excess','volume','earned','games']].reset_index()
    parts=[]
    for lag,weight in enumerate([1,.65,.4],1):
        v=s.copy()
        v.season+=lag
        v[['excess','volume','earned','games']]*=weight
        parts.append(v)
    h=pd.concat(parts).groupby(['season','pos','pid']).sum().reset_index()
    h=h[h.season<=2027].copy()
    prior=h.pos.map(dict(QB=250,RB=100,WR=60,TE=45))
    h['eff']=h.excess/(h.volume+prior)
    h['work']=h.earned/(h.games+4)
    h['skill']=np.nan
    for (year,pos),g in h.groupby(['season','pos']):
        valid=g.volume.ge(10)
        ref=g[g.volume>=prior.loc[g.index[0]]*.5]
        if len(ref)<10:continue
        def pct(k):
            return np.interp(g[k],np.sort(ref[k]),(np.arange(len(ref))+.5)/len(ref)*100)
        grade=.65*pct('eff')+.35*pct('work')
        h.loc[g.index[valid],'skill']=np.round(grade[valid])
    return h.set_index(['season','pos','pid'])[['skill','games']].rename(columns={'games':'history'}),lookup

def vets(df,profiles):
    x=df.join(profiles,on=['season','pos','pid'])
    x['skill']=x.skill.astype(float)
    x['history']=x.history.fillna(0)
    return x

def score(rows,history):
    """Compare odds with peers at the same forecast level, limiting double counting of games."""
    result=[]
    for pos,g in rows.groupby('pos'):
        past=history[history.pos==pos]
        if len(past)<60: raise ValueError('Short comparables history')
        p=past.tot_nov.to_numpy()
        actual=past.act_total.to_numpy()
        miss=(actual<.70*p); hit=(actual>1.30*p)
        pg=past.g_use.to_numpy()*17
        skills=past.skill.fillna(50).to_numpy()
        exp=past.history.to_numpy()
        for r in g.itertuples():
            # Match forecast magnitude first. Games, prior sample and production refine the match.
            base=(np.log((p+25)/(r.tot_nov+25))/.18)**2
            ref=np.argsort(base,kind='stable')[:60]
            skill=50 if pd.isna(r.skill) else r.skill
            dist=base+((pg-r.g_use*17)/3)**2+((skills-skill)/25)**2+((exp-r.history)/14)**2
            near=np.argsort(dist,kind='stable')[:60]
            risk=miss[near].mean()
            up=hit[near].mean()
            # Tie-breaker only. One good game at most, with less discretion for long shots.
            ability=(skill-skills[ref].mean())/50 if pd.notna(r.skill) else 0
            tails=(up-hit[ref].mean())-(risk-miss[ref].mean())
            weight=min(12.,r.tot_nov*.075)
            delta=weight*np.clip(.7*ability+1.5*tails,-1,1)
            result.append((r.Index,risk,up,delta,ability,tails,weight))
    return pd.DataFrame(result,columns=['idx','risk','upside','tilt','ability','tails','cap']).set_index('idx')

def build(rows,week):
    data=json.loads(Path(rook.JM_FILE).read_text(encoding='utf8'))
    profiles_by_id,ids=profiles()
    hist=vets(pd.read_parquet(HIST),profiles_by_id)
    current=rows[rows.provisional==0].copy().join(ids,on=['name','pos'])
    current=current.assign(season=2027,tot_nov=current.total,g_use=current.games/17)
    current=vets(current,profiles_by_id)
    if current.pid.isna().mean()>.02: raise ValueError('Veteran ID coverage dropped')
    from draft_value import score_vets
    z=score_vets(current,profiles_by_id,week,score(current,hist))
    b=rows.copy()
    b['skill']=current.skill
    b=b.join(z)
    b['pick']=''
    b['pick_source']=''
    j,_=rook.load_jm()
    past=rook.outcomes(j[j.yr.between(2015,2025)])
    curves={pos:RookieCurve(g) for pos,g in past.groupby('pos')}
    b['rookie_method']=''
    for r in rows[rows.provisional==1].itertuples():
        item=data['scores'][r.name]
        if item['jm']!=r.jm or item['pos']!=r.pos: raise ValueError('Stale rookie projections')
        b.at[r.Index,'pick']=str(item.get('projected_pick') or '')
        b.at[r.Index,'pick_source']=item.get('pick_source','')
        pr=curves[r.pos].project(r.jm)
        if abs(pr['total']-r.total)>.051: raise ValueError('Rookie curve and file disagree')
        b.at[r.Index,'rookie_method']='curve'
        b.at[r.Index,'risk']=pr['risk']
        b.at[r.Index,'upside']=pr['upside']
        b.at[r.Index,'tilt']=0
    for _,group in b[b.provisional==1].groupby('pos'):
        for col in ['total','total_ppr','total_std']:
            if not group.sort_values('jm')[col].is_monotonic_increasing:
                raise ValueError('Inverted JM projection in '+col)
    b[['risk','upside']]=(b[['risk','upside']]*100).round().astype(int)
    b['tilt']=b.tilt.round(2)
    b['through_week']=week
    b['board_stage']='pre_fa'
    b['jm_at']=data['exported_at']
    b['picks_at']=data.get('pick_as_of','')
    for suffix in ('','_ppr','_std','_sf'):
        raw={'_sf':'sf12_rank'}.get(suffix,'rank'+suffix)
        if suffix in ('','_sf'):
            vor=b['vor_sf12' if suffix else 'vor']
        else:
            t=b['total'+suffix]
            replacement={pos:t[b.pos==pos].nlargest(i+1).min() for pos,i in sf.REPL_1QB.items()}
            vor=t-b.pos.map(replacement)
        if not np.isfinite(vor+b.tilt).all(): raise ValueError('Incomplete ranking')
        b['base_vor'+suffix]=vor.round(4)
        b['score'+suffix]=(vor+b.tilt).round(4)
        order=b.sort_values(['score'+suffix,raw],ascending=[False,True]).index
        b['blend'+suffix]=pd.Series(np.arange(1,len(b)+1),index=order)
    if b[['risk','upside']].isna().any().any() or (b.risk+b.upside>100).any():raise ValueError('Invalid tail probabilities')
    if not b[rows.columns].equals(rows):raise ValueError('Changed simulation baseline')
    return b

if __name__=='__main__':
    r=pd.read_csv(LIST)
    if json.loads(Path(rook.JM_FILE).read_text(encoding='utf8')).get('basis')!='prospect-page':
        raise ValueError('Refresh the live Prospect page inputs first')
    b=build(r,int(os.environ['PRE27_LAST_WK']))
    if not b[r.columns].equals(r): raise ValueError('Baseline changed')
    tmp=LIST.with_suffix('.tmp')
    b.to_csv(tmp,index=False)
    if tmp.stat().st_size>=900000: raise ValueError('Board exceeds private upload limit')
    os.replace(tmp,LIST)
    print(len(b),'rows, week',b.through_week.iloc[0],'JM',b.jm_at.iloc[0],'picks',b.picks_at.iloc[0])
