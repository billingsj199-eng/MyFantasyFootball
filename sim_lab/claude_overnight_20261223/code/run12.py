"""What predicts a first big jump and what predicts a fall-off. All facts knowable in December before the forecast season."""
from core import *
import lightgbm as lgb
from sklearn.metrics import roc_auc_score
J=pd.read_parquet(OUT+'jump.parquet'); F=pd.read_parquet(OUT+'fall.parquet')
C=[c for c in J.columns if c.startswith(('p1_','p2_','p3_','h_','c_','k_','rm_','f1_','f2_')) and J[c].dtype!=object]+['age','exp','lpick']
C=[c for c in dict.fromkeys(C) if c in J and c in F]
print(len(C),'features; jumps',J.jump.mean().round(3),len(J),'falls',F.fall.mean().round(3),len(F))
def lifts(D,y,pos,feats,top=14,minn=250):
    """within position, controlling for last year's points per game: partial rank correlation, split into two eras"""
    d=D[(D.pos==pos)&(D.season>=2009)&(D.season<=2025)]; o=[]
    for f in feats:
        if f in('p1_ppg',): continue
        z=d[[f,y,'p1_ppg','season']].dropna()
        if len(z)<minn or z[f].nunique()<3: continue
        a=z[f].rank(pct=True)-.5;b=z[y]-z[y].mean();l=z.p1_ppg.rank(pct=True)-.5; ra=a-np.polyval(np.polyfit(l,a,1),l); rb=b-np.polyval(np.polyfit(l,b,1),l)
        r=np.corrcoef(ra,rb)[0,1]; e=z.season<2018; q=pd.qcut(ra.rank(method='first'),4,labels=False)
        o.append((f,len(z),r,r*np.sqrt(len(z)),np.corrcoef(ra[e],rb[e])[0,1],np.corrcoef(ra[~e],rb[~e])[0,1],z[y][q==0].mean(),z[y][q==3].mean()))
    o=pd.DataFrame(o,columns=['feature','n','r','t','09-17','18-25','low quarter','high quarter']); o=o[np.sign(o['09-17'])==np.sign(o['18-25'])]; return o.reindex(o.t.abs().sort_values(ascending=False).index).head(top).round(3)
for p in ('RB','WR','TE','QB'):
    print('\nJUMP',p); print(lifts(J,'jump',p,C,minn=200 if p!='QB' else 120).to_string(index=False))
for p in ('RB','WR','TE','QB'):
    print('\nFALL',p); print(lifts(F,'fall',p,C,minn=200).to_string(index=False))
