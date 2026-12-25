"""Tune the weekly model on 2019-2025 only."""
from paths import *
from wk_model import *
sq=pd.read_parquet((WORK+'raw/nv/games.parquet'))[['season','week','home_qb_id','away_qb_id']]; st=pd.concat([sq[['season','week','home_qb_id']].set_axis(['season','week','pid'],axis=1),sq[['season','week','away_qb_id']].set_axis(['season','week','pid'],axis=1)]).drop_duplicates().assign(st=1); W['qstart']=W.merge(st,on=['season','week','pid'],how='left').st.fillna(0).to_numpy()
# role facts: what share this player is in line for once missing team-mates are removed
W['tsh_up']=W.e5_tsh/(1-W.va_t.clip(0,.7)); W['csh_up']=W.e5_csh/(1-W.va_c.clip(0,.9)); W['tgt_up']=W.tsh_up*W.m_t_att; W['car_up']=W.csh_up*W.m_t_car; W['imp_sh']=W.imp*W.tsh_up; W['imp_csh']=W.imp*W.csh_up; W['shr_imp']=W.shr*(W.imp/22.5); W['form']=W.e5_half-W.shr; W['xform']=W.e5_xf-W.shx; W['snap_ch']=W.l_snp-W.e12_snp; W['luck']=W.s_half-W.s_xf
ROLE=['tsh_up','csh_up','tgt_up','car_up','imp_sh','imp_csh','shr_imp','form','xform','snap_ch','luck','qstart']
W=W.copy(); import wk_model; wk_model.W=W
if __name__=='__main__':
    T=range(2020,2026); t0=time.time(); P={}; ref=None
    def g(k,f,by=None,start=2013):
        global ref
        P[k]=walk(f,tests=T,by=by,start=start); b,o=grade(P[k],k,ref); ref=b if ref is None else ref; print('      ',round(time.time()-t0),'s',flush=True)
    A=ALL+POSF+['qstart']; F=ALL+POSF+ROLE
    g('base trees 15x400',lambda a,b:boost(a,b,A)); g('+ role facts',lambda a,b:boost(a,b,F)); g('small trees 7x700',lambda a,b:boost(a,b,F,leaves=7,n=700)); g('big trees 31x300',lambda a,b:boost(a,b,F,leaves=31,n=300)); g('slower 15x900 lr .012',lambda a,b:boost(a,b,F,n=900,lr=.012)); g('strong shrink l2 100, ff .2',lambda a,b:boost(a,b,F,l2=100,ff=.2))
    g('absolute error target',lambda a,b:boost(a,b,F,obj='huber')); g('fantasy-relevant weights',lambda a,b:boost(a,b,F,w=(.25+(a.shr/8).clip(0,1.5)).to_numpy())); g('recent seasons only (2018+)',lambda a,b:boost(a,b,F),start=2018)
    g('per position',lambda a,b:boost(a,b,ALL+ROLE,leaves=7,n=350,mcs=60),by='pos'); g('linear per position',lambda a,b:ridge(a,b,ALL+ROLE),by='pos')
    pd.DataFrame(P).to_parquet(OUT+'wk_tune.parquet')
