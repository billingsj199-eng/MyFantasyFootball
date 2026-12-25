#!/usr/bin/env python3
"""
2026 NFL rest-of-season + playoff Monte Carlo (in-house; built 2026-12-05 for Jack's playoff-bracket TikTok).

Inputs (source/, pulled 2026-12-05):
  games_nflverse_20261205.csv   nflverse nfldata games.csv (results through Thu 12-03 KC@LAR, remaining schedule, closing /
                                current spreads)  https://github.com/nflverse/nfldata/raw/master/data/games.csv
  espn_standings_20261205.json  ESPN standings API, used only to verify the W-L-T built from nflverse (all 32 match)
                                https://site.api.espn.com/apis/v2/sports/football/nfl/standings?season=2026
Ratings: ratings.ratings() = 50/50 Elo (updated through week 12 + Thu wk 13) and a ridge fit of every 2026 closing/posted
  spread (wk 1-13), points vs average; game sd = residual sd of margin vs closing spread over prior seasons; HFA = fitted from
  the 2026 spreads. In-sim 'hot' ratings (k .08 pts per point of surprise). Picked by backtest_ratings.py (week-12 standings,
  2013-2025): BLEND playoff Brier .0967 vs Elo .0969 vs spreads .0973 (a wash; all far ahead of the preseason view).
Tiebreakers: NFL division + wild-card procedures (H2H, division pct, common games, conference pct, common games min 4 for
  wild cards, strength of victory, strength of schedule, net points in conference games, net points, coin), 3+ team rules
  (H2H sweep for wild cards, one-club-per-division reduction first, revert to step 1 after each elimination). Skipped:
  the 'combined ranking in points scored/allowed' steps (net points used instead) and net touchdowns.
Playoffs: 7 seeds per conference, #1 bye, reseeding, higher seed hosts, Super Bowl neutral; no ties in playoff games.
Usage: python playoff_sim.py [n_sims]
"""
import os, sys, json, time, collections
import numpy as np
import pandas as pd
from scipy.stats import norm as N
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import ratings as RT

NSIM = int(sys.argv[1]) if len(sys.argv) > 1 else 20000
TODAY = NSIM == 0      # "python playoff_sim.py 0": seed the CURRENT standings (played games only) to check the tiebreakers vs ESPN
if TODAY: NSIM = 1
HOT_K = 0.08
SEED = 20261205
rng = np.random.default_rng(SEED)
DATE = os.environ.get("PS_DATE", "20261205")          # source/games_nflverse_<DATE>.csv
QBADJ = os.environ.get("PS_QBADJ", "0") == "1"       # 12-21: next week's posted lines + current-QB adjustments (see QB block)
FLIP = os.environ.get("PS_FLIP", "")                  # counterfactual "AWAY@HOME:week:margin" (home margin)
SRC = os.path.join(HERE, "source", f"games_nflverse_{DATE}.csv")
OUT = os.path.join(HERE, os.environ.get("PS_OUT", "results"))
os.makedirs(OUT, exist_ok=True)

S = RT.load_games(SRC, 2012, 2026)
Y, WK = 2026, int(os.environ.get("PS_WK", "12"))
if FLIP:
    gm, fw, fm = FLIP.split(":"); fa, fh = gm.split("@")
    k = (S.season == Y) & (S.week == int(fw)) & (S.away_team == fa) & (S.home_team == fh); assert k.sum() == 1
    S.loc[k, "margin"] = float(fm)
G = S[S.season == Y].reset_index(drop=True)
assert len(G) == 272
TEAMS = RT.TEAMS; IX = {t: i for i, t in enumerate(TEAMS)}
CONF = {t: RT.TEAM_DIV[t][:3] for t in TEAMS}
sd = float((S[S.season < Y].margin - S[S.season < Y].spread_line).std())
RATE, ELO_NOW, SPR, HFA = RT.ratings(S, Y, WK, 0.5)

