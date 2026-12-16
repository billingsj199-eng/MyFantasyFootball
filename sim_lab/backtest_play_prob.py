#!/usr/bin/env python3
"""
PLAY PROBABILITY from practice reports (Jack 2026-12-16: "make the assumption if playing or out based on reports online
and practice reports"). PROPOSAL RESEARCH ONLY - nothing here touches the engine.

Question: does the calibrated practice-TRAJECTORY model (build_practice_trajectory.py: Wed-Thu-Fri sequence + final
designation + rest/vet/elite/concussion shifts), plus a 'missed his last game' shift, call play / out and the week's
fantasy points better than what the engine does today at the same point in the week?

Population = build_practice_trajectory.py's (FootballDB every-day reports 2019-25, regular starters: 40%+ snaps over
2+ prior games, final week excluded). Played = any offensive snap. Points = PPR from weekly_rec (0 if he sat);
level = his mean PPR over the season's prior games (2+).

Baseline = today's engine, emulated:
  Thursday (2 report days, no designation yet):
     missed his last game (Sleeper's Out lingers)   -> .50  (out-unconfirmed 'Out lingering' tier)
     else latest practice DNP (Sleeper Q)           -> .75  (q-dnp)
     else                                           -> 1.0
  Friday final (3 days + designation):
     Out -> 0;  Doubtful -> BANGED D play;  Questionable -> INJ_PLAY[Q-<last day>][pos] (+ Q_STREAK -.24 when he
     missed his last game);  no designation -> 1.0
Candidate = trajectory model fit leave-one-season-out (pre[seq] on Thursday, fin[seq|des] on Friday, + adj shifts),
            + a logit shift for 'missed his last game' fit on the training seasons.
Grading: Brier (play/out), % called right at .5, expected-points MAE (P x level vs actual), per held-out season.
"""
import os, sys, math, json
from collections import defaultdict
import numpy as np, pandas as pd
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import build_practice_trajectory as T
import bt_common as B
from backtest_sim_calibration import weekly_rec, played as _played

INJ_PLAY = {'Q-FP': {'QB': 0.830, 'RB': 0.898, 'WR': 0.868, 'TE': 0.857}, 'Q-LP': {'QB': 0.528, 'RB': 0.715, 'WR': 0.737, 'TE': 0.750},
            'Q-DNP': {'QB': 0.466, 'RB': 0.481, 'WR': 0.537, 'TE': 0.523}}
D_PLAY = {'QB': 0.006, 'RB': 0.005, 'WR': 0.02, 'TE': 0.006}
lg, sg = T.lg, T.sg


def load():
    rows = []
    for Y in T.YEARS:
        last = 17 if Y <= 2020 else 18
        ros = pd.read_parquet(os.path.join(B.CACHE, f"roster_weekly_{Y}.parquet"), columns=["full_name", "position", "birth_date", "years_exp", "week"])
        bio = {(B.cal.norm(str(r.full_name)), r.position): (r.birth_date, r.years_exp) for r in ros.itertuples(index=False)}
        prev_rank = T._elite_map(Y - 1); season_start = pd.Timestamp(f"{Y}-09-01")
        sn = pd.read_parquet(os.path.join(B.CACHE, f"snap_counts_{Y}.parquet"), columns=["week", "game_type", "player", "position", "team", "offense_snaps", "offense_pct"])
        sn = sn[(sn.game_type == "REG")]
        team_wks = defaultdict(set)
        for r in sn.itertuples(index=False): team_wks[B.tm(r.team)].add(int(r.week))
        sn = sn[sn.position.isin(T.POS4) & (sn.offense_snaps > 0)]
        hist, tmof = defaultdict(dict), {}
        for r in sn.itertuples(index=False):
            k = B.cal.norm(str(r.player)); hist[k][int(r.week)] = float(r.offense_pct); tmof[k] = B.tm(r.team)
        fcache = {}
        for W in range(1, last):
            html = T.page(Y, W)
            if not html: continue
            for x in T.F.parse(html, Y):
                if x["pos"] not in T.POS4: continue
                k = B.cal.norm(x["name"])
                prev = [v for w, v in hist.get(k, {}).items() if w < W]
                if len(prev) < 2 or np.mean(prev) < .40: continue
                s = T.seq3(x["days"])
                if (k, x["pos"]) not in fcache:
                    wr = weekly_rec(x["name"], x["pos"])
                    fcache[(k, x["pos"])] = {int(w["wk"]): float(w["fpts"]) for w in (wr or {}).get("seasons", {}).get(str(Y), [])
                                             if _played(w) and isinstance(w.get("fpts"), (int, float))} if wr else None
                fp = fcache[(k, x["pos"])]
                if not fp: continue
                prior = [v for w, v in fp.items() if w < W]
                if len(prior) < 2: continue
                tw = sorted(w for w in team_wks.get(tmof.get(k), ()) if w < W)
                lastg = tw[-1] if tw else None
                missed = int(lastg is not None and lastg not in hist.get(k, {}))
                streak = 0
                for w in reversed(tw):
                    if w in hist.get(k, {}): break
                    streak += 1
                bd, ye = bio.get((k, x["pos"]), (None, None))
                try: age = (season_start - pd.Timestamp(bd)).days / 365.25 if bd else None
                except Exception: age = None
                rk = prev_rank.get((k, x["pos"])); inj = (x["inj"] or "").lower()
                pl = int(W in hist.get(k, {}))
                rows.append(dict(year=Y, week=W, name=x["name"], pos=x["pos"], s1=s[0], s2=s[1], s3=s[2], des=x["gs"] or "none", played=pl,
                                 age=age, exp=ye if ye == ye else None, prk=rk,
                                 elite=int(rk is not None and rk <= (12 if x["pos"] in ("QB", "TE") else 24)),
                                 rest=int("rest" in inj or "not injury" in inj), inj=inj, missed=missed, streak=streak,
                                 level=float(np.mean(prior)), pts=(fp.get(W, 0.0) if pl else 0.0)))
        print(f"  {Y}: {sum(1 for r in rows if r['year'] == Y)} rows", flush=True)
    return pd.DataFrame(rows)


