from paths import *
import warnings; warnings.filterwarnings('ignore')
import pandas as pd, numpy as np
from base import *
d=pd.read_parquet((WORK+'raw/db_fpecr.parquet'),columns=['fp_page','page_type','player','id','pos','team','ecr','sd','best','worst','ecr_type','scrape_date'])
d['page']=d.fp_page.str.replace('/nfl/rankings/','').str.replace('.php','')
ids=pd.read_csv((WORK+'raw/db_playerids.csv'),low_memory=False); m=ids.dropna(subset=['fantasypros_id','gsis_id']); m['fantasypros_id']=m.fantasypros_id.astype(int).astype(str); fp=m.drop_duplicates('fantasypros_id').set_index('fantasypros_id').gsis_id
d['pid']=d.id.astype(str).map(fp)
pl=pd.read_parquet(NV+'players.parquet'); pl['key']=pl.display_name.map(norm); pl['p']=pl.position.replace({'FB':'RB','HB':'RB'})
nm=pl[pl.last_season>=2019].drop_duplicates(['key','p'],keep=False).set_index(['key','p']).gsis_id
mi=d.pid.isna()&d.pos.isin(['QB','RB','WR','TE']); d.loc[mi,'pid']=nm.reindex(pd.MultiIndex.from_arrays([d.player[mi].map(norm),d.pos[mi]])).to_numpy()
print('mapped',d[d.pos.isin(['QB','RB','WR','TE'])].pid.notna().mean())
d['date']=pd.to_datetime(d.scrape_date)
d[d.pos.isin(['QB','RB','WR','TE'])&d.pid.notna()][['page','ecr_type','pid','player','pos','ecr','sd','best','worst','date']].to_parquet(OUT+'ecr_all.parquet')
o=[]
for T,c in {2020:'2020-09-09',2021:'2021-09-08',2022:'2022-09-07',2023:'2023-09-06',2024:'2024-09-04',2025:'2025-09-03',2026:'2026-09-08'}.items():
    for pg in ('ppr-cheatsheets','best-ball-overall','dynasty-overall','rookies'):
        x=d[(d.page==pg)&(d.date<=c)&(d.date>=f'{T}-08-01')&d.pid.notna()]
        if x.empty: continue
        x=x[x.date==x.date.max()].drop_duplicates('pid'); o.append(x[['pid','pos','ecr','sd','best','worst']].assign(season=T,page=pg,asof=x.date.max()))
o=pd.concat(o); o.to_parquet(OUT+'ecr_pre.parquet'); print(o.groupby(['season','page']).agg(n=('pid','size'),d=('asof','first')).to_string())
