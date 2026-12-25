"""Draft-room proof: same draft slot, same rivals, different boards. 12 teams, 15 rounds, QB RB RB WR WR WR TE FLEX, weekly line-ups set only on what was known."""
from draft import *
from final_stage import rows,stage2
from valuelib import *
D=rows(kind='c15',tag='c15_h6',ih='tot_nov'); D['edge'],B=stage2(D); D['edge']=D.edge.fillna(0)
fillr=D.groupby(['season','pos']).r.transform('median'); D['r']=D.r.fillna(fillr); D['mean']=(D.m_y_tot+D.edge).clip(lower=3); D['m_y_tot']=D.m_y_tot.clip(lower=3)
o=[]
for T in range(2018,2027):
    te=D[D.season==T].copy()
    for a,nm in (('mean','b'),('m_y_tot','m')): te[[nm+'_use',nm+'_bust',nm+'_win',nm+'_short',nm+'_soft']]=usable(hist(D,a,T,2014),te,a)
    # what earlier seasons say each position was worth at each price, beyond the average player at that price (shrunk)
    h=D[(D.season<T)&(D.season>=T-8)&(D.season<=2025)&(D.adp<=170)]; g=lambda d:pd.cut(d.adp,[0,12,24,48,84,120,250],labels=False); s=h.assign(bb=g(h)).groupby(['pos','bb']).x_v.agg(['sum','size']); s=(s['sum']/(s['size']+25)).rename('st'); te=te.assign(bb=g(te)).merge(s.reset_index(),on=['pos','bb'],how='left'); te['st']=te.st.fillna(0)
    # slot value curve: usable points a pick normally returns, to turn value into picks
    c=te.sort_values('adp'); la=np.log(c.adp.to_numpy()); sv=c.s_v.to_numpy(); 
    inv=lambda v:np.exp(np.interp(-v,-np.maximum.accumulate(sv[::-1])[::-1],la))
    for nm,d in (('edge',te.b_use-te.m_use),('edge2',2*(te.b_use-te.m_use)),('struct',te.st),('both',te.b_use-te.m_use+te.st),('strong',(te.b_use-te.m_use)*(te.edge.abs()>=8))):
        te['b_'+nm]=[a*np.exp(np.clip(-(x)/(12+.35*max(v,0)),-.9,.9)) for a,x,v in zip(te.adp,d,te.s_v)]
    te['b_useonly']=-te.b_use; te['b_half']=.5*te.adp.rank()+.5*(-te.b_use).rank()
    o.append(te)
E=pd.concat(o,ignore_index=True); E.to_parquet(OUT+'draft2.parquet')
if __name__=='__main__':
    n=int(sys.argv[1]) if len(sys.argv)>1 else 40
    r=compare(E,{'ADP':'adp','ADP moved by our projection edge':'b_edge','... twice as far':'b_edge2','... strong calls only':'b_strong','ADP moved by position value at price':'b_struct','edge + position value':'b_both','half ADP, half our value order':'b_half','our value order only':'b_useonly'},range(2018,2027),nsim=n); r.to_parquet(OUT+'draftsim2.parquet')
