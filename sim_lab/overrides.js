// ============================================================================
// MANUAL OVERRIDES — edit this file as camp/season news breaks, then reload.
//
// QB_ROOM_OVERRIDES: force a team's QB starter sequence instead of the
// auto-detected Clay point-split. Ordered [name, games] pairs from Week 1's
// starter onward. Game counts are TEAM GAMES (byes skipped automatically).
// Example:
//   LV:  [['Kirk Cousins', 4], ['Fernando Mendoza', 13]],
//   ATL: [['Tua Tagovailoa', 9], ['Michael Penix Jr.', 8]],
//
// Games = starts in the window; 0 = benched all season. The per-start rate
// stays Clay's (window length never dilutes it).
//
// Leave a team out to keep the automatic detection (vet opens the season,
// games estimated from Clay's point split).
// ============================================================================
// 2026-10-09 (Jack: "use depth charts for the qb starters"): from the current week on the ESPN chart QB1 starts every
// remaining game (engine qbChartWindows); these windows now only describe games ALREADY PLAYED. The LV / CLE future
// handoffs below no longer apply unless the chart changes. Kill: window.SIM_QB_CHART = false (restores these windows).
window.QB_ROOM_OVERRIDES = {
  ATL: [['Cooper Rush', 2], ['Michael Penix Jr.', 15], ['Tua Tagovailoa', 0]],   // 2026-09-23 (Jack): Rush started W1-2, Penix announced starter from W3 on; Tua 0 = benched (Penix keeps Clay's per-start rate). 2026-10-02 (Jack): Penix is the starter the rest of the season barring injury - unchanged
  // 2026-10-02 (Jack): "both browns and raiders starting qbs have played well so I would assume they go further into
  // the season". The preseason guess had Cousins handing off after 4 games and Watson after 7. No switch is announced,
  // so the handoff is moved to each team's BYE (my reading of "further" - Jack gave no week): Cousins starts through
  // week 12 (LV bye 13), Watson through week 10 (CLE bye 11). Set the veteran to 17 / the rookie to 0 if he keeps
  // the job all year, or move the split when a change is announced.
  LV:  [['Kirk Cousins', 12], ['Fernando Mendoza', 5]],
  CLE: [['Deshaun Watson', 10], ['Shedeur Sanders', 7]],
};

// INJURY_WINDOW_OVERRIDES: correct a start-of-season injury window when news
// breaks. Value = games missed at the START of the season; 0 = confirmed
// healthy for Week 1 (kills the auto-window). Examples:
//   'Malik Nabers': 0,        // cleared — plays the full season
//   'Zach Charbonnet': 8,     // setback — now out the first 8 games
window.INJURY_WINDOW_OVERRIDES = {
};

