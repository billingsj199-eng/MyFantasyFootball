"""Freeze own WR forecasts before play. This module has no dependency on the standard forecasting engine."""
from pathlib import Path
import csv,json,datetime as dt,math,os,tempfile,re
LAB=Path(__file__).resolve().parent
DATA=LAB/'data'
CSV=LAB/'preseason2027/research/2026-12-21/wr-standalone/forward.csv'
OUT=DATA/'sim_wr_solo.js'
PREFIX='window.SIM_WR_SOLO = '
UTC=dt.timezone.utc
def stamp(s):return dt.datetime.fromisoformat(s.replace('Z','+00:00')).astimezone(UTC)
def normal(n):
    n=' '.join(re.sub(r'\b(jr|sr|ii|iii|iv|v)\b','',n.lower().replace('.','').replace("'",'').replace('-',' ')).split())
    return 'kyle williams' if n=='kyle t williams' else n
def key(a):return int(a['week']),a['team'],normal(a['name'])
def decode(r):
    text={'name','team','opp','q_group','last_history'}
    out={}
    for k,v in r.items():
        if not v:out[k]=None
        elif k in text:out[k]=v
        elif k in ['alert','own_return']:out[k]=v=='True'
        elif k in ['week','season','history_n']:out[k]=int(v)
        else:out[k]=float(v)
    for k in ['p15','p_break','p_miss','risk','p_bust','p_hold']:
        assert 0<=out[k]<=1
    assert out['p_break']<=out['p15'] and out['risk']>=out['p_miss']
    return out
def register(rows,inputs,kicks,now):
    lookup={key(a):a for a in rows}
    if len(lookup)!=len(rows):raise ValueError('Repeated receiver in register')
    for raw in inputs:
        ident=key(raw)
        if ident in lookup or int(raw['season'])!=2026:continue
        ko=kicks.get(str(ident[0]),{}).get(ident[1])
        if not ko or now>=stamp(ko):continue
        row=decode(raw)
        if row.get('last_history') and stamp(row['last_history'])>=stamp(ko):raise ValueError('Late inputs')
        row.update(kick=ko,registered=now.isoformat())
        rows.append(row);lookup[ident]=row
def json_wrapper(path,tag):
    raw=path.read_text(encoding='utf-8-sig').split('window.'+tag+' = ',1)[1]
    return json.loads(raw.strip().rstrip(';'))
def grade(rows,now,roster=None):
    actual_path=DATA/'sim_actuals_2026.js'
    roster_path=DATA/'sleeper_players.js'
    if not all(p.exists() for p in [actual_path,roster_path]):return
    actual=json_wrapper(actual_path,'SIM_ACTUALS_2026')
    if actual.get('season')!=2026:return
    active=json_wrapper(roster_path,'SIM_SLEEPER')['players']
    ids={}
    for p in active:
        if p.get('sid') and p.get('s')=='WR':ids.setdefault(normal(p['n']),set()).add(str(p['sid']))
    extra={}
    for sid,p in (roster or {}).items():
        if not isinstance(p,dict) or p.get('position')!='WR':continue
        name=normal(p.get('full_name') or ((p.get('first_name') or '')+' '+(p.get('last_name') or '')))
        extra.setdefault((p.get('team'),name),set()).add(str(sid))
    cache={}
    for a in rows:
        w,t,n=key(a);wk=str(w);kick=stamp(a['kick'])
        if not (kick+dt.timedelta(hours=5)<=stamp(actual['updated'])<=now and t in actual['done'].get(wk,[])):continue
        pool=ids.get(n,set())
        choices=pool if len(pool)==1 else extra.get((t,n),set())
        if len(choices)!=1:continue
        sid=next(iter(choices))
        box=actual['weeks'].get(wk,{})
        if not box:continue
        if sid in box:pts,rec=box[sid][:2]
        elif sid in pool:pts,rec=0,0
        else:
            raw=DATA/'actuals_cache'/f'sleeper_stats_2026_{w}.json'
            if not raw.exists():continue
            if wk not in cache:cache[wk]=json.loads(raw.read_text(encoding='utf-8'))
            line=cache[wk].get(sid) or {}
            if line.get('pts_std') is None:continue
            pts,rec=line['pts_std'],line.get('rec') or 0
        a.update(actual=round(pts+.5*rec,3),gradedAt=actual['updated'])
def build(roster=None):
    now=dt.datetime.now(UTC)
    rows=json_wrapper(OUT,'SIM_WR_SOLO')['rows'] if OUT.exists() else []
    kicks=json.loads((DATA/'kickoffs_2026.json').read_text(encoding='utf-8-sig'))
    for source in [CSV,*sorted((LAB/'wr_own_forward').glob('2026-*.csv'))]:
        if not source.exists():continue
        with source.open(encoding='utf-8-sig',newline='') as f:register(rows,csv.DictReader(f),kicks,now)
    if not rows:return
    grade(rows,now,roster)
    payload=PREFIX+json.dumps(dict(season=2026,trials=6000,rows=rows),allow_nan=False,separators=(',',':'))+';\n'
    if not OUT.exists() or payload!=OUT.read_text(encoding='utf-8'):
        with tempfile.NamedTemporaryFile(mode='w',encoding='utf-8',delete=False,dir=DATA,suffix='.tmp') as f:f.write(payload)
        os.replace(f.name,OUT)
    print('Own WR simulation',len(rows),'frozen,',sum('actual' in a for a in rows),'graded')
if __name__=='__main__':build()
