"""Roster-building plans, all drafting straight from ADP: which positions when? 12 teams, QB RB RB WR WR WR TE FLEX, half-PPR, 2018-26."""
from draft2 import *
E=pd.read_parquet(OUT+'draft2.parquet')
src=open('draft.py').read(); a=src.index("@nb.njit"); b=src.index("WK=pd.read_parquet")
code=src[a:b].replace("def simulate(order_opp_noise,adp,board,","def simplan(PEN,adp,board,").replace("v=noisy[t,i]","v=noisy[t,i]+(PEN[r,q] if t==slot else 0.)").replace("if (q==0 or q==3) and cnt[t,q]>=1 and r<9: v+=400","if (q==0 or q==3) and cnt[t,q]>=1 and r<9: v+=400").replace("@nb.njit(cache=True)","@nb.njit")
exec(code)
X=1000.
def P(**k):
    """k: pos -> (never before round, must by round)"""
    M=np.zeros((15,4))
    for q,(lo,hi) in k.items():
        j=PI[q]
        if lo: M[:lo-1,j]+=X
        if hi: M[hi-1:hi,j]-=X
    return M
plans={'best player by ADP':P(),'Zero RB: none until round 6':P(RB=(6,None)),'Hero RB: one in rounds 1-2, next in round 7+':None,'RB-RB start':None,'WR-WR-WR start':None,'QB in rounds 3-5':P(QB=(3,5)),'QB in rounds 6-8':P(QB=(6,8)),'QB in rounds 9-11':P(QB=(9,11)),'QB round 12+':P(QB=(12,None)),'TE in rounds 2-3':P(TE=(2,3)),'TE in rounds 4-6':P(TE=(4,6)),'TE in rounds 7-9':P(TE=(7,9)),'TE round 10+':P(TE=(10,None))}
M=np.zeros((15,4)); M[0,1]-=X; M[1:6,1]+=X; plans['Hero RB: one in rounds 1-2, next in round 7+']=M
M=np.zeros((15,4)); M[0:2,1]-=X; plans['RB-RB start']=M
M=np.zeros((15,4)); M[0:3,2]-=X; plans['WR-WR-WR start']=M
rows=[]
for T in range(2018,2027):
    d,wk,play,repl=season_data(E,T); pos=d.pos.map(PI).to_numpy(); prior=d.m_y_ppg0.fillna(4).to_numpy(float); adp=d.adp.rank(method='first').to_numpy(float)
    for nme,M in plans.items():
        for s in range(12):
            for k in range(40):
                me,oth,rk,ap,ro=simplan(M,adp,adp,pos,wk,play,prior,repl,s,1000*s+k,12,15,np.array((2,7,8,2)),.13); rows.append((T,nme,s,me-oth,rk==0,rk<4,ap))
r=pd.DataFrame(rows,columns=['season','plan','slot','adv','first','top4','ap']); y=r.groupby(['plan','season']).adv.mean().unstack(); b0=y.loc['best player by ADP']; o=[]
for p in plans: z=(y.loc[p]-b0); o.append((p,y.loc[p].mean(),z.mean(),z.mean()/(z.std(ddof=1)/3) if p!='best player by ADP' else 0,int((z>0).sum()),r[r.plan==p]['first'].mean(),r[r.plan==p].top4.mean(),z[2026]))
print(pd.DataFrame(o,columns=['plan','pts vs league avg','vs ADP plan','t','seasons better of 9','most points','top 4','2026 vs ADP plan']).round(3).to_string(index=False)); print(y.sub(b0,axis=0).round(0).astype(int).to_string())