H = G.home_team.map(IX).values; A = G.away_team.map(IX).values
NEU = G.neutral.values.astype(bool)
played = G.margin.notna().values
NG = len(G)
divg = np.array([RT.TEAM_DIV[TEAMS[h]] == RT.TEAM_DIV[TEAMS[a]] for h, a in zip(H, A)])
confg = np.array([CONF[TEAMS[h]] == CONF[TEAMS[a]] for h, a in zip(H, A)])
print(f"2026 games {NG}, played {played.sum()}, remaining {(~played).sum()}; sd {sd:.2f}, HFA {HFA:.2f}, sims {NSIM}")

# ------------------------------------------------------------------ simulate regular season (vectorised over sims)
res = np.zeros((NSIM, NG)); mar = np.zeros((NSIM, NG))
# QB block (12-21): each backup's effect in points = dummy added to the season's spread fit (ridge 0.5), applied to that team's mu
QBFX, POADJ = {}, {}
if QBADJ:
    qg = pd.read_csv(SRC, low_memory=False); qg = qg[(qg.season == Y) & (qg.game_type == "REG") & (qg.week <= WK + 1) & qg.spread_line.notna()]
    BACK = {("NE", "Tommy DeVito"): "NE", ("PIT", "Mason Rudolph"): "PIT", ("PIT", "Will Howard"): "PIT", ("CLE", "Shedeur Sanders"): "CLE"}
    bk = sorted(set(BACK.values())); pre, now = RT.elo_through(S, Y, WK)
    X = np.zeros((len(qg), 33 + len(bk))); y = qg.spread_line.values.astype(float)
    for r_, x in enumerate(qg.itertuples()):
        h, a = RT.tm(x.home_team), RT.tm(x.away_team); X[r_, IX[h]] = 1; X[r_, IX[a]] = -1; X[r_, 32] = 0 if x.location == "Neutral" else 1
        if (h, x.home_qb_name) in BACK: X[r_, 33 + bk.index(h)] = 1
        if (a, x.away_qb_name) in BACK: X[r_, 33 + bk.index(a)] = -1
    pr = np.array([pre[t] for t in TEAMS] + [0.0] * (1 + len(bk)))
    beta = np.linalg.solve(X.T @ X + np.diag([3.0] * 32 + [.03] + [.5] * len(bk)), X.T @ (y - X @ pr)) + pr
    RATE = {t: .5 * beta[IX[t]] + .5 * now[t] for t in TEAMS}; mm = np.mean(list(RATE.values())); RATE = {t: v - mm for t, v in RATE.items()}
    QBFX = {t: float(beta[33 + k]) for k, t in enumerate(bk)}
    # Elo half already holds the backups' own results, so the full market effect goes on top of the starter-level rating.
    POADJ = {t: QBFX[t] for t in ("PIT", "CLE")}      # playoffs: Rodgers released / Sanders starting; NE assumed to have Maye back
    print("QB effect (pts):", {t: round(v, 2) for t, v in QBFX.items()}, "| starter-level ratings:", {t: round(RATE[t], 1) for t in ("BUF", "DEN", "JAX", "CIN", "KC", "PIT", "NE", "CLE")})
MAYE = rng.random(NSIM)                                # one draw per sim: back wk 17 (45%), by wk 18 (75%)
def qb_mu(t, wk):
    if t not in QBFX: return 0.0
    if t == "NE": return np.where(MAYE < {17: .45, 18: .75}.get(wk, 0.0), 0.0, QBFX[t])
    return QBFX[t]
R = np.tile(np.array([RATE[t] for t in TEAMS]), (NSIM, 1))
for g in range(NG):
    if played[g]:
        m = G.margin[g]; res[:, g] = 1.0 if m > 0 else (0.5 if m == 0 else 0.0); mar[:, g] = m; continue
    mu = R[:, H[g]] - R[:, A[g]] + (0 if NEU[g] else HFA)
    if QBADJ:
        if G.week[g] == WK + 1 and pd.notna(G.spread_line[g]): mu = np.full(NSIM, float(G.spread_line[g]))
        else: mu = mu + qb_mu(TEAMS[H[g]], int(G.week[g])) - qb_mu(TEAMS[A[g]], int(G.week[g]))
    m = mu + rng.normal(0, sd, NSIM)
    tie = np.abs(m) < 0.04                        # ~0.25% ties, close to the modern NFL rate
    res[:, g] = np.where(tie, 0.5, (m > 0).astype(float)); mar[:, g] = np.where(tie, 0.0, m)
    sur = (m - mu) * HOT_K; R[:, H[g]] += sur; R[:, A[g]] -= sur

