"""Live weekly forecast: new four-model average for an upcoming week, averaged 50/50 with the current sim."""
from paths import *
import json,sys,os,subprocess,warnings; warnings.filterwarnings('ignore')
import pandas as pd, numpy as np
from base import *
WK=int(sys.argv[1]); REPO=(REPO+'')
d=json.load(open(REPO+'data/sim_proj_2026.json')); S=d['weeks'][str(WK)]; tmof=d['teamOf']; pl=pd.read_parquet(NV+'players.parquet'); pl.loc[pl.display_name=='Travis Hunter','position']='WR'; pl=pl[(pl.last_season>=2025)&pl.position.isin(['QB','RB','WR','TE','FB','HB'])]; pl['key']=pl.display_name.map(norm); pl['pos']=pl.position.replace({'FB':'RB','HB':'RB'})
r=[(n,v[0],v[1],v[2],tmof.get(n)) for n,v in S.items() if v and v[0] is not None and v[0]>0.3]; A=pd.DataFrame(r,columns=['name','sim','sim_ppr','sim_std','team']); A['key']=A.name.map(norm).replace({'ken walker':'kenneth walker','kyle t williams':'kyle williams','cameron ward':'cam ward','chigoziem okonkwo':'chig okonkwo'}); A['tk']=A.team.map(tm)
pl['tk']=pl.latest_team.map(tm); m=A.merge(pl[['key','tk','gsis_id','pos']].drop_duplicates(['key','tk']),on=['key','tk'],how='left'); u=pl.drop_duplicates('key',keep=False).set_index('key'); k=m.gsis_id.isna(); m.loc[k,'gsis_id']=m.key[k].map(u.gsis_id); m.loc[k,'pos']=m.key[k].map(u.pos)
KD=['DST_'];print('unmatched',[n for n in m[m.gsis_id.isna()].name if not n.startswith('DST_')]); m=m.dropna(subset=['gsis_id','team']).rename(columns={'gsis_id':'pid'}).drop_duplicates('pid'); inj=d['inj']
def pplay(n):
    x=inj.get(n)
    if not x or not (x['f']<=WK<=max(x['t'],max([int(k) for k in (x.get('c') or {}).keys()]+[0]))): return 1.
    if WK==x['f'] or str(WK) not in (x.get('c') or {}): return float(x['m']) if x['f']<=WK<=x['t'] else 1.
    return float(x['c'][str(WK)])
m['play']=m.name.map(pplay)
for tag,z in (('A',m),('B',m[m.play>=.9])):
    qb=z[z.pos=='QB'].sort_values('sim',ascending=False).drop_duplicates('team').index; z=z[(z.pos!='QB')|z.index.isin(qb)]; f=OUT+f'active_w{WK}{tag}.csv'; z[['pid','name','pos','team','sim','sim_ppr','sim_std','play']].to_csv(f,index=False)
    env=dict(os.environ,LIVE_WEEK=str(WK),LIVE_ACTIVE=f,WK_OUT=OUT+f'wk_live{WK}{tag}.parquet'); r=subprocess.run([sys.executable,'-W','ignore','wk_panel.py'],env=env,capture_output=True,text=True); print(tag,len(z),r.stderr[-300:])
print('questionable or worse:',m[m.play<.9][['name','team','play']].to_string(index=False))
