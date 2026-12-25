"""Turns a season forecast into a distribution using past players at the same position with a similar forecast. Games and points per game stay paired."""
import numpy as np, pandas as pd
GMAX=lambda T:16 if T>=2021 else (14 if T==2026 else 15)
def usable(H,te,acol,k=.22,extra=None):
    """simulate each player from past players of his position with a similar forecast; keep games and points per game together"""
    rows=[]
    for i,(p,a,r,T,mt,sv) in enumerate(zip(te.pos,te[acol],te.r,te.season,te.m_y_tot,te.s_v)):
        h=H[p]; w=np.exp(-.5*((h['la']-np.log(a))/k)**2); w/=w.sum(); f=a/h['a']; f=f/((w*h['tot']*f).sum()/a)  # keep the mean at the forecast
        ppg=h['ppg']*f; gs=h['g']*GMAX(T)/h['G']; tot=h['tot']*f; val=np.clip(ppg-r,0,None)*gs; rows.append(((w*val).sum(),(w*(tot<.6*mt)).sum(),(w*((val-sv)>=45)).sum(),(w*(gs<=9)).sum(),(w*np.clip(ppg-r,-3,None)*gs).sum()))
    return np.array(rows)
def hist(D,acol,T,start):
    H={}
    for p in('QB','RB','WR','TE'):
        h=D[(D.pos==p)&(D.season<T)&(D.season>=start)&(D.season<=2025)]; H[p]=dict(la=np.log(h[acol].clip(lower=3)).to_numpy(),a=h[acol].clip(lower=3).to_numpy(),tot=h.y_tot.fillna(0).to_numpy(),g=h.y_g.fillna(0).to_numpy(float),ppg=h.y_ppg.fillna(0).to_numpy(),G=h.season.map(GMAX).to_numpy(float))
    return H