// IN_SEASON_OUT_OVERRIDES (used by export_site_proj.js, in-season only):
// force a mid-season absence window when the news has a real timeline —
// value = [fromWeek, toWeek] (inclusive), 0 or null = confirmed healthy
// (kills the automatic designation-based window). The zeroed player's
// projected points partially redistribute to his position group for those
// weeks (QB 85% to the next man up; RB/WR/TE 60% across the group).
// Examples:
//   'Puka Nacua': [5, 6],     // "out ~2 weeks" — weeks 5-6 zeroed
//   'Bijan Robinson': 0,      // tag is stale — confirmed playing
//
// 2026-10-01 (injury signals): the news feed now fills these windows by itself
// (data/sim_injury_signals.js: "out 4-6 weeks", "out until week 7", "out for the
// season", "ruled out"), so this list is for what the news cannot say. Rules:
//   - an entry here wins over the news UNLESS the news item is newer than the entry.
//     An entry's date = an optional third element, [from, to, 'YYYY-MM-DD'];
//     entries without one use IN_SEASON_OUT_OVERRIDES_ASOF below.
//   - once a window has ended (to < current week) it no longer speaks for the
//     player: his current designation takes over (it used to read as "healthy").
//   - 2026-10-05 (Jack: IR players don't come back the first week eligible): the
//     weeks AFTER a window get a soft landing - P(plays) .60 / .80 / .90 over his
//     next three games - unless the entry's 4th element says otherwise:
//       [from, to, 'date', 9]       latest expected week -> 50% the first week
//                                   after `to`, rising to 90% by week 9
//       [from, to, 'date', 'firm']  return confirmed (activated / team says he
//                                   plays) -> full strength right after `to`
//     A player practicing (LP / FP) on the current report also lands firm.
//     So `to` = the last week he is surely out (usually the IR minimum).
// Bump the ASOF date whenever the whole list is re-checked.
window.IN_SEASON_OUT_OVERRIDES_ASOF = '2026-11-15';
window.IN_SEASON_OUT_OVERRIDES = {
  // 2026-11-15: full list rechecked for W10 (Sleeper + NFL report 11-13, team / insider / beat reports). 19 expired entries removed:
  // healthy / designation decides (Jefferson, Dowdle, Douglas, M. Brown, Mason, Daniels, C. Williams, Tyson, Goedert, Coleman, Sampson,
  // Stowers, M. Taylor, Dell, A.J. Brown Q, Omar Cooper Q, Njoku Q in window, Henderson illness) or covered by newer news windows
  // (Lamar Jackson thumb = season, Josh Jacobs finger = 2-3 wks, in sim_injury_signals).
  'Jaxson Dart': [3, 18, '2026-11-15'],   // 2026-11-15 recheck: MCL/PCL/meniscus surgery, IR, done for '26 (NBC 9/23, high)
  'Ricky Pearsall': [3, 18, '2026-11-15'],   // 2026-11-15 recheck: PCL reconstruction, IR, season over (PFR / CBS, high)
  'Jayden Reed': [3, 18, '2026-11-15'],   // 2026-11-15 recheck: neck surgery, IR, season-ending (LaFleur 9/30, high)
  'Jayden Higgins': [3, 18, '2026-11-15'],   // 2026-11-15 recheck: torn ACL, IR, season over (NFL Network, high)
  'Trey Benson': [3, 18, '2026-11-15'],   // 2026-11-15 recheck: meniscus, ARI IR, season over (SI, high)
  'Chris Brazzell II': [3, 18, '2026-11-15'],   // 2026-11-15 recheck: torn LCL, IR, season over (ESPN, high)
  // ---- IR / multi-week windows (format: [from, lastSurelyOut, 'date', latestWeek | 'firm']) ----
  // 'Brian Robinson Jr.': [9, 15, '2026-12-16', 17],   // 2026-12-16 later: replaced by INJ_SET_2026 (Jack 'Do all three')   // 2026-12-16 Jack 'fix the IR guys': still IR, 21-day window NOT opened (Stefanski 12-09 'won't be activated W14, should return before season end', RotoWire via ESPN); out W15, 50% W16 -> 90% W17 (was stale [9,12] -> 4.6 W15)
  'Caleb Williams': { healthy: '2026-12-08' },   // 2026-12-08 Jack: "just have him as healthy" - 12-07 news ("playing through a splinted finger, 4-6 weeks to fully heal") misread as a W14-16 absence; played W13 (21.2), Sleeper Q. Newer news still wins (P-20261208-1).
  // 2026-12-16 Jack 'fix Davante Adams and the IR guys too' + Bucky Irving (W15 recheck: Sleeper status 12-16 00:18Z + ESPN/RotoWire notes)
  // 'Davante Adams': [14, 15, '2026-12-16', 17],   // 2026-12-16 later: replaced by INJ_SET_2026 (Jack 'Do all three')   // hamstring, IR; McVay 12-14 'not that I'm aware of' re opening the 21-day window; Rapoport: if opened, target W16 (Christmas) not W15 (Athletic / NFLN via ESPN, med-high)
  "Wan'Dale Robinson": [11, 18, '2026-12-16'],   // ankle, IR 11-17; Saleh 11-18: out for the rest of the season (TitanInsider via ESPN, high) - the news-return parse gave him a W15 return curve
  'Will Mallory': [15, 15, '2026-12-16'],   // hamstring, Out W10-14 (5 straight), DNP all last week, ruled out Fri 12-11 (Steichen); no W15 practice yet - out W15, soft landing after (low-med)
  'Mo Alie-Cox': [11, 15, '2026-12-16'],   // groin, IR 11-14, first eligible W15; no designation to return (Sleeper IR 12-16) - out W15, soft landing after (med)
  'Davis Allen': [13, 16, '2026-12-19'],   // 2026-12-19 recheck: high-ankle, IR 11-28, 4-6 weeks, earliest return W17 (RotoWire via ESPN, high)
  "D'Andre Swift": { healthy: '2026-12-16', wk: 15 },   // Jack 12-16 'also assume dandre swift is playing': W15 ONLY, lifts the Out-last-week 50% hold (knee, Sleeper Out from W14); W16+ the report decides again
  'Terrance Ferguson': [15, 18, '2026-12-16'],   // McVay 11-23: will not be activated from IR this season, ankle surgery (Jackson, therams.com)
  'Malik Davis': [15, 18, '2026-12-16'],   // season-ending hip injury, IR 9-12 (Walker, dallascowboys.com 12-5)
  'Drew Lock': [15, 18, '2026-12-16'],   // season-ending elbow surgery (Schefter 12-4)
  'Jake Tonges': [15, 18, '2026-12-16'],   // MCL surgery, done for the season (Inman 9-16)
  'Tyler Huntley': [15, 18, '2026-12-16'],   // season-ending turf toe (Schefter 11-4)
  'Bucky Irving': [15, 18, '2026-12-16'],   // Jack 12-16: publicly retired - OUT rest of season but KEEP on the board (row stays at 0; TB RBs get the usual redistribution). TB moving on without him (Palmer, B/R 12-15)
};

