# Sim proposals - EXPIRED (full text kept for reference; an expired item can be re-queued after a re-test)


<!-- expired 2026-11-10 (reached its expiry date without an approve / reject) -->
## P-20261013-1 - Vacancy ALLOCATION from observed shares (replaces the depth-rank pool boost, CURRENT week)
- What: for a healthy RB/WR/TE whose teammate is out, size the boost from the position-group VOLUME BUDGET instead of the
  depth-rank POOL rule: ratio = budget xFP with next game's availability / budget xFP without availability renorm, applied at e 1
  (clip .6-1.8) on the shadow WITHOUT the pool / vacx boost. Shares are the player's recency-weighted (d .9) share of team
  targets / non-QB carries, each past game normalised to full strength and re-normalised to next game's roster:
  s = u x (1 + rho x missing same-group share / present same-group share), rho targets .25, carries .6. Every body with a snap is
  in the group; an absence already seen in games played is not paid again by construction.
- File / knob: engine.js weeklyProjection shadow vacancy block (SIM_NC_EXACT / vacx / workhorse) -> new budget allocation for the
  current week only; needs per-team-game target / carry shares (pbp 2026 already builds them) in a data file. Later weeks: see -2.
- Size: harness pool rows mean boost 1.10 (RB 1.2); Kamara W6 2026: budget +8% (9.6 xFP vs 8.9) instead of iA 1.486 -> ~7.5
  half instead of 10.35. Miller 7.2 xFP, Donaldson 2.9 xFP.
- Evidence (research_volume_budget.py points, volume_budget.log; next game, top-150 weighted, 2019-25, vs shadow + pool k .75):
  fixed e 1: -0.39% (5/7, fwd 3/4), rank rho .4272 -> .4320; LOYO-picked -0.32% (5/7), forward 2022-25 -0.43% (3/4).
  Folds e1: 2019 +0.02 | 2020 -0.27 | 2021 -0.22 | 2022 +0.38 | 2023 -1.18 | 2024 -0.23 | 2025 -0.99 (%).
  Kamara-size boosts (pool >= 1.3) never-seen absences: act/proj 1.136 under the pool, 1.005 under the allocation (n 49).
  Rest of season FAILS (+0.37%, 2/7) unless decayed - current week only.
- Caveat: harness pool = usage-based replica at k .75, not the engine's exact vacx + workhorse + NMU + TEAM_VAC + promo stack ->
  must be re-graded as an engine port (replay) before wiring. Confidence: medium-low. Expiry: 2026-11-10.

