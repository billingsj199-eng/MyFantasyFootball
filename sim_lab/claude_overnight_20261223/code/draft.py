"""12-team snake drafts on real seasons. 11 rivals draft near ADP. Lineups each week use only what was known before that week."""
from core import *
import numba as nb
ROUNDS=15
@nb.njit(cache=True)
def simulate(order_opp_noise,adp,board,pos,wk,play,prior,repl,slot,seed,nteam,rounds,capv,sig):
    """returns our lineup points and rank among teams. pos 0 QB 1 RB 2 WR 3 TE"""
    np.random.seed(seed); n=len(adp); taken=np.zeros(n,nb.boolean); cnt=np.zeros((nteam,4),nb.int64); roster=-np.ones((nteam,rounds),nb.int64)
    noisy=np.empty((nteam,n))
    for t in range(nteam):
        for i in range(n): noisy[t,i]=(board[i] if t==slot else adp[i]*np.exp(sig*np.random.standard_normal()))
    need=np.array([1,2,3,1])
    for r in range(rounds):
        for k in range(nteam):
            t=k if r%2==0 else nteam-1-k
            left=rounds-r; miss=0
            for q in range(4): miss+=max(0,need[q]-cnt[t,q])
            best=-1;bv=1e18
            for i in range(n):
                if taken[i]: continue
                q=pos[i]
                if cnt[t,q]>=capv[q]: continue
                if left<=miss and cnt[t,q]>=need[q]: continue
                v=noisy[t,i]
                # nobody takes a second QB or TE early
                if (q==0 or q==3) and cnt[t,q]>=1 and r<9: v+=400
                if v<bv: bv=v;best=i
            taken[best]=True; roster[t,r]=best; cnt[t,pos[best]]+=1
    W=wk.shape[1]; tot=np.zeros(nteam); wkt=np.zeros((nteam,W))
    for t in range(nteam):
        s=np.zeros(rounds); g=np.zeros(rounds)
        for w in range(W):
            e=np.empty(rounds)
            for j in range(rounds):
                i=roster[t,j]; e[j]=(4*prior[i]+s[j])/(4+g[j]) if play[i,w] else -1.
            used=np.zeros(rounds,nb.boolean); pts=0.
            for q in range(4):
                for z in range(need[q]):
                    b=-1;be=repl[q]
                    for j in range(rounds):
                        if not used[j] and pos[roster[t,j]]==q and e[j]>be: be=e[j];b=j
                    if b>=0: used[b]=True; pts+=wk[roster[t,b],w]
                    else: pts+=repl[q]*.92
            b=-1;be=max(repl[1],repl[2])
            for j in range(rounds):
                q=pos[roster[t,j]]
                if not used[j] and q!=0 and e[j]>be: be=e[j];b=j
            if b>=0: pts+=wk[roster[t,b],w]
            else: pts+=max(repl[1],repl[2])*.92
            wkt[t,w]=pts
            for j in range(rounds):
                i=roster[t,j]
                if play[i,w]: s[j]+=wk[i,w]; g[j]+=1
        tot[t]=wkt[t].sum()
    me=tot[slot]; rk=0
    for t in range(nteam):
        if tot[t]>me: rk+=1
    oth=(tot.sum()-me)/(nteam-1)
    # head-to-head all-play record
    ap=0.
    for w in range(W):
        for t in range(nteam):
            if t!=slot: ap+=1. if wkt[slot,w]>wkt[t,w] else (.5 if wkt[slot,w]==wkt[t,w] else 0.)
    return me,oth,rk,ap/(W*(nteam-1)),roster[slot]
WK=pd.read_parquet(OUT+'W2.parquet',columns=['season','week','pid','half','played']); WK=WK[WK.played==1]
PI={'QB':0,'RB':1,'WR':2,'TE':3}
def season_data(D,T):
    """D rows: season,pid,pos,adp,m_y_ppg0 plus board columns"""
    d=D[D.season==T].sort_values('adp').reset_index(drop=True); L=17 if T>=2021 else 16; L=15 if T==2026 else L
    w=WK[(WK.season==T)&(WK.week<=L)&WK.pid.isin(d.pid)].pivot_table(index='pid',columns='week',values='half',aggfunc='sum').reindex(index=d.pid,columns=range(1,L+1))
    play=w.notna().to_numpy(); wk=w.fillna(0).to_numpy(float)
    repl=np.array([d[d.pos==q].r.dropna().iloc[0] if (d.pos==q).any() else 7. for q in ('QB','RB','WR','TE')])
    return d,wk,play,repl
