"""Look inside the simulated drafts: did the players we took beat their price, and by round?"""
from draft2 import *
E=pd.read_parquet(OUT+'draft2.parquet')
def rosters(col,S,nsim=25,sig=.13):
    out=[]
    for T in S:
        d,wk,play,repl=season_data(E,T); pos=d.pos.map(PI).to_numpy(); prior=d.m_y_ppg0.fillna(4).to_numpy(float); adp=d.adp.rank(method='first').to_numpy(float); b=d[col].rank(method='first').to_numpy(float)
        for s in range(12):
            for k in range(nsim):
                me,oth,rk,ap,ro=simulate(0,adp,b,pos,wk,play,prior,repl,s,1000*s+k,12,ROUNDS,np.array((2,6,7,2)),sig); x=d.iloc[ro]; out.append(pd.DataFrame(dict(season=T,slot=s,k=k,rnd=np.arange(1,16),pick=[r*12+(s if r%2==0 else 11-s)+1 for r in range(15)],adp=x.adp.to_numpy(),pos=x.pos.to_numpy(),name=x.name.to_numpy() if False else x['name'].to_numpy(),e_y=x.e_y_tot.to_numpy(),e_v=x.e_v.to_numpy(),v=x.v.to_numpy(),edge=x.edge.to_numpy())))
    return pd.concat(out)
A=rosters('adp',range(2018,2027)); 
for c in ('b_edge','b_half','b_useonly','b_edge2'):
    Bq=rosters(c,range(2018,2027)); f=lambda q:q.assign(rb=pd.cut(q.rnd,[0,2,4,6,8,10,15])).groupby(['season','rb'])[['e_y','e_v','v']].mean()
    d=(f(Bq)-f(A)).reset_index(); h=d[d.season<=2025]; print(c,'gain per pick over the ADP drafter by round (season points / usable value)'); print(h.groupby('rb')[['e_y','e_v','v']].agg(['mean',lambda s:(s>0).sum()]).round(1).to_string()); print(' reach: average ADP minus pick',(Bq.adp-Bq.pick).groupby(pd.cut(Bq.rnd,[0,2,4,6,8,10,15])).mean().round(1).to_dict(),'ADP drafter',(A.adp-A.pick).mean().round(1)); print(' positions by round 6',Bq[Bq.rnd<=6].groupby('pos').size().div(len(Bq)/15*1).round(2).to_dict(),'ADP',A[A.rnd<=6].groupby('pos').size().div(len(A)/15).round(2).to_dict())
