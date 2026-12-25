from paths import *
import pandas as pd, numpy as np, json
from base import *
W=pd.read_parquet(OUT+'W.parquet')
pl=pd.read_parquet(NV+'players.parquet')
# name index by season from weekly rosters (2002+) and stats
rows=[]
for y in range(2002,2027):
    r=pd.read_parquet(f'{NV}rw_{y}.parquet',columns=['season','gsis_id','full_name','position','team'])
    rows.append(r.dropna(subset=['gsis_id']).drop_duplicates(['gsis_id','full_name']))
R=pd.concat(rows); R.columns=['season','pid','name','pos','team']
S=W[['season','pid','name','pos','team']].drop_duplicates(['season','pid'])
A=pd.concat([R,S]); A['pos']=A.pos.replace({'FB':'RB','HB':'RB'}); A['key']=A.name.map(norm)
A=A[A.pos.isin(['QB','RB','WR','TE'])]
prod=W.groupby(['season','pid']).half.sum()
alias={'hollywood brown':'marquise brown','chris wells':'beanie wells','steve johnson':'stevie johnson','robbie anderson':'robby anderson','robbie chosen':'robby anderson','chosen anderson':'robby anderson','gabe davis':'gabriel davis','josh palmer':'joshua palmer','tank dell':'nathaniel dell','ken walker':'kenneth walker','mitch trubisky':'mitchell trubisky','william fuller':'will fuller','ty hilton':'ty hilton','tim wright':'timothy wright','chig okonkwo':'chigoziem okonkwo','michael vick':'michael vick','mike vick':'michael vick','dj chark':'dj chark','deandre swift':'dandre swift',"laviska shenault":'laviska shenault','chad ochocinco':'chad johnson','bam knight':'zonovan knight','cam skattebo':'cameron skattebo','scotty miller':'scott miller','joshua cribbs':'josh cribbs','maurice drew':'maurice jonesdrew','bill croskeymerritt':'jacory croskeymerritt','cam skattebo':'cameron skattebo','ben watson':'benjamin watson'}
rev={}
for _a,_b in alias.items(): rev.setdefault(_b,[]).append(_a)
idx={}
for t in A.itertuples(): idx.setdefault((t.key,t.pos),{}).setdefault(t.pid,set()).add(t.season)
idx_any={}
for t in A.itertuples(): idx_any.setdefault(t.key,{}).setdefault(t.pid,set()).add(t.season)
rook=pl.set_index('gsis_id').rookie_season.to_dict()
def find(name,pos,season):
    k0=norm(name); ks=[k0]+([alias[k0]] if k0 in alias else [])+rev.get(k0,[])
    for table,key in [(t,(k,pos) if t is idx else k) for k in ks for t in (idx,idx_any)]:
        c=table.get(key)
        if not c: continue
        best=None
        for pid,ys in c.items():
            d=min(abs(y-season) for y in ys)
            if d>2: continue
            p=prod.get((season,pid),0)+.5*prod.get((season-1,pid),0)
            sc=(d>0, -p)
            if best is None or sc<best[0]: best=(sc,pid)
        if best: return best[1]
    return None
a=pd.read_csv(OUT+'adp_raw.csv')
j=json.load(open((REPO+'accuracy/data/preseason_2026.json')))['ranks']
D=json.load(open(OUT+'d_pos.json')) if os.path.exists(OUT+'d_pos.json') else {}
rows=[]
for n,r in j.items():
    v=[r[k] for k in ('sl','fp','ud','espn','cbs','yahoo') if r.get(k) is not None and r[k]<215]
    if r.get('adp') is None and not v: continue
    rows.append(dict(name=n,pos=None,season=2026,adp=np.median(v) if v else np.nan,ud=r.get('ud'),fp=r.get('fp'),n=len(v)))
b=pd.DataFrame(rows)
# position lookup
kp=A.sort_values('season').drop_duplicates('key',keep='last').set_index('key').pos.to_dict()
b['pos']=b.name.map(lambda n:kp.get(norm(n)) or kp.get(alias.get(norm(n),'')) or next((kp[x] for x in rev.get(norm(n),[]) if x in kp),None))
print('2026 no pos',b[b.pos.isna()].name.tolist()[:40])
b=b.dropna(subset=['pos'])
a=pd.concat([a,b],ignore_index=True)
a=a[a.pos.isin(['QB','RB','WR','TE'])]
a['pid']=[find(n,p,s) for n,p,s in zip(a.name,a.pos,a.season)]
print('unmatched',a.pid.isna().sum(), a[a.pid.isna()&(a.season>=2006)][['name','pos','season','adp','espn']].head(60).to_string())
a=a.dropna(subset=['pid']).sort_values(['season','adp']).drop_duplicates(['season','pid'])
a.to_parquet(OUT+'adp.parquet'); print(a.groupby('season').adp.apply(lambda s:s.notna().sum()).to_dict())
# check: ADP top 60 players with zero points that season
z=a.merge(W[W.week<=17].groupby(['season','pid']).half.sum().reset_index(),on=['season','pid'],how='left')
print(z[(z.adp<=60)&z.half.isna()][['season','name','pos','adp','pid']].to_string())
