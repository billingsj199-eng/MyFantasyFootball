/* JM_CEILING_WEIGHTS — extracted from index.html for performance */
  var JM_CEILING_WEIGHTS = {
    // ═══ APR 2026 v4 CEILING — UPSIDE-SKEWED ═══
    // Re-balanced after v3 ELITE-CURVE recalibration over-concentrated DC (33-42%)
    // and zeroed legitimate ceiling signals (yprr, routeGrade, dominator). v4 restores
    // them. DC stays meaningful (27-30%) but no longer dominates. Boosts RAS, breakout,
    // and position-specific upside markers (qbRush for QB, rbRec/yaco for RB, contested+pff
    // for WR, yprr+contested for TE). Backtest gap improvements verified end-to-end.
    // QB v7 (Apr 23 2026): correlation-driven rebalance — largest change is qbAccuracy
    // ceiling cut from 0.10 → 0.06. At 10% weight it was the 4th-biggest ceiling
    // input but correlates with NFL outcomes at only r=0.185 (9th-strongest signal).
    // Weight shifted to pff (r=0.234, raised 0.05→0.08) and prod (raised 0.08→0.09).
    // age added (r=0.365, was 0 on ceiling) to reward young studs at the top end.
    // v10.2 (Oct 1 2026): QB rushing weight DOUBLED (others scaled down). From the bust / late-hit study:
    //   first-50 QB busts averaged 3.8 college rushing points a game against 6.9 for the successes (AUC .23),
    //   RAS 7.0 vs 9.05. Chosen in all eight leave-one-year-out folds; vs graded career outcome, top-100
    //   picks .664 -> .703, all QBs .731 -> .738. CEILING track.
    // (previous) QB:  { dc: 0.27, ras: 0.13, qbRush: 0.13, breakout: 0.13, prod: 0.09, qbAccuracy: 0.06, bigTime: 0.07, pff: 0.08, age: 0.02, turnoverRate: 0.02 },  // sum=1.00
    // v10.3 (Oct 17 2026): QB big-time throw % and turnover-worthy play rate set to 0 (see jm_weights.js). CEILING track.
    // (previous) QB: { dc: 0.23894, qbRush: 0.23009, ras: 0.11504, breakout: 0.11504, prod: 0.07965, pff: 0.0708, bigTime: 0.06195, qbAccuracy: 0.0531, age: 0.0177, turnoverRate: 0.0177 }  // sum=1.00
    // v10.6 (Dec 21 2026): QB age x3 (career college points has no ceiling weight), others scaled down. Both add the most beyond
    //   the pick for QBs (in-class partial +.33 and +.31). 2017-24, 73 QBs, vs graded career: all .738 -> .752, inside
    //   draft classes .671 -> .688, picks 1-64 .587 -> .618, peak+longevity outcome .753 -> .766, tier hit rates hold.
    //   MODEST evidence (re-checked Dec 21): held-out gain depends on the pick rule - by accuracy .748, combined .741, in-class
    //   .733, harness loss .730 (old weights .738); 9 of 12 grid/rule combinations gain. 2017-22 .711 -> .724, 2023-24 .823 -> .817.
    //   No support yet from the untouched 2025-26 classes (.407 -> .394, 24 QBs, 1-2 NFL seasons, picks corrected Dec 21) -
    //   re-check after 2027. In 2017-24: 4 classes better, 0 worse; within-class shuffles
    //   matched it 17/1000 overall, 99/1000 in-class (n is small). Larger multiples (x5 / x8: .760) inflate grades
    //   enough to break the Starter tier (44% -> 26% starters) - not used. CEILING track.
    // (previous) QB: { dc: 0.25963, qbRush: 0.25, ras: 0.12499, breakout: 0.12499, prod: 0.08654, pff: 0.07693, qbAccuracy: 0.05769, age: 0.01923 }  // sum=1.00
    QB:  { dc: 0.25001, qbRush: 0.24074, ras: 0.12036, breakout: 0.12036, prod: 0.08333, pff: 0.07408, qbAccuracy: 0.05555, age: 0.05555 },  // sum=1.00
    // RB v6: dropped dominator (dead, ridge -2.0), redistributed to rbRec (+2) and pffRecv (+2, was 0)
    // RB v7 ceiling (Apr 24 2026): pff (rush grade) ADDED at 0.05 — was missing
    //   from ceiling entirely despite r=0.21/0.27 signal. pffRecv doubled 0.02→0.04.
    //   yaco, breakaway, elusive, conf, mktShare trimmed (correlations weaker than
    //   prior ceiling weights suggested). Sum preserved.
    // RB v8 ceiling (May 10 2026): in-page coord-descent. pff (rush grade) raised
    //   0.05 → 0.08 — was the single biggest accepted ceiling move. dc trimmed
    //   slightly (0.30 → 0.29), everything else absorbed small proportional cuts.
    // v10 (Sep 30 2026) - re-derived on corrected birth dates with leave-one-draft-year-out validation
    // (scripts/jm_robust_lab.py, jm_eval_cfgs.js). Draft capital plus an UNWEIGHTED average of the eight inputs
    // that add information beyond the pick, selected on training years only. Age, breakout age and RAS add
    // nothing for RBs once the pick is known. Out-of-year vs the v9 weights: Spearman .620 -> .634,
    // top-100 picks .520 -> .581, per-class .583 -> .638.
    // CEILING track: draft capital 35% (the profile gets more say).
    // (previous) RB:  { dc: 0.291, rbRec: 0.145, ras: 0.097, pff: 0.080, prod: 0.077, breakout: 0.077, yaco: 0.058, breakaway: 0.048, elusive: 0.039, pffRecv: 0.039, mktShare: 0.029, conf: 0.019, dominator: 0, tm: 0 },  // sum=1.00
    // v11 (Dec 21 2026): set together with the smooth curves in calcJM (app.js); see jm_weights.js. CEILING track.
    // (previous) RB: { dc: 0.35, careerPpg: 0.08125, pffRecv: 0.08125, tdRate: 0.08125, rbRec: 0.08125, prod: 0.08125, pff: 0.08125, eff: 0.08125, totalColFpts: 0.08125 }  // sum=1.00
    RB:  { dc: 0.19375, lb: 0.13195, totalColFpts: 0.1293, pffRecv: 0.11915, careerPpg: 0.109, rbRec: 0.109, eff: 0.109, pff: 0.09885 },  // sum=1.00
    // WR v7 (Apr 2026): added adot (5%) + slotFit (3%). Other ceiling weights rescaled by 0.92.
    // v6: dropped dominator (dead in both eras), redistributed to breakout (+2), yprr (+1), pff (+1).
    // WR v8 ceiling: added avoidedTackles (3%). Trimmed yac (0.04→0.02 — avoidedTackles
    // captures the same translation-critical YAC signal more directly),
    // qbCtx (0.045→0.04), routeGrade (0.025→0.02). Sum preserved.
    // WR v9 ceiling (Apr 24 2026): adot killed (NEGATIVE correlation), yprr + routeGrade
    //   big boosts (top non-DC signals). yac zeroed (corr 0.10 — below threshold).
    //   contested, qbCtx, ras trimmed slightly. Sum preserved.
    // v10 (Sep 30 2026) - re-derived on corrected birth dates with leave-one-draft-year-out validation
    // Draft capital plus an UNWEIGHTED average of the eight inputs that add information beyond the pick
    // (teammate quality, production, aDOT, film grade, conference, breakout, contested catch, career PPG).
    // Out-of-year vs the v9 weights: Spearman .553 -> .576, top-100 picks .456 -> .502, top-5-per-class hit rate .50 -> .53.
    // CEILING track: draft capital 30% (the profile gets more say).
    // (previous) WR:  { dc: 0.26, breakout: 0.16, prod: 0.12, yprr: 0.12, pff: 0.09, routeGrade: 0.08, ras: 0.04, contested: 0.04, qbCtx: 0.03, slotFit: 0.03, avoidedTackles: 0.03, dominator: 0, yac: 0, adot: 0, tm: 0 },  // sum=1.00
    // v10.1 (Oct 1 2026): production and career PPG count DOUBLE (2 of 10 units each). Accuracy is a wash vs equal
    // weights (all .597 -> .590, top-100 picks .513 -> .530) but no first-round WR in the backtest graded 90+ with
    // production as thin as Carnell Tate's; known first-round hits +0.2, busts -0.2. CEILING track.
    // (equal-weight v10) WR:  { dc: 0.3, tm: 0.0875, prod: 0.0875, adot: 0.0875, pff: 0.0875, conf: 0.0875, breakout: 0.0875, contested: 0.0875, careerPpg: 0.0875 },  // sum=1.00
    // v11 (Dec 21 2026): see the note at the first changed position.
    // (previous) WR: { dc: 0.3, prod: 0.14, careerPpg: 0.14, tm: 0.07, adot: 0.07, pff: 0.07, conf: 0.07, breakout: 0.07, contested: 0.07 }  // sum=1.00
    WR:  { careerPpg: 0.16579, pff: 0.14197, dc: 0.136, tm: 0.13015, prod: 0.11852, breakout: 0.11834, contested: 0.11834, age: 0.07089 },  // sum=1.00
    // TE v6: added pff (+6, was 0 — recent +0.33 raw), trimmed ras (era effect), trimmed qbCtx and size
    // TE v8.1 ceiling: DC cut 0.28 → 0.23 (5pts freed, same reasoning as floor).
    // Redistribution: avoidedTackles +0.02, breakout +0.01, prod +0.01, pbGrade +0.01.
    // TE v9 ceiling (Apr 24 2026): yprr boosted 0.10→0.14 (corr 0.28/0.39),
    //   routeGrade ADDED at 0.07 (corr 0.27/0.37). Contested, conf, qbCtx, eff,
    //   avoidedTackles, teRec, dominator, pbGrade all trimmed. Sum preserved.
    // v10 (Sep 30 2026) - re-derived on corrected birth dates with leave-one-draft-year-out validation
    // v9 weights scaled to 84% plus athl (raw forty / vertical / broad composite) at 16%: the one TE input
    // selected in all eight leave-one-year-out folds (partial +.3 beyond the pick; RAS alone +.12).
    // Spearman .536 -> .574, per-class .562 -> .611; top-100 picks unchanged (.672 -> .674).
    // (previous) TE:  { dc: 0.23, breakout: 0.14, yprr: 0.14, prod: 0.09, routeGrade: 0.07, pff: 0.06, contested: 0.06, avoidedTackles: 0.05, ras: 0.05, teRec: 0.04, pbGrade: 0.03, dominator: 0.02, conf: 0.01, qbCtx: 0.01, eff: 0, size: 0 }  // sum=1.00
    // v10.7 (Dec 21 2026): draft slot .185 -> .307 and age at the draft .033 -> .154, athletic testing .160 -> .061, everything else scaled
    //   down together. Ships with the tight end hand rules switched off (see v10.7 in calcJM). Tested on 203 drafted tight ends, 2010-2025,
    //   each class graded with that class left out; the 82 from 2010-16 had never been used to tune anything. Agreement with the career grade
    //   (all together / inside a class): 2010-16 .550/.458 -> .598/.546, 2017-25 .551/.545 -> .597/.622; draft slot alone .639/.628 and
    //   .577/.544. The same setting won all 16 folds out of 181. Shuffling ages inside a class matched the gain 1 time in 120. A free search
    //   over every weight did NOT hold up on held-out classes, so nothing else was touched. CEILING track.
    // (previous) TE:  { dc: 0.1932, breakout: 0.1176, yprr: 0.1176, prod: 0.0756, routeGrade: 0.0588, pff: 0.0504, contested: 0.0504, avoidedTackles: 0.042, ras: 0.042, teRec: 0.0336, pbGrade: 0.0252, dominator: 0.0168, conf: 0.0084, qbCtx: 0.0084, athl: 0.16 }  // sum=1.00
    // v11 (Dec 22 2026): see the note at the first changed position. Contested catches count 8%, now a career rate
    //   (scripts/build_pff_inputs.py); the rest shrank to make room.
    // (previous) TE: { dc: 0.30147, age: 0.15074, breakout: 0.08863, yprr: 0.08863, athl: 0.0603, prod: 0.05698, routeGrade: 0.04432, pff: 0.03799, contested: 0.03799, avoidedTackles: 0.03166, ras: 0.03166, teRec: 0.02532, pbGrade: 0.01899, dominator: 0.01266, conf: 0.00633, qbCtx: 0.00633 }  // sum=1.00
    TE:  { dc: 0.23222, age: 0.17999, breakout: 0.11114, yprr: 0.10816, athl: 0.08007, contested: 0.08, prod: 0.07052, ras: 0.0538, pff: 0.04721, teRec: 0.03689 }  // sum=1.00
  };
