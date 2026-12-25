"""One half-PPR WR lineup score. Inputs must be computed pregame. No ADP, rank, external points or outcome is read."""
from math import exp, sqrt, isfinite

FIELDS=('corrected','sim50','adaptive_targets','normal_volume','route_estimate','time_rate',
        'healthy','q_group','availability_prob','prior_outs')

def lineup(row):
    """Combine a simulated mean and median with evidence of role and participation."""
    vals={k:float(row[k]) for k in FIELDS if k!='q_group'}
    if not all(isfinite(v) for v in vals.values()):raise ValueError('Nonfinite WR input')
    if not 0<=vals['availability_prob']<=1:raise ValueError('Invalid play probability')
    center=vals['corrected']
    normal=vals['normal_volume']
    role=.50*vals['adaptive_targets']+.25*normal+.25*vals['route_estimate']*vals['time_rate']
    report={'Full':1.,'Limited':.70}.get(row['q_group'],0.)
    recovery=1/sqrt(1+.5*max(0,vals['prior_outs']))
    strength=(.4+.6/(1+exp((4-normal)/1.5)))*(.5+.5*vals['availability_prob'])
    practice=report*recovery*strength
    weight=.75/(1+exp((role-5.5)/1.5))*(1-practice)
    movement=weight*(vals['sim50']-center)
    restored=.8*practice*max(0.,vals['healthy']-center)
    return dict(weeklyScore=max(0.,center+movement+restored),medianWeight=weight,
                practiceAdded=restored,medianShift=movement,roleVolume=role)
