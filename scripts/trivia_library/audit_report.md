# Trivia Board Library — audit report

Built 2026-12-16T14:32:20.272Z · 619 boards · 1 min · 1.42 MB

| verifier | boards |  | PFR cross-check | boards |
|---|---|---|---|---|
| green | 432 |  | green | 313 |
| amber | 13 |  | amber | 0 |
| none (no reference available) | 174 |  | n/a | 306 |

Green = every check that could run agreed with the board (set-equal on the top 10: rank swaps never flag; a name missing or extra does).
Only the amber boards are listed below — everything else passed or had no reference to meet (single-game boards, 1999+ fantasy-point / total-TD season boards, in-season boards).

## How to review

1. Trivia page (admin) → BOARD LIBRARY · ADMIN REVIEW → status filter **Amber**. Each row shows the diff; PREVIEW plays the board.
2. Board right (the check is the one that is off) → tick **reviewed**. Board wrong → leave it unticked (it never enters the daily rotation) and note the data fix.
3. **✓ APPROVE ALL GREEN** marks every green, complete board reviewed in one write — that is the daily pool.
4. Marks go to Firestore `trivia_library/overrides` (deploy `firestore.rules` once). Rebuilding the file never clears them.

Checks, by board kind: season boards 1966-2025 yards/TD stats → PFR top-25 tables (`SEASON_LEADERS`), plus the full-league PFR season totals (`SEASON_TOTALS_7098`) before 1999; career / era / team boards → the site verifier (record-book table + `LEGEND_CAREERS` direct aggregation). "VALUE differs" = a name in both lists whose number is off by more than 1 %.

