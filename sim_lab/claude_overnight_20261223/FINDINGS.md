# What the tests say

December 23, 2026. Half-PPR, 12 teams, fantasy weeks 1-17. Every model below was trained only on seasons before the one it was graded on. 2026 was kept out of the tuning and used as a last check.

## The short version

1. **The new season sims are honest.** Across 2018-26, when they gave a player a 35% chance at a top finish, it happened 35% of the time. The 80% range held 81% of the time.
2. **They beat draft price in spots, not everywhere.** When our numbers strongly preferred one of two same-position players going within 12 picks of each other, that player scored more 65% of the time (227 pairs, 2018-25). The earlier pick wins such a pair 54% of the time. In 2026 it was 81% of 31 pairs.
3. **Strong calls are rare, and only strong calls count.** About 7 players a year come out at least 12 points above their price. They beat it by 25 points on average and 68% of the time (57 calls, 2018-25). About 7 a year come out at least 12 below. They missed by 26 and beat their price 34% of the time. Gaps smaller than 12 points meant nothing. In 2026 the 4 targets finished 3 points over their price and the 11 fades 20 under.
4. **A full draft gains far less.** Drafting from our board beat drafting from ADP by about 21 points a season (6 of 8 seasons). In 2026 it lost by 65. Reaching up to 10 picks for a target worked best. Reaching twice as far cost 59 points a season.
5. **The weekly model is a clear step up.** Averaged 50/50 with the current sim it cut the average miss from 5.25 to 5.20 points on 1,937 player-games in 2026, better in 10 of 13 weeks. The 25% lean toward Sleeper that is live now saved almost nothing (7 of 13 weeks).

## Season model

| Forecast, December information only (veterans 2015-25) | Rank match with results | Information beyond ADP |
| --- | ---: | ---: |
| Existing in-house model | .436 | .119 |
| New five-part model | .454 | .129 |
| **Average of the two (used on the board)** | **.466** | **.146** |

* The new model averages five methods: boosted trees on all positions together, trees per position, points per game times share of games, a linear model per position, and similar past players.
* Predicting season points directly beat predicting points per game, value above replacement, rank or a capped total. Learning from 2004 instead of 2010 did not help.
* Projecting volume first (team plays, share, efficiency, games) was no better: miss of 53 points against 50. It is used only to show projected targets and carries.
* Waiting for Week 18 is worth it. Stopping at Week 15 costs about a tenth of the edge.

## Different players, different trust

How far a projection should move you off the draft price:

| Player | Pull toward our projection |
| --- | ---: |
| Years 4 to 8 | 46% |
| Year 3 | 39% |
| Year 2 | 31% |
| Over 30, or past year 8 | 5% |
| Rookies | none |
| First 24 picks | none |

* **Rookies.** The prospect score and draft slot together rank rookies better (.64) than either alone (.62 and .61). College film grades added nothing on top. None of it beat rookie ADP once tested forward.
* **Quarterbacks.** We have almost no edge between quarterbacks at similar prices.

## Who jumps and who falls

* **First star season.** Chance that a non-star becomes one the next year: quarterbacks 18% entering year 2, then 3 to 5%. Running backs 15%, 8%, then about 5%. Receivers 12% entering year 2, 5 to 6% in years 3 to 5, about 1% after. Tight ends 6 to 8% through year 5, then about 2%.
* **What comes before a jump.** Running backs: years left on the contract. Receivers: career yards per team pass attempt. Quarterbacks: rushing attempts (13% for the top quarter against 1% for the bottom).
* **Falling off** means losing 30% of points per game or barely playing. Running backs: 26% at 23, 46% at 28, 55 to 59% from 30 to 32. Receivers: 24% at 23, 33% at 26, 41% at 29. Tight ends: about 30% until 28, 51% at 31.
* **What comes before a fall.** Missed games, few contract years left and a small share of the team's targets.

## Talent against fantasy production

* Volume explains 86% of the differences between running backs in points per game, 73% for receivers. A good or bad offense adds 1 to 2 points on top of volume and film.
* Film grades do help predict next year for receivers, tight ends and, less so, running backs, but the market already prices them. They added nothing to the draft test.
* Watch receivers with poor film and big fantasy totals: they lost 2.4 points per game the next year and beat their price 3 times in 13.

## League winners and busts

* About 175 facts per position were tested on 2011-17, then checked on 2018-25. **For league winners nothing repeated more often than luck** at running back, receiver or tight end.
* Busts can be seen coming at receiver: a small share of team targets (28% bust against 14%) and missed games (29% against 16%).
* Early running backs carry it both ways. In round 1, 31% became league winners. After pick 24, 22 to 31% busted.

## Building a roster

Nine seasons, always drafting straight from ADP, against simply taking the best player left:

| Plan | Points a season | Seasons better |
| --- | ---: | ---: |
| Quarterback in rounds 3 to 5 | -24 | 1 of 9 |
| Tight end in rounds 4 to 6 | -12 | 2 of 9 |
| Quarterback in round 12 or later | -20 | 3 of 9 |
| Hero RB | +9 | 4 of 9 |
| Zero RB | -24 | 4 of 9 |

Only the first two are firm. The rest is noise.

## Weekly model

* Trained on 87,568 player-games since 2013. In 2021-25 it out-ranked expert consensus (.394 against .371). On close start or sit calls it was right 55.5% of the time against 53.7%, and 61.5% when it saw a gap of 2 points or more.
* Part of that edge is timing. The consensus was saved on Fridays, and the model knows who is active on Sunday. Without that, the two are even.
* Once the projection is known, a player's own boom-or-bust history says nothing more about his range. Ranges copied from real past games at the same projection beat the current ones by 2.7%.

## Problems found along the way

1. **ESPN's past ADP in `research_history.js` (2018, 2020-24) is not preseason ADP.** It moves with that season's results: Brock Bowers shows 66 for 2024 against a real 108, Jayden Daniels 30 against 117. The admin Research page loads it as preseason data. The FFC numbers in the same file are fine, and everything here uses those.
2. **The current 2027 list treats quarterbacks on injured reserve as benched.** Lamar Jackson is at 72 points and Jalen Hurts at 101. Both are on injured reserve, not replaced. The new board uses only the new model for them and Jaxson Dart.

## Limits

* 2027 prices are estimates from December dynasty ranks and 2026 results. On 2020-26 drafts this method typically missed by 10 to 17 picks. Put real ADP in when drafts start.
* Free agency, trades and the draft are not in the board. Rookies use draft position as it is projected today.
* 2026 is one season. The 20 best targets it would have named finished 14 points under their price, even though the strong same-position calls did well.
* I looked at many ideas. The ones kept were chosen on 2014-25, so expect real results to be a little worse than the test.
