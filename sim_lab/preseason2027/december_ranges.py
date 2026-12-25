"""Conditional veteran season distributions. Each peer supplies all three scoring formats."""
import numpy as np
import pandas as pd

FIELDS = ['pos','total','games','seasonMiss','lateMissing','core','depth','d_share','played']
OUTCOMES = ['y','yp','ys']
FORMATS = ['half','ppr','std']

def weighted(values,weights):
    order=np.argsort(values,axis=0,kind='stable')
    v=np.take_along_axis(values,order,axis=0)
    weights=weights/weights.sum()
    cum=np.cumsum(weights[order],axis=0)
    # Inverse CDF retains the exact mass at zero.
    return np.array([v[np.argmax(cum>=q,axis=0),np.arange(3)] for q in (.1,.9)])

def empirical(past,targets,context=False):
    """Whole-season peer outcomes, conditional on pre-FA forecasts. Never sample seasons in pieces."""
    out=[]
    scale=past.total.to_numpy()+30.
    games=past.games.to_numpy()
    v=past[OUTCOMES].clip(lower=0).to_numpy()
    for r in targets.itertuples():
        factor=(r.total+30.)/scale
        dist=(np.log(factor)/.25)**2+((games-r.games)/3)**2
        w=np.exp(-.5*(dist-dist.min()))
        w/=w.sum()
        if context:
            z=((past.seasonMiss-r.seasonMiss)/.35)**2+((past.lateMissing-r.lateMissing)/.45)**2
            z+=((past.core-r.core)/.4)**2+((past.depth-r.depth)/1.5)**2+((past.d_share-r.d_share)/.08)**2
            local=w*np.exp(-.5*z.to_numpy())
            local/=local.sum()
            n=1./(local@local)
            share=n/(n+30)*min(1.,r.played/8.)
            w=share*local+(1-share)*w
        vals=v*factor.clip(.5,2.)[:,None]
        out.append(weighted(vals,w))
    return np.array(out)