Known causes seen in this build (decide once, then tick or fix):
- 1999-2000 season boards: the game logs (nflverse) miss games those years, so yards run short of PFR (Kurt Warner 1999: 3,956 vs 4,353). PFR is right; the hint is low.
- 2022 Bengals / Bills: the site counts the cancelled Week 17 game (Burrow 4,527 vs PFR 4,475).
- Career / team boards: the cross-check reads `LEGEND_CAREERS` with D[] positions and no in-season rows, so it can be the wrong side (Mel Gray is a WR; Jarvis Landry's 3,560 Browns yards are right).

## Amber boards (13) — review these

### career (3)

- [ ] **c-1970s-rcy-wrte** — 1970s Receiving Yards · WR/TE
  - vs LEGEND_CAREERS direct: MISSING from board: john gilliam · EXTRA on board: mel gray
  - board top 10: Harold Jackson 7,724, Ken Burrough 6,343, Gene Washington 6,145, Harold Carmichael 6,080, Charlie Joiner 5,990, Haven Moses 5,786, Reggie Rucker 5,765, Drew Pearson 5,713, Fred Biletnikoff 5,621, Mel Gray 5,591
- [ ] **c-2010s-ry-rb** — 2010s Rushing Yards · RB
  - vs LEGEND_CAREERS direct: EXTRA on board: arian foster
  - board top 10: LeSean McCoy 10,434, Frank Gore 9,786, Adrian Peterson 9,732, Marshawn Lynch 7,812, Matt Forte 7,629, DeMarco Murray 7,174, Mark Ingram II 7,029, Chris Johnson 6,417, LeGarrette Blount 6,306, Arian Foster 6,270
- [ ] **c-2020s-fpts-all** — 2020s Fantasy Points · All Positions
  - vs LEGEND_CAREERS direct: MISSING from board: christian mccaffrey · EXTRA on board: matthew stafford
  - board top 10: Josh Allen 2711.7, Patrick Mahomes 2312.2, Justin Herbert 2028.8, Jared Goff 1938.2, Lamar Jackson 1912.3, Jalen Hurts 1898.2, Joe Burrow 1847.2, Derrick Henry 1813.4, Matthew Stafford 1763.5, Dak Prescott 1763.4

### team (10)

- [ ] **t-ari-rcy-wrte** — Cardinals Receiving Yards Leaders Since 1966 · WR/TE
  - vs LEGEND_CAREERS direct: MISSING from board: ernie jones · EXTRA on board: michael floyd
  - board top 10: Larry Fitzgerald 17,523, Roy Green 8,496, Anquan Boldin 7,520, Pat Tilley 7,005, Jackie Smith 6,168, Rob Moore 5,110, J.T. Smith 4,701, Trey McBride 4,295, David Boston 3,739, Michael Floyd 3,739
- [ ] **t-car-rcy-wrte** — Panthers All-Time Receiving Yards Leaders · WR/TE
  - vs LEGEND_CAREERS direct: MISSING from board: ted ginn · EXTRA on board: kelvin benjamin
  - board top 10: Steve Smith Sr. 12,192, Muhsin Muhammad 9,255, Greg Olsen 6,463, D.J. Moore 5,201, Wesley Walls 3,895, Kelvin Benjamin 2,424, Brandon LaFell 2,385, Devin Funchess 2,233, Mark Carrier 2,221, Curtis Samuel 2,087
- [ ] **t-cin-py-qb** — Bengals Passing Yards Leaders Since 1970 · QB
  - vs LEGEND_CAREERS direct: MISSING from board: neil o'donnell · EXTRA on board: jake browning
  - board top 10: Ken Anderson 32,838, Andy Dalton 31,594, Boomer Esiason 27,149, Joe Burrow 24,569, Carson Palmer 22,699, Jeff Blake 15,134, Jon Kitna 10,707, David Klingler 3,880, Virgil Carter 3,850, Jake Browning 2,707
- [ ] **t-cle-rcy-wrte** — Browns Receiving Yards Leaders Since 1966 · WR/TE
  - vs LEGEND_CAREERS direct: MISSING from board: jarvis landry · EXTRA on board: kevin johnson
  - board top 10: Ozzie Newsome 7,980, Reggie Rucker 4,953, Webster Slaughter 4,834, Paul Warfield 4,260, Dave Logan 4,247, Milt Morin 4,208, David Njoku 4,062, Kevin Johnson 3,833, Braylon Edwards 3,696, Reggie Langhorne 3,597
- [ ] **t-det-rcy-wrte** — Lions Receiving Yards Leaders Since 1966 · WR/TE
  - vs LEGEND_CAREERS direct: EXTRA on board: roy williams
  - board top 10: Calvin Johnson 11,619, Herman Moore 9,174, Amon-Ra St. Brown 7,343, Johnnie Morton 6,476, Brett Perriman 5,264, Charlie Sanders 4,817, Marvin Jones 4,331, Golden Tate 4,224, Roy Williams 3,882, Freddie Scott 3,651
- [ ] **t-hou-rcy-wrte** — Texans All-Time Receiving Yards Leaders · WR/TE
  - vs LEGEND_CAREERS direct: MISSING from board: will fuller · EXTRA on board: corey bradford
  - board top 10: Andre Johnson 13,597, DeAndre Hopkins 10,009, Nico Collins 5,083, Owen Daniels 4,615, Kevin Walter 4,083, Will Fuller V 3,110, Brandin Cooks 2,886, Dalton Schultz 2,392, Jabar Gaffney 2,009, Corey Bradford 1,992
- [ ] **t-lac-ry-rb** — Chargers Rushing Yards Leaders Since 1970 · RB
  - vs LEGEND_CAREERS direct: EXTRA on board: mike garrett
  - board top 10: LaDainian Tomlinson 12,490, Austin Ekeler 4,355, Marion Butts 4,297, Melvin Gordon 4,240, Ryan Mathews 4,058, Natrone Means 3,881, Chuck Muncie 3,309, Don Woods 2,858, Gary Anderson 2,250, Mike Garrett 2,235
- [ ] **t-lv-rcy-wrte** — Raiders Receiving Yards Leaders Since 1970 · WR/TE
  - vs LEGEND_CAREERS direct: MISSING from board: amari cooper · EXTRA on board: hunter renfrow
  - board top 10: Tim Brown 14,730, Cliff Branch 8,685, Todd Christensen 5,872, Fred Biletnikoff 5,621, Jerry Porter 3,939, Darren Waller 3,469, Jerry Rice 3,278, Willie Gault 3,239, Dave Casper 3,024, Hunter Renfrow 2,973
- [ ] **t-min-ry-rb** — Vikings Rushing Yards Leaders Since 1966 · RB
  - vs LEGEND_CAREERS direct: MISSING from board: chester taylor · EXTRA on board: dalvin cook
  - board top 10: Adrian Peterson 11,747, Robert Smith 6,818, Dalvin Cook 5,993, Chuck Foreman 5,887, Ted Brown 4,546, Darrin Nelson 4,231, Dave Osborn 4,214, Bill Brown 3,644, Michael Bennett 3,174, Terry Allen 2,795
- [ ] **t-no-ry-rb** — Saints All-Time Rushing Yards Leaders · RB
  - vs LEGEND_CAREERS direct: EXTRA on board: tony galbreath
  - board top 10: Alvin Kamara 7,409, Mark Ingram II 6,504, Deuce McAllister 6,096, George Rogers 4,267, Dalton Hilliard 4,164, Pierre Thomas 3,744, Rueben Mayes 3,408, Chuck Muncie 3,393, Ricky Williams 3,129, Tony Galbreath 2,865

## In-season boards (8) — frozen mid-season, rebuild when 2026 ends

s2026-fpts-all, s2026-fpts-qb, s2026-fpts-rb, s2026-fpts-wrte, s2026-ry-rb, s2026-rcy-wrte, s2026-py-qb, s2026-totaltd-all

## Skipped (0) — fewer than 16 items or no board

_none_
