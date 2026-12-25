"""Regularized corrections to the season simulation, evaluated with rolling forecasts."""
import numpy as np
import pandas as pd
import offseason_risk as risk
import season_signals as signals

def enrich(rows,s):
    g=rows.join(s.set_index(['season','pid']),on=['season','pid'])
    g['nfl_year']=g.season-g.entry+1
    g['limited']=1/(1+g.history/12)
    g['early']=1/(g.nfl_year-1).clip(lower=1)
    g['adjusted_pg']=g.prior_ppg-g.prior_td
    g['capital']=np.log(80/g.dc_pick.fillna(290).clip(lower=1))
    g['dc_weight']=g.capital*g.early
    g['jm_weight']=((g.old_jm-55)/25)*g.early
    g['age_curve']=(g.age-27).clip(-6,10)
    g['after27']=g.age_curve.clip(lower=0)
    g['production']=g.prior_ppg*g.prior_games/(g.prior_games+4)
    g['role_change']=g.delta_share*g.limited
    g['qualified']=g.bucket.isin(['drafted','extension','low_gtd','other_signed'])
    # Possible workload opening if unsigned teammates leave. No assumed transaction.
    key=[g.season,g.prior_team,g.pos]
    volume=g.prior_tgt+.45*g.prior_car+.13*g.prior_opp*g.prior_games
    for name,mask in [('open',g.bucket.eq('expiring')),('locked',g.qualified)]:
        v=volume.where(mask,0)
        g[name+'_work']=(v.groupby(key).transform('sum')-v)/g.tgames
    return g

def design(g):
    # Position and experience interactions are partially pooled with ridge shrinkage.
    pos=pd.get_dummies(g.pos,dtype=float).reindex(columns=['QB','RB','TE','WR'],fill_value=0)
    f=pd.DataFrame(index=g.index)
    def add(k,cols):
        for c in cols.split():
            f[k+'/'+c]=g[c].astype(float)
    add('base','tot_nov g_use')
    add('production','skill history prior_opp prior_share production adjusted_pg older_ppg')
    add('age','age_curve after27')
    add('capital','early limited dc_weight')
    add('jm','jm_weight')
    add('form','delta_half')
    add('usage','delta_opp delta_share role_change delta_non_td delta_tdpts')
    add('snaps','snap_share delta_snap late_snap')
    add('routes','routes_pg tprr yprr')
    add('team','off pace pass_rate change')
    add('availability','prior_ir gap_hist absence late_miss')
    add('reserve','end_ir')
    add('contract','left gshare apy_cap_pct')
    add('competition','open_work locked_work')
    for val in ['drafted','extension','low_gtd','expiring','option','unknown']:
        f['contract/'+val]=g.bucket.eq(val).astype(float)
    for p in pos:f['base/'+p]=pos[p]
    return f,pos

def prepare(g):
    f,pos=design(g)
    return f.to_numpy(float),pos.to_numpy(float),np.array([x.split('/')[0] for x in f])

def matrices(data,tr,te):
    f,pos,groups=data
    valid=np.isfinite(f[tr])
    counts=valid.sum(axis=0)
    mean=np.nansum(f[tr],axis=0)/np.maximum(counts,1)
    sigma=np.sqrt(np.nansum(np.square(f[tr]-mean),axis=0)/np.maximum(counts,1))
    Z=np.where(counts>=60,np.nan_to_num((f-mean)/np.maximum(sigma,.001)),0).clip(-3,3)
    # Own-position effects share a pooled coefficient. Rare features shrink via smaller support.
    mixed=(Z[:,:,None]*pos[:,None,:]*.8).reshape(len(Z),-1)
    X=np.column_stack([Z,mixed])
    return X[tr],X[te],np.r_[groups,np.repeat(groups,4)]

def estimate(train,test,mat,include,pen=500,detail=False):
    X,T,groups=mat
    mask=np.isin(groups,include)
    X=X[:,mask];T=T[:,mask]
    # Predict the size of over/under-performance separately. Include complete zeroes.
    d=(train.act_total-train.tot_nov).to_numpy()
    y=np.column_stack([np.maximum(d,0),np.maximum(-d,0)])
    mean=y.mean(0)
    b=np.linalg.solve(X.T@X+pen*np.eye(X.shape[1]),X.T@(y-mean))
    vals=(mean+T@b).clip(0)
    plus,minus=vals.T
    res=pd.DataFrame({'gain':plus,'loss':minus,'edge':plus-minus},index=test.index)
    if detail:
        for k in include:
            sub=groups[mask]==k
            res['eff_'+k]=T[:,sub]@(b[sub,0]-b[sub,1])
    return res

def cap(g):
    return np.minimum(25.,.15*g.tot_nov)

CORE=['base','production','contract']
FULL=CORE+['form','snaps','age','routes','jm']
LABELS={'base':'Projection','production':'Production','contract':'Contract','form':'Recent scoring',
        'snaps':'Snap share','age':'Age','routes':'Routes','jm':'Early JM'}

def score_vets(current,profiles,week,neighbors):
    """Estimate gain and shortfall versus Sims. Separate logistic tail probabilities.
    Never change the Sims totals, VOR, raw ranges or editable board.
    """
    c=risk.deals()
    inputs=signals.signals(week)
    # Keep the current index intact through all joins. Train only on complete seasons.
    past=enrich(risk.history(profiles,c),inputs)
    from board_context import current_terms
    now=enrich(current_terms(risk.contract_features(current,c)),inputs)
    tr=past[past.tot_nov>=25]
    if tr.season.max()>=now.season.min():raise ValueError('Training year overlaps live year')
    new=now[now.tot_nov>=25]
    allrows=pd.concat([tr,new],ignore_index=True)
    train=allrows.season<now.season.min()
    mat=matrices(prepare(allrows),train,~train)
    out=neighbors[['risk','upside']].copy()
    out['tilt']=0.
    out['why']=''
    out['detail']=''
    out.loc[new.index,['risk','upside']]=risk.fit(tr,new,False,True)[:,:2]
    for positions,features in [(['QB'],CORE),(['WR','RB'],FULL)]:
        fit=estimate(tr,new,mat,features,detail=True)
        idx=new.index[new.pos.isin(positions)]
        scale=((new.tot_nov-25)/50).clip(0,1)
        delta=fit.edge.clip(-cap(new),cap(new))*scale
        out.loc[idx,'tilt']=delta.loc[idx]
        out.loc[idx,['gain','loss']]=fit.loc[idx,['gain','loss']].round(1)
        for i in idx:
            # Largest fitted contributions relative to the training average.
            parts=sorted([(k,fit.at[i,'eff_'+k]) for k in features],key=lambda x:-abs(x[1]))
            out.at[i,'why']=' · '.join(LABELS[k]+(' ↑' if n>0 else ' ↓') for k,n in parts[:2] if abs(n)>=1)
            out.at[i,'detail']=' · '.join(f'{LABELS[k]} {n:+.1f}' for k,n in parts if abs(n)>=.1)
    out['nfl_year']=now.nfl_year
    out['prior_jm']=now.old_jm
    out['deal_group']=now.bucket
    out['age_at_start']=now.age.round(1)
    out['late_delta']=now.delta_half.round(1)
    out['late_share']=(now.delta_share*100).round(1)
    out['snap_delta']=(now.delta_snap*100).round()
    out['routes_pg']=now.routes_pg.round(1)
    out['prior_games']=now.prior_games
    out['pred_offense_change']=now.change.round(2)
    out['possible_open_work']=now.open_work.round(2)
    return out.reindex(current.index).join(now[['deal_label','deal_at','cap_save','cap_dead','health_watch','health_at']])

