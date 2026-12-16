"""Backtest the rating choice for the in-season playoff sim: 2013-2025, standing after week 12 (same point in the season
as 2026-12-05). Simulates the rest with team_sims.sim_season (simple tiebreaks, 5000 sims, hot k .08) and grades
P(playoffs) / P(division) Brier + ROS wins MAE vs what happened. Writes backtest_ratings.log."""
import os, sys
import numpy as np
import pandas as pd
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "..", "preseason2027")); sys.path.insert(0, HERE)
import team_sims as TS
import ratings as RT

S = RT.load_games(os.path.join(HERE, "source", "games_nflverse_20261205.csv"), 2012, 2026)
post = pd.read_csv(os.path.join(HERE, "source", "games_nflverse_20261205.csv"))
log = open(os.path.join(HERE, "backtest_ratings.log"), "w", encoding="utf-8")
def P(*a):
    s = " ".join(str(x) for x in a); print(s, flush=True); log.write(s + "\n"); log.flush()

def brier(p, y): return float(np.mean((np.asarray(p) - np.asarray(y)) ** 2))
rows = []
WK = 12
for Y in range(2013, 2026):
    g = S[S.season == Y]; sd = float((S[S.season < Y].margin - S[S.season < Y].spread_line).std())
    pp = post[(post.season == Y) & (post.game_type != "REG")]
    made = set(pp.home_team.map(RT.tm)) | set(pp.away_team.map(RT.tm))
    w_act = {t: 0.0 for t in RT.TEAMS}; pdf = {t: 0.0 for t in RT.TEAMS}
    for x in g.itertuples(index=False):
        s = 1.0 if x.margin > 0 else (0.5 if x.margin == 0 else 0.0); w_act[x.home_team] += s; w_act[x.away_team] += 1 - s
        pdf[x.home_team] += x.margin; pdf[x.away_team] -= x.margin
    divw = {max(ts, key=lambda t: (w_act[t], pdf[t])) for ts in RT.DIV.values()}
    seen = g[g.week <= WK]
    banked = {x.game_id: (1.0 if x.margin > 0 else (0.5 if x.margin == 0 else 0.0)) for x in seen.itertuples(index=False)}
    bw = {t: 0.0 for t in RT.TEAMS}
    for x in seen.itertuples(index=False): s = banked[x.game_id]; bw[x.home_team] += s; bw[x.away_team] += 1 - s
    bl, el, sr, hfa = RT.ratings(S, Y, WK, 0.5)
    variants = {"ELO_upd": el, "SPREADS_upd": sr, "BLEND_50": bl,
                "BLEND_70spr": {t: .7 * sr[t] + .3 * el[t] for t in RT.TEAMS}}
    for lab, rt in variants.items():
        for hk in (0.0, 0.08):
            TS.RNG = np.random.default_rng(Y)
            teams, W, po, dv = TS.sim_season(g, rt, 2.0, sd, banked=banked, hot_k=hk, n=5000)
            for i, t in enumerate(teams):
                rows.append({"season": Y, "model": f"{lab}_hot{hk}", "team": t, "ros_pred": W[:, i].mean() - bw[t], "ros_act": w_act[t] - bw[t],
                             "p_po": po[:, i].mean(), "made": float(t in made), "p_div": dv[:, i].mean(), "divwin": float(t in divw)})
    P(f"  {Y} done (sd {sd:.2f}, fitted hfa {hfa:.2f})")
O = pd.DataFrame(rows)
P(f"\nIn-season playoff sim backtest, standing after week {WK}, 2013-2025 (13 seasons x 32 teams)")
P("  model                 ROS-wins MAE  Brier(playoffs)  Brier(div)   seasons best-or-tied vs ELO_upd_hot0.08 on playoff Brier")
base = O[O.model == "ELO_upd_hot0.08"].groupby("season").apply(lambda d: brier(d.p_po, d.made))
for lab in O.model.unique():
    m = O[O.model == lab]
    per = m.groupby("season").apply(lambda d: brier(d.p_po, d.made))
    P(f"  {lab:22s} {np.mean(np.abs(m.ros_pred - m.ros_act)):8.3f}      {brier(m.p_po, m.made):.4f}         {brier(m.p_div, m.divwin):.4f}      {int((per <= base + 1e-12).sum())}/13")
O.to_csv(os.path.join(HERE, "backtest_ratings_rows.csv"), index=False)
