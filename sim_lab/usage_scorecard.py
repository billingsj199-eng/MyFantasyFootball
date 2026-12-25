"""Grade exact pairs recorded before kickoff, with and without RB/WR xFP.
The active formula is repriced for all teammates including market adjustments.
Old jsNoUse fields refer to a different model and cannot be converted.
"""
import argparse
from collections import Counter, defaultdict
from itertools import combinations
from datetime import datetime
import json
import math
from pathlib import Path
from statistics import mean
from score_week import HERE, REPO, norm

DATA = Path(HERE) / 'data'
POSITIONS = ('RB', 'WR', 'TE')
BACKUPS = Path(HERE).parent/'_archive'/'usage_pairs'


def read_table(name):
    raw = (Path(REPO)/'data'/name).read_text(encoding='utf-8-sig')
    return json.JSONDecoder().raw_decode(raw[raw.index('{'):])[0]


def actual_games(year):
    stats = read_table('weekly_stats_active.js')
    snaps = read_table('snap_counts.js')
    games, played, teams = {}, {}, set()
    for name, info in stats.items():
        for line in info.get('seasons', {}).get(str(year), []) or []:
            if line.get('tm') and isinstance(line.get('fpts'), (int, float)):
                games[line['wk'], norm(name), line['tm']] = line
                teams.add((line['wk'],line['tm']))
    for name, info in snaps.items():
        for week, pct in ((info.get(str(year)) or {}).get('w') or {}).items():
            if pct is not None:
                played[int(week),norm(name)] = float(pct)
    return games, played, teams


def pregame(row, week, kicks):
    def parse(s):
        return datetime.fromisoformat(s.replace('Z','+00:00'))
    try:
        return parse(row['lockedAt']) < parse(kicks[str(week)][row['tm']])
    except (KeyError, ValueError, TypeError, AttributeError):
        return False


def read_snapshot(folder, week, kicks):
    folder=Path(folder)
    primary=folder/f'simlab_snapshot_w{week}.json'
    directory=BACKUPS if folder.resolve()==(DATA/'snapshots').resolve() else folder/'usage_pairs'
    backup=directory/f'paired_w{week}.json'
    if not primary.exists() and not backup.exists(): return None
    snap=json.loads(primary.read_text(encoding='utf-8-sig')) if primary.exists() else dict(
        season=2026, week=week, preset='half', players=[])
    if not backup.exists() or snap.get('preset')!='half': return snap
    try:
        extra=json.loads(backup.read_text(encoding='utf8'))
    except (OSError,ValueError):
        print(f'W{week}: unreadable pregame backup, using original lock only')
        return snap
    if (extra.get('season'),extra.get('week'),extra.get('preset'))!=(2026,week,'half'): return snap
    # Keep one consistent vintage per team. Do not silently replace missing
    # players in a timely lock with earlier lineup decisions.
    timely={r['tm'] for r in snap['players'] if pregame(r,week,kicks)}
    for team,group in extra['teams'].items():
        if team in timely: continue
        valid=[r for r in group if r.get('tm')==team and pregame(r,week,kicks)]
        if valid:
            snap['players']=[r for r in snap['players'] if r.get('tm')!=team]+valid
    return snap


