"""Is the edge over consensus real, or just later information? Remove everything decided after Friday."""
from paths import *
from wk_model import *
sq=pd.read_parquet((WORK+'raw/nv/games.parquet'))[['season','week','home_qb_id','away_qb_id']]; st=pd.concat([sq[['season','week','home_qb_id']].set_axis(['season','week','pid'],axis=1),sq[['season','week','away_qb_id']].set_axis(['season','week','pid'],axis=1)]).drop_duplicates().assign(st=1); W['qstart']=W.merge(st,on=['season','week','pid'],how='left').st.fillna(0).to_numpy()
ref,_=grade(-Q.erk.astype(float),'expert consensus (Friday)')
late=['va_t','va_c','vp_t','vp_c','vp_top','q_shr','q_usual','q_new','q_dif','rk','rk_x','top_mate','room']; P={}
P['all']=walk(lambda a,b:boost(a,b,ALL+POSF)); grade(P['all'],'all facts, true starting QB',ref)
c=[x for x in ALL if x not in late]; P['noavail']=walk(lambda a,b:boost(a,b,c+POSF)); grade(P['noavail'],'without who is active this week',ref)
c2=[x for x in c if x not in('spr','total_line','imp','oimp','wnd','quest','dnp','lim')]; P['nolines']=walk(lambda a,b:boost(a,b,c2+POSF)); grade(P['nolines'],'... and without lines, wind, injury report',ref)
c3=[x for x in ALL if x not in GAME]; P['nogame']=walk(lambda a,b:boost(a,b,c3+POSF)); grade(P['nogame'],'without any matchup facts',ref)
c4=[x for x in ALL if x not in PRE]; P['nopre']=walk(lambda a,b:boost(a,b,c4+POSF)); grade(P['nopre'],'without preseason price and last year',ref)
P['qs']=walk(lambda a,b:boost(a,b,ALL+POSF+['qstart'])); grade(P['qs'],'all facts + this QB is the starter',ref)
pd.DataFrame(P).to_parquet(OUT+'wk_fair.parquet')
# late weeks and quarterbacks who actually start
z=Q[Q.pos=='QB']; print('consensus QBs who did not start',1-W.qstart.reindex(z.index).mean())
