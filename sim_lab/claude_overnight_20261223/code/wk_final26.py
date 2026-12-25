"""2026: untouched check of the four-model average, then with the current locked sim. Trained on 2013-2025 only."""
from wk_tune import *
import os
f=OUT+'wk_2026.parquet'
if not os.path.exists(f):
    A=ALL+POSF+['qstart']; o={}; o['trees']=walk(lambda a,b:boost(a,b,A,seeds=3),tests=[2026]); o['slow']=walk(lambda a,b:boost(a,b,ALL+POSF+ROLE,n=900,lr=.012),tests=[2026]); o['bypos']=walk(lambda a,b:boost(a,b,ALL+ROLE,leaves=7,n=350,mcs=60),by='pos',tests=[2026]); o['lin']=walk(lambda a,b:ridge(a,b,ALL+ROLE),by='pos',tests=[2026]); pd.DataFrame(o).to_parquet(f)
O=pd.read_parquet(f); O['ens']=O.mean(axis=1); E=pd.read_parquet(OUT+'wk_pred1.parquet')['ecrpts']
grade(O.trees,'trees',seasons=[2026]); grade(O.ens,'four-model average',seasons=[2026]); grade(E,'consensus as points',seasons=[2026])
X=pd.read_parquet(OUT+'h2h26.parquet'); X=X.drop(columns=['new']).merge(W[W.season==2026][['week','pid']].join(O[['ens','trees']]).rename(columns={'ens':'new'}),on=['week','pid'],how='left')
from wk_h2h2 import sc
X['sim25']=.75*X.sim+.25*X.sl
for w in (.25,.4,.5,.6,.75): X[f'new{int(w*100)}+sim']=w*X.new+(1-w)*X.sim
X['new50+sim25blend']=.5*X.new+.5*X.sim25; X['new+sim+sl']=(X.new+X.sim+X.sl)/3; X['new45 sim35 sl20']=.45*X.new+.35*X.sim+.2*X.sl; X['new+sim+cons']=.4*X.new+.35*X.sim+.25*X.cons
for lab,m in (('Weeks 1-15',X.week<=15),('Weeks 5-15',X.week.between(5,15))):
    print(lab)
    for c in ('sim','sim25','cons','new','new25+sim','new40+sim','new50+sim','new60+sim','new75+sim','new50+sim25blend','new+sim+sl','new45 sim35 sl20','new+sim+cons'): a=sc(X,c,m); print(f"   {c:18s} rank {a[0]:.4f} error {a[1]:.3f} bias {a[4]:+.2f} {a[2]}")
z=X[X.top]; r=[]
for c in ('sim25','new50+sim','new45 sim35 sl20','new50+sim25blend'):
    d=((z.sim-z.half).abs()-(z[c]-z.half).abs()).groupby(z.week).mean(); r.append((c,d.mean(),d.mean()/(d.std(ddof=1)/np.sqrt(len(d))),int((d>0).sum()),len(d)))
print(pd.DataFrame(r,columns=['vs current locked sim','error saved per player','t','weeks better','weeks']).round(3).to_string(index=False))
r=[]
for c in ('sim','sim25','cons','new','new50+sim','new45 sim35 sl20'):
    n=k=b0=b1=0
    for _,g in z.groupby(['week','pos']):
        e=g.cons.rank(ascending=False).to_numpy();y=g.half.to_numpy();q=g[c].to_numpy(); i,j=np.triu_indices(len(g),1); m=(np.abs(e[i]-e[j])<=6)&(y[i]!=y[j]); i=i[m];j=j[m]; ok=np.sign(q[i]-q[j])==np.sign(y[i]-y[j]); k+=ok.sum();n+=len(ok); b=np.abs(q[i]-q[j])>=2; b0+=ok[b].sum();b1+=b.sum()
    r.append((c,k/n,b1/n,b0/max(b1,1),n))
print(pd.DataFrame(r,columns=['close start/sit calls 2026','right','share with 2+ gap','right when 2+ gap','n']).round(3).to_string(index=False)); X.to_parquet(OUT+'h2h26b.parquet')