// 2026-12-25 Jack 'Approve both' (P-20261224-1/-2): W17 Lawrence .90, A. Williams .85, Willis .75 -> .97; Lamar Jackson W16 .25 -> 0 (Brissett starts).
// INJ_SET_2026 (2026-12-16, Jack 'Do all three'; sim_lab/_tmp/injury_return_1216/CURRENT_INJURIES.md): researched P(plays) per week.
// NOT a freeze (engine.js INJURY SET VALUES): the current week yields to a newer NFL report day / game status; newer news drops the
// entry; expires '2027-01-05'. seen.15 = report days already known when set. Kill: window.SIM_INJ_SET = false.
window.INJ_SET_2026 = {
  'Barion Brown': { p: { 15: 0 }, date: '2026-12-16', exp: '2027-01-05', src: 'knee; Moore 12-14: will not play W15 (Jackson, WWL-TV)' },
  'Malik Willis': { p: { 15: 0.45, 16: 0.65, 17: 0.97 }, date: '2026-12-16', exp: '2027-01-05', src: "IR, 21-day window opened 12-9, 3 LP, not activated W14; 'reasonably hopeful' (ESPN Louis-Jacques 12-14, Palm Beach Post Schad)" },
  'TreVeyon Henderson': { p: { 15: 0.45, 16: 0.7, 17: 0.8 }, date: '2026-12-16', exp: '2027-01-05', src: 'IR illness, designated to return + practiced Tue 12-15 (patriots.com Lazar; ESPN)' },
  "De'Zhaun Stribling": { p: { 15: 0, 16: 0.4, 17: 0.6 }, date: '2026-12-16', exp: '2027-01-05', src: 'ankle surgery IR; on track to be designated W16 (Shanahan 12-15 via NBCS Chan; Lynch 12-10)' },
  'Kenneth Gainwell': { p: { 15: 0, 16: 0, 17: 0.4 }, date: '2026-12-16', exp: '2027-01-05', src: 'shoulder IR 12-2; earliest return W17 (Auman, Fox Sports 12-2) - games not days' },
  'Antonio Williams': { p: { 15: 0.55, 16: 0.75, 17: 0.97 }, date: '2026-12-16', exp: '2027-01-05', src: "partial meniscus removal 12-1, missed W13-14; 'encouraged' (Quinn 12-14, commanders.com Selby)" },
  'Denzel Boston': { p: { 15: 0.4, 16: 0.75, 17: 0.87 }, date: '2026-12-16', exp: '2027-01-05', src: 'concussion 12-13, ruled out in game (Russo, The Athletic 12-13); WRs new concussion played next 30% (n 106)' },
  'Jack Bech': { p: { 15: 0.4, 16: 0.75, 17: 0.87 }, date: '2026-12-16', exp: '2027-01-05', src: 'concussion 12-13, must clear protocol (Warren, The Athletic 12-14)' },
  'Jake Ferguson': { p: { 15: 0.45, 16: 0.65, 17: 0.75 }, date: '2026-12-16', exp: '2027-01-05', src: 'MCL+PCL, missed 4; light work Mon bonus practice (Archer, ESPN 12-14)' },
  'Kimani Vidal': { p: { 15: 0.03, 16: 0.4, 17: 0.6 }, seen: { 15: 'Tue' }, date: '2026-12-16', exp: '2027-01-05', src: 'MCL, no practice Mon/Tue, trending to 3rd miss (Insdorf 12-15; ESPN Doubtful); Thu game - Wed final report wins' },
  'Rashid Shaheed': { p: { 15: 0.6, 16: 0.9, 17: 0.95 }, date: '2026-12-16', exp: '2027-01-05', src: 'ankle, new; estimated DNP Mon (Boyle, seahawks.com 12-16); Sat game' },
  'Kayshon Boutte': { p: { 15: 0.35, 16: 0.55, 17: 0.7 }, date: '2026-12-16', exp: '2027-01-05', src: 'hip, missed 3 straight, no practice all week (Wilson, KPRC 12-11)' },
  'Seth McGowan': { p: { 15: 0.4, 16: 0.6, 17: 0.7 }, date: '2026-12-16', exp: '2027-01-05', src: 'hamstring, out since W11, downgraded to out W14 after 2 missed practices (12-12)' },
  'Lamar Jackson': { p: { 15: 0, 16: 0, 17: 0.4 }, date: '2026-12-16', exp: '2027-01-05', src: 'thumb surgery IR, window not opened, BAL 4-9 (Hensley, ESPN 12-16; Pelissero 12-12)' },
  'Brian Robinson Jr.': { p: { 15: 0, 16: 0.4, 17: 0.65 }, date: '2026-12-16', exp: '2027-01-05', src: "hamstring IR 11-7, not activated W14, should return before season end (Stefanski 12-9). Was Jack's override [9,15,17]" },
  'Jeremiyah Love': { p: { 15: 0.75, 16: 0.88, 17: 0.92 }, date: '2026-12-16', exp: '2027-01-05', src: "high ankle IR, window opened 12-3, 'looking good' after bye (LaFleur 12-7)" },
  'Jahmyr Gibbs': { p: { 15: 0.85, 16: 0.93, 17: 0.95 }, date: '2026-12-16', exp: '2027-01-05', src: "ankle W13; 'early plan' is back this week (Campbell 12-15) - same plan fell through last week" },
  'Parker Washington': { p: { 15: 0.78, 16: 0.9, 17: 0.95 }, date: '2026-12-16', exp: '2027-01-05', src: "AC sprain 11-26, 3 LP last week, 'hope and expectation' W15 (Garafolo 12-13)" },
  'Tommy DeVito': { p: { 15: 0.6, 16: 0.8, 17: 0.88 }, date: '2026-12-16', exp: '2027-01-05', src: "ribs 12-10, no practice Tue (Daniels, MassLive); Vrabel 'would imagine' he plays; Rapoport: in doubt" },
  'Chris Godwin': { p: { 15: 0.85, 16: 0.92, 17: 0.94 }, date: '2026-12-16', exp: '2027-01-05', src: 'shoulder, close in W14, expected back W15 (Bowles 12-14)' },
  'Darren Waller': { p: { 15: 0.6, 16: 0.75, 17: 0.8 }, date: '2026-12-16', exp: '2027-01-05', src: 'knee, inactive W14 (Person, The Athletic 12-13)' },
  'Caleb Douglas': { p: { 15: 0.75, 16: 0.88, 17: 0.92 }, date: '2026-12-16', exp: '2027-01-05', src: 'quad, left W14 game, day-to-day (Hafley 12-14)' },
  'Darnell Mooney': { p: { 15: 0.65, 16: 0.8, 17: 0.85 }, date: '2026-12-16', exp: '2027-01-05', src: 'knee, left W14 game, more tests Mon, expects to play (Stapleton 12-14)' },
  'Tyquan Thornton': { p: { 15: 0, 16: 0.05, 17: 0.15 }, date: '2026-12-16', exp: '2027-01-05', src: 'dislocated ankle 10-4 IR, 3-4 month recovery (10-12), no window' },
  'Tyjae Spears': { p: { 15: 0, 16: 0.2, 17: 0.3 }, date: '2026-12-16', exp: '2027-01-05', src: 'knee IR 11-21, eligible from W15, no report since' },
  // 2026-12-21 Jack 'Update and push live': W16 injury recheck after the W15 Sunday games (replaces the 12-16 rows of the same players)
  'Trevor Lawrence': { p: { 16: 0.7, 17: 0.97 }, date: '2026-12-21', exp: '2027-01-05', src: "concussion, still in protocol Mon 12-21; Coen 'fully anticipates' him participating this week, Rapoport: plan is one week out" },
  'Quinshon Judkins': { p: { 16: 0.6, 17: 0.8 }, date: '2026-12-21', exp: '2027-01-05', src: "concussion, missed W14-15; Monken 12-21: expected to practice this week (NFL.com)" },
  'Davante Adams': { p: { 16: 0.45, 17: 0.75 }, date: '2026-12-21', exp: '2027-01-05', src: "hamstring surgery, 21-day window opens this week, hope is Fri vs SEA on a reduced snap count (McVay 12-21, NFL.com)" },
  'Ollie Gordon II': { p: { 16: 0.7, 17: 0.8 }, date: '2026-12-21', exp: '2027-01-05', src: "ankle, missed W14-15, Questionable W15, close to a return (CBS / RotoWire 12-21)" },
  'Tyler Shough': { p: { 16: 0, 17: 0.25, 18: 0.4 }, date: '2026-12-21', exp: '2027-01-05', src: "shoulder; Moore 12-21: will not play W16 (NFL.com)" },
  'Colston Loveland': { p: { 16: 0.15, 17: 0.4 }, date: '2026-12-21', exp: '2027-01-05', src: "MCL, Doubtful W16 (CBS 12-21)" },
  'Carson Beck': { p: { 16: 1, 17: 1 }, date: '2026-12-21', exp: '2027-01-05', src: "expected to START W16 at NO over Slovis (Rapoport / LaFleur 12-21)" },
  'Zach Charbonnet': { p: { 16: 0.25, 17: 0.8 }, date: '2026-12-21', exp: '2027-01-05', src: "concussion W15, in protocol, short week Fri 12-25 (DraftSharks, Macdonald no update 12-21)" },
  'Saquon Barkley': { p: { 16: 0.3, 17: 0.6 }, date: '2026-12-21', exp: '2027-01-05', src: "stinger W15 (4th this season), short week Thu 12-24, no update (SI 12-21)" },
  'Amon-Ra St. Brown': { p: { 16: 0.55, 17: 0.85 }, date: '2026-12-21', exp: '2027-01-05', src: "ribs W15; Campbell 12-21: not long term, expected to practice; Rapoport: could miss MNF W16" },
  'Carnell Tate': { p: { 16: 0.25, 17: 0.55 }, date: '2026-12-21', exp: '2027-01-05', src: "low-grade ankle sprain W15, week to week (Schefter 12-21)" },
  'Drake London': { p: { 16: 0.35, 17: 0.8 }, date: '2026-12-21', exp: '2027-01-05', src: "concussion W15, still in protocol (Stefanski 12-21); WRs new concussion played next 30% (n 106)" },
  'Bijan Robinson': { p: { 16: 0.8, 17: 0.93 }, date: '2026-12-21', exp: '2027-01-05', src: "knee, stiff + swollen, no structural damage, day to day (Stefanski 12-21)" },
  'Mike Evans': { p: { 16: 0.5, 17: 0.7 }, date: '2026-12-21', exp: '2027-01-05', src: "left Achilles inflamed, no tear, questionable (Shanahan); Rapoport: intent on playing" },
  'Deebo Samuel': { p: { 16: 0.6, 17: 0.75 }, date: '2026-12-21', exp: '2027-01-05', src: "shoulder aggravated W15; Shanahan: 'have to see' through the week" },
  'Jaylen Wright': { p: { 16: 0.75, 17: 0.88 }, date: '2026-12-21', exp: '2027-01-05', src: "shoulder W15, returned to the game, day to day (Hafley 12-21)" },
  'Will Shipley': { p: { 16: 0.45, 17: 0.65 }, date: '2026-12-21', exp: '2027-01-05', src: "oblique W15, left in Q4, no update, short week Thu 12-24 (SI 12-21)" },
  'Joe Milton III': { p: { 16: 0.05, 17: 0.05, 18: 0.05 }, date: '2026-12-21', exp: '2027-01-05', src: "high ankle sprain, 4-6 weeks (Schefter 12-20); Sirianni did not rule him out; McKee next" },
  'Mason Rudolph': { p: { 16: 0, 17: 0, 18: 0.1 }, date: '2026-12-21', exp: '2027-01-05', src: "grade 3 hamstring, multiple weeks; Will Howard starts W16 at CAR (McCarthy 12-21)" },
  'Kedon Slovis': { p: { 16: 0.05, 17: 0.1 }, date: '2026-12-21', exp: '2027-01-05', src: "abdomen W15; Beck expected to start W16 (Rapoport / LaFleur 12-21)" },
};

