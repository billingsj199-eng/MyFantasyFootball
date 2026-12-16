#!/usr/bin/env python3
"""
REST WATCH (2026-12-16): which teams will have nothing to play for going INTO their Week 17 and Week 18 games.
WATCH LIST ONLY - nothing in the sim, the site or the extensions reads it, and no projection changes because of it.

What it does
  1. Real 2026 results from pbp_cache/play_by_play_2026.csv.gz (finished games only). Schedule and point spreads from
     data/betting_lines_2026.js; weeks 17-18 use our own spreads (data/sim_future_totals.js) until the book posts one.
  2. Plays out the games before the week in question, then checks what is still open for every team by finishing the season
     many ways with coin-flip results. Seeds use the NFL tiebreakers (head to head, division, common games, conference,
     strength of victory, strength of schedule, then net points).
       locked     = same playoff seed in every finish          eliminated = misses the playoffs in every finish
       No. 1 seed = not decided yet, and a real chance (5-95%) to finish No. 1
  3. Adds what history says about teams in each spot (HISTORY below, 2013-25).
Output: data/rest_watch_2026.json and data/rest_watch_2026.txt (readable table). Rerun any time after a week's games.
Usage: python build_rest_watch.py [--sims 1500] [--finishes 800] [--dry]
Limits: games that need a tie, and finishes less likely than about 1 in 800 coin-flip tries, are not seen, so "locked" and "eliminated"
mean "in every finish we tried". Official clinching scenarios from the league win any disagreement.
"""
import argparse, json, os, subprocess, time
import numpy as np
from numba import njit, prange

HERE = os.path.dirname(os.path.abspath(__file__))
PBP = r"E:\MyFantasyFootball\pbp_cache\play_by_play_2026.csv.gz"
NODE = r"E:\node\node.exe"
SEASON, LAST = 2026, 18
DIVS = [("AFC East", "BUF MIA NE NYJ"), ("AFC North", "BAL CIN CLE PIT"), ("AFC South", "HOU IND JAX TEN"), ("AFC West", "DEN KC LAC LV"),
        ("NFC East", "DAL NYG PHI WAS"), ("NFC North", "CHI DET GB MIN"), ("NFC South", "ATL CAR NO TB"), ("NFC West", "ARI LAR SEA SF")]
TEAMS = [t for _, d in DIVS for t in d.split()]          # index // 4 = division, index // 16 = conference
IX = {t: i for i, t in enumerate(TEAMS)}
ALIAS = {"LA": "LAR", "OAK": "LV", "SD": "LAC", "STL": "LAR", "JAC": "JAX", "WSH": "WAS"}
MARGIN_SD = 12.8      # how far real margins land from the spread
TEAM_SD = 1.5         # how far a team's true strength can drift by the last weeks
EPS = 1e-9


@njit(cache=False)
def _pct(w, g):
    return w / g if g > 0 else -1.0


