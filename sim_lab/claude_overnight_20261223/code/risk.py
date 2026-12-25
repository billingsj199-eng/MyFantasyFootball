from core import *
from run9 import D,second
from sklearn.linear_model import LogisticRegression
import lightgbm as lgb
X,R=setup()
cols=[c for c in dict.fromkeys(BASE+['A_moved','A_dqb','A_newqb','A_rook','A_newhc','A_wt','A_vnet_t','A_vnet_c','A_rm_top','A_room_gap']+FILM) if c in X]
D=D.merge(X[['season','pid']+[c for c in cols if c not in D.columns]],on=['season','pid'],how='left'); D=D[D.season>=2014].copy()
D['ladp']=np.log(D.adp); D['gap']=D.g_ens5
# events, all against price: bust = under 60% of what that price returns; hit = 125%+ and starter; winner = 50+ usable points above slot value
D['bust']=(D.y_tot<.6*D.m_y_tot).astype(int); D['winner']=((D.v-D.s_v)>=50).astype(int); D['hurt6']=(D.y_g<=9).astype(int); D['star']=(D.v>=90).astype(int); D['beat']=(D.e_c>0).astype(int)
h=D[(D.season<=2025)&(D.adp<=150)]; print('base rates',h[['bust','winner','hurt6','star','beat']].mean().round(3).to_dict()); print(h.groupby('pos')[['bust','winner','hurt6','star']].mean().round(3).to_string())
h['band']=pd.cut(h.adp,[0,12,24,48,84,120,150]); print(h.groupby('band')[['bust','winner','star','hurt6']].mean().round(2).to_string())
def base(d):
    l=d.ladp; k=[2.2,3.2,4.0,4.6]; B=np.c_[l]+0; B=np.column_stack([l]+[np.clip(l-a,0,None) for a in k]+[(d.pos==q)*1. for q in('QB','RB','TE')]+[(d.pos==q)*(l-3.8) for q in('QB','RB','TE')]); return B
def ev(y,p,b): 
    eps=1e-4; ll=lambda q:-(y*np.log(np.clip(q,eps,1))+(1-y)*np.log(np.clip(1-q,eps,1))).mean(); br=lambda q:((q-y)**2).mean()
    return 1-br(p)/br(b),1-ll(p)/ll(b)
from sklearn.metrics import roc_auc_score
G={'price only':None,'+ gap':['gap'],'+ gap,age,injury':['gap','age','exp','p1_hurt','p1_hurt_end','p1_miss','miss3','s_ts'],'+ ceiling/floor':['gap','p1_sd','p1_b20','p1_mx','p1_bust5','c_best','best_gap','s_ts'],'ALL gbm':'gbm'}
out={}
for t in ('bust','winner','star','hurt6'):
    P={k:[] for k in G}; Y=[];I=[]
    for T in range(2018,2027):
        tr=D[(D.season<T)&(D.season<=2025)&(D.adp<=170)]; te=D[(D.season==T)&(D.adp<=150)]
        for k,f in G.items():
            if f=='gbm':
                c=['ladp','gap','m_y_tot','is_QB','is_RB','is_TE'] if False else ['ladp','gap','m_y_tot']+[x for x in cols if x in tr]
                b0=LogisticRegression(C=.3,max_iter=2000).fit(np.c_[base(tr),tr.gap.fillna(0)/40],tr[t]); s0=b0.decision_function(np.c_[base(tr),tr.gap.fillna(0)/40]); s1=b0.decision_function(np.c_[base(te),te.gap.fillna(0)/40])
                m=lgb.LGBMClassifier(num_leaves=4,n_estimators=80,learning_rate=.03,min_child_samples=40,colsample_bytree=.3,subsample=.7,subsample_freq=1,reg_lambda=30,verbosity=-1,n_jobs=2,random_state=1).fit(tr[c].astype(float),tr[t],init_score=s0)
                p=1/(1+np.exp(-(s1+m.predict(te[c].astype(float),raw_score=True))))
            else:
                mk=lambda d:np.c_[base(d),*( [((d[x]-tr[x].mean())/tr[x].std()).clip(-3,3).fillna(0) for x in f] if f else [])]
                m=LogisticRegression(C=.15,max_iter=3000).fit(mk(tr),tr[t]); p=m.predict_proba(mk(te))[:,1]
            P[k].append(p)
        Y.append(te[t].to_numpy()); I.append(te.season.to_numpy())
    Y=np.concatenate(Y);I=np.concatenate(I); P={k:np.concatenate(v) for k,v in P.items()}; m=I<=2025
    print('\n',t,'base',Y[m].mean().round(3)); b=P['price only']
    for k in G:
        a=ev(Y[m],P[k][m],b[m]); yrs=sum(((P[k][I==T]-Y[I==T])**2).mean()<((b[I==T]-Y[I==T])**2).mean() for T in range(2018,2026)); w=[roc_auc_score(Y[(I==T)],P[k][(I==T)]) for T in range(2018,2026)]
        a26=ev(Y[~m],P[k][~m],b[~m]); print(f"   {k:20s} Brier gain {a[0]*100:+.2f}% logloss {a[1]*100:+.2f}% better yrs {yrs}/8 AUC {np.mean(w):.3f} | 2026 Brier {a26[0]*100:+.2f}%")
    out[t]=P
