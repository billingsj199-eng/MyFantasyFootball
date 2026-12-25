

## P-20261013-2 - Fade the vacancy boost in LATER weeks by games already played without the absent regular
- What: shadow vacancy gain for weeks after the current one x f, f = max(0, 1 - seen / 4), seen = games this player already played
  on this team while the absent regular (largest absent share) sat. Current week unchanged.
- File / knob: engine.js shadow vacx gain (and live pool iA > 1 part) for wk > _inj.week; new NC_SHADOW.next.vacSeenFade 4.
- Evidence (research_volume_budget_c.py, volume_budget_c.log part C2; ROS harness, 4+ games left): -0.63% (6/7, fwd 3/4);
  LOYO across fades -0.56% (6/7), forward -0.34% (3/4), MAE -0.40%, rank .6287 -> .6317. Pool rows by seen games, ROS act/proj:
  seen 0 1.014, 1 1.004, 2 0.981, 3-4 0.958, 5+ 0.961 (RB 0.896). NEXT GAME the fade FAILS (LOYO keeps the boost 5/7) -
  do not apply to the current week.
- Caveat: harness ROS carries the next-week boost flat; the engine already decays absences with the availability curve, so the
  live effect is smaller - re-grade on the engine form. Confidence: medium. Expiry: 2026-11-10.