@njit(cache=False)
def _best(S, n, W, G, tot, gp, sov, sos, net, isdiv):
    """index of the tiebreak winner among S[:n] (all have the same record)"""
    S = S[:n].copy(); v = np.zeros(4)
    while n > 1:
        cut = False
        for step in range(7):
            ok = True
            if step == 0:                                   # head to head
                if isdiv or n == 2:
                    for a in range(n):
                        w = g = 0.0
                        for b in range(n):
                            w += W[S[a], S[b]]; g += G[S[a], S[b]]
                        v[a] = _pct(w, g)
                        if g == 0: ok = False
                else:                                       # wild card, 3+ clubs: only a sweep counts
                    for a in range(n):
                        beat = lost = True
                        for b in range(n):
                            if a == b: continue
                            g = G[S[a], S[b]]; w = W[S[a], S[b]]
                            if g == 0 or w < g: beat = False
                            if g == 0 or w > 0: lost = False
                        v[a] = 1.0 if beat else (-1.0 if lost else 0.0)
            elif step == 1 or step == 2:                    # division: div record, common, conf; wild card: conf, common
                if isdiv and step == 1:
                    for a in range(n):
                        w = g = 0.0; d = S[a] // 4
                        for o in range(d * 4, d * 4 + 4): w += W[S[a], o]; g += G[S[a], o]
                        v[a] = _pct(w, g)
                elif not isdiv and step == 1:
                    for a in range(n):
                        w = g = 0.0; c = S[a] // 16
                        for o in range(c * 16, c * 16 + 16): w += W[S[a], o]; g += G[S[a], o]
                        v[a] = _pct(w, g)
                else:
                    for a in range(n): v[a] = 0.0
                    cnt = np.zeros(4); ww = np.zeros(4)
                    for o in range(32):
                        com = True
                        for b in range(n):
                            if G[S[b], o] == 0: com = False
                        if com:
                            for b in range(n): cnt[b] += G[S[b], o]; ww[b] += W[S[b], o]
                    for a in range(n):
                        if cnt[a] < (0.5 if isdiv else 4): ok = False
                        v[a] = _pct(ww[a], cnt[a])
            elif step == 3:
                if not isdiv: continue
                for a in range(n):
                    w = g = 0.0; c = S[a] // 16
                    for o in range(c * 16, c * 16 + 16): w += W[S[a], o]; g += G[S[a], o]
                    v[a] = _pct(w, g)
            elif step == 4:
                for a in range(n): v[a] = sov[S[a]]
            elif step == 5:
                for a in range(n): v[a] = sos[S[a]]
            else:
                for a in range(n): v[a] = net[S[a]] - S[a] * 1e-6
            if not ok: continue
            m = v[0]
            for a in range(1, n): m = max(m, v[a])
            k = 0; K = np.zeros(4, np.int64)
            for a in range(n):
                if v[a] > m - EPS: K[k] = S[a]; k += 1
            if k < n:
                S[:k] = K[:k]; n = k; cut = True; break
        if not cut: return S[0]
    return S[0]


@njit(cache=False)
def seeds(h, a, r, net, nwc):
    """h, a = team indexes, r = home result (1 win, .5 tie, 0 loss, negative = not played). Returns seed per team, 0 = out."""
    W = np.zeros((32, 32)); G = np.zeros((32, 32))
    for i in range(len(h)):
        if r[i] < 0: continue
        W[h[i], a[i]] += r[i]; W[a[i], h[i]] += 1 - r[i]; G[h[i], a[i]] += 1; G[a[i], h[i]] += 1
    tot = np.zeros(32); gp = np.zeros(32); sov = np.zeros(32); sos = np.zeros(32); pc = np.zeros(32)
    for t in range(32):
        for o in range(32): tot[t] += W[t, o]; gp[t] += G[t, o]
        pc[t] = _pct(tot[t], gp[t])
    for t in range(32):
        vw = vg = sw = sg = 0.0
        for o in range(32):
            if G[t, o] > 0: vw += W[t, o] * tot[o]; vg += W[t, o] * gp[o]; sw += G[t, o] * tot[o]; sg += G[t, o] * gp[o]
        sov[t] = _pct(vw, vg); sos[t] = _pct(sw, sg)
    out = np.zeros(32, np.int64); S = np.zeros(4, np.int64)
    for c in range(2):
        order = np.zeros((4, 4), np.int64)
        for d in range(4):
            left = np.ones(4)
            for k in range(4):
                m = -2.0
                for j in range(4):
                    if left[j] and pc[c * 16 + d * 4 + j] > m: m = pc[c * 16 + d * 4 + j]
                n = 0
                for j in range(4):
                    if left[j] and pc[c * 16 + d * 4 + j] > m - EPS: S[n] = c * 16 + d * 4 + j; n += 1
                b = _best(S, n, W, G, tot, gp, sov, sos, net, True); order[d, k] = b; left[b % 4] = 0
        ptr = np.zeros(4, np.int64); won = np.zeros(4)
        for sd in range(1, 5 + nwc):
            m = -2.0
            for d in range(4):
                if sd <= 4 and won[d]: continue
                if ptr[d] < 4 and pc[order[d, ptr[d]]] > m: m = pc[order[d, ptr[d]]]
            n = 0
            for d in range(4):
                if sd <= 4 and won[d]: continue
                if ptr[d] < 4 and pc[order[d, ptr[d]]] > m - EPS: S[n] = order[d, ptr[d]]; n += 1
            b = _best(S, n, W, G, tot, gp, sov, sos, net, False); d = (b % 16) // 4
            out[b] = sd; ptr[d] += 1; won[d] = 1
    return out