// ELITE_CBS_2026: the shadow-corner list (backtest_cb_shadow.py — an elite
// CB on the field is worth ~6% of an opposing-WR week, and the FPA layer
// doesn't catch it). Opposing WRs get a flat ×0.96 while the listed CB's
// team defense has him available. Names must match SLEEPER full names
// (refresh_data.py resolves team + weekly injury status from the Sleeper
// dump into SIM_CB_STATUS — a CB who is Out/Doubtful/IR docks nothing).
// Edit as reputations change; kill switch: window.SIM_CB_DOCK = false.
window.ELITE_CBS_2026 = [
  'Pat Surtain',        // DEN
  'Derek Stingley',     // HOU
  'Sauce Gardner',      // IND (traded from NYJ Nov 2025)
  'Christian Gonzalez', // NE
  'Quinyon Mitchell',   // PHI
  'Jaylon Johnson',     // CHI
];

// PROP_ANCHOR_OVERRIDES: per-player prop-anchor weight (PROP_ANCHOR_SPEC.md).
// 0 = don't anchor this player this week (his lines are stale — late scratch,
// role news the books haven't repriced); 0..1 = custom market weight (engine
// default PROP_W = 0.70, i.e. 70% market / 30% model). Examples:
//   'Bijan Robinson': 0,      // ruled out late — books pulled his lines
//   'Puka Nacua': 0.4,        // trust the model more this week
window.PROP_ANCHOR_OVERRIDES = {
};