def base_p(r, stage):
    if stage == "thu":
        if r.missed: return 0.5
        return 0.75 if r.s2 == "DNP" else 1.0
    d = r.des
    if d == "Out": return 0.0
    if d == "Doubtful": return D_PLAY[r.pos]
    if d == "Questionable":
        p = INJ_PLAY["Q-" + r.s3][r.pos]
        return sg(lg(p) - 0.24) if r.missed else p
    return 1.0


def fit_missed(tr, M, adj, k, final):
    # one logit shift for 'missed his last game', shrunk (K 60) like the other flags
    z = np.array([lg(T.predict_adj(M, adj, r, k, final)) for r in tr.itertuples(index=False)])
    m = tr.missed.values == 1
    if m.sum() < 30: return 0.0
    best, bs = 0.0, 1e9
    for sh in np.arange(-1.5, 1.51, 0.05):
        p = 1 / (1 + np.exp(-(z[m] + sh)))
        b = np.mean((p - tr.played.values[m]) ** 2)
        if b < bs: bs, best = b, sh
    n = m.sum(); return float(best * n / (n + 60))


def main():
    A = load()
    print(f"{len(A)} rows 2019-25 (regular starters on a report), played {A.played.mean():.3f}, missed-last-game {A.missed.mean():.3f}")
    out = {}
    for stage, k, final in (("thu", 2, False), ("fri", 3, True)):
        print(f"\n=== {stage.upper()} ({k} report days{', + final designation' if final else ''}) ===")
        print(f"  {'season':6s} {'n':>5s} | {'Brier base':>10s} {'cand':>7s} | {'right base':>10s} {'cand':>6s} | {'ptsMAE base':>11s} {'cand':>6s}")
        tot = defaultdict(list); wins = defaultdict(int)
        for Y in T.YEARS:
            tr, te = A[A.year != Y], A[A.year == Y]
            M = T.fit(tr, max(tr.year)); adj = T.fit_adj(tr, M); ms = fit_missed(tr, M, adj, k, final)
            pb = np.array([base_p(r, stage) for r in te.itertuples(index=False)])
            pc = np.array([sg(lg(T.predict_adj(M, adj, r, k, final)) + (ms if r.missed else 0)) for r in te.itertuples(index=False)])
            y = te.played.values; lv = te.level.values; pts = te.pts.values
            bb, bc = np.mean((pb - y) ** 2), np.mean((pc - y) ** 2)
            rb, rc = np.mean((pb >= .5) == y), np.mean((pc >= .5) == y)
            mb, mc = np.mean(np.abs(pb * lv - pts)), np.mean(np.abs(pc * lv - pts))
            print(f"  {Y:6d} {len(te):5d} | {bb:10.4f} {bc:7.4f} | {rb:10.3f} {rc:6.3f} | {mb:11.3f} {mc:6.3f}   (missed shift {ms:+.2f})")
            for key, a, b in (("brier", bb, bc), ("right", -rb, -rc), ("mae", mb, mc)): wins[key] += int(b < a)
            tot["pb"] += list(pb); tot["pc"] += list(pc); tot["y"] += list(y); tot["lv"] += list(lv); tot["pts"] += list(pts)
            tot["missed"] += list(te.missed.values); tot["des"] += list(te.des.values)
        pb, pc, y, lv, pts = (np.array(tot[c]) for c in ("pb", "pc", "y", "lv", "pts"))
        mi, de = np.array(tot["missed"]), np.array(tot["des"])
        r = dict(n=len(y), brier=[float(np.mean((pb - y) ** 2)), float(np.mean((pc - y) ** 2))],
                 right=[float(np.mean((pb >= .5) == y)), float(np.mean((pc >= .5) == y))],
                 mae=[float(np.mean(np.abs(pb * lv - pts))), float(np.mean(np.abs(pc * lv - pts)))],
                 wins={kk: f"{v}/{len(T.YEARS)}" for kk, v in wins.items()})
        print(f"  ALL    {len(y):5d} | {r['brier'][0]:10.4f} {r['brier'][1]:7.4f} | {r['right'][0]:10.3f} {r['right'][1]:6.3f} | {r['mae'][0]:11.3f} {r['mae'][1]:6.3f}   wins {r['wins']}")
        for lab, msk in (("missed last game", mi == 1), ("played last game", mi == 0)) + tuple((f"des {d}", de == d) for d in ("none", "Questionable", "Doubtful", "Out")):
            if msk.sum() < 20: continue
            print(f"    {lab:18s} n {msk.sum():5d} played {y[msk].mean():.3f} | P base {pb[msk].mean():.3f} cand {pc[msk].mean():.3f} | Brier {np.mean((pb[msk]-y[msk])**2):.4f} -> {np.mean((pc[msk]-y[msk])**2):.4f} | ptsMAE {np.mean(np.abs(pb[msk]*lv[msk]-pts[msk])):.3f} -> {np.mean(np.abs(pc[msk]*lv[msk]-pts[msk])):.3f}")
        out[stage] = r
    json.dump(out, open(os.path.join(HERE, "_tmp", "play_prob_backtest.json"), "w"), indent=1)


if __name__ == "__main__":
    main()