# team-level aggregates (n x 32)
INCL = played if TODAY else np.ones(NG, bool)
def agg(mask):
    mask = mask & INCL
    Hm = np.zeros((NG, 32)); Am = np.zeros((NG, 32))
    Hm[np.arange(NG)[mask], H[mask]] = 1; Am[np.arange(NG)[mask], A[mask]] = 1
    w = res @ Hm + (1 - res) @ Am; gp = Hm.sum(0) + Am.sum(0)
    return w, gp, Hm, Am
W_all, GP, Hm, Am = agg(np.ones(NG, bool))
GP = np.maximum(GP, 1)
PCT = W_all / GP
W_div, GPd, _, _ = agg(divg); DIVPCT = W_div / np.maximum(GPd, 1)
W_conf, GPc, _, _ = agg(confg); CONFPCT = W_conf / np.maximum(GPc, 1)
NET = mar @ Hm - mar @ Am
NETC = mar @ (Hm * confg[:, None]) - mar @ (Am * confg[:, None])
# SOS: mean opponent pct over all games; SOV: mean pct of opponents beaten (wins weighted, ties excluded)
oppH = PCT[:, A]; oppA = PCT[:, H]          # opponent pct seen by the home / away team in each game
SOS = (oppH @ Hm + oppA @ Am) / GP
winH = (res == 1).astype(float); winA = (res == 0).astype(float)
nw = winH @ Hm + winA @ Am
SOV = ((winH * oppH) @ Hm + (winA * oppA) @ Am) / np.maximum(nw, 1)
WINS = W_all  # ties counted as half

OPPS = {t: set() for t in range(32)}
TGAMES = {t: [] for t in range(32)}
for g in np.flatnonzero(INCL):
    OPPS[H[g]].add(A[g]); OPPS[A[g]].add(H[g]); TGAMES[H[g]].append(g); TGAMES[A[g]].append(g)
DIVOF = [RT.TEAM_DIV[t] for t in TEAMS]

