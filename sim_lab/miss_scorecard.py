"""Reconcile half-PPR misses to team volume, participation, usage, efficiency and TDs.

The lock saves projected yards/receptions/TDs, not snap counts or attempts.
Team and player opportunity splits below are explanatory estimates. Outcomes
never enter their pregame baselines. Totals reconcile even with missing snaps.
"""
import argparse
import csv
from collections import Counter
import json
from statistics import mean, median
from pathlib import Path
from usage_scorecard import actual_games, DATA, norm, pregame, read_snapshot

PARTS=('team_volume','playing_time','opportunities','efficiency','touchdowns','other')


def non_td(x):
    return .04*x.get('py',0) + .1*(x.get('ry',0)+x.get('rcy',0)) + .5*x.get('rec',0)


def td(x):
    return 4*x.get('ptd',0) + 6*(x.get('rtd',0)+x.get('rctd',0))


def split(forecast, c, actual, history, pace, participation):
    """Sequential bridge, all contributions are actual minus projected points."""
    def rate(stat,denom,default,shrink):
        return (sum(q.get(stat,0) for q in history)+default*shrink)/(sum(q.get(denom,0) for q in history)+shrink)
    ypc=rate('ry','ra',4.2,40)
    ypa=rate('py','pa',7.,100)
    catch=rate('rec','tgt',.65,35)
    yards=rate('rcy','tgt',7.3,35)
    # Hold the estimated historical rates constant while replacing projected
    # team volume, snap share and then attempts/carries/targets with actuals.
    prior=non_td(c)
    given_opps=.04*ypa*actual.get('pa',0)+.1*ypc*actual.get('ra',0)+(.5*catch+.1*yards)*actual.get('tgt',0)
    diff=dict(team_volume=prior*(pace-1),playing_time=prior*pace*(participation-1),
              opportunities=given_opps-prior*pace*participation,
              efficiency=non_td(actual)-given_opps,touchdowns=td(actual)-td(c),
              other=(actual.get('fpts',0)-non_td(actual)-td(actual))-(forecast-prior-td(c)))
    if abs(sum(diff.values())-(actual.get('fpts',0)-forecast))>1e-6:
        raise ValueError('component errors do not reconcile')
    return diff


def evaluate(through, folder=DATA/'snapshots'):
    games, snaps, teams = actual_games(2026)
    kicks=json.loads((DATA/'kickoffs_2026.json').read_text(encoding='utf8'))
    team_plays=Counter()
    for (w,n,t),line in games.items():
        team_plays[w,t]+=line.get('pa',0)+line.get('ra',0)
    rows,excluded=[],Counter()
    for w in range(1,through+1):
        d=read_snapshot(folder,w,kicks)
        if d is None:
            excluded['missing weeks']+=1
            continue
        if d.get('season')!=2026 or d.get('week')!=w or d.get('preset')!='half':
            excluded['incompatible weeks']+=1
            continue
        seen=set()
        for r in d['players']:
            pos=r['pos']
            if pos not in ('RB','WR','TE','QB'): continue
            if not pregame(r,w,kicks):
                excluded['late or unknown kickoff']+=1
                continue
            n,t=norm(r['name']),r['tm']
            if (n,t) in seen: continue
            seen.add((n,t))
            forecast=next((r.get(k) for k in ('forecast','propMean','jsMean','clayMean') if r.get(k) is not None),None)
            if forecast is None or forecast<2 or not r.get('comps'):
                excluded['under 2 or missing projection']+=1
                continue
            if (w,t) not in teams:
                excluded['team pending']+=1
                continue
            actual=games.get((w,n,t),{})
            snap=snaps.get((w,n),0)
            if snap<=0 and not any(actual.get(k) for k in ['pa','ra','tgt','rec','fpts']):
                excluded['DNP or missing stats']+=1
                continue
            prior_weeks=[v for v in range(1,w) if (v,n,t) in games]
            history=[games[v,n,t] for v in prior_weeks]
            prior_snap=[snaps[v,n] for v in prior_weeks if snaps.get((v,n),0)>0][-3:]
            prior_team=[team_plays[v,t] for v in range(1,w) if team_plays[v,t]>0][-5:]
            pace=team_plays[w,t]/mean(prior_team) if len(prior_team)>=3 and team_plays[w,t]>0 else 1.
            use_snap=snap>0 and len(prior_snap)>=2 and median(prior_snap)>=20
            participation=snap/median(prior_snap) if use_snap else 1.
            parts=split(forecast,r['comps'],actual,history,pace,participation)
            points=actual.get('fpts',0)
            rows.append(dict(week=w,team=t,name=r['name'],pos=pos,forecast=forecast,points=points,
                error=points-forecast,backup=r.get('backup',False),snap_split=bool(use_snap),team_split=bool(len(prior_team)>=3 and team_plays[w,t]>0),
                biggest=max(parts,key=lambda k:abs(parts[k])),**parts))
    return rows,excluded


def report(rows,label):
    print(f'--- {label} | mean absolute component size, half PPR | component sizes can offset')
    print('  pos    n     MAE   '+' '.join(f'{p:>13}' for p in PARTS))
    for pos in ['QB','RB','WR','TE','ALL']:
        pool=[r for r in rows if pos=='ALL' or r['pos']==pos]
        if not pool:continue
        print(f'  {pos:3} {len(pool):4d}   {mean(abs(r["error"]) for r in pool):5.2f}   '+
              ' '.join(f'{mean(abs(r[p]) for r in pool):13.2f}' for p in PARTS))
    print('  Snap split available for',sum(r['snap_split'] for r in rows),'rows, team split for',sum(r['team_split'] for r in rows))


if __name__=='__main__':
    args=argparse.ArgumentParser()
    args.add_argument('--week',type=int,required=True)
    args.add_argument('--csv',type=Path)
    a=args.parse_args()
    rows,skipped=evaluate(a.week)
    print('Team plays use attempts plus rushes. Snap shares and opportunity rates are estimates from prior games.')
    print('Unmeasured changes in pace and playing time stay in opportunities. Other includes scoring penalties and differences between components and the final forecast.')
    print('Excluded',dict(skipped))
    one=[r for r in rows if r['week']==a.week]
    report(one,f'Week {a.week}')
    for row in sorted(one,key=lambda r:-abs(r['error']))[:10]:
        print(f"  {row['name']:24s} {row['forecast']:5.1f} projected, {row['points']:5.1f} actual " +
              ' '.join(f'{k} {row[k]:+.1f}' for k in PARTS))
    report(rows,'All comparable pregame locks')
    if a.csv and rows:
        with a.csv.open('w',newline='',encoding='utf8') as f:
            writer=csv.DictWriter(f,fieldnames=list(rows[0]))
            writer.writeheader()
            writer.writerows(rows)
