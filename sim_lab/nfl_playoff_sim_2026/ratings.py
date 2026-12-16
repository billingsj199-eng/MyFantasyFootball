"""Shared team-rating helpers for the 2026 NFL playoff sim (in-house; reuses preseason2027/team_sims.py conventions).

Ratings are in points vs an average team on a neutral field.
  ELO      538-style Elo (K 20, ln(MOV+1) multiplier, 1/3 regression to 1505 each offseason, home 48 Elo), 25 Elo = 1 pt
  SPREADS  ridge fit of every closing spread seen so far this season (incl. the next week's posted lines), prior = preseason Elo
  BLEND    50/50 of the two (picked by backtest_ratings.py, 2013-2025 at week 12/13)
"""
import numpy as np
import pandas as pd

ALIAS = {"LA": "LAR", "OAK": "LV", "SD": "LAC", "STL": "LAR", "WSH": "WAS", "JAC": "JAX"}
DIV = {"AFC East": ["BUF", "MIA", "NE", "NYJ"], "AFC North": ["BAL", "CIN", "CLE", "PIT"], "AFC South": ["HOU", "IND", "JAX", "TEN"],
       "AFC West": ["DEN", "KC", "LV", "LAC"], "NFC East": ["DAL", "NYG", "PHI", "WAS"], "NFC North": ["CHI", "DET", "GB", "MIN"],
       "NFC South": ["ATL", "CAR", "NO", "TB"], "NFC West": ["ARI", "LAR", "SF", "SEA"]}
TEAM_DIV = {t: d for d, ts in DIV.items() for t in ts}
TEAMS = sorted(TEAM_DIV)


def tm(t): return ALIAS.get(t, t)


def load_games(path, first=2012, last=2026):
    S = pd.read_csv(path)
    S = S[(S.game_type == "REG") & S.season.between(first, last)].copy()
    S["home_team"] = S.home_team.map(tm); S["away_team"] = S.away_team.map(tm)
    S["neutral"] = (S.location == "Neutral").astype(int)
    S["margin"] = S.home_score - S.away_score
    return S.sort_values(["season", "week", "gameday", "game_id"]).reset_index(drop=True)


def _elo_step(elo, x):
    d = elo[x.home_team] + (0 if x.neutral else 48) - elo[x.away_team]
    p = 1 / (1 + 10 ** (-d / 400))
    s = 1.0 if x.margin > 0 else (0.5 if x.margin == 0 else 0.0)
    k = 20 * np.log(abs(x.margin) + 1) * 2.2 / ((d if x.margin > 0 else -d) * 0.001 + 2.2) * (s - p)
    elo[x.home_team] += k; elo[x.away_team] -= k


def elo_through(S, Y, wk):
    """preseason Elo for season Y and Elo after games of season Y through week wk (played games only)."""
    elo = {}
    pre = None
    for yy in range(int(S.season.min()), Y + 1):
        for t in TEAMS: elo[t] = 1505 + (elo.get(t, 1505) - 1505) * (2 / 3)
        if yy == Y: pre = dict(elo)
        g = S[(S.season == yy) & S.margin.notna()]
        if yy == Y: g = g[g.week <= wk]
        for x in g.itertuples(index=False): _elo_step(elo, x)
    return {t: (pre[t] - 1505) / 25 for t in TEAMS}, {t: (elo[t] - 1505) / 25 for t in TEAMS}


def fit_spread_ratings(g_seen, prior, lam=3.0):
    """spread_line (home favoured +) = r_h - r_a + hfa*(not neutral); ridge toward prior. Same as team_sims.fit_spread_ratings."""
    ix = {t: i for i, t in enumerate(TEAMS)}
    g_seen = g_seen[g_seen.spread_line.notna()]
    X = np.zeros((len(g_seen), 33)); y = g_seen.spread_line.values.astype(float)
    for k, x in enumerate(g_seen.itertuples(index=False)):
        X[k, ix[x.home_team]] = 1; X[k, ix[x.away_team]] = -1; X[k, 32] = 0 if x.neutral else 1
    pr = np.array([prior[t] for t in TEAMS] + [0.0])
    A = X.T @ X + lam * np.diag([1] * 32 + [0.01]); b = X.T @ (y - X @ pr)
    beta = np.linalg.solve(A, b) + pr
    return {t: beta[ix[t]] for t in TEAMS}, float(beta[32])


def ratings(S, Y, wk, w_spreads=0.5):
    """BLEND ratings as of after week wk (lines through week wk+1 known). Returns (blend, elo_now, spreads, hfa)."""
    pre_e, now_e = elo_through(S, Y, wk)
    g = S[S.season == Y]
    sr, hfa = fit_spread_ratings(g[g.week <= wk + 1], pre_e)
    bl = {t: w_spreads * sr[t] + (1 - w_spreads) * now_e[t] for t in TEAMS}
    m = np.mean(list(bl.values())); bl = {t: v - m for t, v in bl.items()}
    return bl, now_e, sr, hfa