# ------------------------------------------------------------------ tiebreakers (per sim)
EPS = 1e-9
class TB:
    def __init__(self, i):
        self.i = i; self.r = res[i]; self.m = mar[i]
    def rec_vs(self, t, opps):
        w = n = 0.0
        for g in TGAMES[t]:
            o = A[g] if H[g] == t else H[g]
            if o in opps:
                rr = self.r[g] if H[g] == t else 1 - self.r[g]; w += rr; n += 1
        return w, n
    def h2h(self, T):
        out = {}
        for t in T:
            w, n = self.rec_vs(t, set(T) - {t}); out[t] = (w / n) if n else None
        return out
    def common(self, T, minimum=0):
        c = set.intersection(*[OPPS[t] for t in T]) - set(T)
        out = {}
        for t in T:
            w, n = self.rec_vs(t, c)
            if n < minimum: return None
            out[t] = w / n if n else 0.0
        return out
    def vals(self, arr, T): return {t: arr[self.i, t] for t in T}
    @staticmethod
    def best(v):
        mx = max(v.values()); return [t for t, x in v.items() if x >= mx - EPS]

    def pick_div(self, T):
        T = list(T)
        while len(T) > 1:
            steps = [lambda T: self.h2h(T), lambda T: self.vals(DIVPCT, T), lambda T: self.common(T),
                     lambda T: self.vals(CONFPCT, T), lambda T: self.vals(SOV, T), lambda T: self.vals(SOS, T),
                     lambda T: self.vals(NETC, T), lambda T: self.vals(NET, T)]
            reduced = False
            for st in steps:
                v = st(T)
                if v is None or any(x is None for x in v.values()): continue
                k = self.best(v)
                if len(k) < len(T): T = k; reduced = True; break
            if not reduced: return T[rng.integers(len(T))]
        return T[0]

    def pick_wc(self, T):
        T = list(T)
        while len(T) > 1:
            byd = collections.defaultdict(list)
            for t in T: byd[DIVOF[t]].append(t)
            if any(len(v) > 1 for v in byd.values()):
                T = [self.pick_div(v) if len(v) > 1 else v[0] for v in byd.values()]
                if len(T) == 1: break
            reduced = False
            if len(T) == 2:
                v = self.h2h(T)
                if all(x is not None for x in v.values()):
                    k = self.best(v)
                    if len(k) < 2: return k[0]
            else:   # 3+: sweep rule
                sw = None; lost_all = []
                for t in T:
                    others = [o for o in T if o != t]
                    met = [g for g in TGAMES[t] if (A[g] if H[g] == t else H[g]) in others]
                    opp_met = {(A[g] if H[g] == t else H[g]) for g in met}
                    if len(opp_met) < len(others): continue
                    rr = [self.r[g] if H[g] == t else 1 - self.r[g] for g in met]
                    if all(x == 1 for x in rr): sw = t
                    elif all(x == 0 for x in rr): lost_all.append(t)
                if sw is not None: return sw
                if lost_all and len(lost_all) < len(T):
                    T = [t for t in T if t not in lost_all]; continue
            for st in (lambda T: self.vals(CONFPCT, T), lambda T: self.common(T, 4), lambda T: self.vals(SOV, T),
                       lambda T: self.vals(SOS, T), lambda T: self.vals(NETC, T), lambda T: self.vals(NET, T)):
                v = st(T)
                if v is None: continue
                k = self.best(v)
                if len(k) < len(T): T = k; reduced = True; break
            if not reduced: return T[rng.integers(len(T))]
        return T[0]

    def order(self, T, picker):
        """rank teams by pct, breaking each tied group by repeatedly picking the top club."""
        out = []
        pct = {t: PCT[self.i, t] for t in T}
        for p in sorted(set(round(x, 9) for x in pct.values()), reverse=True):
            grp = [t for t in T if abs(pct[t] - p) < 1e-8]
            while grp:
                b = picker(grp) if len(grp) > 1 else grp[0]; out.append(b); grp.remove(b)
        return out

    def seeds(self, conf):
        winners = []
        for d, ts in RT.DIV.items():
            if not d.startswith(conf): continue
            ti = [IX[t] for t in ts]
            mx = max(PCT[self.i, t] for t in ti)
            top = [t for t in ti if PCT[self.i, t] >= mx - 1e-8]
            winners.append(self.pick_div(top) if len(top) > 1 else top[0])
        s14 = self.order(winners, self.pick_wc)
        rest = [IX[t] for t in TEAMS if CONF[t] == conf and IX[t] not in winners]
        # only need the top 3 of the rest: rank pct groups until 3 are filled
        pct = {t: PCT[self.i, t] for t in rest}; wc = []
        for p in sorted(set(round(x, 9) for x in pct.values()), reverse=True):
            grp = [t for t in rest if abs(pct[t] - p) < 1e-8]
            while grp and len(wc) < 3:
                b = self.pick_wc(grp) if len(grp) > 1 else grp[0]; wc.append(b); grp.remove(b)
            if len(wc) >= 3: break
        return s14 + wc

if TODAY:
    tb = TB(0)
    for conf in ("AFC", "NFC"): print(conf, "if the season ended today:", [TEAMS[t] for t in tb.seeds(conf)])
    sys.exit(0)

# ------------------------------------------------------------------ playoffs
def pwin(rh, ra, neutral=False): return N.cdf((rh - ra + (0 if neutral else HFA)) / sd)

