# 2026 NFL playoff sim (20,000 runs, 2026-12-05 14:11)

Standings through Thu 12-03 (KC 17, LAR 10): 180 games played, 92 simulated. Results, schedule and spreads: nflverse nfldata games.csv; W-L-T verified team-by-team against the ESPN standings API (32/32 match); our tiebreakers reproduce ESPN's current 1-7 seeding in both conferences (results/tiebreak_check_today.txt).

Ratings: 50/50 Elo (538-style, MOV) + ridge fit of every 2026 closing/posted spread, points vs average; game sd 12.95, home field 1.46 pts (fitted from 2026 spreads), hot in-sim updates k 0.08. Backtest (week-12 standings, 2013-25): playoff Brier .0967 blend vs .0969 Elo vs .0973 spreads (a wash). NFL division/wild-card tiebreakers incl. 3-team rules; net points stand in for the points-ranking steps. Week-18 rest of starters, injuries/QB changes and the actual Super Bowl site are not modelled.

All numbers are percentages.

## AFC

| Team | Rec | Rating | Exp W | Playoffs | Div | #1 | #2 | #3 | #4 | #5 | #6 | #7 | Most common seed (if in) | Conf game | SB | Win SB |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| BUF | 10-1 | +6.9 | 14.1 | 100.0 | 98.6 | 71.5 | 16.3 | 8.0 | 2.8 | 0.8 | 0.5 | 0.1 | #1 | 58.2 | 35.2 | 20.2 |
| KC | 9-3 | +3.3 | 11.9 | 98.1 | 44.5 | 3.2 | 17.7 | 13.8 | 9.7 | 36.0 | 12.3 | 5.4 | #5 | 22.6 | 9.9 | 4.7 |
| JAX | 8-3 | +4.8 | 11.7 | 97.4 | 90.6 | 5.1 | 21.8 | 28.5 | 35.1 | 0.7 | 2.8 | 3.4 | #4 | 31.3 | 15.0 | 7.9 |
| DEN | 8-3 | +4.3 | 12.0 | 97.0 | 55.4 | 13.8 | 19.0 | 15.6 | 7.0 | 24.8 | 11.7 | 5.1 | #5 | 30.1 | 15.1 | 7.9 |
| CIN | 8-3 | +3.6 | 11.9 | 95.7 | 74.5 | 5.7 | 20.5 | 24.1 | 24.3 | 5.9 | 9.4 | 5.9 | #4 | 26.0 | 11.5 | 5.6 |
| PIT | 7-4 | +1.7 | 10.4 | 78.2 | 19.3 | 0.4 | 4.2 | 7.5 | 7.1 | 16.2 | 25.9 | 16.8 | #6 | 12.8 | 5.2 | 2.3 |
| NE | 6-5 | +1.6 | 9.2 | 63.7 | 1.4 | 0.2 | 0.3 | 0.4 | 0.4 | 13.3 | 21.1 | 27.9 | #7 | 9.3 | 3.8 | 1.7 |
| HOU | 5-6 | +2.7 | 8.5 | 32.1 | 9.4 | 0 | <0.1 | 0.8 | 8.6 | 1.4 | 7.7 | 13.6 | #7 | 6.5 | 3.1 | 1.6 |
| CLE | 6-5 | -3.1 | 8.5 | 29.7 | 6.1 | 0 | <0.1 | 1.3 | 4.7 | 0.9 | 7.1 | 15.7 | #7 | 2.5 | 0.8 | 0.3 |
| LV | 5-7 | -4.1 | 7.2 | 5.8 | 0.1 | 0 | 0 | <0.1 | 0.1 | 0.2 | 1.3 | 4.2 | #7 | 0.5 | 0.2 | <0.1 |
| BAL | 4-8 | -1.0 | 6.3 | 1.7 | <0.1 | 0 | 0 | 0 | <0.1 | <0.1 | 0.3 | 1.3 | #7 | 0.3 | 0.1 | <0.1 |
| NYJ | 4-8 | -4.4 | 5.7 | 0.4 | 0 | 0 | 0 | 0 | 0 | 0 | <0.1 | 0.4 | #7 | <0.1 | <0.1 | 0 |
| IND | 3-9 | -4.1 | 5.0 | <0.1 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | <0.1 | #7 | 0 | 0 | 0 |

