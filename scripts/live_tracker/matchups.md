# Win odds with multiple starters left

This report covers the original matchup model. The [close-game backtest](comebacks.md) measures the next adjustment against this baseline.

For the 2026 games through San Francisco at Los Angeles, the new odds reduced PPR probability error by **3.4% overall** and **10.6% in the last four minutes**. The tests used simulated fantasy matchups built from actual plays. The comparison is with MyFantasyFootball's previous formula.

## Results

Lower Brier scores mean the forecast probabilities were closer to the outcomes. For example, an 80% forecast receives an error of 0.04 for a win or 0.64 for a loss. A tied fantasy result counts as a half-win. The previous formula used each side's projected finish and remaining playing time relative to nine starter slots. Both versions use the same player forecasts, margins and subsequent plays.

| 2026 PPR scenarios | Cases | Previous Brier | New Brier |
| --- | ---: | ---: | ---: |
| All, at least two left per side | 25,448 | 0.15538 | 0.15016 |
| Fourth quarter | 15,664 | 0.13316 | 0.12536 |
| Last four minutes | 8,159 | 0.10746 | 0.09608 |
| Two vs. two | 8,544 | 0.15118 | 0.14547 |
| Two vs. three or three vs. two | 8,500 | 0.14736 | 0.14172 |
| Four vs. four | 4,221 | 0.17254 | 0.16886 |
| Same NFL game | 12,696 | 0.15432 | 0.14853 |
| Two NFL games | 12,752 | 0.15644 | 0.15178 |
| QB and his WR or TE on the same fantasy team | 7,478 | 0.16214 | 0.15733 |
| QB and his WR or TE on opposite fantasy teams | 9,363 | 0.15730 | 0.15144 |

Categories overlap. A separate two-on-two check paired clocks five to fifteen minutes apart. Its 4,055 cases improved from 0.15892 to 0.15483. Another 4,293 one-on-two cases improved from 0.12084 to 0.11130. Both checks are excluded from the main sample.

| Scoring | 2025 previous | 2025 new | 2026 previous | 2026 new |
| --- | ---: | ---: | ---: | ---: |
| PPR | 0.15364 | 0.14752 | 0.15538 | 0.15016 |
| Half PPR | 0.14928 | 0.14175 | 0.15204 | 0.14579 |
| Standard | 0.14507 | 0.13553 | 0.14780 | 0.14016 |

The 2025 sample has 33,510 matchups from 272 games. The 2026 sample has 25,448 from 209 games. The same fantasy lineups were replayed in each scoring format. The base projection and correlation tables include 2025 data, which makes 2026 the independent season check.

## What changes during a matchup

Each starter's actual points count once. The site estimates the spread of future points by position, game clock and remaining projection. It accounts for correlated plays involving teammates and NFL opponents. For instance, a passing touchdown can help two starters on one fantasy team or give both fantasy opponents points on the same play.

When both sides have starters left and each remaining player has fourth-quarter usage data, the site also considers each player's chance of gaining half a point and two points. The model uses these chances to estimate how likely a small lead is to hold. Clock, possession, score, down, distance, timeouts, snap share, targets and carries enter through the player forecasts. The calculation is symmetric if the fantasy teams are reversed. The [last-player model](situations.md) still handles a lone active player against a finished opponent.

For other combinations, including players yet to start, kickers and defenses, the site uses the spread and shared-play estimates without the fourth-quarter adjustment. If a variance table or clock is missing, the old formula remains available. Incomplete scores leave odds pending.

## Backtest design and limits

The replay draws disjoint QB, RB, WR and TE groups from nflverse pre-snap observations. A player needs at least three past appearances and a rolling six-appearance PPR average of at least six. The rolling average approximates the pregame projection. In 2026 we could only identify players after a recorded opportunity because live participation charts were unavailable. Final snap counts never enter the forecast.

The main sample pairs observations within the same game or within a similar clock interval of two games in the same week. The games need not have occurred simultaneously. The simulated starting margin ranges from a 15-point deficit to a 15-point lead, emphasizing close games. Remaining points come from plays after each observation. The fit uses 136,762 fourth-quarter scenarios from 2019–2024. We use the same PPR coefficients in all three formats.

These are repeated views of games and players. They do not measure the frequency of particular situations in user leagues. The replay does not grade kicker, defense, overtime-only, or bespoke scoring scenarios separately.

## Reproduce

Use Python with NumPy, pandas, pyarrow and scikit-learn, plus Node.js. Use the [player replay inputs](situations.md#reproduction) and add players.csv and play_by_play_2026.csv.gz. The output directory should be outside the published site. Start with an empty directory when the underlying play files change.

```text
python scripts/live_tracker/fit_matchups.py --cache PATH_TO_NFLVERSE --work PATH_TO_INTERMEDIATE_FILES --format 1
python scripts/live_tracker/fit_matchups.py --cache PATH_TO_NFLVERSE --work PATH_TO_INTERMEDIATE_FILES --format 0.5
python scripts/live_tracker/fit_matchups.py --cache PATH_TO_NFLVERSE --work PATH_TO_INTERMEDIATE_FILES --format 0
```

The PPR run refits the coefficients and checks the JavaScript probabilities against the fit. The half-PPR and standard runs reuse the shipped coefficients. The middle results column isolates the effect of using player variances and same-game relationships before the late-game adjustment.
