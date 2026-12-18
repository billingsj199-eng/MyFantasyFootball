"""Fit and evaluate live matchup probabilities. See matchups.md for the sampling design."""
import argparse
from pathlib import Path
import subprocess

import numpy as np
import pandas as pd
from sklearn.linear_model import LogisticRegression
from fit_situations import build, prepare


def snapshots(args):
    frame = prepare(build(args))
    frame = frame[frame.expect>=6].sort_values(['year','week','game','secs','pid'])
    fields = ('year week game secs team pid pos expect receptions pts rec final catches margin '
              'ball down dist goal otos dtos targets carries passes snaps plays').split()
    frame[fields].to_csv(args.work/'players.csv',index=False,na_rep='NaN')


def calibrate(rows):
    fit = rows[(rows.year<=2024) & (rows.late==1)]
    x = [f'x{i}' for i in range(8)]
    # Symmetric features have no intercept. Give a tie half a win on each side.
    train = pd.concat([fit,fit[fit.result==.5]],ignore_index=True)
    labels = (train.result==1).astype(int)
    labels.iloc[len(fit):] = 1
    model = LogisticRegression(fit_intercept=False,C=.1)
    model.fit(train[x],labels,sample_weight=np.where(train.result==.5,.5,1))
    print('fit',len(fit),'weights',model.coef_[0].round(5))
    assert np.allclose(model.predict_proba(fit[x])[:,1],fit.new,atol=.00005), 'Review the weights in _matchupProbability'


def evaluate(rows):
    rows = rows[rows.year>2024].copy()
    rows['corr'] = 1/(1+np.exp(-1.702*rows.z))
    for year,test in rows.groupby('year'):
        print(year,'games',test.game.nunique(),'   n   old   covariance   deployed')
        two = test[(test.countA>=2) & (test.countB>=2) & (test.split!='offset')]
        for name,group in [('overall',two),('Q4',two[two.secs<=900]),('early',two[two.secs>900]),
                           ('last4',two[two.secs<=240]),('same',two[two.split=='same']),
                           ('mixed',two[two.split=='mixed']),('stack',two[two['stack']==1]),
                           ('cross',two[two.cross==1]),('2x2',two[(two.countA==2)&(two.countB==2)]),
                           ('uneven',two[two.countA!=two.countB]),('4x4',two[two.countA==4]),
                           ('1x2',test[test.countA==1]),('offset',test[test.split=='offset'])]:
            scores = [((group[k].clip(.01,.99).round(2)-group.result)**2).mean() for k in ['old','corr','new']]
            print(name,len(group),*[round(float(v),5) for v in scores])


if __name__ == '__main__':
    p = argparse.ArgumentParser()
    p.add_argument('--cache', type=Path, required=True)
    p.add_argument('--work', type=Path, required=True)
    p.add_argument('--prepare', action='store_true')
    p.add_argument('--grade-only', action='store_true')
    p.add_argument('--format',type=float,choices=[0.,.5,1.],default=1.)
    p.set_defaults(check=2026)
    args = p.parse_args()
    if args.prepare or not (args.work/'players.csv').exists():
        snapshots(args)
    if not args.prepare and not args.grade_only:
        subprocess.run(['node',str(Path(__file__).with_name('replay_matchups.cjs')),str(args.work),str(args.format)],check=True)
    if not args.prepare:
        rows = pd.read_csv(args.work/f'matchups-{args.format:g}.csv')
        if args.format==1:
            calibrate(rows)
        evaluate(rows)