0 in 20,000 runs: LAC, TEN, MIA

**Most common exact AFC seeding (1-7):** #1 BUF, #2 CIN, #3 DEN, #4 JAX, #5 KC, #6 PIT, #7 NE - 0.92% of runs (184 of 20,000; 3,444 different seedings came up). Next most common:

- BUF, DEN, JAX, CIN, KC, PIT, NE (0.91%)
- BUF, DEN, CIN, JAX, KC, PIT, NE (0.88%)
- BUF, CIN, KC, JAX, PIT, DEN, NE (0.83%)
- BUF, CIN, DEN, JAX, PIT, KC, NE (0.83%)

**Modal AFC bracket (favourite advances):**

| Round | Home | Away | Favourite | Win prob |
|---|---|---|---|---|
| Wild Card | #2 CIN | #7 NE | CIN | 60.3 |
| Wild Card | #3 DEN | #6 PIT | DEN | 62.3 |
| Wild Card | #4 JAX | #5 KC | JAX | 59.0 |
| Divisional | #1 BUF | #4 JAX | BUF | 60.8 |
| Divisional | #2 CIN | #3 DEN | CIN | 52.3 |
| Conference Championship | #1 BUF | #2 CIN | BUF | 64.4 |

## NFC

| Team | Rec | Rating | Exp W | Playoffs | Div | #1 | #2 | #3 | #4 | #5 | #6 | #7 | Most common seed (if in) | Conf game | SB | Win SB |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| SF | 10-1 | +5.2 | 14.0 | 99.9 | 98.2 | 71.4 | 24.6 | 2.1 | <0.1 | 0.6 | 0.8 | 0.3 | #1 | 52.4 | 30.4 | 15.5 |
| CHI | 9-2 | +4.2 | 12.4 | 95.3 | 43.7 | 15.5 | 27.6 | 0.6 | 0 | 27.2 | 16.2 | 8.2 | #2 | 33.1 | 17.0 | 8.4 |
| MIN | 8-3 | +2.9 | 11.5 | 91.8 | 29.8 | 4.3 | 24.2 | 1.2 | <0.1 | 26.1 | 21.0 | 15.0 | #5 | 24.3 | 11.3 | 4.9 |
| DET | 8-3 | +3.6 | 11.6 | 88.2 | 25.8 | 7.7 | 17.4 | 0.7 | <0.1 | 26.2 | 20.6 | 15.5 | #5 | 25.9 | 12.9 | 6.0 |
| CAR | 6-5 | -0.8 | 8.8 | 82.2 | 82.1 | <0.1 | 0.6 | 21.0 | 60.5 | 0 | <0.1 | <0.1 | #4 | 12.8 | 4.4 | 1.5 |
| NYG | 7-3-1 | -1.6 | 10.0 | 73.9 | 70.9 | 0.8 | 3.6 | 54.5 | 12.0 | 0.2 | 0.6 | 2.2 | #3 | 10.9 | 3.8 | 1.4 |
| LAR | 7-5 | +4.7 | 9.8 | 49.7 | 1.5 | 0.2 | 1.1 | 0.2 | 0 | 10.8 | 18.2 | 19.3 | #7 | 14.5 | 8.0 | 4.2 |
| SEA | 6-5 | +4.6 | 9.7 | 43.4 | 0.3 | <0.1 | 0.3 | <0.1 | 0 | 5.7 | 15.0 | 22.4 | #7 | 12.3 | 6.8 | 3.6 |
| WAS | 5-5-1 | -1.7 | 8.2 | 24.7 | 21.9 | 0 | 0.1 | 15.4 | 6.5 | 0.1 | 0.6 | 2.0 | #3 | 4.1 | 1.5 | 0.5 |
| GB | 6-5 | +1.3 | 9.1 | 24.4 | 0.7 | <0.1 | 0.6 | 0.1 | 0 | 3.1 | 6.9 | 13.7 | #7 | 5.0 | 2.2 | 1.0 |
| TB | 3-8 | -1.6 | 6.0 | 7.4 | 7.2 | 0 | 0 | 0.3 | 6.9 | 0 | <0.1 | 0.2 | #4 | 1.4 | 0.5 | 0.2 |
| ATL | 3-8 | -2.8 | 5.7 | 6.6 | 6.5 | 0 | 0 | 0.3 | 6.2 | 0 | <0.1 | <0.1 | #4 | 1.0 | 0.4 | 0.1 |
| DAL | 5-7 | -0.3 | 7.1 | 5.6 | 4.8 | 0 | 0 | 2.1 | 2.7 | 0 | <0.1 | 0.8 | #4 | 1.2 | 0.5 | 0.2 |
| NO | 3-8 | -3.9 | 5.6 | 4.1 | 4.1 | 0 | 0 | 0.2 | 3.9 | 0 | 0 | <0.1 | #4 | 0.6 | 0.2 | <0.1 |
| PHI | 4-7 | -2.3 | 6.6 | 2.6 | 2.4 | 0 | <0.1 | 1.2 | 1.2 | 0 | <0.1 | 0.2 | #3 | 0.5 | 0.2 | <0.1 |

