"""Local WR shadow register. No mutations of engine inputs, site projections, or game locks."""
import csv,datetime as dt,json,os,re,tempfile
from pathlib import Path
from wr_weekly_score import lineup,FIELDS
ROOT=Path(__file__).resolve().parent
DATA=ROOT/'data'
REPO=ROOT.parent/'MyFantasyFootball Files'/'data'
REGISTER=DATA/'sim_wr_comparison.js'
PREFIX='window.SIM_WR_COMPARISON = '
YEAR=2026
UTC=dt.timezone.utc
def stamp(t):return dt.datetime.fromisoformat(t.replace('Z','+00:00')).astimezone(UTC)
def key(n):
    v=' '.join(re.sub(r'\b(jr|sr|ii|iii|iv|v)\b','',n.lower().replace('.','').replace("'",'').replace('-',' ')).split())
    # Same NE WR, Sleeper 12547. Keep other middle initials intact.
    return 'kyle williams' if v=='kyle t williams' else v
def load(path):
    return json.loads(path.read_text(encoding='utf-8-sig'))
def wrapped(path,var):
    return json.loads(path.read_text(encoding='utf-8').split('window.'+var+' = ',1)[1].strip().rstrip(';'))
def unique(items,identify):
    a={}
    for v in items:
        k=identify(v)
        a[k]=v if k not in a else None
    return a
def safe_time(v,now,kick):
    try:return stamp(v)<=now<kick
    except (ValueError,TypeError,AttributeError):return False
def valid_ref(ref,w,now,kick):
    return ref.get('season')==YEAR and ref.get('week')==w and safe_time(ref.get('updated'),now,kick)
def update_row(a,now,ref,market,lock,actual,ids,known,cutoff):
    """An existing lock is final. A first pregame pair is retained even if a newer preview arrives."""
    w=a['week'];tm=a['team'];name=key(a['name']);wk=str(w)
    kick=stamp(cutoff)
    if a.get('lockedAt') is None and now<kick:
        a['kick']=cutoff
        if valid_ref(ref,w,now,kick):
            h=(ref['index'].get(name) or {})
            if h.get('h',0) and h['h']>0 and h.get('st'):
                standard=None
                use_lock=lock and lock.get('pos')=='WR' and safe_time(lock.get('lockedAt'),now,kick)
                if use_lock:
                    standard=lock.get('propMean')
                    if standard is None:standard=lock.get('jsMean')
                    at=lock['lockedAt']
                elif market.get('season')==YEAR and safe_time(market.get('updated'),now,kick):
                    # The site exporter rounds the effective standard mean to one decimal.
                    raw=market.get('index',{}).get((w,tm,name))
                    if raw is not None:standard=raw
                    at=market['updated']
                if standard is not None and standard>0:
                    pair=dict(standard=standard,external=h['h'],blend=round(.75*standard+.25*h['h'],6),
                         captured=now.isoformat(),standardAt=at,externalAt=ref['updated'])
                    a.setdefault('firstPair',pair.copy())
                    if use_lock or any(a.get(k)!=pair[k] for k in pair if k!='captured'):
                        a.update(pair)
                    if use_lock:
                        a['lockedAt']=at
                        if lock.get('sid'):a['sid']=str(lock['sid'])
    if not a.get('sid') and ids.get(name):a['sid']=ids[name]['sid']
    # Grade only after the team is banked, from a postgame refresh. A missing line for a known player is a zero.
    if now>=kick and tm in actual.get('done',{}).get(wk,[]) and kick+dt.timedelta(hours=5)<=stamp(actual['updated'])<=now:
        box=actual.get('weeks',{}).get(wk,{})
        sid=str(a.get('sid',''))
        if sid in box or (sid in known and len(box)>0):
            line=box.get(sid,[0,0])
            a.update(points=round(line[0]+.5*line[1],3),noLine=sid not in box,gradedAt=actual['updated'])
def full_ids(roster):
    # The live player pool can omit deep reserves. Require a unique receiver on the same team.
    pairs=[]
    for sid,v in (roster or {}).items():
        if not isinstance(v,dict) or v.get('position')!='WR' or not v.get('team'):continue
        n=v.get('full_name') or ((v.get('first_name') or '')+' '+(v.get('last_name') or ''))
        tm={'LA':'LAR','WSH':'WAS','JAC':'JAX','ARZ':'ARI'}.get(v['team'],v['team'])
        if n.strip():pairs.append((tm,key(n),str(sid)))
    return unique(pairs,lambda p:p[:2])
def include_reserves(actual,w,rows,known):
    # The weekly bank only includes our player pool. Use its original cached feed for other IDs.
    wk=str(w)
    path=DATA/f'actuals_cache/sleeper_stats_{YEAR}_{w}.json'
    if not actual.get('done',{}).get(wk) or not path.exists():return
    box=actual.get('weeks',{}).get(wk,{})
    if not box:return
    extra={str(a['sid']) for a in rows if a['week']==w and a.get('sid') and str(a['sid']) not in known}
    if not extra:return
    raw=load(path)
    for sid in extra:
        line=raw.get(sid)
        if isinstance(line,dict) and line.get('pts_std') is not None:
            box[sid]=[float(line['pts_std']),float(line.get('rec') or 0)]
        elif isinstance(line,dict) and line.get('gms_active')==1:
            box[sid]=[0,0]