seedcnt = np.zeros((32, 8))           # col 0 = missed
divwin = np.zeros(32); rnd = np.zeros((32, 5))   # made, won WC (or bye) -> div round, conf game, SB, champ
seed_tuples = {"AFC": collections.Counter(), "NFC": collections.Counter()}
MADE = np.zeros((NSIM, 32), bool); SEEDS = np.zeros((NSIM, 32), np.int8)
for t, v in POADJ.items(): R[:, IX[t]] += v
t0 = time.time()
for i in range(NSIM):
    tb = TB(i); Rf = R[i]
    champs = {}
    for conf in ("AFC", "NFC"):
        sd_ = tb.seeds(conf)
        seed_tuples[conf][tuple(TEAMS[t] for t in sd_)] += 1
        for k, t in enumerate(sd_):
            seedcnt[t, k + 1] += 1; rnd[t, 0] += 1; MADE[i, t] = True; SEEDS[i, t] = k + 1
            if k < 4: divwin[t] += 1
        seed_of = {t: k + 1 for k, t in enumerate(sd_)}
        def play(hi, lo):  # hi = better seed, hosts
            return hi if rng.random() < pwin(Rf[hi], Rf[lo]) else lo
        alive = [sd_[0]] + [play(sd_[1], sd_[6]), play(sd_[2], sd_[5]), play(sd_[3], sd_[4])]
        for t in alive: rnd[t, 1] += 1
        alive.sort(key=lambda t: seed_of[t])
        cg = [play(alive[0], alive[3]), play(alive[1], alive[2])]
        for t in cg: rnd[t, 2] += 1
        cg.sort(key=lambda t: seed_of[t])
        champ = play(cg[0], cg[1]); rnd[champ, 3] += 1; champs[conf] = champ
    a, n_ = champs["AFC"], champs["NFC"]
    sb = a if rng.random() < pwin(Rf[a], Rf[n_], neutral=True) else n_
    rnd[sb, 4] += 1
    if (i + 1) % 5000 == 0: print(f"  {i+1} sims, {time.time()-t0:.0f}s", flush=True)

# ------------------------------------------------------------------ outputs
cur = {t: [0, 0, 0] for t in TEAMS}
for x in G[played].itertuples():
    for t, s in ((x.home_team, x.margin), (x.away_team, -x.margin)):
        cur[t][0 if s > 0 else (1 if s < 0 else 2)] += 1
rows = []
for t in TEAMS:
    k = IX[t]; w = WINS[:, k]
    sc = seedcnt[k] / NSIM
    rows.append({"team": t, "conf": CONF[t], "division": RT.TEAM_DIV[t], "record": "-".join(map(str, cur[t])) if cur[t][2] else f"{cur[t][0]}-{cur[t][1]}",
                 "rating_pts": round(RATE[t], 2), "elo_pts": round(ELO_NOW[t], 2), "spread_pts": round(SPR[t], 2),
                 "exp_wins": round(w.mean(), 2), "wins_p10": float(np.quantile(w, .1)), "wins_p90": float(np.quantile(w, .9)),
                 "p_playoffs": rnd[k, 0] / NSIM, "p_division": divwin[k] / NSIM,
                 **{f"p_seed{s}": sc[s] for s in range(1, 8)},
                 "most_common_seed": int(np.argmax(sc[1:]) + 1) if rnd[k, 0] else None,
                 "p_div_round": rnd[k, 1] / NSIM, "p_conf_game": rnd[k, 2] / NSIM, "p_super_bowl": rnd[k, 3] / NSIM, "p_win_sb": rnd[k, 4] / NSIM})
D = pd.DataFrame(rows).sort_values(["conf", "p_playoffs", "exp_wins"], ascending=[True, False, False])
D.to_csv(os.path.join(OUT, "team_odds.csv"), index=False)

np.savez_compressed(os.path.join(OUT, "sims.npz"), res=res[:, ~played].astype(np.float32), seeds=SEEDS, wins=WINS.astype(np.float32),
                    games=np.array([f"{G.week[g]}|{TEAMS[A[g]]}@{TEAMS[H[g]]}" for g in np.flatnonzero(~played)]), teams=np.array(TEAMS))
