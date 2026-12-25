import numpy as np,pandas as pd,os,collections
H=os.path.dirname(os.path.abspath(__file__))
T8=['BUF','DEN','JAX','CIN','KC','PIT','NE','CLE']
def L(n): z=np.load(os.path.join(H,n,'sims.npz')); return z['res'],z['seeds'],z['wins'],list(z['games']),list(z['teams'])
for n in ('qb','base','qb_if_kc_won'):
    res,S,W,G,T=L(n); print('\n==',n,len(S)); D=pd.read_csv(os.path.join(H,n,'team_odds.csv')).set_index('team')
    for t in T8:
        s=S[:,T.index(t)]; print(t,D.record[t],f"PO {100*(s>0).mean():.1f} DIV {100*((s>0)&(s<5)).mean():.1f} W {W[:,T.index(t)].mean():.1f} |",' '.join(f"{100*(s==k).mean():.1f}" for k in range(1,8)),f"| conf {100*D.p_conf_game[t]:.1f} SB {100*D.p_super_bowl[t]:.1f} win {100*D.p_win_sb[t]:.1f}")
    oth=[t for t in T if D.conf[t]=='AFC' and t not in T8 and (S[:,T.index(t)]>0).any()]; print('others alive:',oth)
res,S,W,G,T=L('qb'); ix={t:T.index(t) for t in T}; P=S>0
A=[t for t in T if pd.read_csv(os.path.join(H,'qb','team_odds.csv')).set_index('team').conf[t]=='AFC']
c=collections.Counter(); ms=collections.Counter()
for r in S[:,[ix[t] for t in A]]:
    o=tuple(A[j] for j in sorted(np.flatnonzero(r),key=lambda j:r[j])); c[o]+=1; ms[tuple(t for t in T8 if t not in o)]+=1
print('\nmodal',[(o,round(100*k/len(S),1)) for o,k in c.most_common(6)]); print('who misses of the 8',[(o,round(100*k/len(S),1)) for o,k in ms.most_common(9)])
print('\nswing: team, game, P if home wins / away wins, n')
rows=[]
for t in T8:
    for g,nm in enumerate(G):
        a,b=P[res[:,g]==1,ix[t]],P[res[:,g]==0,ix[t]]; d=a.mean()-b.mean()
        if abs(d)>.08: rows.append((abs(d),t,nm,round(100*a.mean(),1),round(100*b.mean(),1)))
for r in sorted(rows,reverse=True)[:22]: print(r[1:])
print('\nby final wins')
for t in ('NE','CLE','PIT','KC','CIN','JAX','DEN'):
    w=W[:,ix[t]]; print(t,{float(v):(f"{100*(w==v).mean():.0f}% of runs",f"in {100*P[w==v,ix[t]].mean():.1f}%") for v in sorted(set(w)) if (w==v).mean()>.01})
g=G.index('16|BUF@DEN')
for nm,v in (('DEN beats BUF',1),('BUF beats DEN',0)):
    m=res[:,g]==v; print(nm,f"{100*m.mean():.0f}%",'#1:',{t:round(100*(S[m][:,ix[t]]==1).mean(),1) for t in ('BUF','DEN','JAX')})
print('wk16 game probs home', {G[k]:round(100*(res[:,k]==1).mean()) for k in range(len(G)) if any(t in G[k].split('|')[1].split('@') for t in T8)})
