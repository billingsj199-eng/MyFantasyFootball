"""Writes results/SUMMARY.md from results/team_odds.csv, bracket.json, bubble_leverage_games.csv."""
import os, json
import pandas as pd
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(HERE, "results")
D = pd.read_csv(os.path.join(OUT, "team_odds.csv")); B = json.load(open(os.path.join(OUT, "bracket.json")))
L = pd.read_csv(os.path.join(OUT, "bubble_leverage_games.csv"))
m = B["meta"]; pc = lambda x: f"{100*x:.1f}" if x >= .001 else ("<0.1" if x > 0 else "0")
o = [f"# 2026 NFL playoff sim ({m['sims']:,} runs, {m['run']})", "",
     f"Standings through Thu 12-03 (KC 17, LAR 10): {m['games_played']} games played, {m['games_remaining']} simulated. "
     "Results, schedule and spreads: nflverse nfldata games.csv; W-L-T verified team-by-team against the ESPN standings API (32/32 match); "
     "our tiebreakers reproduce ESPN's current 1-7 seeding in both conferences (results/tiebreak_check_today.txt).", "",
     f"Ratings: 50/50 Elo (538-style, MOV) + ridge fit of every 2026 closing/posted spread, points vs average; game sd {m['sd']:.2f}, "
     f"home field {m['hfa']:.2f} pts (fitted from 2026 spreads), hot in-sim updates k {m['hot_k']}. Backtest (week-12 standings, 2013-25): playoff Brier "
     ".0967 blend vs .0969 Elo vs .0973 spreads (a wash). NFL division/wild-card tiebreakers incl. 3-team rules; net points stand in for "
     "the points-ranking steps. Week-18 rest of starters, injuries/QB changes and the actual Super Bowl site are not modelled.", "",
     "All numbers are percentages.", ""]
for conf in ("AFC", "NFC"):
    d = D[(D.conf == conf) & (D.p_playoffs > 0)].sort_values(["p_playoffs", "exp_wins"], ascending=False)
    o += [f"## {conf}", "", "| Team | Rec | Rating | Exp W | Playoffs | Div | #1 | #2 | #3 | #4 | #5 | #6 | #7 | Most common seed (if in) | Conf game | SB | Win SB |",
          "|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|"]
    for r in d.itertuples():
        o.append(f"| {r.team} | {r.record} | {r.rating_pts:+.1f} | {r.exp_wins:.1f} | {pc(r.p_playoffs)} | {pc(r.p_division)} | " +
                 " | ".join(pc(getattr(r, f'p_seed{s}')) for s in range(1, 8)) +
                 f" | #{int(r.most_common_seed)} | {pc(r.p_conf_game)} | {pc(r.p_super_bowl)} | {pc(r.p_win_sb)} |")
    out = D[(D.conf == conf) & (D.p_playoffs == 0)].team.tolist()
    o += ["", f"0 in {m['sims']:,} runs: {', '.join(out)}", ""]
    ms = B["modal_seeding"][conf]
    o += [f"**Most common exact {conf} seeding (1-7):** " + ", ".join(f"#{k+1} {t}" for k, t in enumerate(ms["seeding"])) +
          f" - {100*ms['share']:.2f}% of runs ({ms['count']} of {m['sims']:,}; {ms['distinct_seedings']:,} different seedings came up). Next most common:", ""]
    for x in ms["top10"][1:5]: o.append(f"- {', '.join(x['seeding'])} ({100*x['share']:.2f}%)")
    o += ["", f"**Modal {conf} bracket (favourite advances):**", "", "| Round | Home | Away | Favourite | Win prob |", "|---|---|---|---|---|"]
    for g in B["modal_bracket"][conf]: o.append(f"| {g['round']} | {g['home']} | {g['away']} | {g['favourite']} | {100*g['p_fav']:.1f} |")
    o.append("")
sb = B["modal_bracket"]["Super Bowl"]
o += [f"**Super Bowl (neutral):** {sb['afc']} vs {sb['nfc']} - favourite {sb['favourite']} {100*sb['p_fav']:.1f}%", "",
      "## Biggest swing games for bubble teams (P(playoffs) if each side wins)", "", "| Wk | Game | Team | Now | Home wins | Away wins |", "|---|---|---|---|---|---|"]
for r in L.head(15).itertuples(): o.append(f"| {r.week} | {r.game} | {r.team} | {pc(r.p_playoffs)} | {pc(r.if_home_wins)} | {pc(r.if_away_wins)} |")
open(os.path.join(OUT, "SUMMARY.md"), "w", encoding="utf-8").write("\n".join(o) + "\n")
print("\n".join(o))