// SEASON_SCENARIOS (2026-10-09, Jack: "season sims in and out for very weird situations like the Packers backfield so we can
// see Lloyd with and without Jacobs"): every player listed here gets two extra full rest-of-season worlds in the site export -
// WITH him (back at full strength from `back`, default = his first game week after the current window) and WITHOUT him (out
// for the rest of the season). Each teammate whose numbers move gets weekly rows + a season sim in both, and the site's
// player card shows a WITH / WITHOUT toggle. The normal projections stay the blended read (P(plays) per week).
// Remove an entry once the situation resolves (ruling, return, IR to season-ending).
window.SEASON_SCENARIOS = {
  'Josh Jacobs': { note: "Commissioner's Exempt List - no ruling yet", back: 6 },   // 2026-10-09: WITH = plays from week 6
};

// TYPICAL INJURY TIMELINE (2026-12-16): for players who already missed a game. Off = set false.
window.SIM_INJ_TIMELINE = true;
// typical injury timeline, fit on 2019-25 absences (fit_typ.py, injury_return_1216)
window.INJ_TIMELINE_COEF=[{"b0":-0.33133092751633764,"c":{"k2":-0.067,"k3":0.218,"k4":0.017,"k5":-0.7082,"k6":-0.7988,"pQB":-0.5087,"pRB":-0.0564,"pTE":0.0106,"irlock":-1.8615,"reelig":-0.933,"ire":-1.2246,"r48":0.9737,"lp":0.9022,"fp":0.4761,"np":-0.1041,"gankle":-0.1921,"gankleL":0.1363,"gknee":-0.0779,"gkneeL":-0.0058,"ghamstring":-0.0021,"ghamstringL":0.7993,"gconcussion":0.462,"gconcussionL":-0.5049,"gunlisted":0.3412,"gunlistedL":-0.8027,"gshoulder":0.2568,"gshoulderL":-0.2871,"gcore":0.3226,"gcoreL":-0.1227,"ghand":-0.0787,"ghandL":0.0839,"gfoot":-0.1287,"gfootL":-0.6702,"ggroin":0.4262,"ggroinL":-0.0026,"ghip":0.1492,"ghipL":-0.2423,"gcalf":0.2153,"gcalfL":0.694,"gquad":-0.3607,"gquadL":0.3846,"gback":0.3544,"gbackL":-0.6021,"gneck":-0.2372,"gneckL":-0.4742,"old":-0.2954}},{"b0":0.37435353837098434,"c":{"k2":0.1328,"k3":0.2288,"k4":0.004,"k5":-0.6078,"k6":-0.9548,"pQB":-0.4276,"pRB":0.1889,"pTE":0.2158,"irlock":-0.5361,"reelig":-1.4245,"ire":-1.2906,"r48":0.9376,"lp":0.6613,"fp":0.4288,"np":-0.4032,"gankle":0.0295,"gankleL":0.1975,"gknee":-0.0397,"gkneeL":0.0121,"ghamstring":0.0907,"ghamstringL":1.0224,"gconcussion":0.503,"gconcussionL":-0.7676,"gunlisted":-0.257,"gunlistedL":-0.6551,"gshoulder":0.3058,"gshoulderL":-0.5083,"gcore":0.3953,"gcoreL":-0.3669,"ghand":-0.0368,"ghandL":0.3716,"gfoot":-0.155,"gfootL":-0.6401,"ggroin":0.3533,"ggroinL":-0.1724,"ghip":-0.0174,"ghipL":-0.1107,"gcalf":0.827,"gcalfL":0.4372,"gquad":-0.1586,"gquadL":0.4593,"gback":0.1812,"gbackL":-0.7805,"gneck":-0.3047,"gneckL":-0.952,"old":-0.4917}},{"b0":0.7557668030356403,"c":{"k2":-0.1714,"k3":0.0264,"k4":-0.1039,"k5":-0.5723,"k6":-1.0715,"pQB":-0.421,"pRB":0.3907,"pTE":0.2967,"irlock":-0.3776,"reelig":-0.931,"ire":-1.2202,"r48":0.987,"lp":0.2825,"fp":0.2272,"np":-0.6426,"gankle":0.3468,"gankleL":0.2474,"gknee":0.2793,"gkneeL":-0.2119,"ghamstring":0.2922,"ghamstringL":1.0709,"gconcussion":0.2558,"gconcussionL":-0.689,"gunlisted":-0.6521,"gunlistedL":-0.668,"gshoulder":0.2754,"gshoulderL":-0.6563,"gcore":0.2172,"gcoreL":-0.348,"ghand":0.2142,"ghandL":0.6102,"gfoot":-0.0959,"gfootL":-0.7252,"ggroin":0.1566,"ggroinL":-0.3012,"ghip":-0.007,"ghipL":-0.2067,"gcalf":0.9238,"gcalfL":0.2795,"gquad":0.5541,"gquadL":0.1861,"gback":-0.1398,"gbackL":-0.7653,"gneck":-0.2691,"gneckL":-1.1882,"old":-0.4622}},{"b0":0.8133961653863422,"c":{"k2":-0.0337,"k3":-0.0014,"k4":-0.1112,"k5":-0.4771,"k6":-0.7849,"pQB":-0.4718,"pRB":0.5598,"pTE":0.2554,"irlock":-0.4044,"reelig":-0.5459,"ire":-1.0862,"r48":1.0019,"lp":0.2286,"fp":-0.0949,"np":-0.8086,"gankle":0.4474,"gankleL":0.1525,"gknee":0.1439,"gkneeL":-0.3281,"ghamstring":0.2086,"ghamstringL":1.0086,"gconcussion":0.268,"gconcussionL":-0.6361,"gunlisted":-0.6648,"gunlistedL":-0.5944,"gshoulder":0.1632,"gshoulderL":-0.6419,"gcore":-0.3812,"gcoreL":-0.2217,"ghand":0.5224,"ghandL":0.6154,"gfoot":-0.1853,"gfootL":-0.6205,"ggroin":0.1351,"ggroinL":-0.3715,"ghip":0.225,"ghipL":-0.1464,"gcalf":0.6654,"gcalfL":0.2215,"gquad":0.2714,"gquadL":0.0765,"gback":-0.3088,"gbackL":-0.6517,"gneck":-0.637,"gneckL":-1.0722,"old":-0.4589}}];