def collect(snap, kicks, actuals):
    wk = snap['week']
    games, played, teams = actuals
    rows, skipped, seen = [], Counter(), set()
    for r in snap.get('players',[]):
        qb = r.get('pos') == 'QB'
        if r.get('pos') not in POSITIONS and not qb:
            continue
        pair = r.get('usagePair')
        if qb and (not isinstance(pair,dict) or 'withoutForm' not in pair):
            continue
        if not isinstance(pair,dict) or pair.get('v') != 1:
            skipped['unpaired'] += 1
            continue
        if not pregame(r,wk,kicks):
            skipped['late/unknown kickoff'] += 1
            continue
        preset = snap.get('preset')
        if preset not in ('half','ppr','std'):
            skipped['unknown scoring'] += 1
            continue
        fields = ('final','withoutForm') if qb else ('model','modelOff','final','finalOff')
        if not all(type(pair.get(k)) in (int,float) and math.isfinite(pair[k]) for k in fields):
            skipped['invalid'] += 1
            continue
        n, team = norm(r['name']), r['tm']
        if (n,team) in seen:
            skipped['duplicate'] += 1
            continue
        seen.add((n,team))
        line = games.get((wk,n,team))
        if (wk,team) not in teams:
            skipped['awaiting results'] += 1
            continue
        if played.get((wk,n),0)<=0 and not any((line or {}).get(k) for k in ('fpts','ra','tgt','rec')):
            skipped['DNP or no participation data'] += 1
            continue
        actual = (line or {}).get('fpts',0) + {'half':0,'std':-.5,'ppr':.5}[preset]*((line or {}).get('rec') or 0)
        row = dict(pos=r['pos'],week=wk,actual=actual,preset=preset,backup=r.get('backup',False),**{k:pair[k] for k in fields})
        if qb:
            rows.append(row)
            continue
        for pos,key in [('RB','withoutWind'),('TE','withTEChances')]:
            if r['pos']==pos and type(pair.get(key)) in (int,float) and math.isfinite(pair[key]):
                row[key]=pair[key]
        if r['pos']=='TE' and type(pair.get('withoutTE')) in (float,int) and math.isfinite(pair['withoutTE']):
            row['withoutTE'] = pair['withoutTE']
        ref=pair.get('withoutReference')
        if type(ref) in (float,int) and math.isfinite(ref):
            row['withoutReference']=ref
            row.update(team=team,opp=r.get('opp'),kickoff=kicks[str(wk)][team])
        risk=r.get('rangeAudit')
        if preset=='half' and isinstance(risk,dict) and risk.get('v')==1:
            band=[r.get('p10'),r.get('p90'),risk.get('lo'),risk.get('hi'),risk.get('zero')]
            if all(type(v) in (int,float) and math.isfinite(v) for v in band) and 0<=band[4]<=1:
                row['band']=band
        rows.append(row)
    return rows,skipped


def report(label, rows, skipped):
    print(f'--- {label} | {len(rows)} graded ({sum(r["backup"] for r in rows)} pregame backups) | excluded {dict(skipped)}')
    if not rows:
        print('  No comparable pregame pairs. Legacy jsNoUse and Monte Carlo means are never substituted.')
        return
    for preset in sorted({r['preset'] for r in rows}):
        print(f'  Scoring {preset}')
        grade([r for r in rows if r['preset']==preset])


def decision_grades(rows):
    # Only active, undocked players with a real half-PPR range lock. Exclude private
    # fallback snapshots and comparisons across kickoff windows or within one game.
    slots=defaultdict(list)
    for r in rows:
        if 'band' in r and r.get('opp') and 'withoutReference' in r:
            slots[r['week'],r['kickoff']].append(r)
    def display(x):
        return math.floor(10*x+.5)/10
    def higher(x):
        return .5 if abs(x)<1.e-8 else float(x>0)
    for players in slots.values():
        for a,b in combinations(players,2):
            if b['team'] in (a['team'],a['opp']) or a['team']==b['opp']:continue
            x,y=display(a['final']),display(b['final'])
            old=display(a['withoutReference'])-display(b['withoutReference'])
            if min(x,y)<3 or not (.01<abs(old)<.99):continue
            outcome=higher(a['actual']-b['actual'])
            probability=.5+.5*math.erf((x-y)/math.sqrt(8.4*(x+y)))
            yield ((higher(x-y)-higher(old))*(a['actual']-b['actual']), (probability-outcome)**2)


