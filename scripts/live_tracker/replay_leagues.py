"""Replay private, submitted Sleeper lineups against time-aligned NFL plays.
No names, IDs, rosters or probabilities are written to the public site.
"""
import argparse
from collections import Counter, defaultdict
import json
from pathlib import Path
import subprocess

import numpy as np
import pandas as pd
from fit_drives import normalize, KEY
from fit_situations import build, prepare


def extra(st,fmt):
    # The base snapshot already has four per passing TD and -1 per pick.
    total=st['pass_td']*(fmt['pass_td']-4)+st['pass_int']*(fmt['pass_int']+1)
    for kind in ['pass','rush','rec']:
        for k in ('td_40p','td_50p','40p','cmp_40p','int_td','cmp','att','fd'):
            name=kind+'_'+k
            total+=st[name]*fmt.get(name,0)
    total+=st['fum']*fmt.get('fum',0)
    for kind,low,high in [('pass_yd',300,400),('rush_yd',100,200),('rec_yd',100,200),('rush_rec_yd',100,200)]:
        v=st[kind] if kind!='rush_rec_yd' else st['rush_yd']+st['rec_yd']
        if v>=low: total+=fmt.get(f'bonus_{kind}_{high if v>=high else low}',0)
    if st['pass_cmp']>=25: total+=fmt.get('bonus_pass_cmp_25',0)
    if st['rush_att']>=20: total+=fmt.get('bonus_rush_att_20',0)
    return total


def schedule(cache, year):
    cols=('game_id week season_type home_team away_team posteam qtr game_seconds_remaining '
          'time_of_day end_clock_time down passer_player_id pass_touchdown interception '
          'complete_pass passing_yards rushing_yards receiving_yards rush_touchdown '
          'fumbled_1_player_id receiver_player_id rusher_player_id first_down_pass '
          'pass_attempt rush_attempt return_touchdown two_point_attempt').split()
    plays=pd.read_csv(cache/f'play_by_play_{year}.csv.gz',usecols=cols,low_memory=False)
    plays=plays[(plays.season_type=='REG') & (plays.week<=14)].copy()
    for col in ['time_of_day','end_clock_time']:
        plays[col]=pd.to_datetime(plays[col],format='ISO8601',utc=True,errors='coerce')
    plays=plays[plays.time_of_day.notna()]
    info={}
    ticks={}
    tds={}
    for gid,game in plays.groupby('game_id',sort=False):
        end=max(game.time_of_day.max(),game.end_clock_time.max())+pd.Timedelta(seconds=90)
        for team in [game.home_team.iat[0],game.away_team.iat[0]]:
            info[game.week.iat[0],team]=(gid,end.timestamp())
        count=defaultdict(Counter)
        for p in game.fillna({k:0 for k in ['passing_yards','rushing_yards','receiving_yards']}).itertuples(index=False):
            if p.qtr==4 and 1<=p.down<=4 and p.game_seconds_remaining>0:
                key=gid,int(p.game_seconds_remaining)
                if key not in ticks:
                    ticks[key]=p.time_of_day.timestamp()
                    tds[key]={pid:st.copy() for pid,st in count.items()}
            if p.two_point_attempt==1: continue
            if isinstance(p.fumbled_1_player_id,str): count[p.fumbled_1_player_id]['fum']+=1
            for pid,kind,yd,td,go in [(p.passer_player_id,'pass',p.passing_yards,p.pass_touchdown,p.pass_attempt),
                                     (p.receiver_player_id,'rec',p.receiving_yards,p.pass_touchdown,p.complete_pass),
                                     (p.rusher_player_id,'rush',p.rushing_yards,p.rush_touchdown,p.rush_attempt)]:
                if not isinstance(pid,str) or go!=1: continue
                st=count[pid]
                st[kind+'_yd']+=yd
                if kind=='pass':
                    st['pass_int']+=int(p.interception==1)
                    st['pass_int_td']+=int(p.interception==1 and p.return_touchdown==1)
                    st['pass_cmp']+=int(p.complete_pass==1)
                    st['pass_cmp_40p']+=int(yd>=40)
                if kind=='rush': st['rush_att']+=1
                if kind=='rec': st['rec_fd']+=int(p.first_down_pass==1)
                st[kind+'_40p']+=int(yd>=40)
                if td==1:
                    st[kind+'_td']+=1
                    if yd>=40: st[kind+('_td_50p' if yd>=50 else '_td_40p')]+=1
    return info,ticks,tds