- UPDATE 2026-10-13 (Jack: port OFF + replay on the full stack): engine.js `budgetAllocRatio` + `BUDGET_ALLOC`, switch
  window.SIM_NC_BUDGET_ALLOC === true (default OFF; parity check: 423 current-week rows identical to the pre-change engine).
  Replay vs the wired teammate stack (shadow + pool x NMU x PROMO x TEAM_VAC; research_alloc_fullstack.py / alloc_fullstack.log):
  ALLOC-A (replaces pool/vacx only) e .75 -0.30% (5/7, fwd 3/4), LOYO -0.30% (5/7) fwd -0.30% (2/4) = at the bar's edge;
  e 1 -0.21% (4/7); RB -0.52% (6/7) WR +0.10% TE -0.26% (3/7); ADP 1-60 worse, 61-150 better (-0.51 / -1.61%).
  ALLOC-B (replaces the whole stack) FAILS (LOYO +0.27%, 0/7). Not replicable: workhorse cell, fill-in rescale.
  W6 2026 with it ON (e .75): Kamara 10.65 -> 8.75, Miller 6.11 -> 5.42, Donaldson 2.04 -> 1.67; 132 W6 rows move >= .05
  (Dameon Pierce 6.77 -> 3.65, Brandin Cooks 5.43 -> 3.88: bodies whose vacx gain was larger than their observed-share renorm).
  LOSING SEASONS (ALLOC-A e1 vs stack): 2019 +0.24% - David Johnson ARI wk10/13/15 (Edmonds out; Kenyan Drake traded IN wk9 has no
  history share, so DJ got the room: NEWCOMER gap, fixable), Keenan Allen wk4 (Henry + M. Williams out, scored 7.3: noise),
  Kupp wk11 (Cooks out, Kupp's role was shrinking: role change), Saquon wk7 (first games back: noise); 2021 +0.06% - Zeke wk14,
  Swift wk8, Chubb wk8 (lead RB's backup out, lead scored 5-8: outlier games / own injuries, noise); 2022 +0.57% - Jonathan
  Taylor IND wk3/4/15 (cut WR Dezmon Patmon counted as an ABSENT member; Taylor himself hurt: DEPARTED-MEMBER flaw, fixable),
  Elijah Mitchell SF wk10 (Ra 1.53: Jeff Wilson TRADED away + McCaffrey traded in with no share = both flaws), Ekeler wk13.
  Fixable before any re-test: (1) a member who left the team (cut / traded) is not "absent"; (2) a newcomer gets his share from
  his previous team (or his shadow level) instead of 0. The engine port already drops departed players (pool = current team) but
  credits a newcomer's pre-trade weeks to his new team - fix that too. Recommendation: do NOT ship; re-test with (1)+(2).


<!-- expired 2026-11-10 (reached its expiry date without an approve / reject) -->
## P-20261013-4 - (weak) rest-of-season lift after a blowout game x~1.02
- What: players (RB/WR/TE top 150) whose team's LAST game was a blowout (6+ garbage plays, |margin| >= 17) x ~1.02 for later
  weeks. Under-projected next game 1.041 vs ~1.015 board (6/7 seasons) and ROS 1.049 (7/7).
- Evidence (_tmp/vb_c5.py, volume_budget_c5.log): LOYO flag multiplier (fit on training, shrunk 50%) ROS board -0.58% (6/7, fwd
  4/4), flagged rows -2.6%; next game -0.13% (7/7, fwd 4/4) below the -0.3% bar. Down-weighting blowout games in the points
  evidence instead FAILS (LOYO ROS +0.35%). Mechanism unknown (win / loss both under) - may be a harness gap.
- Confidence: low; needs an engine-form re-test before any number. Expiry: 2026-11-10.

## Expired by NEWS run 2026-12-17 (week played, never applied)
## P-20261210-1 - Isiah Pacheco (DET RB) zeroed W14-W17 by his IR tag while he practices fully - NEWS run 2026-12-10
- **What:** origin/main export (12-11 00:20Z) has Pacheco 0 in W14-W17 (src `ir`, return chance W18 .18). News: designated to return
  12-05, **practiced fully Wednesday 12-09** (report FP-FP), Campbell says he's in line to be activated if Gibbs (ankle, DNP-DNP) sits.
  His overrides.js window `[3, 13, '2026-11-15', 15]` ended at W13, so the IR designation took over and zeroes him.
- **Change:** overrides.js `'Isiah Pacheco': [3, 13, '2026-12-10', 15]` (W14 ~50%, W15 rising to 90%); switch the 4th element to
  `'firm'` if DET activates him before Sunday. Engine follow-up (separate call): an IR player with LP/FP on the current report should
  use the return curve, not the IR zero (overrides.js comment says practicing players "land firm", but the IR tag wins today).
- **Size:** base 5.9 ppg; W14 matters mostly if Gibbs sits (qs branch already gives Vaki 10.7 in the Gibbs-out case; Pacheco would
  take part of that). **Evidence:** team news 12-09 + practice report in the export (`sq` FP-FP). **Confidence:** high that 0 thru W17
  is wrong; medium on the W14 number. **Expires:** 2026-12-15.
- **Update 2026-12-12 (NEWS run):** Friday report = Questionable, FP-FP-FP; Lions' plan is to activate him if Gibbs (now Q, DNP-DNP-LP)
  sits. Export 12-12 00:22Z still has him 0 W14-W17 (src `ir`). Still valid. If DET did not activate him by Saturday's roster deadline,
  use `[3, 14, '2026-12-12', 16]` instead (W14 out, soft W15+).

## P-20261210-2 - Tyrone Tracy Jr. (NYG RB) zeroed W14-W17 by his IR tag; coach expects activation W14 - NEWS run 2026-12-10
- **What:** export has Tracy 0 W14-W17 (src `ir`, W18 return chance .06). News 12-10: Harbaugh "pretty optimistic" Tracy (hamstring,
  on IR) is activated for W14 at Seattle, "up in the air"; practice report LP-LP.
- **Change:** overrides.js `'Tyrone Tracy Jr.': [13, 13, '2026-12-10', 15]` (W14 ~50%, ~90% by W15). Same engine gap as P-20261210-1.
- **Size:** small - base 2.0 ppg; the main effect is trimming Skattebo's W14+ share a little (Skattebo himself is GTD, calf, in the qs branch).
  **Confidence:** medium. **Expires:** 2026-12-15.
- **Update 2026-12-12 (NEWS run):** Friday report = Questionable, LP-LP-LP; still 0 W14-W17 in the export. Skattebo (calf) and Nabers
  confirmed playing W14 (12-11), so Tracy's W14 share is smaller still. Still valid, low impact.

## P-20261210-3 - Parker Washington (JAX WR) full strength W15+ despite "multiple weeks" AC sprain - NEWS run 2026-12-10 (conditional)
- **What:** Rapoport 12-07: AC joint sprain "could cost him multiple weeks"; Out W13. Export: W14 10.2 (in the JAX qs Questionable
  branch), W15 11.5, W16 14.1 - no absence window, no dock after W14. Feed left `avail` empty, so the injury-signal parser built
  nothing (same gap as P-20261014-1 Henderson in October: "multiple weeks" isn't parsed).
- **Change (only if Friday's report lists him Out or DNP all week):** overrides.js `'Parker Washington': [14, 14, '2026-12-10', 16]`
  (W14 out, W15 ~50%, W16 ~90%). If he gets LP/FP this week, no change - the qs branch already covers W14.
- **Size:** news_status.log now has timelines at 1/117 player-games played inside the stated window - but "could cost" is a hedge, so
  the soft W15 landing rather than a longer zero. **Confidence:** medium-low. **Expires:** 2026-12-13 (JAX W14 kickoff).
- **Update 2026-12-12 (NEWS run):** condition NOT met - the 12-12 export has him Questionable in the JAX qs branch (no Out tag, no
  inj entry, W14 10.5). No change recommended; lapses at JAX W14 kickoff 12-13.

## P-20261212-1 - Kimani Vidal (LAC RB) gets 2.3 W14 points although he is officially Out - NEWS run 2026-12-12
- **What:** feed 12-12: "Vidal (knee) ruled Out again for Week 14" (MCL sprain). Export (12-12 00:22Z) already shows `gs` Out, `sq`
  DNP-DNP, yet W14 = 2.3 (m .50): the inj entry's src is `news-return` (11-30 "at least two weeks" -> return curve 14 .5 / 15 .7 /
  16 .9), and that curve beats the week-scoped official Out. Out-flag guard says a week-scoped Out zeroes, so W14 should be 0.
- **Change:** overrides.js `'Kimani Vidal': [14, 14, '2026-12-12']` (W14 out, then the default soft landing .60 / .80 / .90).
  Engine follow-up (separate call, same family as P-20261210-1): a week-scoped official Out on the current report should win over an
  older news-return curve for that week.
- **Size:** small - 2.3 pts W14 back into the LAC RB group (Hampton 13.2, Mitchell 4.8); LAC qs branch already has the Vidal-out case
  (Vidal 0). W15 moves .70 -> .60 of base. **Evidence:** official report via feed item 12-12 + export `gs` Out. Ruled-out players played
  6% per news_status.log. **Confidence:** high on the fact, low points impact. **Expires:** 2026-12-15 (after LAC W14).

## P-20261217-1 - Dallas Goedert (PHI TE) ruled Out W15 but the sim still plays him 87% (5.8 pts) - NEWS run 2026-12-17
- **What:** feed 12-17 (team source, nfl.com Thursday roundup): "Goedert (shoulder) ruled Out for Week 15 at Seahawks" - the shoulder
  fracture that cost him W14. Export (origin/main 12-17 22:46Z) has W15 = 5.8, m .872, src `prac-model` on LP-LP-LP with no designation
  yet (his history: 2 of 6 such weeks played). The export ran ~30 min before this item reached the feed, so the injury-signal parser has
  not seen it (no `news` entry for him in sim_injury_signals.js 12-17 22:46Z).
- **Change:** overrides.js `'Dallas Goedert': [15, 15, '2026-12-17']` (W15 out, then the default soft landing; his W16 return chance is
  already .62 from the practice model, so W16+ barely moves). No change needed if Friday's report lists him Out - the parser then zeroes
  W15 on the next export by itself; the override only matters if the next export runs before that report or the report lags the
  team's announcement.
- **Size:** W15 5.8 -> 0; the PHI qs branch already holds the Goedert-out world, so his share goes to Stowers 3.0 / Ertz 2.1 /
  DeVonta Smith 9.5 / Lemon 5.4 the usual way. Ruled-out headlines played 1/43 (2%) per news_status.log (12-15).
- **Evidence:** feed item 12-17 + export row above. Conflict worth a look: the practice report says LP all three days, which is unusual
  for a player ruled out - check Friday's report before applying. **Confidence:** high if Friday confirms, medium on the feed alone.
  **Expires:** 2026-12-20 (PHI W15 kickoff).
- **Closed 2026-12-19 (NEWS run):** not needed - the 12-19 09:05 export zeroes W15 on its own (src news-out, Out). Never applied.

## P-20261219-1 - Jeremiyah Love (ARI RB) not activated from IR, out W15, but the sim plays him 68% (4.7 pts) - NEWS run 2026-12-19
- **What:** feed 12-19 (team source, nfl.com Saturday roundup): "Not activated from IR; will miss Sunday vs. Jets". Export (origin/main
  12-19 14:05Z) has W15 = 4.7, m .677, src `timeline` (Questionable, LP-LP-LP). The item reached the feed after that export, so
  sim_injury_signals.js 12-19 14:05Z has no news entry for him yet.
- **Change:** overrides.js `'Jeremiyah Love': [15, 15, '2026-12-19']`. **Not needed if the next export already zeroes him** (the parser
  makes a `news-out` entry for "will miss Sunday", as it did for Goedert): check his W15 row first. W16+ keeps the INJ_SET curve (.88 / .92).
- **Size:** W15 4.7 -> 0; ARI backfield share to Trey Benson / Emari Demercado the usual way. Ruled-out headlines played 1/43 (2%),
  news_status.log 12-15. **Confidence:** high. **Expires:** 2026-12-20 (ARI W15 kickoff).

## P-20261219-2 - Jahmyr Gibbs (DET RB) cleared and off the injury report, but W15 is still held at 85% (14.4 pts) - NEWS run 2026-12-19
- **What:** feed 12-18 (team source): "fully cleared, off the injury report for Sunday night vs. Vikings". The parser saw it
  (sim_injury_signals.js 12-19 has flag k `play` 12-18), but the export still has m .85, src `inj-set` - the INJ_SET_2026 value from
  12-16 ("same plan fell through last week") was not replaced by the newer news.
- **Change:** overrides.js INJ_SET_2026 `'Jahmyr Gibbs'` p 15: 0.85 -> 0.95 (W16 .93 / W17 .95 unchanged), or drop his entry for W15.
- **Size:** W15 14.4 -> ~16.1 (full-game ~16.9). Sized from news_status.log 12-15: "expected to play" headlines played 95%.
  **Confidence:** high. **Expires:** 2026-12-20 (DET SNF kickoff).

## P-20261219-3 - Parker Washington (JAX WR) no limitations, set to return W15, but held at 78% (6.6 pts) - NEWS run 2026-12-19
- **What:** feed 12-18 (team source): "had no practice limitations, set to return Sunday at Houston". Report sq LP-FP-FP, no game status.
  Parser has the `play` flag (12-18), but the export keeps INJ_SET_2026 m .78, src `inj-set`.
- **Change:** overrides.js INJ_SET_2026 `'Parker Washington'` p 15: 0.78 -> 0.95 (W16 .90 -> .95 optional).
- **Size:** W15 6.6 -> ~8.0. "Expected to play" 95% (news_status.log 12-15). **Confidence:** high. **Expires:** 2026-12-20 (JAX kickoff).
- **Note for Jack (both -2 and -3):** INJ_SET entries look like they do not yield to a newer `play` news flag, or to newer report days with
  no game status (Washington's FP Thu/Fri came after the 12-16 set date). If that is the engine's intent, these two need the manual bump;
  if not, it is an engine fix (engine.js INJURY SET VALUES `newer` test, ~line 3845) - not touched here.
- **Expired 2026-12-20, moved 2026-12-22 (STATS run):** all three unapplied, W15 is played.
