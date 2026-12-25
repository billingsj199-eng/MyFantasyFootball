"""Write the new weekly model in the form the Sim Lab engine reads: points if active, half / full / standard."""
from paths import *
import pandas as pd, json, re, sys, datetime
OUT=(WORK+'out/'); D={'season':2026,'updated':datetime.datetime.now(datetime.timezone.utc).isoformat(timespec='seconds').replace('+00:00','Z'),'model':'multi-season weekly model v1 (2013-2026)','weeks':{}}
AL={'ken walker':'kenneth walker','cameron ward':'cam ward','chigoziem okonkwo':'chig okonkwo','kyle t williams':'kyle williams'}
def n(s):
    s=str(s).lower().replace('.','').replace("'",'').replace('-',' '); s=re.sub(r'\b(jr|sr|ii|iii|iv|v)\b','',s); s=re.sub(r'\s+',' ',s).strip(); return AL.get(s,s)
weeks=[int(x) for x in sys.argv[1:]] or [16,17]
import os
old=SHIP+'sim_own_weekly.js'
if os.path.exists(old):
    try: D['weeks'].update(json.loads(open(old).read().split('=',1)[1].strip().rstrip(';'))['weeks'])
    except Exception: pass
for w in weeks:
    f=pd.read_parquet(OUT+f'wk{w}_final.parquet'); r={}
    for x in f.itertuples():
        k=x.play<.9; v=[(getattr(x,'act_'+y) if k else getattr(x,'new_'+y)) for y in('half','ppr','std')]; r[n(x.site_name)]=[round(float(max(q,0)),2) for q in v]
    D['weeks'][str(w)]=r; c=dict(rank='Rank',site_name='Player',pos='Pos',team='Team',opp='Opp',final_half='Projection (half PPR)',floor='Floor (1 in 10 worse)',median='Middle',ceiling='Ceiling (1 in 10 better)',play='Chance to play',if_plays='If he plays',sim='Current sim',new_half='New model',final_ppr='Projection (full PPR)',final_std='Projection (standard)',sim_rank='Current sim rank')
    q=f.sort_values(['pos','rank'])[list(c)].rename(columns=c); q=q[q['Projection (half PPR)']>=2]; q[q.select_dtypes('float').columns]=q.select_dtypes('float').round(1); q['Chance to play']=(f.set_index('site_name').play.reindex(q.Player).to_numpy()*100).round(0); q.to_csv((SHIP+f'week{w}_projections.csv'),index=False); print(w,len(r),len(q))
open((SHIP+'sim_own_weekly.js'),'w').write('// New weekly model, one row per player: points if active [half, full, standard]. Read by engine.js after install_weekly_model.py.\nwindow.SIM_OWN_WEEKLY = '+json.dumps(D,separators=(',',':'))+';\n')
