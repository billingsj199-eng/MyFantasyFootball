"""Experimental weekly event simulator. No production hooks. Standard MFF D/ST scoring.

The fit takes only completed seasons. Each forecast uses pregame covariates plus
simulated game states, never the forecast game's observations. Values are per
defense. Its opponent is the offense on each simulated dropback.
"""
import numpy as np
from copy import copy
from scipy.special import expit, ndtr, logit
from dataclasses import dataclass

CUT = [0, 6, 13, 20, 27, 34]
POINTS = np.array([10, 7, 4, 1, 0, -1, -4])
PA = np.arange(81)
BUCKET = np.searchsorted(CUT, PA)
PA_POINTS = POINTS[BUCKET]

def score(pa, sk, it, fr, td, safe, blk):
    return POINTS[np.searchsorted(CUT, pa)] + sk + 2*(it+fr+safe+blk) + 6*td

@dataclass
class Fit:
    """Penalized GLM using grouped trials. Leave the base rate unpenalized."""
    keys: list
    center: np.ndarray
    scale: np.ndarray
    beta: np.ndarray
    family: str
    def predict(self, x):
        v = self.beta[0]
        for i,k in enumerate(self.keys):
            v = v + self.beta[i+1] * ((x[k]-self.center[i])/self.scale[i])
        return expit(v) if self.family=='bin' else np.exp(v) if self.family=='count' else v

def fit(z, keys, y, family='bin', trials=None, penalty=200):
    x=z[keys].to_numpy(float)
    center=x.mean(0); scale=x.std(0)
    X=np.column_stack((np.ones(len(x)),(x-center)/np.maximum(scale,1e-6)))
    n=np.ones(len(x)) if trials is None else np.asarray(trials,float)
    y=np.asarray(y,float)
    assert np.isfinite(X).all() and np.isfinite(y).all() and np.all(y>=0)
    if family=='bin':assert (y<=n).all()
    beta=np.zeros(X.shape[1])
    rate=y.sum()/n.sum()
    beta[0]=logit(rate) if family=='bin' else np.log(rate) if family=='count' else rate
    ridge=np.diag([0]+[penalty]*len(keys))
    for _ in range(30):
        eta=X@beta
        if family=='bin':
            prob=expit(eta);mu=n*prob;w=mu*(1-prob)
        elif family=='count':
            mu=np.exp(eta);w=mu
        else:
            mu=eta;w=np.ones(len(x))
        step=np.linalg.solve((X.T*w)@X+ridge,X.T@(y-mu)-ridge@beta)
        beta+=step
        if np.max(abs(step))<1e-8:break
    assert np.max(abs(step))<1e-6
    return Fit(keys,center,np.maximum(scale,1e-6),beta,family)

def overdisp(k,n,p):
    """Intraclass correlation estimated from the excess binomial variance."""
    return float(np.clip((((k-n*p)**2-n*p*(1-p)).sum())/((n*(n-1)*p*(1-p)).sum()),0,.04))

