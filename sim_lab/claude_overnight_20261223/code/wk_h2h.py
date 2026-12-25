"""2026 locked forecasts at kickoff: our sim, Sleeper, ESPN, CBS, FantasyPros vs the new weekly model. Same players, same weeks."""
from paths import *
from wk_model import *
import json
from base import norm
J=(REPO+'accuracy/data/'); r=[]
for w in range(1,17):
    d=json.load(open(J+f'w{w}.json'))
    for n,p in d['players'].items():
        s=p.get('site') or [None]*6; m=p.get('sim') or [None]*7
        r.append((w,n,p['pos'],p['tm'],p.get('act'),*s[:6],m[0] if m else None))
L=pd.DataFrame(r,columns=['week','name','pos','tm','act','sl','es','cb','fp','fpr','fpx','sim']); L=L[L.pos.isin(['QB','RB','WR','TE'])]; L['key']=L.name.map(norm)
pl=W[W.season==2026][['pid','name','pos']].copy(); full=pd.read_parquet((WORK+'raw/nv/players.parquet'))[['gsis_id','display_name']].set_index('gsis_id').display_name; pl['key']=pl.pid.map(full).map(norm); mp=pl.drop_duplicates(['key','pos']).set_index(['key','pos']).pid; L['pid']=mp.reindex(pd.MultiIndex.from_arrays([L.key,L.pos])).to_numpy()
print('matched with a forecast',L[L.sim.notna()].pid.notna().mean().round(3)); 
Pf=pd.read_parquet(OUT+'wk_fair.parquet'); Pb=pd.read_parquet(OUT+'wk_pred1.parquet'); N=W[W.season==2026][['week','pid','half','shr','erk']].join(Pf[['all','qs']]); L=L.merge(N,on=['week','pid'],how='left'); d=(L.act-L.half).abs(); print('actuals agree',(d<.11).mean().round(3),'mean diff',(L.act-L.half).mean().round(3))
L.to_parquet(OUT+'locks26.parquet')
if __name__=='__main__':
    C=['sim','sl','es','cb','fp','new']; L['new']=L['qs']; X=L[L.half.notna()&L.sim.notna()&L.sl.notna()&L.es.notna()&L.fp.notna()&L.new.notna()].copy(); X['cons']=X[['sl','es','fp']].mean(axis=1); X['top']=X.groupby(['week','pos']).cons.rank(ascending=False)<=X.pos.map(LIM)
    def sc(c,m):
        z=X[m&X.top&X[c].notna()]; g=[(k,len(v),v[c].corr(v.act,method='spearman')) for k,v in z.groupby(['week','pos']) if len(v)>=8]; q=pd.DataFrame(g,columns=['k','n','r']); q['pos']=[k[1] for k in q.k]; return q.groupby('pos').r.mean().mean(),(z[c]-z.act).abs().mean(),{p:round(q[q.pos==p].r.mean(),3) for p in LIM},len(z),(z[c]-z.act).mean()
    X['sim25']=.75*X.sim+.25*X.sl; X['new+sl']=.5*X.new+.5*X.sl; X['new+sim']=.5*X.new+.5*X.sim; X['new+sim+sl']=(X.new+X.sim+X.sl)/3; X['new+cons']=.5*X.new+.5*X.cons; X['new+sim+cons']=(X.new+X.sim+X.cons)/3; X['season avg']=X.shr
    for lab,m in (('Weeks 1-15',X.week<=15),('Weeks 5-15',X.week.between(5,15)),('Weeks 11-15',X.week.between(11,15))):
        print(lab)
        for c in ('season avg','sim','sim25','sl','es','cb','fp','cons','new','new+sl','new+sim','new+sim+sl','new+cons','new+sim+cons'): a=sc(c,m); print(f"   {c:14s} rank {a[0]:.4f} error {a[1]:.3f} bias {a[4]:+.2f} {a[2]} n{a[3]}")