// QB +6% WHEN HIS TE IS OUT: OFF (2026-12-16, Jack "anytime the data says to do something, let's do it"). Retest on 184 games 2013-25:
// squared error +1.3%, better in 4 of 13 seasons; 2013-18 (never used to build it) +6.3%. Back on = delete this line.
window.SIM_QB_TE_OUT = false;

// Week-specific confirmations can precede both final injury reports and depth chart changes.
// A newer Out ruling on the named replacement takes priority.
window.QB_WEEKLY_STARTS = {
  16: {
    PHI: { out: 'Joe Milton III', name: 'Tanner McKee', source: 'Sirianni, Dec 22 (94WIP)' },
    PIT: { out: 'Mason Rudolph', name: 'Will Howard', source: 'McCarthy, Dec 21 (Steelers)' },
    NO: { out: 'Tyler Shough', source: 'Moore ruled Shough out Dec 21, next on chart' }
  }
};

// QB_STARTER_NEWS (2026-12-21, Jack 'Update and push live'): the coach named a new starter before the ESPN depth chart moved.
// Puts `qb` on top of the team's chart and swaps the chart-slot line with `was`, which is exactly what the next chart pull does by
// itself (qbChartWindows + build_depth_pool.py). Only acts while ESPN still lists `was` as QB1, so it retires itself. Remove = delete.
window.QB_STARTER_NEWS = {
  PIT: { qb: 'Will Howard', was: 'Mason Rudolph', exp: '2026-12-29', src: 'McCarthy 12-21: Howard starts W16 at CAR, Rudolph out multiple weeks' },
};
(function () {
  var D = window.SIM_DEPTH_2026 && window.SIM_DEPTH_2026.teams, P = window.SIM_DEPTH_POOL || {}, N = window.QB_STARTER_NEWS;
  var today = new Date(+window.SIM_NOW_MS || Date.now()).toISOString().slice(0, 10);
  if (D) Object.keys(N).forEach(function (t) {
    var e = N[t], q = D[t] && D[t].QB;
    if (!q || q[0] !== e.was || q.indexOf(e.qb) < 1 || today > e.exp) return;
    D[t].QB = [e.qb].concat(q.filter(function (n) { return n !== e.qb; }));
    if (P[e.qb] && P[e.was]) { var a = P[e.qb]; P[e.qb] = P[e.was]; P[e.was] = a; }
  });
})();
