#!/usr/bin/env python3
"""2026 out-of-sample fold for backtest_play_prob.py (P-20261216-3). Model fit on ALL of 2019-25, applied to 2026 weeks 1-14.
2026 report days come from data/practice_seq_2026.json (daily snapshots of the nfl.com report; the days before a game's
report days are read as Wed/Thu/Fri = game -4/-3/-2, Thu/Sat games -3/-2/-1). Played = any offensive snap (nflverse
snap_counts_2026). Points = weekly_stats_active.js 2026 fpts. Age not available for 2026 (vet flag off)."""
import os, sys, json, re
from collections import defaultdict
import numpy as np, pandas as pd
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import build_practice_trajectory as T, backtest_play_prob as P, bt_common as B
A = pd.read_pickle(os.path.join(HERE, "_tmp", "play_prob_rows.pkl"))
Y = 2026
games = B.load_games(Y)
sn = pd.read_parquet(os.path.join(B.CACHE, f"snap_counts_{Y}.parquet"), columns=["week", "game_type", "player", "position", "team", "offense_snaps", "offense_pct"])
sn = sn[sn.game_type == "REG"]
team_wks = defaultdict(set)
for r in sn.itertuples(index=False): team_wks[B.tm(r.team)].add(int(r.week))
sn = sn[sn.position.isin(T.POS4) & (sn.offense_snaps > 0)]
hist, tmof = defaultdict(dict), {}
for r in sn.itertuples(index=False):
    k = B.cal.norm(str(r.player)); hist[k][int(r.week)] = float(r.offense_pct); tmof[k] = B.tm(r.team)
s = open(r"E:\MyFantasyFootball\MyFantasyFootball Files\data\weekly_stats_active.js", encoding="utf-8").read()
WS = json.loads(s[s.index("{"):s.rindex("}") + 1])
WS = WS.get("players", WS)
fpts = {}
for nm, rec in WS.items():
    if not isinstance(rec, dict): continue
    for w in (rec.get("seasons", {}) or {}).get(str(Y), []):
        if isinstance(w.get("fpts"), (int, float)): fpts.setdefault(B.cal.norm(nm), {})[int(w["wk"])] = float(w["fpts"])
prev_rank = T._elite_map(Y - 1)
Q = json.load(open(os.path.join(HERE, "data", "practice_seq_2026.json")))
rows = []
for W in sorted(map(int, Q)):
    for key, x in Q[str(W)].items():
        if x.get("pos") not in T.POS4: continue
        k = B.cal.norm(x["name"]); tm = B.tm(x.get("tm") or tmof.get(k, ""))
        gm = games.get((tm, W))
        if not gm: continue
        prev = [v for w, v in hist.get(k, {}).items() if w < W]
        if len(prev) < 2 or np.mean(prev) < .40: continue
        gd = gm["date"]; offs = (3, 2, 1) if gd.dayofweek in (3, 5) else (4, 3, 2)
        days = x.get("days", {}); seq, seen, last = [], False, "FP"
        for o in offs:
            v = days.get((gd - pd.Timedelta(days=o)).strftime("%Y-%m-%d"))
            if v in ("DNP", "LP", "FP"): seen, last = True, v
            seq.append(last if seen else "FP")
        fp = fpts.get(k, {}); prior = [v for w, v in fp.items() if w < W and w in hist.get(k, {})]
        if len(prior) < 2: continue
        tw = sorted(w for w in team_wks.get(tm, ()) if w < W); lastg = tw[-1] if tw else None
        missed = int(lastg is not None and lastg not in hist.get(k, {}))
        pl = int(W in hist.get(k, {})); rk = prev_rank.get((k, x["pos"])); inj = (x.get("inj") or "").lower()
        rows.append(dict(year=Y, week=W, name=x["name"], pos=x["pos"], s1=seq[0], s2=seq[1], s3=seq[2], des=x.get("gs") or "none",
                         played=pl, age=None, exp=None, prk=rk, elite=int(rk is not None and rk <= (12 if x["pos"] in ("QB", "TE") else 24)),
                         rest=int("rest" in inj or "not injury" in inj), inj=inj, missed=missed, streak=0,
                         level=float(np.mean(prior)), pts=(fp.get(W, 0.0) if pl else 0.0)))
R = pd.DataFrame(rows)
R = R[~((R.s1 == "FP") & (R.s2 == "FP") & (R.s3 == "FP") & (R.des == "none"))]   # never on the report that week (all-FP carry-in, no designation)
R.to_pickle(os.path.join(HERE, "_tmp", "play_prob_rows_2026.pkl"))
print(f"2026 W1-14: {len(R)} starter injury-weeks, played {R.played.mean():.3f}, missed-last-game {R.missed.mean():.3f}")
M = T.fit(A, 2025); adj = T.fit_adj(A, M)
for stage, k, final in (("thu", 2, False), ("fri", 3, True)):
    ms = P.fit_missed(A, M, adj, k, final)
    pb = np.array([P.base_p(r, stage) for r in R.itertuples(index=False)])
    pc = np.array([P.sg(P.lg(T.predict_adj(M, adj, r, k, final)) + (ms if r.missed else 0)) for r in R.itertuples(index=False)])
    if final: pc = np.where(np.isin(R.des.values, ["Out", "Doubtful"]), pb, pc)
    y, lv, pts = R.played.values, R.level.values, R.pts.values
    print(f"{stage}: Brier {np.mean((pb-y)**2):.4f} -> {np.mean((pc-y)**2):.4f} | right {np.mean((pb>=.5)==y):.3f} -> {np.mean((pc>=.5)==y):.3f} | ptsMAE {np.mean(abs(pb*lv-pts)):.3f} -> {np.mean(abs(pc*lv-pts)):.3f}")
    for lab, m in (("missed last game", R.missed.values == 1), ("played last game", R.missed.values == 0)) + tuple((f"des {d}", R.des.values == d) for d in ("none", "Questionable", "Doubtful", "Out")):
        if m.sum() >= 10: print(f"   {lab:18s} n {m.sum():4d} played {y[m].mean():.3f} | Brier {np.mean((pb[m]-y[m])**2):.4f} -> {np.mean((pc[m]-y[m])**2):.4f} | MAE {np.mean(abs(pb[m]*lv[m]-pts[m])):.3f} -> {np.mean(abs(pc[m]*lv[m]-pts[m])):.3f}")
    # by week half
    for lab, m in (("W1-7", R.week.values <= 7), ("W8-14", R.week.values >= 8)):
        print(f"   {lab:18s} n {m.sum():4d} Brier {np.mean((pb[m]-y[m])**2):.4f} -> {np.mean((pc[m]-y[m])**2):.4f} | MAE {np.mean(abs(pb[m]*lv[m]-pts[m])):.3f} -> {np.mean(abs(pc[m]*lv[m]-pts[m])):.3f}")