@njit(cache=False)
def status(h, a, r0, openg, p, net, nwc, M, seed):
    """what is still open for each team: lo / hi seed over M coin-flip finishes (99 = out), chance of No. 1 and of the playoffs at real odds"""
    np.random.seed(seed)
    lo = np.full(32, 999); hi = np.zeros(32, np.int64); one = np.zeros(32); inn = np.zeros(32); r = r0.copy(); can1 = np.zeros(32)
    for m in range(M):
        for i in range(len(h)):
            if openg[i]: r[i] = 1.0 if np.random.random() < 0.5 else 0.0
        s = seeds(h, a, r, net, nwc)
        for t in range(32):
            x = s[t] if s[t] else 99
            lo[t] = min(lo[t], x); hi[t] = max(hi[t], x)
    M2 = M // 4
    for m in range(M2):
        for i in range(len(h)):
            if openg[i]: r[i] = 1.0 if np.random.random() < p[i] else 0.0
        s = seeds(h, a, r, net, nwc)
        for t in range(32):
            if s[t] == 1: one[t] += 1
            if s[t]: inn[t] += 1
    return lo, hi, one / M2, inn / M2


@njit(parallel=True, cache=False)
def run(h, a, r0, wk, k, P, net, nwc, N, M):
    lo = np.zeros((N, 32), np.int64); hi = np.zeros((N, 32), np.int64); one = np.zeros((N, 32)); inn = np.zeros((N, 32))
    for s in prange(N):
        np.random.seed(1000 + s); r = r0.copy(); op = np.zeros(len(h), np.int64)
        for i in range(len(h)):
            if r0[i] >= 0: continue
            if wk[i] < k: r[i] = 1.0 if np.random.random() < P[s, i] else 0.0
            else: op[i] = 1
        x = status(h, a, r, op, P[s], net, nwc, M, 5000 + s)
        lo[s] = x[0]; hi[s] = x[1]; one[s] = x[2]; inn[s] = x[3]
    return lo, hi, one, inn


def classify(lo, hi, one, inn):
    """0 fighting for a spot, 1 spot safe but seed open, 2 playing for No. 1, 3 locked seed, 4 eliminated"""
    c = np.where(lo == 99, 4, np.where(lo == hi, 3, np.where((one >= .05) & (one <= .95), 2, np.where(hi < 99, 1, 0))))
    return c


# What teams in each spot really did, 2013-25 (studies: _tmp/rest_watch_1216/hist.py + act.py; the seeding code matched all 96
# real wild card pairings 2005-25). Sat = healthy but no snaps; pulled = played under 60% of his usual snaps (some of those are injuries).
# [team-games, QB sat, QB pulled, RB/WR/TE regulars sat, RB/WR/TE regulars pulled]
HISTORY = {
    "secondToLastWeek": {"seed locked": [0, None, None, None, None], "eliminated": [154, .047, .023, .028, .080], "playing for No. 1": [50, 0, 0, .026, .068],
                         "in, seed open": [37, 0, .030, .020, .039], "fighting for a spot": [175, .039, .033, .017, .046]},
    "lastWeek": {"seed locked": [29, .385, .385, .278, .259], "eliminated": [202, .040, .046, .026, .067], "playing for No. 1": [32, .032, .065, .024, .032],
                 "in, seed open": [67, .109, .094, .075, .115], "fighting for a spot": [86, .041, .027, .023, .067]},
}
HISTORY["text"] = ["share of starters who were healthy but sat, or were pulled early (under 60% of their usual snaps; includes some in-game injuries)",
                   f"{'':26s}{'second-to-last week':>30s}{'LAST week':>30s}", f"{'':26s}{'teams':>8s}{'QB':>8s}{'RB/WR/TE':>12s}{'teams':>10s}{'QB':>8s}{'RB/WR/TE':>12s}"]
