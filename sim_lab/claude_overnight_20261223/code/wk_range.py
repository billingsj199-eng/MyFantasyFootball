"""Weekly floor and ceiling: current sim's ranges vs ranges copied from real past games with a similar forecast. 2026 Weeks 1-15 are the test; history is 2020-25."""
from paths import *
from wk_model import *
import json; from base import norm
J=(REPO+'accuracy/data/'); r=[]
for w in range(1,16):
    for n,p in json.load(open(J+f'w{w}.json'))['players'].items():
        s=p.get('sim'); 
        if s: r.append((w,norm(n),p['pos'],*s[:4]))
S=pd.DataFrame(r,columns=['week','key','pos','m','p10','p50','p90']); X=pd.read_parquet(OUT+'h2h26b.parquet').merge(S,on=['week','key','pos'],how='left'); X=X[X.p90.notna()]
P=pd.read_parquet(OUT+'wk_tune2.parquet')['ens'].dropna(); H=W.loc[P.index,['season','pos','half','shr','s_sd','sg']].assign(p=P); H=H[H.p>=2]; QS=np.array([.1,.25,.5,.75,.9])
def wq(v,w,q): o=np.argsort(v); v=v[o];w=w[o]; c=(np.cumsum(w)-.5*w)/w.sum(); return np.interp(q,c,v)
G={}
for p in LIM:
    h=H[H.pos==p]; mx=h.p.quantile(.995); g=np.arange(2,26.1,.5); T=[]
    for m in g:
        mm=min(m,mx); w=np.exp(-.5*((h.p-mm)/(.9 if p!='QB' else 1.2))**2).to_numpy(); q=wq(h.half.to_numpy(),w,QS); mean=(w*h.half).sum()/w.sum(); T.append(q*m/mean if m>mx else q)
    G[p]=(g,np.array(T))
def rng(p,m): g,T=G[p]; return np.array([np.interp(m,g,T[:,k]) for k in range(5)])
X['bl']=.5*X.new+.5*X.sim; pin=lambda y,q,t:np.maximum(t*(y-q),(t-1)*(y-q))
Z=X[(X.sim>=3)&X.half.notna()].copy(); 
for nm,c in (('b','bl'),('s','sim')): 
    q=np.array([rng(p,m) for p,m in zip(Z.pos,Z[c])]); Z[[nm+'10',nm+'25',nm+'50',nm+'75',nm+'90']]=q
rows=[]
for lab,(a,b,c) in {'current sim ranges':('p10','p50','p90'),'real-game ranges around the current sim':('s10','s50','s90'),'real-game ranges around the 50/50 blend':('b10','b50','b90')}.items():
    for sub,z in (('all',Z),('QB',Z[Z.pos=='QB']),('RB',Z[Z.pos=='RB']),('WR',Z[Z.pos=='WR']),('TE',Z[Z.pos=='TE'])):
        y=z.half; rows.append((lab,sub,len(z),pin(y,z[a],.1).mean(),pin(y,z[b],.5).mean(),pin(y,z[c],.9).mean(),(pin(y,z[a],.1)+pin(y,z[b],.5)+pin(y,z[c],.9)).mean()/3,((y>=z[a])&(y<=z[c])).mean(),(y<z[a]).mean(),(y>z[c]).mean()))
print(pd.DataFrame(rows,columns=['range','pos','n','miss10','miss50','miss90','avg','inside 80%','below','above']).round(3).to_string(index=False))
# is past boom/bust style worth anything once the forecast is known? (steady vs streaky players, 8+ games)
h=H[(H.sg>=6)&(H.p>=6)].copy(); h['z']=h.s_sd/h.p; h['st']=h.groupby('pos').z.rank(pct=True); q=np.array([rng(p,m) for p,m in zip(h.pos,h.p)]); h['in']=((h.half>=q[:,0])&(h.half<=q[:,4])); h['ab']=h.half>q[:,4]; h['be']=h.half<q[:,0]; print(h.groupby(pd.cut(h.st,[0,.2,.4,.6,.8,1]))[['in','be','ab']].mean().round(3).T.to_string())
import pickle; pickle.dump(G,open(OUT+'wk_ranges.pkl','wb'))