def compare(D,boards,seasons,nsim=60,sig=.13,caps=(2,6,7,2),adpcol='adp',verbose=True):
    rows=[]
    for T in seasons:
        d,wk,play,repl=season_data(D,T); pos=d.pos.map(PI).to_numpy(); prior=d.m_y_ppg0.fillna(4).to_numpy(float); adp=d.adp.rank(method='first').to_numpy(float)
        for nme,col in boards.items():
            b=d[col].rank(method='first').to_numpy(float) if col!='adp' else adp
            for s in range(12):
                for k in range(nsim):
                    me,oth,rk,ap,ro=simulate(0,adp,b,pos,wk,play,prior,repl,s,1000*s+k,12,ROUNDS,np.array(caps),sig)
                    rows.append((T,nme,s,k,me,oth,rk,ap))
    r=pd.DataFrame(rows,columns=['season','board','slot','k','me','oth','rk','ap']); r['adv']=r.me-r.oth; r['first']=(r.rk==0); r['top4']=(r.rk<4)
    base=r[r.board==list(boards)[0]].groupby('season')[['adv','first','ap','top4']].mean()
    if verbose:
        for nme in boards:
            y=r[r.board==nme].groupby('season')[['adv','first','ap','top4']].mean(); z=(y-base).loc[[s for s in seasons if s<=2025]]
            se=z.adv.std(ddof=1)/np.sqrt(len(z)) if len(z)>1 else np.nan; yy=y.loc[z.index]
            m26='' if 2026 not in seasons else f" | 2026 {y.adv[2026]-base.adv[2026]:+.0f} pts, most-points team {y['first'][2026]:.0%}"
            print(f"{nme:30s} vs league avg {yy.adv.mean():+6.1f} pts | finishes with most points {yy['first'].mean():5.1%} (fair 8.3%) top4 {yy.top4.mean():.0%} all-play win {yy.ap.mean():.1%} | vs first board {z.adv.mean():+6.1f} (t {z.adv.mean()/se if se else 0:+.1f}, {int((z.adv>0).sum())}/{len(z)} yrs){m26}",flush=True)
    return r
if __name__=='__main__':
    X,R=setup()
    # everyone with an ADP who was active at Week 1
    S=pd.read_parquet(OUT+'stage2_final_dec.parquet')
    D=R[R.season>=2016][['season','pid','name','pos','adp','r','m_y_ppg0','m_y_tot','m_v','s_v','y_tot','v']].copy()
    D=D.merge(S[['season','pid','edge']],on=['season','pid'],how='left'); D['edge']=D.edge.fillna(0)
    fillr=D.groupby(['season','pos']).r.transform('median'); D['r']=D.r.fillna(fillr)
    # learn, from earlier seasons only, what an expected season total is worth by position
    val=pd.Series(np.nan,index=D.index); vm=val.copy()
    for T in range(2018,2027):
        for q in PI:
            h=R[(R.season<T)&(R.season>=T-9)&(R.pos==q)]; te=D[(D.season==T)&(D.pos==q)]
            if te.empty: continue
            x=h.m_y_tot.to_numpy(); y=h.v.to_numpy(); f=lambda e:np.array([np.average(y,weights=np.exp(-.5*((x-a)/16)**2)+1e-9) for a in e]); val.loc[te.index]=f(te.m_y_tot+te.edge); vm.loc[te.index]=f(te.m_y_tot)
    D['val']=val; D['vm']=vm; D=D[D.season>=2018]
    D['b_adp']=D.adp
    D['b_val']=-D.val                                     # pure value over replacement (projection + market), all positions
    D['b_mval']=-D.vm                                     # market-implied value only: same formula, no edge
    la=np.log(D.adp)
    # price-anchored board: start from ADP, move by the change in value our edge creates
    s=D.groupby('season').val.rank(ascending=False); m=D.groupby('season').vm.rank(ascending=False)
    D['b_shift']=D.adp+ (s-m)                             # move as many spots as the value order moves
    D['b_shift2']=D.adp+2*(s-m)
    D['b_blend']=.5*D.groupby('season').adp.rank()+.5*s
    D.to_parquet(OUT+'draftD.parquet')
    t0=time.time(); r=compare(D,{'ADP board':'adp','market value only':'b_mval','value (proj+market)':'b_val','ADP moved by our edge':'b_shift','ADP moved 2x':'b_shift2','half ADP half value':'b_blend'},range(2018,2027),nsim=40); print(round(time.time()-t0),'s'); r.to_parquet(OUT+'draftsim1.parquet')