for _k in ("seed locked", "in, seed open", "playing for No. 1", "fighting for a spot", "eliminated"):
    _f = lambda v: f"{'-' if v[1] is None else format(v[1] + v[2], '.0%'):>8s}{'-' if v[1] is None else format(v[3] + v[4], '.0%'):>12s}"
    _a, _b = HISTORY["secondToLastWeek"][_k], HISTORY["lastWeek"][_k]
    HISTORY["text"].append(f"{_k:26s}{_a[0]:>8d}{_f(_a)}{_b[0]:>10d}{_f(_b)}")
HISTORY["text"] += ["No team in those 13 seasons had its seed locked before the second-to-last week. Eliminated teams mostly play their starters as usual."]


def load():
    js = ("global.window=global;const fs=require('fs'),vm=require('vm');for(const f of['betting_lines_2026.js','sim_future_totals.js']){"
          "try{vm.runInThisContext(fs.readFileSync(process.argv[1]+'/'+f,'utf8'));}catch(e){if(f[0]==='b')throw e;}}"
          "process.stdout.write(JSON.stringify({g:BETTING_2026.gameTotals,o:(window.SIM_FUTURE_TOTALS||{}).games||{}}))")
    d = json.loads(subprocess.run([NODE, "-e", js, os.path.join(HERE, "data")], capture_output=True, text=True, check=True).stdout)
    import pandas as pd
    x = pd.read_csv(PBP, usecols=["game_id", "week", "season_type", "home_team", "away_team", "home_score", "away_score", "desc"], low_memory=False)
    x = x[(x.season_type == "REG") & x.desc.astype(str).str.startswith("END GAME")].drop_duplicates("game_id")
    done = {(int(w), ALIAS.get(aw, aw), ALIAS.get(hm, hm)): (hs, as_) for w, hm, aw, hs, as_ in zip(x.week, x.home_team, x.away_team, x.home_score, x.away_score)}
    rows = []
    for key, g in d["g"].items():
        w, aw, hm = key[1:].split("_"); w = int(w)
        o = d["o"].get(key); sp = o["spread"] if o and o.get("spread") is not None else g.get("spread")
        rows.append((w, ALIAS.get(aw, aw), ALIAS.get(hm, hm), -(sp or 0.0)))
    rows.sort()
    miss = set(done) - {(w, aw, hm) for w, aw, hm, _ in rows}
    if len(rows) != 272 or miss: raise SystemExit(f"schedule problem: {len(rows)} games, results with no schedule row: {sorted(miss)[:5]}")
    return rows, done