def build(roster=None):
    now=dt.datetime.now(UTC)
    if now.year not in (YEAR,YEAR+1):return
    research=ROOT/'preseason2027/research/2026-12-21'
    seeds=[research/'wr-review/next.csv',*sorted((ROOT/'wr_forward').glob('2026-*.csv'))]
    rows=wrapped(REGISTER,'SIM_WR_COMPARISON')['rows'] if REGISTER.exists() else []
    index={(a['week'],a['team'],key(a['name'])):a for a in rows}
    kicks=load(DATA/'kickoffs_2026.json')
    for seed in seeds:
        if not seed.exists():continue
        with seed.open(encoding='utf-8-sig',newline='') as f:
            forecasts=list(csv.DictReader(f))
        for r in forecasts:
            w=int(r['week']);tm=r['team'];n=key(r['name'])
            ko=kicks.get(str(w),{}).get(tm)
            if not ko or now>=stamp(ko) or (w,tm,n) in index:continue
            a=dict(week=w,team=tm,name=r['name'],kick=ko,created=now.isoformat(),corrected=float(r['guarded']),
                 adaptive=float(r['adaptive']),adp=float(r['adp']) if r['adp'] else None,questionable=r['questionable']=='True',
                 alert=r['alert']=='True',prior=int(float(r['prior_n'])),source='2026-12-21' if seed==seeds[0] else seed.stem)
            rows.append(a);index[w,tm,n]=a
    # Separate exploratory lineup scores. Never backfill a risk score after kickoff.
    risk=research/'wr-duel/registered_risk.csv'
    if risk.exists():
        with risk.open(encoding='utf-8-sig',newline='') as f:
            for r in csv.DictReader(f):
                a=index.get((int(r['week']),r['team'],key(r['name'])))
                if not a or 'riskAt' in a or a.get('lockedAt') or now>=stamp(a['kick']):continue
                if abs(a['corrected']-float(r['corrected']))>1e-6:continue
                a.update(riskAt=now.isoformat(),lateMedian=float(r['median']),risk=float(r['joint']))
    opportunity=research/'wr-duel/next.csv'
    if opportunity.exists():
        with opportunity.open(encoding='utf-8-sig',newline='') as f:
            for r in csv.DictReader(f):
                a=index.get((int(r['week']),r['team'],key(r['name'])))
                if not a or 'opportunityAt' in a or a.get('lockedAt') or now>=stamp(a['kick']):continue
                if a['adp'] is not None and a['adp']<=100:continue
                if abs(a['corrected']-float(r['corrected']))>1e-6:continue
                a.update(opportunityAt=now.isoformat(),opportunity=float(r['late']))
    # The weekly score has its own timestamp. It never changes an existing forecast or locked pair.
    for source in [research/'wr-adaptive/weekly_inputs.csv',*seeds[1:]]:
        if not source.exists():continue
        with source.open(encoding='utf-8-sig',newline='') as f:
            for r in csv.DictReader(f):
                a=index.get((int(r['week']),r['team'],key(r['name'])))
                if not a or a.get('weeklyAt') or a.get('lockedAt') or now>=stamp(a['kick']):continue
                r.setdefault('corrected',r.get('guarded'))
                if any(r.get(k) in ('',None) for k in FIELDS):continue
                if abs(a['corrected']-float(r['corrected']))>1e-6:continue
                a.update(weeklyAt=now.isoformat(),**lineup(r))
    ref=load(REPO/'weekly_projections.json') if (REPO/'weekly_projections.json').exists() else {}
    ref['index']={k:x[1] if x else None for k,x in unique(ref.get('players',{}).items(),lambda p:key(p[0])).items()}
    market=load(REPO/'sim_proj_2026.json') if (REPO/'sim_proj_2026.json').exists() else {}
    market['index']={}
    for wk,v in market.get('weeks',{}).items():
        for nm,p in v.items():
            k=(int(wk),market.get('teamOf',{}).get(nm),key(nm))
            if p:market['index'][k]=p[0] if k not in market['index'] else None
    players=wrapped(DATA/'sleeper_players.js','SIM_SLEEPER')['players']
    ids=unique([r for r in players if r.get('s')=='WR' and r.get('sid')],lambda r:key(r['n']))
    known={str(r['sid']) for r in players if r.get('sid')}
    extra=full_ids(roster)
    for a in rows:
        p=extra.get((a['team'],key(a['name'])))
        if not a.get('sid') and p:a['sid']=p[2]
    actual=wrapped(DATA/'sim_actuals_2026.js','SIM_ACTUALS_2026')
    if actual.get('season')!=YEAR:actual={}
    for w in sorted({r['week'] for r in rows}):
        path=DATA/f'snapshots/simlab_snapshot_w{w}.json'
        snap=load(path) if path.exists() else {}
        valid=snap.get('season')==YEAR and snap.get('week')==w and snap.get('preset')=='half'
        locks=unique(snap['players'],lambda r:(r['tm'],key(r['name']))) if valid else {}
        include_reserves(actual,w,rows,known)
        for a in rows:
            if a['week']!=w:continue
            scheduled=kicks.get(str(w),{}).get(a['team'],a['kick'])
            earlier=min([scheduled,a['kick']],key=stamp)
            update_row(a,now,ref,market,locks.get((a['team'],key(a['name']))),actual,ids,known,earlier)
    # Never overwrite a newly locked pair during simultaneous refreshes.
    if REGISTER.exists():
        for old in wrapped(REGISTER,'SIM_WR_COMPARISON')['rows']:
            k=(old['week'],old['team'],key(old['name']))
            if k not in index:rows.append(old)
            elif old.get('lockedAt') and not index[k].get('lockedAt'):index[k].update(old)
    with tempfile.NamedTemporaryFile(mode='w',delete=False,encoding='utf-8',dir=DATA,suffix='.tmp') as out:
        out.write(PREFIX+json.dumps(dict(season=YEAR,rows=rows),allow_nan=False,separators=(',',':'))+';\n')
    os.replace(out.name,REGISTER)
    print('WR comparison',len(rows),'registered,',sum('blend' in a for a in rows),'paired,',sum('lockedAt' in a for a in rows),'locked')
if __name__=='__main__':build()