- APPLIED 2026-10-13 (Jack approved). ENGINE-FORM RE-GRADE (research_vacfade_ctx_regrade.py, vacfade_ctx_regrade_p2*.log): per-future-week
  availability, 4,665 rest-of-season checkpoints. All positions c 4: -0.48% (6/7, fwd 4/4) but TE alone FAILS (+0.39%, 3/7, fwd 1/4) ->
  shipped RB / WR only: -0.52% (6/7, fwd 4/4), affected checkpoints -1.54% (6/7, 4/4), LOYO -0.52% (5/7) fwd -0.47% (3/4).
  Folds (RB/WR, c 4): 2019 +0.07 | 2020 -0.27 | 2021 -1.35 | 2022 -1.97 | 2023 -0.34 | 2024 -0.01 | 2025 -0.26 (%).
  LOSING SEASON 2019 (+0.07%): James Washington PIT wk10-12 (JuJu out; 2nd-year WR kept growing into the role, seen 5),
  Miles Sanders PHI wk12 (rookie, took Jordan Howard's job for good), Anthony Miller CHI wk12 (2nd-year, Gabriel out), McCaffrey wk9
  (tiny). Pattern = young players who WIN the job during the absence (consistent with project_injury_volume_persist: organic /
  young job winners keep it) - possible exemption for rookies / 2nd-year absorbers; n small, mostly noise at +0.07%.
  Wired: engine.js VAC_FADE {c 4, RB/WR} + vacFadeF(); faded per absent teammate (seen = his 2026 games before the current week
  without that teammate; only teammates with 1+ game); current week untouched; tag +vfadeN; why.vfade / vfadeSeen; app.js ntWhy
  step 'vfade' split out of the blend step (sum unchanged) + NOTES chip. Kill window.SIM_NC_VACFADE = false.
  Backups engine.js / app.js .bak_pre_vacfade_20261013. W6 headless: 237 later-week player-weeks / 63 players move, current week
  0 (parity with the pre-change engine on all 423 W6 rows); Kamara W7 10.25 -> 9.05, Ollie Gordon -1.0/wk, E. Wilson W7 -0.9,
  Miller W7 6.38 -> 5.82, Donaldson 2.21 -> 1.99.

## P-20261014-1 - TreVeyon Henderson (NE RB) out-window W6-W7, soft return by W9 (NEWS)
- What: add an IN_SEASON_OUT_OVERRIDES entry so the sim stops treating his stale W5 "Ankle, Out" tag as a one-week x0.75 and
  returns him at full strength W7.
- File / knob: sim_lab/overrides.js IN_SEASON_OUT_OVERRIDES -> `'TreVeyon Henderson': [6, 7, '2026-10-12', 9],` (high ankle,
  Schefter "multiple weeks", no surgery). Group redistribution (RB 60%) goes to Stevenson / Kiner automatically.
- Size (current export 2026-10-13 14:05Z): W6 5.9 -> 0, W7 8.4 -> 0, W8 9.3 -> ~4.7 (50% landing), W9 9.2 -> ~8.3 (90%).
  Teammates W7 rise (Stevenson 11.4 today assumes Henderson back).
- Evidence: news 2026-10-12 Schefter via camp_news ("high ankle sprain ... will cost him 'multiple weeks'; no surgery needed");
  the feed did NOT tag it (avail = none), so build_injury_signals has no window. Sim row: inj src out-unconfirmed m .75 for W6
  only (Sleeper W6 proj h 6.0 still present, so the out-flag guard correctly refused to zero). W5 usage confirms in-game injury:
  4 carries / 1 target vs 8-16 carries W2-4. Hit rate: timeline windows played 8% (news_status.log, 5/62) -> zero inside the
  window is the right size; "multiple weeks" = at least 2 games, high-ankle no-surgery typically 2-4 -> latest expected W9.
- Confidence: high (insider timeline + usage). Expiry: 2026-10-18 (W6 kickoff Sunday) - if not applied by then, re-size as [7,7,...].
- APPLIED 2026-10-14 (Jack "approve P-20261014-1"): overrides.js entry added (backup overrides.js.bak_pre_henderson_20261014). Dry-run export: W6 5.9->0, W7 8.4->0, W8 9.3->4.1, W9 9.2->8.1; Stevenson W7 11.4->13.4. NOT YET LIVE: shared checkout stuck mid-rebase since 10-13 15:50, all automation pushes failing.

## P-20261014-2 - Out-unconfirmed level: tier it (0 near kickoff / .50 lingering / .20 new) instead of flat x0.75
- What: the engine prices a Sleeper "Out" that Sleeper still projects and the NFL report hasn't called Out/Doubtful at
  x0.75 ('out-unconfirmed', feedback_out_flag_guard). Measured, that state played 34% of the time, and it is really three states:
  (a) within 36 h of HIS kickoff -> 0 (this is the gameday inactive list: Sleeper tags Out ~90 min before kickoff before it
      pulls his projection, so the pre-kickoff export FROZE x0.75 rows for inactives - Puka Nacua W2, Keenan Allen W4,
      Addison + Dowdle W5);
  (b) earlier in the week, he MISSED his previous game (Out lingering from last week) -> 0.50;
  (c) earlier in the week, he PLAYED his previous game (new injury, Sleeper tagged Out after it) -> 0.20.
  Teammates follow automatically (vacancy = 1 - level, since the 10-14 shadowOut fix).
- File / knob: engine.js applyInSeasonInjuries `out-unconfirmed` branch (~3115): mult from hours-to-kickoff (kickoffs are in the
  exporter; engine needs them passed or read from SIM kick data) + played-previous-game (jsData wks / sim_2026). Keep the src
  name + NOTES chip; add the tier to the chip text. Same for 'na-unconfirmed'? (not measured - leave).
- Evidence (research_out_unconfirmed.py, _tmp/out_unconfirmed.log; every committed Sleeper injury snapshot 09-01..10-14 x weekly
  Sleeper proj x NFL practice report, W1-W5 graded on snap counts): 115 player-weeks / 298 export-time states.
    <36 h before kickoff: 0 / 43 played (CI 0-.08)        36-96 h: 0 / 4
    >96 h, missed previous game: 37 / 69 = .54 (CI .42-.65)   >96 h, played previous game: 2 / 11 = .18 (CI .05-.48)
  Brier (state level): flat .75 (live) .386 | flat .33 .229 | tiered .50/.10/0 .178.
  Leave-one-week-out (rates fit on the other weeks, late tier 0): tiered beats flat .75 in 5/5 weeks, pooled .180 vs .386;
  fitted rates stable: lingering .49-.53, new injury .14-.25.
- Not graded: projection POINTS (only availability). Small cells: new-injury n=11. 2026 only (Sleeper tag history doesn't exist
  for older seasons).
- Confidence: high for (a) and for dropping .75; medium for the exact .50 / .20. Note (a) zeroes a player before an NFL "Out"
  - but the inactive list IS out; this is Jack's never-zero-before-Out rule, so his call. Expiry: 2026-12-31.
- APPLIED 2026-10-14 (Jack "approve P-20261014-2"): engine.js out-unconfirmed branch -> 'out-gameday' x0 within 36 h of his kickoff
  (needs window.SIM_KICKOFFS_2026 + SIM_NOW_MS, set by export_site_proj.js), else x.50 missed last game / x.20 played last game
  (sim_2026 wks, bye = missed). Kill SIM_OUTUNCONF_TIERS = false. NOTES chip shows the tier. Backups *.bak_pre_outtiers_20261014
  (engine, exporter, app). Harness check W6: Taylor 16.8 -> 3.4 (Wed) / 0 (Sun 12pm), D. Smith 10.8 -> 5.4 / 0, McGowan 2.2 ->
  5.6 / 6.7. Helpers synced: Sleeper 0.29.47, ESPN 0.20.58, Yahoo 0.9.48. simlab-backup 023198b; Sim Lab redeployed.

## P-20261023-1 -  Vegas layer: price the GAME deviation, drop the standing TEAM tilt after week 1

**What changes (engine.js):**
- `vegasMult(implied, avgImplied, pos)` -> `vegasMult(implied, avgImplied, pos, teamAvg)` with
  `m = 1 + e'[pos] x (implied - teamAvg) / avgImplied`, clip .7-1.35 (unchanged clip).
- `teamAvg` = walk-forward mean of this team's `bookImplied` over PLAYED weeks (w < current week), shrunk 2 games toward
  `avgImplied`: `teamAvg = (sum(played implied) + 2 x avgImplied) / (nPlayed + 2)`. Week 1 (no played games) = `avgImplied`,
  i.e. identical to today. Same `teamAvg` for every future week of that team (ROS weeks use the re-rated future implied minus it).
- `VEGAS_ELAS`: QB .25 -> .50, WR .25 -> .375, TE .25 -> .375, RB .50 (unchanged), K .50 (unchanged, untested).
- `wp.why` / ntWhy: the Vegas line split into "team level (already in base)" = 0 after week 1 and "game vs team avg" = the new
  factor; `ntPlayerChips` chip "VEG game +x%" on NOTES. Waterfall still sums (single multiplicative factor replaces the old one).
- Kill switch suggestion: `window.SIM_VEGAS_SPLIT = false` -> old form.

**Why (research_matchup_swing_calibration.py, calibration regression act - baseline = a + b x swing, top-150, final week out):**
- The weekly swing as a whole is over-moved (b 0.78 [0.62, 0.92], 2019-25; 0.78 on 2012-25) but by the WRONG part: split the
  Vegas swing into TEAM level (team's season avg implied vs league) and GAME deviation (this game vs the team's own avg):
  b GAME = 1.35 [1.08, 1.56] (QB 2.26, RB 1.01, WR 1.51, TE 1.83), b TEAM = -0.29 [-0.62, 0.03] (RB -0.39).
  The base (season-to-date PPG + history) already carries the team's scoring level; adding the league-relative tilt every week
  double counts it, while the true matchup move is ~35% too small (QB ~2x).
- On the shipped Clay-blend base the same: b GAME 1.29 [1.07, 1.50], b TEAM -0.46 [-0.72, -0.17].
- 2026 W1-6 locks (736 top-150 rows): b 1.58 [0.96, 2.17] - conservative this season, consistent with wk 1-4 history (b 1.15).

**Backtest (LOYO, top-150 by preseason ADP, next game, 2019-25; nothing fitted - round elasticities):**

| fold | MAE shipped -> split | top-60 MAE | rank rho | MSE |
|---|---|---|---|---|
| 2019 | 5.693 -> 5.668 (-0.42%) | -0.37% | .3973 -> .4042 (+.0069) | -0.61% |
| 2020 | 5.676 -> 5.660 (-0.30%) | -0.67% | .4076 -> .4150 (+.0073) | -0.55% |
| 2021 | 5.630 -> 5.610 (-0.35%) | -0.53% | .3895 -> .3875 (-.0021) | -0.30% |
| 2022 | 5.450 -> 5.438 (-0.23%) | -0.54% | .4132 -> .4175 (+.0043) | -0.24% |
| 2023 | 5.301 -> 5.266 (-0.66%) | -0.50% | .3596 -> .3711 (+.0115) | -1.25% |
| 2024 | 5.470 -> 5.478 (+0.13%) | +0.04% | .3411 -> .3468 (+.0057) | +0.08% |
| 2025 | 5.448 -> 5.429 (-0.35%) | -0.47% | .3593 -> .3673 (+.0080) | -0.51% |
| mean | **-0.31% (6/7)** | -0.43% (6/7) | **+.0060 (6/7)** | -0.48% (6/7) |

Level-weighted MAE -0.42% (6/7). Forward 2022-25: MAE -0.28% (3/4), rho +0.0074 (4/4). By position: QB -0.44% MAE / rho +.014,
RB -0.44%, WR -0.13%, TE -0.30%. By week: wk 1-4 flat (identical by construction), wk 5-9 -0.34%, wk 10+ -0.47% (rho .401 -> .414),
playoffs -0.37%. Clay-blend base: MAE -0.38% (6/7), rho +.0063 (7/7), top-60 -0.57% (6/7), fwd -0.34% (3/4) / rho 4/4.
Split with the OLD elasticities alone: -0.24% (6/7) - most of the gain is removing the double count; e' adds the rank gain.
ROS proxy (player's mean over remaining games, 3+): dropping the team tilt from future weeks MAE 2.960 -> 2.949, rho .546 -> .552.
Recalibrated b after the fix: ALL 0.93, QB 1.01, RB 0.98, TE 1.10, WR 0.73.

**Not changed:** opponent layer (jsOppMult .25 / trust 8) - bO ~0.8-1.0 overall, position rescale adds nothing (consistent with
10-05 rejection); WR points-allowed part carries ~0 but removing it was not tested here. Book guardrail / Out-flag guard unaffected.

Extended 2012-25 pool (25.6k top-150 rows): b GAME 1.43 [1.27, 1.59], b TEAM -0.31 [-0.53, -0.08]; split k=2 e' MAE -0.32% (13/14),
weighted MAE -0.40% (13/14), rho +.0049 (11/14), MSE -0.46% (12/14), top-60 -0.36% (12/14), forward 2015+ -0.33% (10/11), rho 10/11;
2024 is the only losing season in every run (+0.13%).

**Confidence:** medium-high (6/7 + 4/4 forward on 2019-25, 13/14 on 2012-25, both bases). Size: mean |swing| rises
0.61 -> 0.64 pts; QB weekly matchup moves roughly double (mean |QB swing| 0.79 -> 1.09 pts).
**Expiry:** none (structural). **Needs before shipping:** engine wiring + ntWhy chip, export + extension sync, spot-check QBs on
high-total teams (league avg 22.5, team averaging 26 over 6 games -> teamAvg 25.1: a 28-pt implied game is +6.1% today, +6.4%
proposed; a 22-pt game for the same QB is -0.6% today, -6.9% proposed; a 22-pt game for a QB on a 20-pt team is -0.6% today,
+3.1% proposed).
- Queued 2026-10-23 from DRAFT_matchup_2026-10-23.md (research_matchup_swing_calibration.py; memory project_matchup_swing_calibration.md).
- **WIRED 2026-10-23, deploy pending Jack's spot-check OK** (Jack "approve P-20261023-1"). engine.js: `VEGAS_ELAS_SPLIT` {QB .50, RB .50,
  WR .375, TE .375, K .50}, `VEGAS_SPLIT_K` 2, `vegasTeamAvg(p, schedule)` = walk-forward mean of the team's BOOK implied over weeks
  w < cwOf(p) shrunk 2 games to league (null = week 1 / switch off -> old form), `vegasMult(implied, avgImplied, pos, teamAvg)`;
  same form at the three call sites (weeklyProjection, shadowVegasScale evidence cleaning, marketRate rebuild). why.vegTeamAvg;
  app.js ntWhy 'vegasTeam' (0, team level in base) + 'vegas' (game vs own avg) steps, NOTES chip 'VEG game +x%'. Kill
  window.SIM_VEGAS_SPLIT = false. Backups engine.js / app.js .bak_pre_vegassplit_20261023. Spot-check _tmp/vegas_split_spotcheck.md
  (engine week W7): switch OFF = pre-change engine on 482 current-week / 6160 all-week rows (0 differ); week-1 run identical ON
  (9349 rows); factor range .883-1.123, nothing at the clip, no NaN. Biggest QB next-game moves: Lawrence +0.80 (JAX 27.5 vs own
  23.45), Mahomes -0.62 (KC 19.75 vs own 24.63), Watson +0.48, Stroud +0.43; Gibbs W7 27.77 -> 26.68 (DET team tilt out, RB .50).
  Mean |delta| next game QB .17 / RB .22 / WR .09 / TE .10 / K .11 pts; ROS per week QB .09 / RB .20 / WR .08 / TE .07.
  NOT yet: site export, extension sync, simlab-backup, Sim Lab redeploy (after Jack's OK).

- P-20261023-1 DEPLOY 2026-10-23 13:01: Jack OK'd the spot-check; kickers EXCLUDED from the split (p.pos === 'K' -> league-relative form; K rows byte-identical to the pre-change engine, 369 rows; non-K rows identical to the split build, 5791 rows). Exported + pushed b8bd2b51 (sim_proj_2026.js/.json); extensions synced (engine_sim.js x3, manifests Sleeper 0.29.49 / ESPN 0.20.60 / Yahoo 0.9.50); Sim Lab redeploy + simlab-backup snapshot run the same hour.

## P-20261124-1 - MFF VALUE re-tune on total return: half the sim weight + age/health edge - APPROVED 2026-11-24 ("Approve, build it"), BUILT ON A BRANCH, NOT LIVE

> **LIVE 2026-11-24** (Jack "Go live"): rebased on origin/main and pushed as 2a451f48 + 8fc1c60e + 80097927 + 7b20354e (app.js ?v=2026-11-24-mfflasting);
> Pages deploy succeeded (first attempt hit a GitHub artifact error, the workflow's retry went through). Verified on https://www.myfantasyfootball.co:
> new app.js, data/mff_lasting_edge.js (306 players, 209 forecasts, forecast start 2026-11-23, not rolled), and in Jack's signed-in premium Chrome the
> Stefon Diggs card (outside the top 30) shows SELL WINDOW + "VALUE FORECAST -19% in 3 months, -29% in 6 months".
> Weekly rebuild: `lasting_edge_refresh.ps1` called from `tuesday_stats.ps1` after the chain's repo turn (backup `tuesday_stats.ps1.bak_pre_lastingedge_20261124`);
> dry run built in 266 s. First scheduled run: Tuesday 2026-12-01. NOT run: `backup_to_branch.py` (simlab-backup is in a PUBLIC repo and the new
> `_dyn_cache/ktc_wb` KTC lists + the review report would be published - Jack's call). Main checkout not touched; it gets the merge on its next pull.

- **What changes:** MFF VALUE (FAIR) order z = 0.5 M3 + 0.3 log sim rank + 0.5 log KTC rank  ->
  **0.25 M3 + 0.15 log sim rank + 0.75 log KTC rank - 1.0 x EDGE**. EDGE = lasting-value rating's age / health gap
  (rating total vs same-price par, share of price; `ktc_lasting_rating.py`). RB YAC tilt and QB team-total term unchanged (not re-tested).
- **Files / knobs if approved:** app.js `_FAIR_W` + an edge term in `_trendGapFor` / `_mffValueBoard`; a per-player `edge` field
  built weekly (rating script -> dynasty_sim_2026.js or a small new data file); `mff_value.py` port + tracker; rebuild job for the
  KTC panel (monthly archive pull or the site's own daily KTC commits).
- **Evidence** (`backtest_fair_retune_tr.py`, `_tmp/retune_candidates.py`, `_tmp/retune_final.py`; report
  `reviews/2026-11-24_ktc_lasting_value_study.md` addendum 2): target = KTC value at end of hold + 12 x points over the starter
  line, 5 preseason KTC lists 2021-25, score = mean of whole-pool and top-100 rank corr over the 1-3 yr holds.
  - vs shipped, per list-year: 1QB +.016 (5 of 5), SF +.019 (5 of 5); with the edge trained forward only: 1QB +.013 (3 of 3),
    SF +.014 (2 of 3; 2025 -.004). Rebuild and contender grading: same sign.
  - BUY minus SELL payoff of the calls (top / bottom 10% gap vs KTC, 1 / 2 / 3 yr): 1QB shipped +9.7 / +16.7 / +16.0 pts ->
    +5.0 / +28.1 / +24.3; SF shipped +1.3 / +9.0 / -1.2 -> +3.9 / +24.1 / +18.8.
  - Grid winner on whole-board accuracy alone was KTC price + edge 0.5 with NO sim (1QB +.022, SF +.027, forward 3 of 3), but it
    makes almost no calls (today 3 BUY / 1 SELL in 1QB) and its 1QB BUYs paid +0.9% at 2 yr vs +9.8% here. Not proposed.
- **Size today:** 1QB calls 18 BUY / 15 SELL -> 21 / 18, 58 of 200 players move 10+ spots; SF 21 / 23 -> 25 / 26, 63 move 10+.
- **Confidence:** medium. Five list-years, three with 2-3 yr results. Weights were chosen by eye from 12 candidates after seeing
  the results (not a blind pick). 1-year call payoff in 1QB is lower than shipped.
- **Expiry:** none (structural). Re-check after the 2026 season closes.
- **Build (2026-11-24):** site worktree `MyFantasyFootball Files/.claude/worktrees/mff-value-lasting-edge`, branch
  `feat/mff-value-lasting-edge`, commit 02ec519a on origin/main aa3ed794 (NOT pushed, NOT merged): app.js `_fairW` / `_fairEdge` /
  loader in `_dynSimEnsure`, index.html `<meta name="mff-lasting-edge-v">`, new `data/mff_lasting_edge.js` (306 players, weights + k ride in it;
  no file = old weights). sim_lab: `build_lasting_edge.py --site <root>`, `mff_value.py` (`load_lasting_edge`, `fair_table(..., lasting, fmt)`),
  `mff_tracker.py` snapshot passes it (both identical to before until the file exists in the main checkout; backups `.bak_pre_lastingedge_20261124`).
- **Verified:** local preview of the branch - site order vs Python port, 1QB 21 BUY / 18 SELL both sides, 43 of 200 one-spot neighbour swaps
  (the port already differed from the site by 76 spots, up to 6, on the old weights); removing the file returns the old weights.
- **Left for go-live (Jack's words needed):** merge + push (bump app.js ?v= at merge); hook `build_lasting_edge.py` + the meta bump into the
  Tuesday chain (scheduled command change); `backup_to_branch.py`.
- **BLOCKER FOUND:** KTC changed its page on 2026-11-24 - the player list moved to `/dynasty-rankings/player-pool`, which KTC's robots.txt
  disallows. The 9am KTC pull, KTC history and vote capture all failed today; site KTC values are frozen at 2026-11-23. The edge's "today" list
  is the 2026-11-08 archived list re-priced from those frozen values. Not fixed (needs Jack's decision on the source).

## P-20261124-2 - Value forecast on the player card (3- / 6-month expected move, SELL / BUY windows) - APPROVED 2026-11-24 ("Yes, build it"), BUILT ON THE SAME BRANCH, NOT LIVE

- **What:** per player, expected change in KTC value over 3 and 6 months (cycle for his position / age + recent production / missed games +
  KTC's recent move); bottom / top fifth of the KTC top 150 tagged SELL WINDOW / BUY WINDOW on the DYNASTY card, plus a VALUE FORECAST line.
- **Where:** branch `feat/mff-value-lasting-edge` commit 5bbb49df (after 02ec519a; not pushed / merged). app.js `_fairForecast`, `_cdForecastNoteHtml`,
  tags in `_cdTagsHtml` (premium value-tag path); data in `data/mff_lasting_edge.js` (`f`, `fc`), built by `build_lasting_edge.py` via
  `ktc_value_forecast.py`; rows from `backtest_ktc_forecast.py --fmt <1qb|sf> --rebuild --today-only`.
- **Evidence (forward in time, KTC top 150, liked-most 20% / liked-least 20% real move):** 1QB in season 1 mo +0.5 / -2.3, 3 mo -1.6 / -6.9,
  6 mo -4.7 / -12.4; off season 3 mo -1.1 / -3.9, 6 mo -3.2 / -9.8. SF in season 3 mo -2.6 / -7.0, 6 mo -4.9 / -11.4. 3-month gap by test year
  1QB +4.8 / +5.0 / +5.1 / +1.7 (2023-26), SF +0.4 / +2.1 / +4.4 / +1.4. Finds sells, not buys.
- **Guards:** hidden when the starting price is more than 21 days old; a window that contradicts the BUY LOW / SELL HIGH call is not tagged
  (1 each way today in 1QB).
- **Verified:** local preview - Diggs SELL HIGH + SELL WINDOW (-18% / -28%), Nabers BUY WINDOW, Bijan forecast line on the real card, SF values, 30 / 30 windows per format.
- **Depends on:** a current KTC price (see the blocker under P-20261124-1). Same go-live steps as P-20261124-1.

## P-20261124-3 - In-house roll of frozen KTC prices inside the weekly build - APPROVED 2026-11-24 ("Yes, wire it"), BUILT ON THE SAME BRANCH, NOT LIVE

- **What:** `ktc_roll.py` (called by `ktc_lasting_rating.refresh_today()` -> `build_lasting_edge.py`): detects the freeze date from the site's
  data/ktc_history.js (last day values changed), saves that day's list as a tracked list (`wb_<date>000000.json`), and once the copy is 21+ days
  old with 3+ team games played rolls the top 250 forward (games, points vs old rate, games missed, share changes): 50% of the predicted move
  at 3-6 weeks, 75% after. Rolled prices become "today" for the edge and the forecast; the file gets `r` (rolled rank 1QB / SF) + `rc`.
- **Site:** branch `feat/mff-value-lasting-edge` commit c331de9e - app.js `_fairRollOn` / `_fairRollApply` in `_trendGapFor` and `_mffValueBoard`
  (rc.asof <= 10 days, no TE premium, `window.MFF_ROLL_OFF`), `mff_value.fair_table` mirrors it.
- **Evidence (forward in time, KTC top 150, in season, order match with real KTC frozen -> rolled):** 1QB 2 mo .901 -> .943, 3 mo .887 -> .940,
  6 mo .849 -> .923; SF .911 -> .951, .895 -> .945, .858 -> .929. By share of the move (1QB): 26-40 d best at 50% (.961 -> .972), 41-100 d best
  at 75% (.901 -> .941, .887 -> .939). 1-2 team games: no gain. Off season: no gain (.959 vs .949) -> never rolled off season.
  2026 dry run (model never saw 2026): Aug 16 list rolled to Nov 24: .797 -> .929 (1QB), .806 -> .935 (SF); typical miss 12.9% -> 8.1%.
- **Verified:** full build with a pretend freeze (KTC_ROLL_FREEZE=2026-09-13): r for 416 players, site market ranks = Python port for 198 of 200,
  calls 23 / 22 vs 23 / 23, off switch + stale guard work. Real build after: copy 1 day old -> no `r`, `fc.date` 2026-11-23.
- **Timeline if nothing changes:** first rolled build on or after 2026-12-14. Off season the roll stops and the forecast hides 21 days later.
- **Not done (go-live):** merge + push, app.js ?v= bump, hooking `build_lasting_edge.py` into the Tuesday chain, backup_to_branch.

## P-20261124-4 - MFF RATING view on the SIM VOR board (0-99 redraft rating = MFF rankings order) - APPROVED 2026-11-24 ("Yes, build it"), BUILT ON A BRANCH, NOT LIVE

- **What:** new exclusive pill `#vorRatingBtn` on the SIM VOR board (season boards). `_vorTable` entries gain `vr` (rating value), `rt` (0-99),
  `rkR`, `tAr` / `tPr`; `_MFFR_SIG` (spread of a base projection k = 1..7 weeks ahead by position, half-PPR points), `_mffrCall` (normal call),
  `_vorRatingOn()`; order (`_simsBoardEnsure` key `:ra`), tiers (`_simsTiersFor`), tail column + `RATING` header, board label `MFF RATING`.
  ROS VOR / PLAYOFFS / UPSIDE untouched.
- **Where:** site worktree `.claude/worktrees/mff-redraft-rating`, branch `feat/mff-redraft-rating`, commit 60dcd364 on origin/main 2a99f1f4
  (app.js + one CSS selector in index.html). Not pushed / merged.
- **Evidence** (`backtest_redraft_rating.py`, `backtest_redraft_struct.py`, `_tmp/redraft_site_formula.py`, `_tmp/redraft_sigma_scale.py`; 2019-25
  harness rows, truth = realized startable value, forward tests 2022-25, 48 checkpoints): projection over replacement .548 (ESPN .546, season PPG
  .499, ADP .477); 37-input GBM .527; availability model +.000; role-drift model -.08; option +.007 every season. Top-24 / top-50 value identical
  to floored ROS VOR (72.3% / 78.9%); bench zone top-24 stash capture 74-78% (sigma x0.5 .. x3) vs 51.6% no option vs 59.5% for the live UPSIDE
  formula (which is also below floored ROS VOR on full-board rank corr in 3 of 4 seasons - conflicts with the 10-09 option_vor backtest; flagged).
- **Verified:** local preview - PPR / half / std all rate every player, top 24 = ROS VOR's top 24 in each, 56-89 zero-VOR players ordered,
  rank corr .954 with `redraft_rating.py` (top 120, half), pill / header / tiers / label switch, no console errors.
- **Open (Jack):** go live; whether the rating becomes a default order; whether UPSIDE is retired or re-tested; consensus blend (+.012, outside input).
- **LIVE 2026-11-24** (Jack "Go live"): pushed as 60dcd364 + f90cb538 (app.js ?v=2026-11-24-mffrating); deploy succeeded; live app.js has `_mffrCall` / `_vorRatingOn` / `vorRatingBtn`. Phone layout checked first (375 px: pill fits, no sideways scroll; the 0-99 number is not shown in phone rows).

## P-20261208-1 - Caleb Williams healthy (dated healthy override) - applied 2026-12-08
Jack: "just have him as healthy". engine.js dated-healthy support + overrides.js entry; branch sim-proj-w14-refresh-20261208 commit 21232a8d (not pushed).

## P-20261216-1 - Kickers: K1 ONLY in the engine pool (IR / benched K2-K3 still projected) - weekly accuracy review 2026-12-16
- **What:** W15 export (12-16 00:21Z) projects three kickers who will not kick: **Blake Grupe LAR 10.2 = #1 on the W15 K board**
  (torn ACL W6, IR, out for season - news 10-19), **Harrison Butker KC 9.2 (#10)** (Coach's Decision Out; Tucker kicked W13-14),
  **Tyler Loop BAL 7.6** (Groin, IR; Patterson kicks). The real K1s (McManus, Tucker, Patterson) are ALSO projected, so the board
  carries two kickers for LAR / KC / BAL.
- **Cause:** engine.js buildPlayers ~line 316 keeps any sheet kicker who appears ANYWHERE on his team's ESPN K list (`indexOf < 0`),
  and the chart-team exception (`chartAt...pos === 'K'`) also fires for his own team. ESPN lists IR / benched kickers as K2-K3.
  Kickers never get Sleeper IR/Out handling (no `inj` entry for any of the three).
- **Change:** engine.js line 316 -> skip a sheet kicker unless he is index 0 on his chart team's K list (chart team = where ESPN
  charts him, else sheet team). Candidate file (parse-checked, NOT live): `sim_lab\_tmp\wk_acc_1216\engine.js.k1fix_candidate_20261216`
  (2-line diff). Matches Jack's 10-12 rule "kickers = depth-chart K1 only". Effect today: exactly those 3 rows drop; every other K1 matches.
- **Ship steps if approved:** backup engine.js.bak_pre_k1only_20261216, copy candidate over, node export_site_proj.js, spot-check W15
  K board (no Grupe / Butker / Loop), export_sleeper_extension_data.py + manifest bumps, backup_to_branch.py.
- **Confidence:** high (data bug, no backtest needed). **Expires:** 2026-12-18 (W15 TNF) for the W15 board; the fix stays valid after.

## P-20261216-2 - Kicker cold dock x0.92 at kickoff temp <= 32F outdoor (on top of the wind dock) - weekly accuracy review 2026-12-16
- **What:** engine.js weatherMult: for K, multiply by 0.92 when the SIM_WEATHER_2026 kickoff temp is <= 32F (outdoor only; domes
  have no entry). Needs the existing weather factor's `wp.why` / `ntWhy` line + NOTES chip to say "cold" when it fires.
- **Evidence** (`_tmp\wk_acc_1216\k_cold_pbp.py`, `kdst_hist.py`): base = LOYO a+b x implied x shipped wind dock.
  pbp-reconstructed team kicker games 2013-25 (n 6,398; cold n 220): residual in cold games -0.61 pts; mult form k -.082:
  cold-game MAE 3.531 -> 3.464 (-1.9%), 9/13 seasons, forward 2022-25 4/4, within-week rank rho .1607 -> .1640, top-12 overlap
  .466 -> .468, fantasy-playoff-week MAE 3.647 -> 3.633. Second dataset (kicker_weekly.js 2020/22-25, n 2,349, cold n 76):
  board MAE 3.550 -> 3.541 (-0.25%, 5/5), fwd 4/4, rho .143 -> .150, playoff MAE 3.575 -> 3.536. Graded form (-0.5%/degree below
  40F) also passes (9/13, 4/4) - the step at 32F is simpler. Frigid <=20F extra step FAILS (0/4 fwd) - not included.
- **Size:** ~-0.6 pts for a kicker in a freezing outdoor game; W15 forecast: BUF home 30F (both kickers). Rank effect small - kicker
  weekly rank is near-noise in every source (2026 rho: ours .07, consensus .06).
- **Confidence:** medium (consistent, small sample of cold games). **Expires:** none (season-structural; most useful W15-W17).

**SHIPPED 2026-12-16 08:03 ET (Jack in chat: "Ship both").** engine.js (backup engine.js.bak_pre_k1cold_20261216): K1-only kicker filter + WEATHER_DOCK.K.cold .92 / weatherNote(); app.js (backup app.js.bak_pre_k1cold_20261216): NOTES chip + waterfall label say wind / cold. Kill switches: SIM_DEPTH_POOL_ON=false (K filter), SIM_K_COLD=false. Exports 5c59287c (07:56) + 8dc107f8 (08:03) pushed; live on the site 13:03Z. W15 K board: Grupe 10.2 / Butker 9.2 / Loop 7.6 removed; McManus / Tucker / Patterson sole LAR / KC / BAL kickers; BUF game 31F: Bass 9.3 -> 9.0, Santos 9.0 -> 8.8 (the dock hits the model half; the book-line anchor holds the rest). Extensions synced, Sleeper 0.29.73 / ESPN 0.20.83 / Yahoo 0.9.72. Same ship: W15 IR / Irving / Swift overrides in overrides.js (backup overrides.js.bak_pre_k1cold_20261216).

## P-20261216-4 - IR return curve gives a share to IR players with no window opened - NEEDS JACK
- **What:** the news-return parse (build_injury_signals.py "targeting Week N return") gives an IR player .5-.7 of a game in the
  target week even when his 21-day window has NOT opened (Davante Adams 8.2 and Wan'Dale Robinson 3.2 in W15 before today's manual
  fixes). Proposal: an IR/PUP player with no practice on the current report and no "window opened / designated to return" item
  gets 0 for the week; the curve starts the week after the window opens. **Evidence:** 12-16 W15 board (Adams, Wan'Dale,
  BRob Jr. stale override); news_status.log timelines: 2 of 132 player-games inside a stated window were played.
  **Confidence:** medium (needs a backtest of window-opened -> activated lag). **Expires:** none.

**SHIPPED 2026-12-16 (Jack "Yes, do all three").** engine.js news-return branch: reserve (IR/PUP/NFI) + no LP/FP on any report since the window began + not practicing now -> 0 this week (src ir-closed, NOTES chip "IR, window not opened"); later weeks keep the curve. Kill SIM_IR_ZERO=false. Backups engine.js / app.js .bak_pre_irzero_20261216. W15 effect: Josh Palmer (BUF) .8 share -> 0 (Brady 12-15: not designated W15); Love (window opened, LP W13) and Vidal (not IR) unchanged.

## P-20261216-3 - Play probability from practice reports (replaces the flat 50% Out-last-week hold) - NEEDS JACK
- **Ask (Jack 12-16):** "make the assumption if playing or out based on reports online and practice reports".
- **What changes (engine.js applyInSeasonInjuries, behind window.SIM_PLAY_PROB, default OFF until approved):** each listed
  player's P(plays) this week = the calibrated practice-TRAJECTORY model already on the site (_PRAC_TRAJ in app.js,
  build_practice_trajectory.py, FootballDB every-day reports 2019-25): Wed/Thu/Fri sequence (e.g. DNP-LP-FP 97%, DNP-DNP-DNP 11%),
  + rest/vet/elite/concussion shifts, + NEW 'missed his last game' logit shift (-1.2 midweek, -.75 with the final designation).
  Replaces: the out-unconfirmed .50/.20 hold, q-dnp .75, and the Friday Q-FP/LP/DNP class table. KEEPS: final Out = 0,
  Doubtful = .01 (the hard designations beat the model), IR/PUP/21-day windows, news windows, manual overrides (Jack always wins),
  game-day inactives (out-gameday). Reliable news: "ruled out / won't play / retired / benched" = 0 (2% played), "expected to
  play / cleared" = max(P, .95) (95% played; NEWS_PLAY now .90), "game-time decision" = .71.
- **Evidence (backtest_play_prob.py + _tmp/play_prob_hybrid.py, leave-one-season-out 2019-25, 6,076 starter injury-weeks,
  final week excluded; baseline = today's engine rules emulated):**
  | stage | Brier base -> new | called right base -> new | exp-pts MAE base -> new | seasons better |
  |---|---|---|---|---|
  | Thursday (2 report days) | .1619 -> .0962 | 73.0% -> 87.9% | 5.58 -> 4.74 | 7/7 Brier, 7/7 MAE |
  | Friday final (+ designation, Out/Doubtful kept hard) | .0633 -> .0563 | 92.3% -> 92.3% | 4.47 -> 4.36 | 7/7 Brier, 7/7 MAE |
  | **2026 W1-14 out of sample** Thursday (fit on all 2019-25; backtest_play_prob_2026.py, 597 rows) | .2054 -> .1323 | 65.0% -> 82.7% | 5.81 -> 4.74 | W1-7 and W8-14 both better |
  | **2026** Friday final | .0637 -> .0630 | 91.3% -> 91.3% | 4.18 -> 4.08 | MAE better both halves; Brier flat (Q group .189 -> .203 worse, no-designation .034 -> .026 better) |
  The missed-last-game group (the 50% hold): played 46.9%, so .50 is right on AVERAGE but blind - Brier .250 -> .131 once the
  practice trend sorts them (DNP-DNP 24%, DNP-LP 84%). Biggest Friday gain: on a report with NO designation he plays 96%, not 100%.
- **Refresh (needs Jack's OK - no Task Scheduler change made):** run the existing sim_proj_task.ps1 after each report lands
  (Wed/Thu/Fri ~5:30 pm ET, + Sunday 11:45 am inactives); each status change gets a one-line why in inj.note
  (e.g. "DNP-LP-FP, Q -> plays 89%").
- **Caveats:** the baseline is an emulation (Sleeper's live status history before 2026 doesn't exist); 2026 not in the folds yet
  (needs 2026 snaps joined to data/practice_seq_2026.json - next step before wiring). Teammate redistribution scales with the new
  P automatically. **Confidence:** high on direction (7/7 every stage), medium on exact size. **Expires:** none.

**SHIPPED 2026-12-16 ~09:00 ET (Jack: "Put it live").** engine.js: PRAC_TRAJ table + pracPlay(); applied in applyInSeasonInjuries after overrides / news windows / IR-zero / dx-season / news-out and before the Sleeper-designation rules (src prac-model, play x cond, Q_NEXT kept). Sleeper Out/Doubtful only reach the model while Sleeper still projects him and kickoff is 36 h+ away; reserve lists never. News 'expected to play' -> >= .95. Elite shift omitted. Kill SIM_PLAY_PROB=false. build_injury_signals.py: prac[wk][n].rd/.rdn = report-day sequence (kickoff -4/-3/-2, Wed-Sat games -3/-2/-1, days nobody was archived skipped). app.js NOTES chip 'practice report: LP Tue -> 85% to play'; export_site_proj.js exports the why line as inj.nt. Backups *.bak_pre_playprob_20261216. Schedule (existing tasks extended, no new task): MFF Practice Reports + Wed/Thu/Fri 17:20; MFF Sim Proj Export + Wed/Thu/Fri 17:40, Sun 11:50, Sun 15:10 (existing daily 19:15 + Sun 11:30/14:35 kept); both scripts now start with host_lease should-run (commit b41abd23). W15 at ship (Wed morning, only SF/LAC Thursday-game reports out): Evans 7.8 -> 5.4, Tre Harris 5.4 -> 3.6, Deebo 8.5 -> 7.5, Njoku 4.7 -> 3.8, Mac Jones 1.6 -> 1.0.

## P-20261216-5 - Player-history layer for the practice play model ("Evans does this every week then plays") - NEEDS JACK
- **Ask (Jack 12-16):** "mike evans does this every week then plays though" (W15 Evans 7.8 -> 5.4, "DNP Tue -> 54% to play").
- **Evans 2026:** first report day DNP in 10 listed weeks (W3, 4, 6, 7, 9, 10, 11, 12, 13, 14; hip / ribs / Achilles, no rest tag).
  He played 7 of 10. He played every week that ended Questionable or with no designation (7/7, incl. W14 DNP-DNP-DNP + Q, 68% snaps).
  The 3 misses (W7, 9, 10) were weeks designated Out.
- **What changes (engine.js pracPlay, behind SIM_PLAY_HIST, default off until approved):** a player-season intercept. Over his
  PRIOR weeks this season whose first report day was DNP / LP, compare how often he played (hits / n) with what the model said
  (pbar): shift = logit((hits + 16*pbar) / (n + 16)) - logit(pbar), added to the model's logit. The shift grows with more weeks.
  Friday Out / Doubtful stay hard. Why chip: "DNP Tue - his pattern: played 7/10 such weeks (model said 45%)".
- **Evidence (backtest_play_hist.py, 2019-25 leave-one-season-out + 2026 W1-14, vs the model shipped this morning):**
  | variant | Thu Brier | Thu pts MAE | Fri Brier | Fri pts MAE | 2026 Thu Brier / MAE |
  |---|---|---|---|---|---|
  | **K=16, all early-DNP/LP weeks (recommended)** | .0962 -> .0948 (7/7) | 4.739 -> 4.729 (6/7) | .0563 -> .0561 (5/7) | 4.361 -> 4.356 (5/7) | .1323 -> .1306 / 4.743 -> 4.719 |
  | K=8, same | .0962 -> .0946 (6/7) | 4.739 -> 4.726 (5/7) | .0563 -> .0561 (4/7) | 4.361 -> 4.353 (5/7) | .1323 -> .1305 / 4.743 -> 4.710 |
  | only weeks that ENDED Q / no designation (Jack's "played every time") K=16 | .0962 -> .0948 (7/7) | 4.739 -> 4.748 (1/7, worse) | .0563 -> .0561 | 4.361 -> 4.361 (3/7) | - |
  | K=2-4, all weeks | worse or flat | | | | |
  Small but consistent gain. Counting ONLY the weeks that ended with him playing over-trusts the pattern and loses on points.
- **W15 if shipped (Wed AM reports):** Evans P 48% -> 57%, about 5.4 -> 6.4 pts (W15 still updates with the Wed/Thu/Fri reports; a Friday
  Questionable with his history lands higher). Others now on a W15 report barely move: T. Harris 63 -> 62%, Njoku 79 -> 80%,
  Mac Jones 61 -> 59%, Deebo 84 -> 82%.
- **Ship steps:** back up engine.js / app.js / build_injury_signals.py (.bak_pre_playhist_<date>).
  1. build_injury_signals.py: emit prac[wk][n].hist = {n, hits, pbar} from prior weeks' rd + played weeks.
  2. engine.js pracPlay(): add the shift + note, behind the kill switch SIM_PLAY_HIST.
  3. app.js chip text.
  4. node syntax check, then sim_proj_task.ps1 export, diff W15.
  5. export_sleeper_extension_data.py + manifest bumps, backup_to_branch.py, update_simlab.bat, move this item to APPLIED.md.
- **Confidence:** medium (consistent direction, small size). **Expires:** none.

**SHIPPED 2026-12-16 (Jack: "Ship it").** K=16, all early-DNP/LP weeks. build_injury_signals.py prac[cw][n].hist; engine.js history shift inside the prac-model block (kill SIM_PLAY_HIST=false), why text appended to the note (app chip + site inj.nt show it). Backups *.bak_pre_playhist_20261216. W15 at ship (export 09:36): Evans plays 54% -> 63%, 5.4 -> 6.3 pts; Njoku 3.8 -> 3.9; D. Robinson (SF) 5.1 -> 4.7 (less Evans vacancy); others +-0.2; W16-17 unchanged.

## P-20261216-6 - QB opportunity leg ignores availability: injured QBs' ROS PPG inflated (Shough ROS #1 QB at 27.6) - research 2026-12-16
- **What:** engine.js shadow, v2.34 QB OPPORTUNITY LEG (`ncMean = qoW*qbLeg + (1-qoW)*ncMean`, ~line 4481). `ncMean` is already
  scaled by availability `iA` (return-curve chance), the leg is a full-health number and is NOT scaled, so a QB at 17% to play gets
  half a healthy game anyway. Shough W16-18 (iA .17/.28/.41) = 6.5/7.9/9.4; seasonPpg divides by availability (n += injAvail), so
  his ROS PPG = 27.6 = QB1 on the site ROS board and in the helpers' PPG column. Same for Maye 19.9 (W18 only), Penix 13.7.
- **Change:** one line before the blend: `if (qbLeg != null && qbLeg > 0 && iA < 1) qbLeg *= Math.max(0, iA);` (iA >= 1 fill-ins
  untouched). Kill switch to add: `window.SIM_QB_LEG_AVAIL = false`.
- **Size (dry run, live inputs, _tmp/probe_qbleg.js):** only 4 QBs move >= .3 in W15-18: Shough W16 6.55 -> 3.08, W17 8.06 -> 5.22,
  W18 9.35 -> 7.16 (ROS PPG 27.6 -> ~17.8); Maye W18 12.96 -> 11.16 (19.9 -> ~18.6); Lamar W16 9.08 -> 8.20, W17 13.65 -> 13.15;
  Penix W18 8.01 -> 7.17 (13.7 -> ~12.0). No W15 change (no Q-docked QB this week).
- **Evidence:** a consistency bug, not a new layer - the harness that fit the leg graded starters at iA = 1, so the history fit is
  unchanged. No backtest run. **Confidence:** high it is a bug; low weekly impact, real ROS-board impact. **Expires:** 2026-12-23.

## P-20261216-7 - Chart-swap backup QB double count: BAL room 26-27 pts W16-17 (Brissett full starter + Lamar return curve) - research 2026-12-16
- **What:** ESPN's chart now lists Brissett QB1 and Lamar QB3, so Brissett projects as a healthy starter (12.5 / 14.2 / 12.2 W16-18)
  while Lamar carries a return curve (.6 / .8 / .9 -> 9.1 / 13.2 / 13.6). Only one QB plays: the room sums to 21.6 / 27.4 / 25.8 vs
  ~15-16 for one starter. Pre-existing (yesterday's export had the same), not from today's ships. Only room flagged in a W16-18 scan
  (NO is fine: Shough stays chart QB1 and Rattler gets the vacated share).
- **Change (needs a build + check):** in the one-QB-slot room pass, when an absent QB with a return curve was the room's starter
  before the injury, cap the chart starter's own availability at `1 - curve` for those weeks (Brissett W16 ~.4, W17 ~.2, W18 ~.1).
  Quick fix for this week only instead: overrides.js entry for Brissett with the inverse curve.
- **Size:** Brissett W16 12.5 -> ~5, W17 14.2 -> ~3, W18 12.2 -> ~1.5; BAL pass catchers unchanged (team totals already one QB).
- **Evidence:** room-sum check on the live export; no backtest (history rows of chart-swapped returns not built). **Confidence:** high on
  the fact; matters for anyone starting Brissett in the playoffs. **Expires:** 2026-12-22 (re-check after BAL W16 report).

- **SHIPPED 2026-12-16 10:31 (Jack 'Ship both').** engine.js (backup .bak_pre_qbfix_20261216): P-6 leg x iA (kill SIM_QB_LEG_AVAIL); P-7 CHART-SWAP RETURN in the one-QB-slot pass: fill-in listed above a better injured QB with 0 < cap < 1, not docked, no +qb2/+qbx hold -> (1 - cap) x max(own, .85 x starter full), tag +qbxswap (kill SIM_QB_CHART_SWAP); NOTES chip in app.js. Export 15:29Z, commit 4b4feb48. Diff vs 14:36Z: only Brissett 12.5/14.2/12.2 -> 5.1/3.1/1.4, Lamar W16 9.1 -> 8.2 / W17 13.2 -> 12.7, Shough ROS 27.6 -> 17.8, Maye 19.9 -> 17.2, Penix 13.7 -> 12.2, Dalton W18 6.7 -> 4.4 (ATL is also a chart-swap room). W15 unchanged. Extensions 0.29.77 / 0.20.87 / 0.9.76.

## PR-2 + PR-3 (playoff research 12-16): weather fixes - SHIPPED 2026-12-16 11:06 ET (Jack "Ship both", relayed by the coordinator)
- **PR-2 wind x forecast lead:** engine.js weatherMult - wind part scaled by forecast lead (pull -> kickoff): <=5 days full, 6 half, 7+ none
  (windLeadWeight; kill window.SIM_WX_LEAD = false). Kicker cold cut unchanged. refresh_data.py writes `lead` per game into sim_weather.js
  (site feed: per-game `fc` pull stamp, else file `updated`); pull_weather.py stamps `fc` on each forecast. weatherNote says "half cut" /
  "too far out to trust, no cut yet"; Sim Lab NOTES chip for the skipped case. Evidence: _tmp/playoff_research_1216/fcskill.py (wind r .84/.71/.59/.31
  at 1/3/5/7 days; 7-day 15+ docks scored 1.045 of proj, n 108). Data-quality fix; archive 2024-25 only, cannot meet the 7-season bar.
- **PR-3 SoFi indoor:** pull_weather.py FORCE_INDOOR ('SoFi Stadium') - any ESPN pull keeps it indoor; refresh_data.py also skips SoFi rows.
  Commit fdbd576a (pull_weather.py). LAR/LAC W15 now DOME, no sim_weather entry.
- **Movers (vs 15:29Z live):** W15 none from weather. W16 GB@CHI (18 mph, 9 days out) Caleb Williams 18.6->19.6, Love 17.7->18.6, Odunze 10.0->10.7,
  Burden 10.6->11.4, Watson 11.7->12.5, Golden 11.8->12.7, Santos 8.4->8.9; HOU@PHI Stroud 18.3->18.8, Fairbairn 8.9->9.4; LAC@MIA ~+3% (<0.5).
  Same export also carried the 11:03 betting/practice pull: Evans W15 6.3->9.9 (practice DNP->LP fixed at source), Beck, Ewers, Shaheed.
- Backups: engine.js / refresh_data.py / app.js .bak_pre_weather_20261216; scripts/pull_weather.py.bak_pre_weather_20261216. Export commit 2027c383.


## APPROVED by Jack 2026-12-25 ('Approve both')
## P-20261224-1 - INJ_SET values do not give way to a full-practice report (Willis, Lawrence, Antonio Williams, Parker Washington)
- **What:** all four practiced in full (or LP-LP-FP) with no game status, but the export (12-25 00:22Z) still prices the old researched chance:
  Lawrence W16 .70 (14.2), Willis .65 (9.8), Antonio Williams .75 (5.6), Parker Washington .90 (11.4).
- **Cause (read in code + signals file, fix not run):** build_injury_signals.py (~line 662) stores the report days in `rdw / rdnw` and blanks
  `rd / rdn` when the report lists no injury; engine.js INJURY SET VALUES (~line 4225) reads only `rdn`, so `newer` stays false. The copy-back at
  engine.js ~3759 only covers RB/WR/TE who missed their last game.
- **Change:** engine.js SET block: `rr.rdn` -> `rr.rdn || rr.rdnw`. Later weeks still come from the entry, so also drop or raise W17
  (Lawrence .90, Willis .75, Williams .85). Data-only alternative for this week: INJ_SET_2026 W16 -> ~.95-1.0 for the four.
- **Size (simple ratio, not an engine run):** Lawrence 14.2 -> ~19-20, Willis 9.8 -> ~15, A. Williams 5.6 -> ~7.5, Washington 11.4 -> ~12.5.
- **Evidence:** Lawrence FP Wed + Thu (news 12-23 "trending to return"), Willis started W15 and is FP-FP, news_status: expected to play 23/23.
- **Confidence:** high on the cause; sizes approximate. Also a likely answer to the open note from P-20261219-2/-3.
- **Expires:** 2026-12-27 (week 16 kickoffs: WAS Sat night, MIA 1pm Sun, JAX Sun night).

## P-20261224-2 - Lamar Jackson W16 .25 -> 0 (Brissett named starter)
- **What:** sim has Lamar 3.4 in W16 (INJ_SET .25) next to Brissett 13.9 as starter. BAL named Brissett the W16 starter (12-22); Jackson not cleared.
- **Change:** overrides.js INJ_SET_2026 'Lamar Jackson' p 16: 0.25 -> 0 (W17 .4 unchanged). Brissett picks up the room.
- **Size:** Lamar 3.4 -> 0; Brissett up a few points (not computed).
- **Confidence:** high. **Expires:** 2026-12-27 1pm ET.

- **Applied 2026-12-25:** the engine half of P-20261224-1 was already in engine.js (9:36, 'THE FACTS WIN', session '2027 sims and rankings optimization'), which also zeroes Lamar. Applied here: overrides.js INJ_SET_2026 W17 Lawrence/A. Williams/Willis -> .97, Lamar W16 .25 -> 0 (backup .bak_pre_p20261224_20261225). --state test W16 half: Lawrence 19.4, Willis 15.2, A. Williams 7.6, P. Washington 13.0, Lamar 0, Brissett 13.1. Not yet in the live export at time of writing (next run 12:25). W17 not test-run.