class EventModel:
    def __init__(self, games):
        d=games.copy()
        self.years=sorted(d.yr.unique())
        self.n=len(d)
        # Bucket probabilities depend on the market. Draw real football scores
        # within buckets so e.g. 3, 7, 10, 14 and 17 retain their observed mass.
        self.thresholds=[fit(d,['oi','margin'],d.pa<=k,penalty=12) for k in CUT]
        h=np.bincount(d.pa.astype(int),minlength=len(PA))
        self.within=h/np.bincount(BUCKET,h)[BUCKET]
        opp=d[['game_id','t','pa','oi']].rename(columns={'t':'opp','pa':'pa2','oi':'oi2'})
        paired=d.merge(opp,on=['game_id','opp'],validate='1:1')
        self.corr=float(np.clip(np.corrcoef(paired.pa-paired.oi,paired.pa2-paired.oi2)[0,1],-.3,.3))
        # Only training observes game script. Prediction integrates over its distribution.
        d['surprise']=d.pa-d.oi
        pre=['oi','margin','home','surprise']
        self.db=fit(d,pre+['odb','ddb'],d.db,'normal',penalty=450)
        self.db_sd=float(np.std(d.db-self.db.predict(d)))
        self.sack=fit(d,pre+['osk','dsk','opr','dpr','qsk','qpr'],d.sk,trials=d.db,penalty=1100)
        self.pick=fit(d,pre+['oit','dit','qit','dpr','opr'],d.it,trials=d.db-d.sk,penalty=950)
        self.rho_s=overdisp(d.sk,d.db,self.sack.predict(d))
        self.rho_i=overdisp(d.it,d.db-d.sk,self.pick.predict(d))
        # Strip sacks create a first pool of fumbles. Other fumbles exclude it.
        self.strip=fit(d,['ost','dst','qst','dforced','dpr'],d.st,trials=d.sk,penalty=1600)
        self.loose=fit(d,pre+['ofu','dforced','opr','dpr'],d.fu,'count',penalty=1800)
        self.strip_recovery=float(d.stlost.sum()/d.st.sum())
        self.other_recovery=float((d.fr.sum()-d.stlost.sum())/d.fu.sum())
        # Rare events are shrunk to league rates. Returned turnovers cannot
        # outnumber actual takeaways. Standalone returns exclude those TDs.
        self.six=float(d.inttd.sum()/d.it.sum())
        self.scoop=float(d.frtd.sum()/d.fr.sum())
        self.st_td=float(d.kicktd.mean())
        self.blocks=float(d.blk.mean())
        self.safety=fit(d,['oi','surprise'],d.safe,'count',penalty=180)
        self.db_offset=0.
        self.factors={k:1. for k in ('sack','pick','strip','loose','safe')}
        self.history=d

    def recent(self, past, year, week):
        """Refresh league rates from 17 prior fantasy weeks, with a half-season prior.
        The fit is untouched. Apply the same opportunity definitions as the event tree.
        """
        assert not self.db_offset and max(self.years)<year
        assert ((past.yr*100+past.wk)<year*100+week).all() and past.act.notna().all()
        date=past.yr*100+past.wk
        recent=past[date.isin(np.unique(date)[-17:])]
        target=self.history
        c=copy(self)
        c.factors=self.factors.copy()
        def refresh(rate):
            return (2*rate(recent)+rate(target))/3
        c.db_offset=refresh(lambda d:d.db.mean())-target.db.mean()
        rates={'sack':lambda d:d.sk.sum()/d.db.sum(),
               'pick':lambda d:d.it.sum()/(d.db-d.sk).sum(),
               'strip':lambda d:d.st.sum()/d.sk.sum(),
               'loose':lambda d:d.fu.mean(),'safe':lambda d:d.safe.mean()}
        for key,rate in rates.items():
            c.factors[key]=refresh(rate)/rate(target)
        c.strip_recovery=refresh(lambda d:d.stlost.sum()/d.st.sum())
        c.other_recovery=refresh(lambda d:(d.fr-d.stlost).sum()/d.fu.sum())
        c.six=refresh(lambda d:d.inttd.sum()/d.it.sum())
        c.scoop=refresh(lambda d:d.frtd.sum()/d.fr.sum())
        c.st_td=refresh(lambda d:d.kicktd.mean())
        c.blocks=refresh(lambda d:d.blk.mean())
        c.cutoff=year*100+week
        return c

    def forecast(self, pre):
        assert max(self.years)<pre.yr.min()
        if hasattr(self,'cutoff'):assert (pre.yr*100+pre.wk==self.cutoff).all()
        x={k:pre[k].to_numpy(float)[:,None] for k in ('oi','margin','home','odb','ddb','osk','dsk','opr','dpr','qsk','qpr','oit','dit','qit','ost','dst','qst','dforced','ofu')}
        x['surprise']=PA[None,:]-x['oi']
        cdf=np.maximum.accumulate(np.column_stack([f.predict(x) for f in self.thresholds]),axis=1)
        mass=np.diff(cdf,axis=1,prepend=0.,append=1.)[:,BUCKET]*self.within
        assert np.allclose(mass.sum(1),1.) and (mass>=0).all()
        est=dict(db=np.clip(self.db.predict(x)+self.db_offset,12,65),sack=self.sack.predict(x),pick=self.pick.predict(x),
                 strip=self.strip.predict(x),loose=self.loose.predict(x),safe=self.safety.predict(x),mass=mass)
        for k,f in self.factors.items():
            est[k]=est[k]*f
            if k in ('sack','pick','strip'):est[k]=np.minimum(est[k],1.)
        return est
    def means(self,p):
        # Integrate over possible final scores. The only approximation is the
        # negligible truncation of simulated dropbacks at zero.
        sk=p['sack']*p['db']
        it=p['pick']*(p['db']-sk)
        strip=sk*p['strip']
        fr=strip*self.strip_recovery+p['loose']*self.other_recovery
        td=it*self.six+fr*self.scoop+self.st_td
        vals=dict(pa=PA,paf=PA_POINTS,db=p['db'],sk=sk,it=it,fr=fr,td=td,st=strip,
                  safe=p['safe'],blk=self.blocks,inttd=it*self.six,frtd=fr*self.scoop,kicktd=self.st_td)
        vals['event']=vals['paf']+sk+2*(it+fr+vals['safe']+self.blocks)+6*td
        return {k:(p['mass']*v).sum(1) for k,v in vals.items()}
    def draw(self, pre, n, rng, audit=False):
        """Draw one slate jointly. Paired opponents share correlated scoring shocks."""
        p=self.forecast(pre);mu=self.means(p)
        shape=(len(pre),n)
        u=rng.standard_normal(shape)
        for _,a in pre.groupby('game_id').indices.items():
            assert len(a)==2
            u[a[1]]=u[a[0]]*self.corr+u[a[1]]*np.sqrt(1-self.corr**2)
        pa=np.stack([np.searchsorted(c,ndtr(v)).clip(0,80) for c,v in zip(p['mass'].cumsum(1),u)])
        def at(k):return np.take_along_axis(p[k],pa,axis=1)
        def binomial(n,p,rho):
            if rho>1e-6:
                m=1/rho-1
                p=rng.beta(m*p,m*(1-p))
            return rng.binomial(n,p)
        db=np.rint(at('db')+rng.normal(size=shape)*self.db_sd).clip(0,90).astype(int)
        sk=binomial(db,at('sack'),self.rho_s)
        it=binomial(db-sk,at('pick'),self.rho_i)
        st=rng.binomial(sk,p['strip'])
        loose=rng.poisson(at('loose'))
        fr=rng.binomial(st,self.strip_recovery)+rng.binomial(loose,self.other_recovery)
        six=rng.binomial(it,self.six)
        scoop=rng.binomial(fr,self.scoop)
        returns=rng.poisson(self.st_td,shape)
        td=six+scoop+returns
        safe=rng.poisson(at('safe'))
        blk=rng.poisson(self.blocks,shape)
        pts=score(pa,sk,it,fr,td,safe,blk)
        assert (pts>=-4).all() and (st<=sk).all() and (sk+it<=db).all()
        assert (fr<=st+loose).all() and (six<=it).all() and (scoop<=fr).all()
        if audit:
            for name,y in [('event',pts),('sk',sk),('it',it),('fr',fr),('td',td),('pa',pa),('db',db)]:
                assert (np.abs(y.mean(1)-mu[name])<6*y.std(1)/np.sqrt(n)+.005).all(),name
        return mu,pts
