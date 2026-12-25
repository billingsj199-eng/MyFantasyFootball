"""One continuous JM-to-rookie-season relationship per position, fit at refresh time."""
import numpy as np
from scipy.optimize import nnls


def design(scores):
    # Bernstein cubic in cumulative form. Nonnegative successive control-point
    # increments guarantee a nondecreasing response for every JM score in [0,100].
    x = np.clip(np.atleast_1d(scores).astype(float), 0, 100) / 100.
    return np.column_stack((np.ones_like(x), 1-(1-x)**3, 3*x**2-2*x**3, x**3))


def weighted_quantiles(values, weights, quantiles):
    i = np.argsort(values, kind='stable')
    w = weights[i]
    return np.interp(quantiles, (np.cumsum(w)-.5*w)/w.sum(), values[i])


class RookieCurve:
    def __init__(self, past):
        if past.pos.nunique()!=1 or len(past)<20:
            raise ValueError("Need one position with at least 20 completed rookie outcomes")
        self.jm = past.jm.to_numpy(float)
        self.round = past['round'].to_numpy(float)
        self.games = past.games.to_numpy(float)
        self.rec = past.rec.to_numpy(float)
        self.total = past.total.to_numpy(float)
        X = design(self.jm)
        # Fit standard points and catches separately. The same expected catches
        # drive the format changes, guaranteeing a consistent order in all three.
        targets = (self.total-.5*self.rec, self.rec, self.games)
        self.coef = np.column_stack([nnls(X,y)[0] for y in targets])
        self.fitted = X @ self.coef

    def estimate(self, scores):
        return design(scores) @ self.coef

    def project(self, score):
        std, rec, games = self.estimate([score])[0]
        games = min(17., games)
        tot = std+.5*rec
        # No cutoff at the 20th/40th player. Similar JM gets more influence on the
        # uncertainty estimates, using residuals around the fitted curve.
        w = np.exp(-.5*((self.jm-float(score))/12.)**2)
        w /= w.sum()
        rd_lo,rd_med,rd_hi = weighted_quantiles(self.round,w,[.25,.5,.75])
        result = dict(total=tot, games=games, ppg=tot/games if games>0 else 0.,
                      rec=rec, rec_pg=rec/games if games>0 else 0.,
                      rd_med=rd_med, rd_lo=rd_lo, rd_hi=rd_hi,
                      p_drafted=float(w@(self.round<=7)))
        for suffix,rate in [('_std',0.),('',.5),('_ppr',1.)]:
            predicted = std+rate*rec
            y = self.total+(rate-.5)*self.rec
            residual = y-(self.fitted[:,0]+rate*self.fitted[:,1])
            # A missed rookie year remains zero even when the target is stronger.
            outcomes = np.where(self.games>0, np.maximum(0., predicted+residual), 0.)
            lo,hi = weighted_quantiles(outcomes,w,[.10,.90])
            result['tot_p10'+suffix] = min(lo,predicted)
            result['tot_p90'+suffix] = max(hi,predicted)
            if not suffix:
                result['risk'] = float(w@(outcomes<.70*tot))
                result['upside'] = float(w@(outcomes>1.30*tot))
        return result

