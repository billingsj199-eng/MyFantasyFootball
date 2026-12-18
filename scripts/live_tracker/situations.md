# Live projections and fourth-quarter odds

See the [close-game backtest](comebacks.md) for the updated fourth-quarter odds. The live points forecast described here is unchanged.

The site updates the pregame estimate using the clock, score margin, position and points earned. A second model uses targets, carries, pass attempts, snap share and the situation on the field. Both sides of the matchup use the same models. Points already earned are counted once. A final result always takes precedence.

With one offensive player still playing in the fourth quarter and a finished opponent, the site estimates the chance of beating the actual deficit. The model accounts for possession, down, distance, timeouts, game clock and score when available. Ties count half for the two-way probability display. A completed tie is labeled Tie. See the [multi-player replay](matchups.md) for how win odds work when multiple starters remain.

## Replay results

| Replay | PPR snapshots | Average absolute miss before | Average absolute miss after | Down 2, Q4 Brier before | Down 2, Q4 Brier after |
| --- | ---: | ---: | ---: | ---: | ---: |
| 2025 with play participation | 81,584 | 2.420 | 2.372 | 0.1481 | 0.1196 |
| 2026 through SF at LAC, no snap feed | 57,415 | 2.387 | 2.352 | 0.1517 | 0.1281 |

Lower is better in both metrics. The probability check compares the predicted chance with a win, loss or half-credit tie. It assumes a nine-starter lineup for the previous team-variance formula. Each observation is a replay of a hypothetical last player against a finished opponent. The same player can appear at multiple clock readings. These are comparisons with the prior MyFantasyFootball model.

### A receiver down two fantasy points

We took the first qualifying play per receiver, game and situation with 1–5 minutes left. Each receiver averaged at least 14 PPR points across his previous six recorded appearances, with a minimum of three. The offense had the ball. A two-point gain ties and a larger gain wins.

| NFL situation | 2025 wins / cases | 2026 wins / cases | 2026 ties |
| --- | ---: | ---: | ---: |
| Behind by 1–8 | 28 / 68 | 22 / 51 | 1 |
| Ahead | 15 / 127 | 7 / 97 | 1 |

These samples are small. The new model averaged 31.6% in the 2026 trailing group and 8.8% in the leading group. It still underestimated the observed comeback rate in the trailing group. An individual player's forecast varies with his usage, the score and the exact down and clock.

## Method and limits

The two new models train on 2019–2024 regular-season nflverse plays. The existing baseline coefficients were fitted through 2025, so 2026 is the separate forward check for the combined model. Pregame strength is approximated by a rolling six-appearance average. This replay uses standard play-based offensive scoring and excludes uncommon scoring events such as return bonuses. It cannot reproduce every custom league or live feed delay.

We sampled clock readings before plays. The 2025 replay included players after observed offensive participation. For 2026, play participation was unavailable, so we used players after their first recorded target, rush or pass attempt. No final snap share enters the replay. Without reliable snap counts, the site retains the prior points forecast for players projected below 10. The new models require a projection of at least 3, observed usage, and 55 minutes or less in regulation. Kicker, defense, and overtime estimates use the previous model.

## Reproduction

From the site root, use Python with pandas, NumPy, pyarrow and scikit-learn. Set the cache to the folder with nflverse play_by_play_YEAR.csv.gz, pbp_participation_YEAR.parquet, roster_weekly_YEAR.parquet and players.csv. Use an empty work folder outside the deployed site when source data changes.

```text
python scripts/live_tracker/fit_situations.py --cache PATH_TO_NFLVERSE --work PATH_TO_INTERMEDIATE_FILES
python scripts/live_tracker/fit_situations.py --cache PATH_TO_NFLVERSE --work PATH_TO_INTERMEDIATE_FILES --check 2026
```

The first command grades 2025 and writes data/live_situations.js. The second grades 2026 without replacing that file. When changing the generated model, update its version in app.js and run the Home and My Teams browser tests.