def scenario(left,right,fmt,week,states,info,player_id,teams):
    lineups=[]
    for side in [left,right]:
        roster=[]
        if abs(sum(p['pts'] for p in side['starters'])-side['points'])>.015: return
        for p in side['starters']:
            if p['id']=='0': continue
            pid=player_id(p)
            team=teams.get((week,pid),p.get('nfl'))
            team={'LAR':'LA','WSH':'WAS','JAC':'JAX'}.get(team,team)
            if (week,team) not in info: return
            game,end=info[week,team]
            roster.append((p,pid,game,end))
        lineups.append(roster)
    # Sample on actual pre-snap wall-clock times. For a simultaneous game
    # take the latest preceding observation, never the next play.
    times=sorted({t for side in lineups for p,pid,g,end in side for t,_,_ in states.get((g,pid),[])})
    saved=set()
    for at in times:
        rows=[]
        lead=0.
        clocks=[]
        for i,roster in enumerate(lineups):
            active=[]
            for p,pid,g,end in roster:
                if end<=at:
                    lead+=(1-2*i)*p['pts']
                    continue
                valid=[item for item in states.get((g,pid),[]) if 0<=at-item[0]<=150]
                if not valid: break
                _,x,tds=max(valid,key=lambda s:s[0])
                x=x.copy()
                x['pts']+=extra(tds,fmt)
                lead+=(1-2*i)*x['pts']
                active.append(x)
                clocks.append(x['secs'])
            else:
                rows.append(active)
        if len(rows)!=2 or not clocks: continue
        secs=max(clocks)
        bucket=(secs>240,int(secs//(120 if secs>240 else 30)))
        if bucket in saved: continue
        saved.add(bucket)
        yield dict(a=rows[0],b=rows[1],lead=round(lead,4),secs=secs,
                   result=1 if left['points']>right['points'] else 0 if left['points']<right['points'] else .5)


def main(args):
    players=pd.read_csv(args.cache/'players.csv',dtype={'espn_id':'str'},low_memory=False)
    espn={str(v).split('.')[0]:k for k,v in zip(players.gsis_id,players.espn_id) if pd.notna(v)}
    names=defaultdict(set)
    for p in players.itertuples(index=False):
        if p.last_season>=2024:
            names[normalize(p.display_name),p.position].add(p.gsis_id)

    def player_id(p):
        if p.get('gsis'): return p['gsis']
        if str(p.get('espn')) in espn: return espn[str(p['espn'])]
        ids=names[normalize(p['name']),p['pos']]
        return next(iter(ids)) if len(ids)==1 else None

    data=prepare(build(args))
    allcases=[]
    for year in [2025,2026]:
        info,ticks,tds=schedule(args.cache,year)
        snapshots=pd.read_parquet(args.work/f'{year}.parquet')
        teams={(p.week,p.pid):p.team for p in snapshots.drop_duplicates(['week','pid']).itertuples()}
        data_year=data[(data.year==year)&(data.secs<=900)&(data.week<=14)]
        ref=pd.read_parquet(args.work/f'drive-{year}.parquet')
        targets=pd.read_parquet(args.work/f'targets-{year}.parquet')
        selected=data_year.merge(ref[KEY+['field','pace','attempts']],on=KEY).merge(
            targets.drop_duplicates(KEY+['pid']),on=KEY+['pid'])
        states=defaultdict(list)
        cols='secs team pos expect pts margin ball down dist goal otos dtos targets carries passes snaps plays field pace attempts clutch'.split()
        for p in selected.itertuples(index=False):
            k=p.game,p.secs
            if k not in ticks: continue
            x={name:getattr(p,name) for name in cols}
            x['opp']=next(t for t in p.game.split('_')[2:] if t!=p.team)
            if not all(np.isfinite(v) for v in x.values() if not isinstance(v,str)): continue
            states[p.game,p.pid].append((ticks[k],x,tds[k].get(p.pid,Counter())))
        for folder in sorted(args.private.glob('*'+str(year))):
            fmt=json.loads((folder/'settings.json').read_text())
            assert fmt['rec']==1 and fmt['pass_td'] in [4,5,6]
            total=0
            for week in range(1,15):
                source=folder/f'week{week}.json'
                if not source.exists(): continue
                lineup=json.loads(source.read_text())
                for key in sorted(set(t['match'] for t in lineup)):
                    pair=[t for t in lineup if t['match']==key]
                    if len(pair)!=2: continue
                    total+=1
                    for case in scenario(*pair,fmt,week,states,info,player_id,teams):
                        allcases.append(dict(case,season=folder.name,match=f'{folder.name}-{week}-{key}'))
            print(folder.name,'submitted matchups',total)
    dest=args.private/'states.json'
    dest.write_text(json.dumps(allcases,allow_nan=False,separators=(',',':')))
    subprocess.run(['node',str(Path(__file__).with_name('replay_leagues.cjs')),str(dest)],check=True)


if __name__=='__main__':
    parser=argparse.ArgumentParser()
    for name in ['private','cache','work']: parser.add_argument('--'+name,type=Path,required=True)
    parser.set_defaults(check=2026)
    main(parser.parse_args())
