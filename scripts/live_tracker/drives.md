# Fourth-quarter drives and win probability history

The live model estimates remaining offensive snaps, possessions with a play left and the chance of overtime. It uses field position relative to the offense, down, distance, timeouts, the scoreboard and the clock. A quarterback's last 16 eligible games provide his two-minute no-huddle rate and targets by receiver. The current pass count, targets, carries and snaps update that prior. In regulation the training outcomes already include any overtime points.

The feed only marks an exit on explicit Out or IR designations. A fresh designation removes remaining production and leaves earned points intact. A questionable tag or a quiet series alone cannot trigger it. A delayed or absent status can still miss a departure. Historical injury changes were unavailable, so injury behavior is covered by feed and browser tests separately.

The chart in Matchups and My Scores records observations in the current browser. Home contributes points when the matchup is loaded. Storage is scoped by account, season, week, league and team pair. Entries expire after 15 days on subsequent writes. The graph starts at the first observation and holds the last observed value between visits. Use the mouse, touch or arrow keys to inspect changes. It cannot fill in unobserved games or synchronize between devices.

## Simulated matchups

This replay compares the [previous close-game model](comebacks.md) to the updated JavaScript on identical situations. For speed it starts drawing simulated lineups in 2025, so the random pairings differ from the earlier report. Lower Brier scores mean smaller squared probability errors. Ties get half credit. Rows are repeated observations of the same football games.

| Down 1–3 in the last four minutes | Cases | Previous Brier | Updated Brier |
| --- | ---: | ---: | ---: |
| 2025 PPR, at least two per side | 4,069 | 0.120127 | 0.119148 |
| 2026 PPR, at least two per side | 3,147 | 0.127199 | 0.126022 |
| 2026 half-PPR, at least two per side | 3,147 | 0.119418 | 0.118383 |
| 2026 standard, at least two per side | 3,055 | 0.109456 | 0.107992 |
| 2026 PPR, one starter against a finished opponent | 44,745 | 0.089721 | 0.089182 |
| 2026 half-PPR, one starter | 44,745 | 0.081326 | 0.080998 |
| 2026 standard, one starter | 44,523 | 0.070618 | 0.070422 |

In 28,376 fourth-quarter PPR player observations in 2026, the mean absolute miss in projected points went from 1.577 to 1.575 and RMSE from 2.671 to 2.659. In 37,310 observations in 2025, MAE fell from 1.547 to 1.535. Across all 2025 single-player margins, the Brier score was essentially unchanged (0.098052 to 0.098056).

Accuracy and calibration can diverge. For example, the 2026 PPR team forecasts above averaged 17.20%, down from 17.24%, against an observed 18.68%. For high-volume receivers needing two PPR points with the ball and their NFL team down 1–8 with 1–5 minutes left, the 2026 average rose from 34.12% to 34.82%. The observed rate was 44.12% in just 51 cases. The same comparison in 2025 was 35.71% to 36.71% against 42.65% in 68 cases. This remains an uncertain estimate.

The drive and player models fit 2019–2024 plays. The training snapshots use predictions from other seasons for the drive features. Quarterback priors only include games before each replay. The old baseline includes 2025 data. We inspected 2025–2026 replays when selecting the receiver floor, so these are retrospective results. The 2026 play file runs through the first game in Week 15. Pregame strength uses three to six preceding appearances. No final snap shares enter the forecasts.

## Reproduction

Start with the [nflverse inputs](situations.md#reproduction), adding 2018 play-by-play for quarterback history. Use Python with pandas, NumPy, pyarrow, SciPy and scikit-learn, plus Node.js. Replace CACHE, WORK and PRIVATE with directories outside the published site. The first command builds intermediate files and writes the model in data/live_situations.js. For new inputs use an empty WORK directory. For half-PPR and standard replace the format value 1 in both grading and replay commands with 0.5 or 0.

```text
python scripts/live_tracker/fit_drives.py --work WORK --cache CACHE --extract
node scripts/live_tracker/replay_matchups.cjs WORK/drives 1 --drives
python scripts/live_tracker/fit_comebacks.py --work WORK/drives --format 1 --drives
node scripts/live_tracker/replay_matchups.cjs WORK/drives 1 --drives --single
python scripts/live_tracker/fit_comebacks.py --work WORK/drives --format 1 --drives --single
```

## Private league replay

Use only authorized Sleeper leagues. The exporter takes a lower-case alias and season-specific league number. Use separate alias arguments for multiple leagues. Local files contain team pairings and player IDs and should remain private.

```text
node scripts/live_tracker/replay_sleeper.cjs PRIVATE alias=LEAGUE_NUMBER
python scripts/live_tracker/replay_leagues.py --private PRIVATE --cache CACHE --work WORK
```

The replay uses submitted starters and official final results. It aligns games by play timestamps, uses preceding snapshots up to 150 seconds old and requires a 90-second buffer after the last recorded NFL play to use a starter's official finished points. Every still-active player must have an offensive snapshot. A kicker, defender, later kickoff or unknown player can exclude a situation. Scoring supports the tested PPR settings, including varying passing TD values, interception penalties and common bonuses. Unusual bonuses, official corrections and provider lag can differ. The results target eligible late-game decisions, with no claim that every real matchup can be reconstructed.
