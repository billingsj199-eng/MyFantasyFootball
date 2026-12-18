# Late-game fantasy comeback odds

In the 2026 PPR replay, teams down 1–3 points with at least two players left on each side and at most four minutes left came back **18.33%** of the time, with half credit for ties. The previous model averaged **16.70%** and the updated model averaged **17.55%**. The average shortfall fell from 1.63 to 0.78 percentage points. The Brier score fell 1.9%.

## Matchups with players left on both sides

The comparison uses the [previous matchup model](matchups.md) and the same player projections, fantasy margins and remaining NFL plays for both forecasts. The rates below describe the trailing fantasy team. Lower Brier scores indicate smaller individual probability errors. The replay grades rounded percentages with the site's 1% and 99% limits for live games.

| Last four minutes, down 1–3 | Cases | Previous | Updated | Observed | Brier before | Brier after |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 2025 PPR | 4,061 | 17.12% | 17.69% | 18.23% | 0.125647 | 0.124408 |
| 2026 PPR | 3,053 | 16.70% | 17.55% | 18.33% | 0.130920 | 0.128464 |
| 2026 half-PPR | 3,053 | 15.76% | 16.43% | 17.00% | 0.123064 | 0.120656 |
| 2026 standard | 2,957 | 14.97% | 15.20% | 15.51% | 0.114390 | 0.112803 |

PPR error decreased in 13 of 18 weeks in 2025 and 14 of 15 weeks in 2026. Week 15 includes just one game. A second draw of teams and margins from the same plays also reduced error in 2026, from 0.131730 to 0.129594 in 3,179 close scenarios. These are repeated observations of the same games. They do not estimate how often real fantasy leagues see these situations.

| Other 2026 PPR checks | Cases | Brier before | Brier after |
| --- | ---: | ---: | ---: |
| Fourth quarter | 15,664 | 0.125364 | 0.124131 |
| Fourth quarter tied | 1,019 | 0.181050 | 0.177694 |
| Fourth quarter margin of at least 10 | 4,354 | 0.034231 | 0.034231 |
| Last four minutes | 8,159 | 0.096084 | 0.094177 |
| Last four minutes down exactly 2 | 1,022 | 0.135117 | 0.132433 |
| Two on each side, last four minutes down 2 | 340 | 0.123290 | 0.120556 |
| Last minute down by up to 3 | 828 | 0.086041 | 0.083636 |

The new calculation considers the exact fantasy deficit, each starter's chance of covering it, the opposing lineup's chance of staying quiet and whether a shared touchdown helps or offsets a fantasy team. It accounts for possession, clock, defensive timeouts, down, opportunities and whether an offense is chasing points or protecting a lead. It evaluates both directions of the matchup to keep the chances complementary.

The initial adjustment increased error on large deficits. The final version narrows the range of possible adjustments as the margin grows and retains the previous odds from 10 points onward. Browser tests check that increasing the deficit never helps the trailing team across 241 margins at five clock readings.

## One starter left against a finished opponent

The last-player calculation also uses the time available to run out the clock and the deficit after the reception bonus in that league. The comparison here uses the [previous last-player forecast](situations.md).

| 2026 PPR, last four minutes | Cases | Previous | Updated | Observed | Brier before | Brier after |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Down 1, 2 or 3 | 44,745 | 11.73% | 12.10% | 12.18% | 0.090250 | 0.089721 |
| Down exactly 2 | 14,915 | 10.90% | 11.36% | 11.32% | 0.086633 | 0.086183 |
| WR down 2 | 5,641 | 10.12% | 10.53% | 11.95% | 0.092743 | 0.092131 |

With one starter and 1–3 points needed in the last four minutes, 2026 Brier scores also fell in half-PPR (0.081945 to 0.081326) and standard (0.071152 to 0.070618). Tied fourth-quarter scenarios with a lone starter showed a small increase in error in both formats, about 0.00009.

One difficult case is a receiver averaging at least 14 PPR points, down two fantasy points with his NFL team in possession and trailing by 1–8. We took the first observation per receiver and game with more than one and at most five minutes left. In 2026 there were 22 wins and one tie in 51 cases. The average forecast rose from 31.59% to 34.12%, still below the 44.12% observed. The Brier score improved from 0.265018 to 0.251333 here, but worsened from 0.230753 to 0.234000 in 68 comparable 2025 cases. These small samples leave substantial uncertainty for individual receivers.

## Data and limits

The adjustments fit 2019–2024 regular-season nflverse data, including 136,762 sampled matchups. The 2025 and 2026 outcomes were excluded from these fits. Existing baseline tables use data through 2025. We reviewed the later results when choosing the large-margin cutoff, so the final comparison is retrospective. The replay covers 272 games in 2025 and 209 games in 2026 through San Francisco at the Chargers.

The [sampling procedure](matchups.md#backtest-design-and-limits) uses disjoint groups of QB, RB, WR and TE starters from the same game or similar clock readings in the same week. Pregame strength is approximated from three to six prior appearances. The replay selects players averaging at least six PPR points. In 2026, participation data was unavailable, so a player enters the sample after his first recorded opportunity. Final snap counts never enter the features.

The matchup adjustment requires fourth-quarter usage and projections of at least three points for every remaining starter, with at least one on each side. Scoring format affects eligibility. Upcoming games, kickers, defenses and incomplete usage keep the existing fallback calculations. Player point projections and final scores are unchanged. Custom bonuses and feed delays are outside the replay.

## Reproduce

Use Node.js and Python with NumPy, SciPy, pandas, pyarrow and scikit-learn. From the site root, use the [nflverse files](situations.md#reproduction) and an empty work directory outside the site. Replace CACHE and WORK with those directories. The following commands grade the shipped models.

```text
python scripts/live_tracker/fit_matchups.py --cache CACHE --work WORK --prepare
node scripts/live_tracker/replay_matchups.cjs WORK 1 --close
python scripts/live_tracker/fit_comebacks.py --work WORK --format 1
node scripts/live_tracker/replay_matchups.cjs WORK 1 --single
python scripts/live_tracker/fit_comebacks.py --work WORK --format 1 --single
node scripts/live_tracker/replay_matchups.cjs WORK 1 --resample
python scripts/live_tracker/fit_comebacks.py --work WORK --format 1 --resample
```

For half-PPR and standard scoring, replace the format value 1 in both the replay and grading commands with 0.5 or 0. To refit both adjustments after preparing the PPR replay, run the following command. Then rerun the replay and grading commands against the new JavaScript.

```text
python scripts/live_tracker/fit_comebacks.py --cache CACHE --work WORK --fit --fit-single
```
