"""Refresh private receiver indicators without changing scoring, player ranks or lock files."""
from pathlib import Path
import csv, gzip, math, json
from collections import Counter, defaultdict
ROOT=Path(__file__).resolve().parent
DATA=ROOT/'data'
CACHE=ROOT.parent/'pbp_cache'
SEED=ROOT/'_tmp/weekly_impact/review_role_seed.json'
def team(t):
    return {'LA':'LAR','JAC':'JAX','WSH':'WAS','ARZ':'ARI','BLT':'BAL','HST':'HOU','CLV':'CLE'}.get(t,t)
def predict(p,features):
    v=[max(-3,min(3,(x-m)/s)) for x,m,s in zip(features,p['mean'],p['scale'])]
    f=[math.exp(b+sum(w*x for w,x in zip(row,v))) for row,b in zip(p['coeff'],p['intercept'])]
    return f[2]/sum(f),f[0]/sum(f)
def read_games(year,required):
    # Only complete team-games, named pass attempts and official dropbacks enter a window.
    plays=defaultdict(Counter)
    with gzip.open(CACHE/f'play_by_play_{year}.csv.gz','rt',encoding='utf-8-sig',newline='') as fp:
        for r in csv.DictReader(fp):
            if r['season_type']!='REG' or not r['posteam'] or r['two_point_attempt'] in ('1','1.0'):continue
            key=(team(r['posteam']),int(float(r['week'])))
            if key not in required:continue
            z=plays[key]
            if r['qb_dropback'] in ('1','1.0'):z['db']+=1
            gid=r['receiver_player_id']
            if gid.startswith('00-') and r['pass_attempt'] in ('1','1.0') and r['sack'] not in ('1','1.0'):
                z['targets']+=1
                z[gid]+=1
    with (CACHE/'players.csv').open(encoding='utf-8-sig',newline='') as fp:
        ids={r['pff_id'].split('.')[0]:r['gsis_id'] for r in csv.DictReader(fp) if r['gsis_id'] and r['pff_id']}
    routes=defaultdict(dict)
    for w in sorted({w for t,w in required}):
        f=CACHE/'pff'/'weekly'/f'pff_receiving_{year}_w{w}.csv'
        if not f.exists():continue
        with f.open(encoding='utf-8-sig',newline='') as fp:
            for r in csv.DictReader(fp):
                tm=team(r.get('team') or r['team_name'])
                gid=ids.get(r['player_id'].split('.')[0])
                if gid and r['position']=='WR' and (tm,w) in required:
                    routes[tm,w][gid]=(r['player'],float(r['routes'] or 0))
    return plays,routes
def future_rows(team_id,weeks,plays,routes,model):
    keys=[(team_id,w) for w in weeks[-8:]]
    # Missing feeds are not evidence of reduced participation.
    if len(keys)<4 or any(not plays[k]['targets'] or not plays[k]['db'] or len(routes[k])<2 for k in keys):return None
    out=[]
    for gid,(name,_) in routes[keys[-1]].items():
        if gid not in routes[keys[-2]] or sum(gid in routes[k] for k in keys[:-2])<2:continue
        def rate(games):
            return (sum(plays[k][gid] for k in games)/sum(plays[k]['targets'] for k in games),
                    min(1,sum(routes[k].get(gid,('',0))[1] for k in games)/sum(plays[k]['db'] for k in games)))
        base,br=rate(keys[:-2]);s,r=rate(keys[-2:]);last,lr=rate(keys[-1:])
        if base>.185 or s<.16 or s-base<.05 or r<.55:continue
        hold,fade=predict(model,[s,r,last,lr,int(last>=.14)+int(rate(keys[-2:-1])[0]>=.14)])
        out.append(dict(name=name,team=team_id,base=base,priorRoutes=br,recent=s,routes=r,hold=hold,fade=fade,
                        absent=[],back=None,model='usage',source='Through W'+str(weeks[-1])))
    return out
def build():
    if not SEED.exists():return
    source=json.loads(SEED.read_text(encoding='utf-8'))
    year=source['season']
    raw=(DATA/f'sim_actuals_{year}.js').read_text(encoding='utf-8')
    done=json.loads(raw.split(f'window.SIM_ACTUALS_{year} =',1)[1].strip().rstrip(';'))['done']
    sched=json.loads((DATA/f'kickoffs_{year}.json').read_text(encoding='utf-8'))
    weeks=source['weeks']
    pending=[];coverage=defaultdict(list)
    for tm,cut in source['through'].items():
        prior=[]
        for wk in range(1,19):
            if tm not in sched.get(str(wk),{}):continue
            if wk<=cut:coverage[str(wk)].append(tm)
            elif len(prior)>=4:pending.append((tm,wk,prior.copy()))
            if tm not in done.get(str(wk),[]):break
            prior.append(wk)
    if pending:
        games={(tm,w) for tm,_,previous in pending for w in previous[-8:]}
        plays,routes=read_games(year,games)
        for tm,w,previous in pending:
            rows=future_rows(tm,previous,plays,routes,source['pulse'])
            if rows is not None:
                weeks.setdefault(str(w),[]).extend(rows)
                coverage[str(w)].append(tm)
    payload={'season':year,'weeks':weeks,'coverage':dict(coverage)}
    path=DATA/'sim_wr_signals.js'
    tmp=path.with_suffix('.js.tmp')
    tmp.write_text('window.SIM_WR_SIGNALS = '+json.dumps(payload,allow_nan=False,separators=(',',':'))+';\n',encoding='utf-8')
    tmp.replace(path)
    print('WR signals',sum(map(len,weeks.values())),'alerts')
if __name__=='__main__':build()
