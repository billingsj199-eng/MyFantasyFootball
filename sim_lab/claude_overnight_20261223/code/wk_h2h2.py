"""2026 head-to-head in one scoring (half-PPR). Site numbers are full PPR, so expected half-catches are taken off first."""
from wk_model import *
L=pd.read_parquet(OUT+'locks26.parquet'); R=pd.read_parquet(OUT+'W2.parquet',columns=['season','week','pid','receptions','played']); R=R[(R.played==1)&(R.season>=2025)].sort_values(['pid','season','week']); R['rh']=R.groupby('pid').receptions.transform(lambda s:s.fillna(0).ewm(halflife=6,min_periods=1).mean().shift(1)); L=L.merge(R[R.season==2026][['week','pid','rh']],on=['week','pid'],how='left'); med=L.groupby('pos').rh.transform('median'); L['rh']=L.rh.fillna(med*.6)
print('site act minus half per catch check',((L.act-L.half)).corr(L.rh).round(2))
for c in('sl','es','cb','fp'): L[c]=L[c]-.5*L.rh
L['new']=L['qs']; X=L[L.half.notna()&L.sim.notna()&L.sl.notna()&L.es.notna()&L.fp.notna()&L.new.notna()].copy(); X['cons']=X[['sl','es','fp']].mean(axis=1); X['top']=X.groupby(['week','pos']).cons.rank(ascending=False)<=X.pos.map(LIM); X['y']=X.half
X.to_parquet(OUT+'h2h26.parquet')
def sc(X,c,m):
    z=X[m&X.top&X[c].notna()]; g=[(k[0],k[1],len(v),v[c].corr(v.y,method='spearman')) for k,v in z.groupby(['week','pos']) if len(v)>=8]; q=pd.DataFrame(g,columns=['w','pos','n','r']); return q.groupby('pos').r.mean().mean(),(z[c]-z.y).abs().mean(),{p:float(round(q[q.pos==p].r.mean(),3)) for p in LIM},len(z),(z[c]-z.y).mean()
if __name__=='__main__':
    X['sim25']=.75*X.sim+.25*X.sl; X['new+sl']=.5*X.new+.5*X.sl; X['new+sim']=.5*X.new+.5*X.sim; X['new+sim+sl']=(X.new+X.sim+X.sl)/3; X['new+cons']=.5*X.new+.5*X.cons; X['new+sim+cons']=(X.new+X.sim+X.cons)/3; X['season avg']=X.shr
    for lab,m in (('Weeks 1-15',X.week<=15),('Weeks 5-15',X.week.between(5,15)),('Weeks 1-8',X.week<=8),('Weeks 9-15',X.week.between(9,15))):
        print(lab)
        for c in ('season avg','sim','sim25','sl','es','cb','fp','cons','new','new+sl','new+sim','new+sim+sl','new+cons','new+sim+cons'): a=sc(X,c,m); print(f"   {c:14s} rank {a[0]:.4f} error {a[1]:.3f} bias {a[4]:+.2f} {a[2]} n{a[3]}")