def main():
    ap = argparse.ArgumentParser(); ap.add_argument("--sims", type=int, default=1500); ap.add_argument("--finishes", type=int, default=800); ap.add_argument("--dry", action="store_true"); A = ap.parse_args()
    rows, done = load()
    wk = np.array([x[0] for x in rows]); a = np.array([IX[x[1]] for x in rows]); h = np.array([IX[x[2]] for x in rows]); mg = np.array([x[3] for x in rows])
    r = np.full(len(rows), -1.0); net = np.zeros(32)
    for i, x in enumerate(rows):
        s = done.get((x[0], x[1], x[2]))
        if s: r[i] = .5 if s[0] == s[1] else float(s[0] > s[1]); net[h[i]] += s[0] - s[1]; net[a[i]] -= s[0] - s[1]
    played = int((r >= 0).sum()); openw = sorted(set(wk[r < 0])); late = [int(w) for w in openw if (r[wk == w] >= 0).any()]
    rng = np.random.default_rng(17); from math import erf
    T = rng.normal(0, TEAM_SD, (A.sims, 32)); m = mg[None] + T[:, h] - T[:, a]; P = .5 * (1 + np.vectorize(erf)(m / MARGIN_SD / 2 ** .5))
    W = np.zeros(32); L = np.zeros(32); D = np.zeros(32)
    for i in np.where(r >= 0)[0]:
        for t, q in ((h[i], r[i]), (a[i], 1 - r[i])):
            if q == 1: W[t] += 1
            elif q == 0: L[t] += 1
            else: D[t] += 1
    out = {"asOf": time.strftime("%Y-%m-%d %H:%M"), "season": SEASON, "gamesPlayed": played, "firstOpenWeek": int(openw[0]) if openw else None, "sims": A.sims,
           "note": "watch list only, not used by any projection", "history": HISTORY, "weeks": {}}
    txt = [f"REST WATCH {SEASON} - as of {out['asOf']}, {played} games final" + (f" (week {late} partly played)" if late else ""),
           "Chance each team is in this spot going INTO that week's game. Watch list only: no projection uses it.",
           "Nothing to play for = seed locked + eliminated. for No.1 = top seed (and the bye) undecided, 5-95% real chance; over 95% but not official counts as 'seed open'.", ""]
    for k in (17, 18):
        if not openw or k < openw[0]: continue
        lo, hi, one, inn = run(h, a, r, wk, k, P, net, 3, A.sims, A.finishes); c = classify(lo, hi, one, inn); tab = {}
        opp = {}
        for i in np.where(wk == k)[0]: opp[a[i]] = "at " + TEAMS[h[i]]; opp[h[i]] = "vs " + TEAMS[a[i]]
        for t in range(32):
            q = [float((c[:, t] == j).mean()) for j in range(5)]; ls = lo[c[:, t] == 3, t]
            tab[TEAMS[t]] = dict(record=f"{int(W[t])}-{int(L[t])}" + (f"-{int(D[t])}" if D[t] else ""), opp=opp.get(t, "bye"), nothing=round(q[3] + q[4], 3), locked=round(q[3], 3),
                                 lockedSeeds={int(s): round(float((ls == s).sum() / A.sims), 3) for s in sorted(set(ls))}, eliminated=round(q[4], 3), forNo1=round(q[2], 3),
                                 seedOpen=round(q[1], 3), forSpot=round(q[0], 3), madePlayoffs=round(float(inn[:, t].mean()), 3), no1=round(float(one[:, t].mean()), 3))
        out["weeks"][str(k)] = tab
        f = lambda v: "-" if v < .005 else (">99%" if v > .995 else f"{100 * v:.0f}%")
        txt += [f"WEEK {k}", f"{'team':5s}{'record':8s}{'game':8s}{'NOTHING':>9s}{'locked':>8s}{'out':>6s} |{'for No.1':>9s}{'seed open':>10s}{'for a spot':>11s} |{'playoffs':>9s}{'No.1':>6s}  locked as"]
        for t, v in sorted(tab.items(), key=lambda z: (-z[1]["nothing"], -z[1]["forNo1"], -z[1]["madePlayoffs"])):
            txt.append(f"{t:5s}{v['record']:8s}{v['opp']:8s}{f(v['nothing']):>9s}{f(v['locked']):>8s}{f(v['eliminated']):>6s} |{f(v['forNo1']):>9s}{f(v['seedOpen']):>10s}{f(v['forSpot']):>11s} |{f(v['madePlayoffs']):>9s}{f(v['no1']):>6s}  "
                       + ", ".join(f"No.{s} {f(x)}" for s, x in v["lockedSeeds"].items() if x >= .02))
        txt.append("")
    if HISTORY.get("text"): txt += ["WHAT TEAMS IN EACH SPOT REALLY DID (2013-25)"] + HISTORY["text"]
    s = "\n".join(txt) + "\n"; print(s)
    if not A.dry:
        for nm, body in (("rest_watch_2026.json", json.dumps(out, indent=1)), ("rest_watch_2026.txt", s)):
            p = os.path.join(HERE, "data", nm); open(p + ".tmp", "w", encoding="utf-8", newline="\n").write(body); os.replace(p + ".tmp", p)


if __name__ == "__main__":
    main()
