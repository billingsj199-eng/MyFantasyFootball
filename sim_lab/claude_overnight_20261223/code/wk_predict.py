"""Train on every game 2013 - now and forecast the upcoming week: half, full and standard. Then average with the current sim."""
import sys; WK=int(sys.argv[1])
import wk_model
from wk_model import *
VA=pd.read_parquet(OUT+f'wk_live{WK}A.parquet').reset_index(drop=True); VB=pd.read_parquet(OUT+f'wk_live{WK}B.parquet').reset_index(drop=True); lb=(VB.season==2026)&(VB.week==WK); VA['run']='A'; V=pd.concat([VA,VB[lb].assign(run='B')],ignore_index=True)
def role(W):
    W['tsh_up']=W.e5_tsh/(1-W.va_t.clip(0,.7)); W['csh_up']=W.e5_csh/(1-W.va_c.clip(0,.9)); W['tgt_up']=W.tsh_up*W.m_t_att; W['car_up']=W.csh_up*W.m_t_car; W['imp_sh']=W.imp*W.tsh_up; W['imp_csh']=W.imp*W.csh_up; W['shr_imp']=W.shr*(W.imp/22.5); W['form']=W.e5_half-W.shr; W['xform']=W.e5_xf-W.shx; W['snap_ch']=W.l_snp-W.e12_snp; W['luck']=W.s_half-W.s_xf; return W
ROLE=['tsh_up','csh_up','tgt_up','car_up','imp_sh','imp_csh','shr_imp','form','xform','snap_ch','luck','qstart']; V=role(V.copy()); live=(V.season==2026)&(V.week==WK); tr=V[~live&V.half.notna()]; te=V[live]; print('train',len(tr),'live',len(te))
o=te[['run','pid','name','pos','team','opp','home','imp','spr','shr','e2_half','e5_half','e5_xf','s_half','va_t','va_c','q_dif','dvp','sg']].copy()
for y in('half','ppr','std'):
    a=boost(tr,te,ALL+POSF+['qstart'],y=y,seeds=2); b=boost(tr,te,ALL+POSF+ROLE,y=y,n=900,lr=.012); c=pd.Series(0.,index=te.index); l=c.copy()
    for p in LIM: i=te.pos==p; c[i]=boost(tr[tr.pos==p],te[i],ALL+ROLE,y=y,leaves=7,n=350,mcs=60); l[i]=ridge(tr[tr.pos==p],te[i],ALL+ROLE,y=y)
    o['new_'+y]=(a+b+c+l)/4
a=o[o.run=='A'].drop(columns='run').set_index('pid'); b=o[o.run=='B'].set_index('pid'); A=pd.read_csv(OUT+f'active_w{WK}A.csv').set_index('pid')[['sim','sim_ppr','sim_std','name','play']].rename(columns={'name':'site_name'}); a=a.join(A)
qd=a[a.play<.9]; pt=qd.groupby('team').apply(lambda z:np.average(z.play,weights=z.new_half.clip(lower=.5)))
for y in('half','ppr','std'):
    A_=a['new_'+y]; B_=b['new_'+y].reindex(a.index); w=a.team.map(pt).fillna(1.); mix=np.where(B_.notna(),w*A_+(1-w)*B_,A_); a['act_'+y]=A_; a['new_'+y]=np.where(a.play<.9,a.play*A_,mix)
extra=b[~b.index.isin(a.index)]   # back-up quarterbacks who only play if the starter sits
a.reset_index().to_parquet(OUT+f'wk{WK}_forecast.parquet'); print('teams with doubts',pt.round(2).to_dict()); a['d']=a.new_half-a.sim; q=a[(a.sim>=7)|(a.new_half>=7)]; print('corr',q.new_half.corr(q.sim).round(3),'mean gap',q.d.mean().round(2)); c=['site_name','pos','team','opp','play','sim','act_half','new_half','s_half','e2_half']; print(q.nlargest(12,'d')[c].round(1).to_string(index=False)); print(q.nsmallest(14,'d')[c].round(1).to_string(index=False))
