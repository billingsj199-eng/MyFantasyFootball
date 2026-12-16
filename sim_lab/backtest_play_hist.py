#!/usr/bin/env python3
"""
PLAYER-HISTORY layer for the practice play model (P-20261216-5 candidate; Jack 12-16 "mike evans does this every week then
plays though"). RESEARCH ONLY - the engine is untouched.

Shipped model (P-20261216-3): P = practice-trajectory model (+ missed-last-game shift). Candidate: a player-season intercept -
over his PRIOR report weeks this season (same stage: Thursday = first 2 report days, Friday = 3 days + designation) compare
how often he played with what the model said: shift = logit((hits + K*pbar)/(n + K)) - logit(pbar), pbar = mean model P on
those weeks; P' = sgm(logit(P) + shift). Weeks he was designated Out / Doubtful count too (honest), and Friday Out / Doubtful
stay hard (the designation decides). Variant 'early': only prior weeks whose first report day was DNP / LP (the pattern).
Grading = backtest_play_prob.py's: Brier, called right, expected-points MAE; 2019-25 leave-one-season-out + 2026 W1-14
(model fit on 2019-25).
"""
import os, sys, numpy as np, pandas as pd
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import build_practice_trajectory as T, backtest_play_prob as P
lg, sg = T.lg, T.sg
A = pd.read_pickle(os.path.join(HERE, "_tmp", "play_prob_rows.pkl"))
R26 = pd.read_pickle(os.path.join(HERE, "_tmp", "play_prob_rows_2026.pkl"))
STAGES = (("thu", 2, False), ("fri", 3, True))


def model_p(M, adj, ms, df, k, final):
    return np.array([sg(lg(T.predict_adj(M, adj, r, k, final)) + (ms if r.missed else 0)) for r in df.itertuples(index=False)])


def hist_shift(df, p, K, early):
    """per row: shift from the same player's earlier rows in the same season"""
    out = np.zeros(len(df)); n_used = np.zeros(len(df), int)
    d = df.reset_index(drop=True).assign(_p=p)
    for (yr, nm), g in d.groupby(["year", "name"]):
        g = g.sort_values("week")
        hits = n = ps = 0.0
        for i, r in g.iterrows():
            if n > 0:
                pbar = min(.98, max(.02, ps / n))
                out[i] = lg((hits + K * pbar) / (n + K)) - lg(pbar); n_used[i] = n
            if (not early) or (r.s1 in ("DNP", "LP") and (early != "notout" or r.des in ("none", "Questionable"))):
                hits += r.played; n += 1; ps += r._p
    return out, n_used


def grade(pb, pc, df):
    y, lv, pts = df.played.values, df.level.values, df.pts.values
    return (np.mean((pb - y) ** 2), np.mean((pc - y) ** 2), np.mean((pb >= .5) == y), np.mean((pc >= .5) == y),
            np.mean(np.abs(pb * lv - pts)), np.mean(np.abs(pc * lv - pts)))


def run(K, early, verbose=False):
    res = {}
    for stage, k, final in STAGES:
        folds = []
        for Y in T.YEARS + [2026]:
            tr = A if Y == 2026 else A[A.year != Y]
            te = (R26 if Y == 2026 else A[A.year == Y]).reset_index(drop=True)
            M = T.fit(tr, max(tr.year)); adj = T.fit_adj(tr, M); ms = P.fit_missed(tr, M, adj, k, final)
            pb = model_p(M, adj, ms, te, k, final)
            if final: pb = np.where(np.isin(te.des.values, ["Out", "Doubtful"]), [P.base_p(r, "fri") for r in te.itertuples(index=False)], pb)
            sh, nu = hist_shift(te, pb, K, early)
            pc = np.array([sg(lg(x) + s) for x, s in zip(pb, sh)])
            if final: pc = np.where(np.isin(te.des.values, ["Out", "Doubtful"]), pb, pc)
            folds.append((Y, len(te), (nu > 0).mean()) + grade(pb, pc, te))
        res[stage] = folds
    return res


def show(res, label):
    print(f"\n##### {label}")
    for stage, folds in res.items():
        print(f"  {stage}: season  n  hist% | Brier ship -> hist | right ship -> hist | ptsMAE ship -> hist")
        w = [0, 0]
        for Y, n, h, b0, b1, r0, r1, m0, m1 in folds:
            print(f"     {Y} {n:5d} {h:5.2f} | {b0:.4f} -> {b1:.4f} | {r0:.3f} -> {r1:.3f} | {m0:.3f} -> {m1:.3f}")
            if Y != 2026: w[0] += b1 < b0; w[1] += m1 < m0
        hist = [f for f in folds if f[0] != 2026]; N = sum(f[1] for f in hist)
        avg = lambda j: sum(f[j] * f[1] for f in hist) / N
        print(f"     2019-25 pooled: Brier {avg(3):.4f} -> {avg(4):.4f} ({w[0]}/7) | right {avg(5):.3f} -> {avg(6):.3f} | MAE {avg(7):.3f} -> {avg(8):.3f} ({w[1]}/7)")


if __name__ == "__main__":
    if len(sys.argv) > 1:
        for K in (4, 8, 16):
            show(run(K, "notout"), f"K={K} early DNP/LP weeks that ended Q / no designation")
            if K == 16: show(run(K, True), "K=16 early-DNP/LP weeks only")
    else:
        for K in (2, 4, 8):
            for early in (False, True):
                show(run(K, early), f"K={K} {'early-DNP/LP weeks only' if early else 'all prior report weeks'}")
