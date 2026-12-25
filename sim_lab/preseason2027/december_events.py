"""Pre-FA history and JM features shared between the local board and its replay."""
import numpy as np
import pandas as pd
import preseason_model as pm
import a15_rookies as ro

CUTS={'QB':12,'RB':24,'WR':36,'TE':12}
BOX='att cmp pyd ptd int_ car ryd rtd tgt rec cyd ctd fl tp'.split()
EXTRA=['box_'+k for k in BOX]+['yardsTarget','yardsCarry','yardsAttempt','catchRate','completion','passTd','passInt','rushShare','targetShare']
K=['season','pid']

def profile(weeks,cut):
    # Compare each prior December with its own league as it stood at the same cutoff.
    w=weeks.copy()
    w['pos']=w.position.replace({'FB':'RB'})
    w=w[w.pos.isin(CUTS)].sort_values(['season','week'])
    seen=w[w.week<=cut]
    prev=w[w.week<w.season.map(pm.final_week)]
    def totals(t):
        a=t.groupby(K).agg(pos=('pos','last'),half=('half','sum'),rec=('rec','sum')).reset_index()
        a['std']=a.half-.5*a.rec
        a['ppr']=a.half+.5*a.rec
        for f in ['half','ppr','std']:
            a[f+'_prior_rank']=a.groupby(['season','pos'])[f].rank(ascending=False,method='min')
            a[f+'_star']=a[f+'_prior_rank'].le(a.pos.map(CUTS))
        return a
    base=totals(seen)
    old=totals(prev)
    for f in ['half','ppr','std']:
        lookup=old[old[f+'_star']].groupby(['pid','pos']).season.min()
        first=lookup.reindex(pd.MultiIndex.from_frame(base[['pid','pos']])).values
        base[f+'_past_star']=first<base.season
    # Rate denominators for sparse work use a small zero-centered pseudocount.
    b=seen.groupby(K)[BOX+['team_car','team_tgt']].sum()
    g=seen.groupby(K).week.nunique()
    box=b[BOX].div(g,axis=0).add_prefix('box_')
    for k,u,v,n in [('yardsTarget','cyd','tgt',12),('yardsCarry','ryd','car',20),
                    ('yardsAttempt','pyd','att',40),('catchRate','rec','tgt',12),
                    ('completion','cmp','att',40),('passTd','ptd','att',40),('passInt','int_','att',40),
                    ('rushShare','car','team_car',20),('targetShare','tgt','team_tgt',12)]:
        box[k]=b[u]/(n+b[v])
    x=base[K+[k for k in base if k.endswith(('_prior_rank','_past_star'))]].join(box,on=K)
    x['season']+=1
    return x

def talent(x):
    j,_=ro.load_jm()
    key=['yr','pos','key']
    hist=j.drop_duplicates(key,keep=False).set_index(key).jm
    years=x.exp.clip(lower=1)
    index=pd.MultiIndex.from_arrays([x.season-years,x.pos,x.name.map(pm.nrm)])
    x['jmPrior']=hist.reindex(index).values
    x['jmFade']=((x.jmPrior-55)/25/years).fillna(0)
    x['draftFade']=((np.log(262)-x.lpick)/np.log(262)/years).fillna(0)
    return x