# leverage of each remaining game on the bubble: P(playoffs | home wins) - P(playoffs | away wins), teams 3-97%
pp = MADE.mean(0); lev = []
for g in np.flatnonzero(~played):
    hw = res[:, g] == 1; aw = res[:, g] == 0
    for t in range(32):
        if not (.03 < pp[t] < .97): continue
        d = MADE[hw, t].mean() - MADE[aw, t].mean()
        if abs(d) >= .05:
            lev.append({"week": int(G.week[g]), "game": f"{TEAMS[A[g]]} @ {TEAMS[H[g]]}", "team": TEAMS[t], "p_playoffs": round(float(pp[t]), 3),
                        "if_home_wins": round(float(MADE[hw, t].mean()), 3), "if_away_wins": round(float(MADE[aw, t].mean()), 3), "swing": round(float(abs(d)), 3)})
pd.DataFrame(lev).sort_values("swing", ascending=False).to_csv(os.path.join(OUT, "bubble_leverage_games.csv"), index=False)

modal = {}
for conf in ("AFC", "NFC"):
    top = seed_tuples[conf].most_common(10)
    modal[conf] = {"seeding": list(top[0][0]), "count": top[0][1], "share": top[0][1] / NSIM,
                   "top10": [{"seeding": list(s), "share": c / NSIM} for s, c in top],
                   "distinct_seedings": len(seed_tuples[conf])}

# modal bracket: chalk (favourite advances) given the modal seeding, base ratings, home = better seed
def fav(hi, lo, neutral=False):
    p = pwin(RATE[hi], RATE[lo], neutral); return (hi, p) if p >= .5 else (lo, 1 - p), p
bracket = {"note": "favourite in each game given the modal seeding; probabilities from end-of-sim base ratings (not hot); home = better seed, SB neutral"}
finals = {}
for conf in ("AFC", "NFC"):
    s = modal[conf]["seeding"]; seed_of = {t: k + 1 for k, t in enumerate(s)}
    games = []
    def g(hi, lo, rnd_):
        (w, pw), ph = fav(hi, lo)
        games.append({"round": rnd_, "home": f"#{seed_of[hi]} {hi}", "away": f"#{seed_of[lo]} {lo}", "p_home": round(float(ph), 3),
                      "favourite": w, "p_fav": round(float(pw), 3)}); return w
    wc = [g(s[1], s[6], "Wild Card"), g(s[2], s[5], "Wild Card"), g(s[3], s[4], "Wild Card")]
    alive = sorted([s[0]] + wc, key=lambda t: seed_of[t])
    dv = [g(alive[0], alive[3], "Divisional"), g(alive[1], alive[2], "Divisional")]
    dv.sort(key=lambda t: seed_of[t])
    finals[conf] = g(dv[0], dv[1], "Conference Championship")
    bracket[conf] = games
(w, pw), ph = fav(finals["AFC"], finals["NFC"], neutral=True)
bracket["Super Bowl"] = {"afc": finals["AFC"], "nfc": finals["NFC"], "p_afc": round(float(ph), 3), "favourite": w, "p_fav": round(float(pw), 3)}

meta = {"run": time.strftime("%Y-%m-%d %H:%M"), "sims": NSIM, "seed": SEED, "sd": sd, "hfa": HFA, "hot_k": HOT_K,
        "games_played": int(played.sum()), "games_remaining": int((~played).sum()),
        "sources": {"schedule_results_spreads": "nflverse nfldata games.csv (github.com/nflverse/nfldata/raw/master/data/games.csv), pulled " + DATE,
                    "standings_check": "ESPN standings API site.api.espn.com/apis/v2/sports/football/nfl/standings?season=2026, pulled " + DATE}}
json.dump({"meta": meta, "modal_seeding": modal, "modal_bracket": bracket}, open(os.path.join(OUT, "bracket.json"), "w"), indent=1)
pd.Series({k: v for k, v in meta.items() if k != "sources"}).to_csv(os.path.join(OUT, "run_meta.csv"))
print(json.dumps({"modal": {c: (modal[c]["seeding"], round(modal[c]["share"], 4)) for c in modal}, "bracket": bracket}, indent=1))
print(f"done {time.time()-t0:.0f}s")
