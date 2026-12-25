"""Weekly base table + helpers. Site scoring (half): py .04, ptd 4, int -1, ry/rcy .1, td 6, rec .5, fl -2, 2pt 2."""
from paths import *
import pandas as pd, numpy as np, re, unicodedata, json, subprocess, os
NV=(WORK+'raw/nv/'); OUT=(WORK+'out/'); REPO=(REPO+'')
SL=(SL+'')
TM={'OAK':'LV','SD':'LAC','STL':'LA','LAR':'LA','JAC':'JAX','WSH':'WAS','ARZ':'ARI','BLT':'BAL','CLV':'CLE','HST':'HOU','SL':'LA','GNB':'GB','KAN':'KC','LVR':'LV','NWE':'NE','NOR':'NO','SFO':'SF','TAM':'TB','RAM':'LA','RAI':'LV','SDG':'LAC'}
def tm(s): return s.replace(TM) if hasattr(s,'replace') and not isinstance(s,str) else TM.get(s,s)
def norm(n):
    n=unicodedata.normalize('NFKD',str(n)).encode('ascii','ignore').decode().lower()
    n=re.sub(r"[.'’\-]",'',n); n=re.sub(r'\b(jr|sr|ii|iii|iv|v)\b','',n); return re.sub(r'\s+',' ',n).strip()
def weekly():
    fs=[]
    for y in range(1999,2027):
        d=pd.read_parquet(f'{NV}spw_{y}.parquet')
        d=d[d.season_type=='REG']
        fs.append(d)
    w=pd.concat(fs,ignore_index=True)
    w=w.rename(columns=dict(player_id='pid',player_display_name='name',opponent_team='opp'))
    keep=['season','week','pid','name','position','team','opp','game_id','completions','attempts','passing_yards','passing_tds','passing_interceptions','sacks_suffered','passing_air_yards','passing_epa','passing_cpoe','passing_first_downs','passing_2pt_conversions','carries','rushing_yards','rushing_tds','rushing_fumbles_lost','rushing_first_downs','rushing_epa','rushing_2pt_conversions','rushing_10','rushing_20','receptions','targets','receiving_yards','receiving_tds','receiving_fumbles_lost','receiving_air_yards','receiving_yards_after_catch','receiving_first_downs','receiving_epa','receiving_2pt_conversions','receiving_20','sack_fumbles_lost','target_share','air_yards_share']
    w=w[keep].copy(); w['team']=tm(w.team); w['opp']=tm(w.opp)
    num=[c for c in keep if c not in ('season','week','pid','name','position','team','opp','game_id','passing_cpoe')]
    w[num]=w[num].fillna(0)
    fl=w.rushing_fumbles_lost+w.receiving_fumbles_lost+w.sack_fumbles_lost
    tp=w.passing_2pt_conversions+w.rushing_2pt_conversions+w.receiving_2pt_conversions
    w['std']=.04*w.passing_yards+4*w.passing_tds-w.passing_interceptions+.1*(w.rushing_yards+w.receiving_yards)+6*(w.rushing_tds+w.receiving_tds)-2*fl+2*tp
    w['half']=w['std']+.5*w.receptions; w['ppr']=w['std']+w.receptions
    pl=pd.read_parquet(NV+'players.parquet')
    ov=pd.read_csv(SL+'preseason2027/data/position_overrides.csv')
    pos=pl.set_index('gsis_id').position.to_dict()
    w['pos']=w.pid.map(pos).fillna(w.position)
    w['pos']=w.pos.replace({'FB':'RB','HB':'RB'})
    # players listed at a defensive or other spot but used on offense keep their weekly tag
    bad=~w.pos.isin(['QB','RB','WR','TE'])&w.position.replace({'FB':'RB','HB':'RB'}).isin(['QB','RB','WR','TE'])
    w.loc[bad,'pos']=w.position.replace({'FB':'RB','HB':'RB'})
    w=w[w.pos.isin(['QB','RB','WR','TE'])]
    w['active']=1
    return w,pl,ov
if __name__=='__main__':
    w,pl,ov=weekly(); print(ov.head(), ov.shape)
    w.to_parquet(OUT+'W.parquet'); print(w.shape)
    print(w[(w.season==2026)].groupby('name').half.sum().sort_values(ascending=False).head(12))
    print(w[(w.season==2025)&(w.week<18)].groupby(['pos','name']).half.sum().groupby('pos').nlargest(3))