0 in 20,000 runs: ARI

**Most common exact NFC seeding (1-7):** #1 SF, #2 CHI, #3 NYG, #4 CAR, #5 DET, #6 MIN, #7 SEA - 1.27% of runs (255 of 20,000; 3,851 different seedings came up). Next most common:

- SF, MIN, NYG, CAR, CHI, DET, LAR (1.01%)
- SF, MIN, NYG, CAR, DET, CHI, SEA (0.97%)
- SF, DET, NYG, CAR, MIN, CHI, SEA (0.94%)
- SF, MIN, NYG, CAR, CHI, SEA, DET (0.93%)

**Modal NFC bracket (favourite advances):**

| Round | Home | Away | Favourite | Win prob |
|---|---|---|---|---|
| Wild Card | #2 CHI | #7 SEA | CHI | 53.2 |
| Wild Card | #3 NYG | #6 MIN | MIN | 59.0 |
| Wild Card | #4 CAR | #5 DET | DET | 58.9 |
| Divisional | #1 SF | #6 MIN | SF | 61.7 |
| Divisional | #2 CHI | #5 DET | CHI | 56.4 |
| Conference Championship | #1 SF | #2 CHI | SF | 57.7 |

**Super Bowl (neutral):** BUF vs SF - favourite BUF 55.0%

## Biggest swing games for bubble teams (P(playoffs) if each side wins)

| Wk | Game | Team | Now | Home wins | Away wins |
|---|---|---|---|---|---|
| 16 | LAR @ SEA | LAR | 49.7 | 27.3 | 76.7 |
| 18 | SEA @ LAR | LAR | 49.7 | 71.5 | 23.6 |
| 18 | SEA @ LAR | SEA | 43.4 | 22.1 | 69.0 |
| 16 | LAR @ SEA | SEA | 43.4 | 64.5 | 18.0 |
| 18 | CLE @ CIN | CLE | 29.7 | 19.0 | 57.9 |
| 13 | HOU @ PIT | HOU | 32.1 | 13.2 | 51.5 |
| 14 | LAR @ SF | LAR | 49.7 | 34.0 | 70.2 |
| 18 | MIA @ NE | NE | 63.7 | 71.8 | 36.6 |
| 16 | GB @ CHI | GB | 24.4 | 11.7 | 46.2 |
| 13 | CIN @ CLE | CLE | 29.7 | 51.9 | 17.9 |
| 15 | JAX @ HOU | HOU | 32.1 | 49.4 | 15.6 |
| 16 | NE @ NYJ | NE | 63.7 | 42.9 | 76.0 |
| 17 | DEN @ NE | NE | 63.7 | 81.1 | 48.6 |
| 18 | DET @ GB | GB | 24.4 | 41.1 | 9.3 |
| 15 | NE @ KC | NE | 63.7 | 51.0 | 82.7 |