def grade(rows):
    # Eligible pairs only. For the shadow comparison the challenger is the new
    # forecast. The live projection remains the baseline. Keep QB observations
    # out of the historical RB/WR/TE usage and FLEX reports.
    for label,baseline,candidate in [('QB form','withoutForm','final'),('RB wind','withoutWind','final'),
                                     ('TE chances (shadow)','final','withTEChances')]:
        sample=[r for r in rows if baseline in r and candidate in r]
        if not sample: continue
        def errors(field):
            diff=[r[field]-r['actual'] for r in sample]
            return mean(map(abs,diff)),mean(x*x for x in diff)
        old,old2=errors(baseline)
        new,new2=errors(candidate)
        print(f'  {label} n={len(sample)}   MAE {new:.4f} vs {old:.4f} ({new-old:+.4f})   MSE {new2:.4f} vs {old2:.4f} ({new2-old2:+.4f})')
    rows=[r for r in rows if r['pos'] in POSITIONS]
    decisions=list(decision_grades(rows))
    if decisions:
        print(f'  Half-PPR close calls among active players n={len(decisions)}. Mean points gained {mean(t[0] for t in decisions):+.4f}, Brier {mean(t[1] for t in decisions):.4f}')
    bands=[r for r in rows if 'band' in r]
    if bands:
        for label,i in [('adjusted',0),('original',2)]:
            def interval(r):
                lo,hi=r['band'][i:i+2]
                y=r['actual']
                return hi-lo+10*max(lo-y,y-hi,0)
            coverage=mean(r['band'][i]<=r['actual']<=r['band'][i+1] for r in bands)
            print(f'  Half-PPR {label} 80% range n={len(bands)} coverage {coverage:.1%} interval score {mean(map(interval,bands)):.4f}')
        print(f'  Zero while active: predicted {mean(r["band"][4] for r in bands):.1%}, scored zero or below {mean(r["actual"]<=0 for r in bands):.1%}')
    single={'TE workload':'withoutTE','Sleeper blend':'withoutReference'}
    for pos in ('ALL',*POSITIONS,*single):
        pool = [r for r in rows if pos=='ALL' or r['pos']==pos or (pos in single and single[pos] in r)]
        if not pool:
            continue
        for field in (('final',) if pos in single else ('model','final')):
            off = single.get(pos,field+'Off')
            moved = [r for r in pool if abs(r[field]-r[off])>=.05-1e-9]
            for sample, data in [('all',pool),('moved >=0.05',moved)]:
                if not data: continue
                def errors(key):
                    err = [r[key]-r['actual'] for r in data]
                    return mean(map(abs,err)), mean(x*x for x in err)
                mae,mse = errors(field)
                mae0,mse0 = errors(off)
                print(f'  {pos:3} {field:5} {sample:12} n={len(data):4}   MAE {mae:.4f} vs {mae0:.4f} ({mae-mae0:+.4f})   MSE {mse:.4f} vs {mse0:.4f} ({mse-mse0:+.4f})')


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--week',type=int)
    ap.add_argument('--snapdir',type=Path,default=DATA/'snapshots')
    args = ap.parse_args()
    kicks = json.loads((DATA/'kickoffs_2026.json').read_text(encoding='utf8'))
    actuals = actual_games(2026)
    print('=== Weekly usage and context | paired forecasts, negative delta helps ===')
    print('  Model before player lines, final after repricing. TE workload tests the separate TE correction.')
    rows, skipped = [], Counter()
    for wk in range(1,(args.week or 18)+1):
        snap=read_snapshot(args.snapdir,wk,kicks)
        if snap is None:
            if wk==args.week: print(f'W{wk}: missing lock')
            continue
        if snap.get('week')!=wk or snap.get('season')!=2026:
            print(f'W{wk}: mismatched snapshot')
            continue
        data, excluded = collect(snap,kicks,actuals)
        if args.week in (None,wk): report(f'W{wk}',data,excluded)
        rows.extend(data)
        skipped.update(excluded)
    report('Cumulative',rows,skipped)


if __name__=='__main__':
    main()
