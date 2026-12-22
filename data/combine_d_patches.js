// === COMBINE_DATA + D[] patches — extracted from index.html inline block (2026-07-20) ===
// Was the last parser-blocking inline consumer of COMBINE_DATA/D. Now loaded with
// defer AFTER combine_data.js and d.js (document order) and BEFORE app.js, so the
// execution order is identical to the old inline placement. Do not load without defer.
// Fix combine data errors from external file
if (typeof COMBINE_DATA !== 'undefined') {
  // Name-audit cleanup: post-rename, the son's record ("Marvin Harrison Jr.") inherited
  // dad's accolades (pb:8, ap:3, hof:1, dt:IND) from the original mixed record.
  // Strip them and restore father's record under the base name.
  if (COMBINE_DATA['Marvin Harrison Jr.'] && COMBINE_DATA['Marvin Harrison Jr.'].hof) {
    // Save dad's career under the base name
    COMBINE_DATA['Marvin Harrison'] = { yr: 1996, school: 'Syracuse', ht: '6-0', wt: 181, draft: 19, dt: 'IND', pb: 8, ap: 3, hof: 1 };
    // Clean the son's record — keep only his draft info
    COMBINE_DATA['Marvin Harrison Jr.'] = { yr: 2024, school: 'Ohio St.', ht: '6-3', wt: 209, draft: 4, dt: 'ARI' };
  }
  // Travis Hunter: 2025 draft, pick 2 overall — 2-way player, WR for fantasy
  if (!COMBINE_DATA['Travis Hunter']) {
    COMBINE_DATA['Travis Hunter'] = { yr: 2025, school: 'Colorado', pos: 'WR', ht: '6-1', wt: 188, draft: 2, dt: 'JAX' };
  } else {
    // Force critical fields — combine_data.js may have stale values
    const th = COMBINE_DATA['Travis Hunter'];
    th.draft = 2;
    th.yr = 2025;
    th.dt = 'JAX';
    th.pos = 'WR';
    if (!th.ht) th.ht = '6-1';
    if (!th.wt) th.wt = 188;
    if (!th.school) th.school = 'Colorado';
  }
  // Travis Hunter combine/pro day measurables + RAS
  (function() {
    const th = COMBINE_DATA['Travis Hunter'];
    if (!th.forty) th.forty = 4.38;
    if (!th.vert) th.vert = 40.5;
    if (!th.broad) th.broad = 131;
    if (!th.cone) th.cone = 6.74;
    if (!th.ras) th.ras = 9.88;
    if (!th.hand) th.hand = 9.25;
    if (!th.arm) th.arm = 32.5;
  })();
  // Travis Hunter college stats set AFTER college_stats.js loads (see below line ~4380)
  // 2026 prospects missing RAS scores — from ras.football CSV
  if (COMBINE_DATA['Elijah Sarratt'] && !COMBINE_DATA['Elijah Sarratt'].ras) COMBINE_DATA['Elijah Sarratt'].ras = 6.30;
  if (COMBINE_DATA['Behren Morton'] && !COMBINE_DATA['Behren Morton'].ras) COMBINE_DATA['Behren Morton'].ras = 5.40;
  if (COMBINE_DATA['Leon Neal'] && !COMBINE_DATA['Leon Neal'].ras) COMBINE_DATA['Leon Neal'].ras = 2.49;
  if (COMBINE_DATA['Roman Hemby'] && !COMBINE_DATA['Roman Hemby'].ras) COMBINE_DATA['Roman Hemby'].ras = 6.24;
  if (COMBINE_DATA['Roydell Williams'] && !COMBINE_DATA['Roydell Williams'].ras) COMBINE_DATA['Roydell Williams'].ras = 7.01;
  if (COMBINE_DATA['Sebastian Brown'] && !COMBINE_DATA['Sebastian Brown'].ras) COMBINE_DATA['Sebastian Brown'].ras = 4.72;
  // NOTE: PFF apostrophe-name alias fixes live in the pff_grades.js patch block
  // (after the script tag loads), not here.
  // [Name audit] Michael Penix Jr. — d.js, combine_data, college_stats, pff_grades
  // now all use "Michael Penix Jr." consistently. Legacy aliasing no longer needed.
  // === TOP 50 DEVY PROSPECTS (from KTC devy rankings) ===
  // Added with pos and school so they appear in the COLLEGE tab.
  // No draft pick = college-only prospect.
  if (!COMBINE_DATA['Jeremiah Smith']) COMBINE_DATA['Jeremiah Smith'] = { school: 'Ohio St.', pos: 'WR', devy: true, eligYr: 2027 };
  if (!COMBINE_DATA['Malachi Toney']) COMBINE_DATA['Malachi Toney'] = { school: 'Miami (FL)', pos: 'WR', devy: true, eligYr: 2028 };
  if (!COMBINE_DATA['Cam Coleman']) COMBINE_DATA['Cam Coleman'] = { school: 'Texas', pos: 'WR', devy: true, eligYr: 2027 };
  // Ryan Williams — Alabama WR devy. Force overwrite old Virginia Tech RB (2011) from combine_data.js.
  // 2026-09-30: "Ryan Williams" (Alabama WR) now plays as Ryan Coleman-Williams (same ESPN id 5141711) - retired stub: COMBINE_DATA['Ryan Williams'] = { school: 'Alabama', pos: 'WR', devy: true, eligYr: 2027 };
  if (!COMBINE_DATA['Bryant Wesco Jr.']) COMBINE_DATA['Bryant Wesco Jr.'] = { school: 'Clemson', pos: 'WR', devy: true, eligYr: 2027 };
  if (!COMBINE_DATA['Bo Jackson']) COMBINE_DATA['Bo Jackson'] = { school: 'Ohio St.', pos: 'RB', devy: true, eligYr: 2028 };
  if (!COMBINE_DATA['Kewan Lacy']) COMBINE_DATA['Kewan Lacy'] = { school: 'Mississippi', pos: 'RB', devy: true, eligYr: 2027 };
  if (!COMBINE_DATA['Justice Haynes']) COMBINE_DATA['Justice Haynes'] = { school: 'Georgia Tech', pos: 'RB', devy: true, eligYr: 2027 };
  if (!COMBINE_DATA['Hollywood Smothers']) COMBINE_DATA['Hollywood Smothers'] = { school: 'Texas', pos: 'RB', devy: true, eligYr: 2027 };
  if (!COMBINE_DATA['Dante Moore']) COMBINE_DATA['Dante Moore'] = { school: 'Oregon', pos: 'QB', devy: true, eligYr: 2028 };
  if (!COMBINE_DATA['Arch Manning']) COMBINE_DATA['Arch Manning'] = { school: 'Texas', pos: 'QB', devy: true, eligYr: 2027 };
  if (!COMBINE_DATA['Isaac Brown']) COMBINE_DATA['Isaac Brown'] = { school: 'Louisville', pos: 'RB', devy: true, eligYr: 2027 };
  if (!COMBINE_DATA['Mark Fletcher Jr.']) COMBINE_DATA['Mark Fletcher Jr.'] = { school: 'Miami (FL)', pos: 'RB', devy: true, eligYr: 2027 };
  if (!COMBINE_DATA['Jordon Davison']) COMBINE_DATA['Jordon Davison'] = { school: 'Oregon', pos: 'RB', devy: true, eligYr: 2028 };
  if (!COMBINE_DATA['Ryan Wingo']) COMBINE_DATA['Ryan Wingo'] = { school: 'Texas', pos: 'WR', devy: true, eligYr: 2027 };
  if (!COMBINE_DATA['LJ Martin']) COMBINE_DATA['LJ Martin'] = { school: 'BYU', pos: 'RB', devy: true, eligYr: 2027 };
  if (!COMBINE_DATA['Eugene Wilson III']) COMBINE_DATA['Eugene Wilson III'] = { school: 'LSU', pos: 'WR', devy: true, eligYr: 2027 };
  if (!COMBINE_DATA['LaNorris Sellers']) COMBINE_DATA['LaNorris Sellers'] = { school: 'South Carolina', pos: 'QB', devy: true, eligYr: 2028 };
  if (!COMBINE_DATA['Ahmad Hardy']) COMBINE_DATA['Ahmad Hardy'] = { school: 'Missouri', pos: 'RB', devy: true, eligYr: 2027 };
  if (!COMBINE_DATA['Dallas Wilson']) COMBINE_DATA['Dallas Wilson'] = { school: 'Florida', pos: 'WR', devy: true, eligYr: 2028 };
  if (!COMBINE_DATA['Jayce Brown']) COMBINE_DATA['Jayce Brown'] = { school: 'LSU', pos: 'WR', devy: true, eligYr: 2028 };
  if (!COMBINE_DATA['Dakorien Moore']) COMBINE_DATA['Dakorien Moore'] = { school: 'Oregon', pos: 'WR', devy: true, eligYr: 2028 };
  if (!COMBINE_DATA["Trey'Dez Green"]) COMBINE_DATA["Trey'Dez Green"] = { school: 'LSU', pos: 'TE', devy: true, eligYr: 2027 };
  if (!COMBINE_DATA['Nick Marsh']) COMBINE_DATA['Nick Marsh'] = { school: 'Indiana', pos: 'WR', devy: true, eligYr: 2027 };
  if (!COMBINE_DATA['Dierre Hill Jr.']) COMBINE_DATA['Dierre Hill Jr.'] = { school: 'Oregon', pos: 'RB', devy: true, eligYr: 2028 };
  if (!COMBINE_DATA['Nyck Harbor']) COMBINE_DATA['Nyck Harbor'] = { school: 'South Carolina', pos: 'WR', devy: true, eligYr: 2027 };
  if (!COMBINE_DATA['Caleb Hawkins']) COMBINE_DATA['Caleb Hawkins'] = { school: 'Oklahoma St.', pos: 'RB', devy: true, eligYr: 2028 };
  if (!COMBINE_DATA['Brendan Sorsby']) COMBINE_DATA['Brendan Sorsby'] = { school: 'Texas Tech', pos: 'QB', devy: true, eligYr: 2027 };
  if (!COMBINE_DATA['Terrance Carter Jr.']) COMBINE_DATA['Terrance Carter Jr.'] = { school: 'Texas Tech', pos: 'TE', devy: true, eligYr: 2027 };
  if (!COMBINE_DATA['CJ Baxter Jr.']) COMBINE_DATA['CJ Baxter Jr.'] = { school: 'Kentucky', pos: 'RB', devy: true, eligYr: 2027 };
  if (!COMBINE_DATA['Julian Sayin']) COMBINE_DATA['Julian Sayin'] = { school: 'Ohio St.', pos: 'QB', devy: true, eligYr: 2028 };
  if (!COMBINE_DATA['Jaron-Keawe Sagapolutele']) COMBINE_DATA['Jaron-Keawe Sagapolutele'] = { school: 'California', pos: 'QB', devy: true, eligYr: 2028 };
  if (!COMBINE_DATA['Sam Leavitt']) COMBINE_DATA['Sam Leavitt'] = { school: 'LSU', pos: 'QB', devy: true, eligYr: 2027 };
  if (!COMBINE_DATA['Harlem Berry']) COMBINE_DATA['Harlem Berry'] = { school: 'LSU', pos: 'RB', devy: true, eligYr: 2028 };
  if (!COMBINE_DATA['Isaiah Sategna III']) COMBINE_DATA['Isaiah Sategna III'] = { school: 'Oklahoma', pos: 'WR', devy: true, eligYr: 2027 };
  if (!COMBINE_DATA['Dylan Raiola']) COMBINE_DATA['Dylan Raiola'] = { school: 'Oregon', pos: 'QB', devy: true, eligYr: 2028 };
  if (!COMBINE_DATA['Nate Sheppard']) COMBINE_DATA['Nate Sheppard'] = { school: 'Duke', pos: 'RB', devy: true, eligYr: 2028 };
  if (!COMBINE_DATA['Luke Hasz']) COMBINE_DATA['Luke Hasz'] = { school: 'Mississippi', pos: 'TE', devy: true, eligYr: 2028 };
  if (!COMBINE_DATA['Raleek Brown']) COMBINE_DATA['Raleek Brown'] = { school: 'Texas', pos: 'RB', devy: true, eligYr: 2027 };
  if (!COMBINE_DATA['Marcel Reed']) COMBINE_DATA['Marcel Reed'] = { school: 'Texas A&M', pos: 'QB', devy: true, eligYr: 2027 };
  if (!COMBINE_DATA['Kaliq Lockett']) COMBINE_DATA['Kaliq Lockett'] = { school: 'Texas', pos: 'WR', devy: true, eligYr: 2028 };
  if (!COMBINE_DATA['AK Dear']) COMBINE_DATA['AK Dear'] = { school: 'Alabama', pos: 'RB', devy: true, eligYr: 2028 };
  if (!COMBINE_DATA['Tavien St. Clair']) COMBINE_DATA['Tavien St. Clair'] = { school: 'Ohio St.', pos: 'QB', devy: true, eligYr: 2028 };
  if (!COMBINE_DATA['T.J. Moore']) COMBINE_DATA['T.J. Moore'] = { school: 'Clemson', pos: 'WR', devy: true, eligYr: 2027 };
  if (!COMBINE_DATA['Gideon Davidson']) COMBINE_DATA['Gideon Davidson'] = { school: 'Clemson', pos: 'RB', devy: true, eligYr: 2028 };
  if (!COMBINE_DATA['Cam Cook']) COMBINE_DATA['Cam Cook'] = { school: 'West Virginia', pos: 'RB', devy: true, eligYr: 2027 };
  if (!COMBINE_DATA['Bear Bachmeier']) COMBINE_DATA['Bear Bachmeier'] = { school: 'BYU', pos: 'QB', devy: true, eligYr: 2028 };
  if (!COMBINE_DATA['Quincy Porter']) COMBINE_DATA['Quincy Porter'] = { school: 'Notre Dame', pos: 'WR', devy: true, eligYr: 2028 };
  if (!COMBINE_DATA['Josh Hoover']) COMBINE_DATA['Josh Hoover'] = { school: 'Indiana', pos: 'QB', devy: true, eligYr: 2027 };
  if (!COMBINE_DATA['Joshua Moore']) COMBINE_DATA['Joshua Moore'] = { school: 'Miami (FL)', pos: 'WR', devy: true, eligYr: 2028 };
  if (!COMBINE_DATA['Julian Lewis']) COMBINE_DATA['Julian Lewis'] = { school: 'Colorado', pos: 'QB', devy: true, eligYr: 2028 };
  if (!COMBINE_DATA['Luke Reynolds']) COMBINE_DATA['Luke Reynolds'] = { school: 'Virginia Tech', pos: 'TE', devy: true, eligYr: 2027 };
  if (!COMBINE_DATA['Malik Washington (QB)']) COMBINE_DATA['Malik Washington (QB)'] = { school: 'Maryland', pos: 'QB', devy: true, eligYr: 2028 }; // Maryland QB; the plain name is the Dolphins WR
  if (!COMBINE_DATA['Brandon Inniss']) COMBINE_DATA['Brandon Inniss'] = { school: 'Ohio St.', pos: 'WR', devy: true, eligYr: 2027 };
  if (!COMBINE_DATA['Jadan Baugh']) COMBINE_DATA['Jadan Baugh'] = { school: 'Florida', pos: 'RB', devy: true, eligYr: 2027 };
  if (!COMBINE_DATA['Cam Edwards']) COMBINE_DATA['Cam Edwards'] = { school: 'Michigan St.', pos: 'RB', devy: true, eligYr: 2027 };
  if (!COMBINE_DATA['Isaiah Horton']) COMBINE_DATA['Isaiah Horton'] = { school: 'Texas A&M', pos: 'WR', devy: true, eligYr: 2027 };
  if (!COMBINE_DATA['DJ Lagway']) COMBINE_DATA['DJ Lagway'] = { school: 'Baylor', pos: 'QB', devy: true, eligYr: 2028 };
  if (!COMBINE_DATA['Eric Singleton Jr.']) COMBINE_DATA['Eric Singleton Jr.'] = { school: 'Auburn', pos: 'WR', devy: true, eligYr: 2027 };
  if (!COMBINE_DATA['Caden Durham']) COMBINE_DATA['Caden Durham'] = { school: 'LSU', pos: 'RB', devy: true, eligYr: 2027 };
  if (!COMBINE_DATA['Kaelan Chudzinski']) COMBINE_DATA['Kaelan Chudzinski'] = { school: 'Boston College', pos: 'TE', devy: true, eligYr: 2028 };
  if (!COMBINE_DATA['Darian Mensah']) COMBINE_DATA['Darian Mensah'] = { school: 'Miami (FL)', pos: 'QB', devy: true, eligYr: 2027 };
  if (!COMBINE_DATA['Husan Longstreet']) COMBINE_DATA['Husan Longstreet'] = { school: 'LSU', pos: 'QB', devy: true, eligYr: 2028 };
  if (!COMBINE_DATA['Deuce Knight']) COMBINE_DATA['Deuce Knight'] = { school: 'Mississippi', pos: 'QB', devy: true, eligYr: 2028 };
  if (!COMBINE_DATA['Caleb Cunningham']) COMBINE_DATA['Caleb Cunningham'] = { school: 'Mississippi', pos: 'WR', devy: true, eligYr: 2028 };
  if (!COMBINE_DATA['John Mateer']) COMBINE_DATA['John Mateer'] = { school: 'Oklahoma', pos: 'QB', devy: true, eligYr: 2027 };
  if (!COMBINE_DATA['CJ Carr']) COMBINE_DATA['CJ Carr'] = { school: 'Notre Dame', pos: 'QB', devy: true, eligYr: 2027 };
  if (!COMBINE_DATA['Byrum Brown']) COMBINE_DATA['Byrum Brown'] = { school: 'Auburn', pos: 'QB', devy: true, eligYr: 2027 };
  if (!COMBINE_DATA['Jordan Marshall']) COMBINE_DATA['Jordan Marshall'] = { school: 'Michigan', pos: 'RB', devy: true, eligYr: 2027 };
  if (!COMBINE_DATA['Danny Scudero']) COMBINE_DATA['Danny Scudero'] = { school: 'Colorado', pos: 'WR', devy: true, eligYr: 2027 };
  if (!COMBINE_DATA['Talyn Taylor']) COMBINE_DATA['Talyn Taylor'] = { school: 'Georgia', pos: 'WR', devy: true, eligYr: 2028 };
  if (!COMBINE_DATA['Nico Iamaleava']) COMBINE_DATA['Nico Iamaleava'] = { school: 'UCLA', pos: 'QB', devy: true, eligYr: 2028 };
  if (!COMBINE_DATA['Quinton Martin Jr.']) COMBINE_DATA['Quinton Martin Jr.'] = { school: 'Penn St.', pos: 'RB', devy: true, eligYr: 2027 };
  if (!COMBINE_DATA['Quinten Joyner']) COMBINE_DATA['Quinten Joyner'] = { school: 'Texas Tech', pos: 'RB', devy: true, eligYr: 2028 };
  if (!COMBINE_DATA['Linkon Cure']) COMBINE_DATA['Linkon Cure'] = { school: 'Kansas St.', pos: 'TE', devy: true, eligYr: 2028 };
  if (!COMBINE_DATA['Nic Anderson']) COMBINE_DATA['Nic Anderson'] = { school: 'Kentucky', pos: 'WR', devy: true, eligYr: 2027 };
  if (!COMBINE_DATA['Naeem Burroughs']) COMBINE_DATA['Naeem Burroughs'] = { school: 'Clemson', pos: 'WR', devy: true, eligYr: 2028 };
  if (!COMBINE_DATA['Bryce Underwood']) COMBINE_DATA['Bryce Underwood'] = { school: 'Michigan', pos: 'QB', devy: true, eligYr: 2028 };
  if (!COMBINE_DATA['Jayden Maiava']) COMBINE_DATA['Jayden Maiava'] = { school: 'USC', pos: 'QB', devy: true, eligYr: 2027 };
  if (!COMBINE_DATA['Andrew Marsh']) COMBINE_DATA['Andrew Marsh'] = { school: 'Michigan', pos: 'WR', devy: true, eligYr: 2028 };
  if (!COMBINE_DATA['Elyiss Williams']) COMBINE_DATA['Elyiss Williams'] = { school: 'Georgia', pos: 'TE', devy: true, eligYr: 2028 };
  if (!COMBINE_DATA['Dilin Jones']) COMBINE_DATA['Dilin Jones'] = { school: 'LSU', pos: 'RB', devy: true, eligYr: 2027 };
  if (!COMBINE_DATA['Ousmane Kromah']) COMBINE_DATA['Ousmane Kromah'] = { school: 'Florida St.', pos: 'RB', devy: true, eligYr: 2028 };
  if (!COMBINE_DATA['Kenny Johnson']) COMBINE_DATA['Kenny Johnson'] = { school: 'Texas Tech', pos: 'WR', devy: true, eligYr: 2027 };
  // 2026-12-21: Taylor Tatum left football for baseball (Michigan, Aug 2026) - retired stub: if (!COMBINE_DATA['Taylor Tatum']) COMBINE_DATA['Taylor Tatum'] = { school: 'Michigan', pos: 'RB', devy: true, eligYr: 2027 };
  if (!COMBINE_DATA['Jerrick Gibson']) COMBINE_DATA['Jerrick Gibson'] = { school: 'Purdue', pos: 'RB', devy: true, eligYr: 2027 };
  if (!COMBINE_DATA['Micah Hudson']) COMBINE_DATA['Micah Hudson'] = { school: 'Texas Tech', pos: 'WR', devy: true, eligYr: 2027 };
  if (!COMBINE_DATA['Demond Williams Jr.']) COMBINE_DATA['Demond Williams Jr.'] = { school: 'Washington', pos: 'QB', devy: true, eligYr: 2028 };
  if (!COMBINE_DATA['Perry Thompson']) COMBINE_DATA['Perry Thompson'] = { school: 'Minnesota', pos: 'WR', devy: true, eligYr: 2027 };
  if (!COMBINE_DATA['Nate Frazier']) COMBINE_DATA['Nate Frazier'] = { school: 'Georgia', pos: 'RB', devy: true, eligYr: 2027 };
  if (!COMBINE_DATA['Kam Davis']) COMBINE_DATA['Kam Davis'] = { school: 'Liberty', pos: 'RB', devy: true, eligYr: 2027 };
  if (!COMBINE_DATA['Joshisa Trader']) COMBINE_DATA['Joshisa Trader'] = { school: 'NC State', pos: 'WR', devy: true, eligYr: 2027 };
  if (!COMBINE_DATA['CJ Bailey']) COMBINE_DATA['CJ Bailey'] = { school: 'NC State', pos: 'QB', devy: true, eligYr: 2028 };
  // === NFLDRAFTBUZZ 2027 DATA UPDATE ===
  // --- New 2027 devy prospects ---
  if (!COMBINE_DATA['Barion Brown']) COMBINE_DATA['Barion Brown'] = { school: 'Kentucky', pos: 'WR', devy: true, eligYr: 2027, ht: '5-11', wt: 177 };
  if (!COMBINE_DATA['Braylon Staley']) COMBINE_DATA['Braylon Staley'] = { school: 'Tennessee', pos: 'WR', devy: true, eligYr: 2027, ht: '6-0', wt: 190 };
  if (!COMBINE_DATA['Corey Kiner']) COMBINE_DATA['Corey Kiner'] = { school: 'LSU', pos: 'RB', devy: true, eligYr: 2027, ht: '5-9', wt: 209 };
  // 2026-09-30 retired: Dane Key signed with DEN as a 2026 UDFA (Sleeper) - if (!COMBINE_DATA['Dane Key']) COMBINE_DATA['Dane Key'] = { school: 'Kentucky', pos: 'WR', devy: true, eligYr:
  if (!COMBINE_DATA['Ian Strong']) COMBINE_DATA['Ian Strong'] = { school: 'California', pos: 'WR', devy: true, eligYr: 2027, ht: '6-3', wt: 211 };
  if (!COMBINE_DATA['Johntay Cook II']) COMBINE_DATA['Johntay Cook II'] = { school: 'Mississippi', pos: 'WR', devy: true, eligYr: 2027, ht: '6-0', wt: 198 };
  if (!COMBINE_DATA['Mario Craver']) COMBINE_DATA['Mario Craver'] = { school: 'Mississippi St.', pos: 'WR', devy: true, eligYr: 2027, ht: '5-9', wt: 165 };
  if (!COMBINE_DATA['Mike Matthews']) COMBINE_DATA['Mike Matthews'] = { school: 'Tennessee', pos: 'WR', devy: true, eligYr: 2027, ht: '6-1', wt: 200 };
  // Moliki Matavao — already drafted by NO (Saints), not devy. Do NOT add devy COMBINE_DATA.
  // --- Measurables updates (ht/wt from NFLDraftBuzz) ---
  if (COMBINE_DATA['Arch Manning']) { COMBINE_DATA['Arch Manning'].ht='6-4'; COMBINE_DATA['Arch Manning'].wt=219; }
  if (COMBINE_DATA['Brandon Inniss']) { COMBINE_DATA['Brandon Inniss'].ht='6-0'; COMBINE_DATA['Brandon Inniss'].wt=199; }
  if (COMBINE_DATA['Bryant Wesco Jr.']) { COMBINE_DATA['Bryant Wesco Jr.'].ht='6-2'; COMBINE_DATA['Bryant Wesco Jr.'].wt=185; }
  if (COMBINE_DATA['Cam Coleman']) { COMBINE_DATA['Cam Coleman'].ht='6-3'; COMBINE_DATA['Cam Coleman'].wt=201; }
  if (COMBINE_DATA['DJ Lagway']) { COMBINE_DATA['DJ Lagway'].ht='6-3'; COMBINE_DATA['DJ Lagway'].wt=247; }
  if (COMBINE_DATA['Dante Moore']) { COMBINE_DATA['Dante Moore'].ht='6-3'; COMBINE_DATA['Dante Moore'].wt=206; }
  if (COMBINE_DATA['Dylan Raiola']) { COMBINE_DATA['Dylan Raiola'].ht='6-3'; COMBINE_DATA['Dylan Raiola'].wt=230; }
  if (COMBINE_DATA['Eugene Wilson III']) { COMBINE_DATA['Eugene Wilson III'].ht='5-10'; COMBINE_DATA['Eugene Wilson III'].wt=194; }
  if (COMBINE_DATA['Isaac Brown']) { COMBINE_DATA['Isaac Brown'].ht='5-9'; COMBINE_DATA['Isaac Brown'].wt=190; }
  if (COMBINE_DATA['Jadan Baugh']) { COMBINE_DATA['Jadan Baugh'].ht='6-1'; COMBINE_DATA['Jadan Baugh'].wt=231; }
  if (COMBINE_DATA['Jeremiah Smith']) { COMBINE_DATA['Jeremiah Smith'].ht='6-3'; COMBINE_DATA['Jeremiah Smith'].wt=223; }
  if (COMBINE_DATA['John Mateer']) { COMBINE_DATA['John Mateer'].ht='6-1'; COMBINE_DATA['John Mateer'].wt=224; }
  if (COMBINE_DATA['Jordan Marshall']) { COMBINE_DATA['Jordan Marshall'].ht='5-11'; COMBINE_DATA['Jordan Marshall'].wt=216; }
  if (COMBINE_DATA['Julian Sayin']) { COMBINE_DATA['Julian Sayin'].ht='6-1'; COMBINE_DATA['Julian Sayin'].wt=208; }
  if (COMBINE_DATA['Justice Haynes']) { COMBINE_DATA['Justice Haynes'].ht='5-11'; COMBINE_DATA['Justice Haynes'].wt=210; }
  if (COMBINE_DATA['Kewan Lacy']) { COMBINE_DATA['Kewan Lacy'].ht='5-11'; COMBINE_DATA['Kewan Lacy'].wt=200; }
  if (COMBINE_DATA['LaNorris Sellers']) { COMBINE_DATA['LaNorris Sellers'].ht='6-3'; COMBINE_DATA['LaNorris Sellers'].wt=240; }
  if (COMBINE_DATA['Luke Reynolds']) { COMBINE_DATA['Luke Reynolds'].ht='6-4'; COMBINE_DATA['Luke Reynolds'].wt=250; }
  if (COMBINE_DATA['Nate Frazier']) { COMBINE_DATA['Nate Frazier'].ht='5-10'; COMBINE_DATA['Nate Frazier'].wt=210; }
  if (COMBINE_DATA['Nic Anderson']) { COMBINE_DATA['Nic Anderson'].ht='6-4'; COMBINE_DATA['Nic Anderson'].wt=208; }
  if (COMBINE_DATA['Nick Marsh']) { COMBINE_DATA['Nick Marsh'].ht='6-3'; COMBINE_DATA['Nick Marsh'].wt=203; }
  if (COMBINE_DATA['Nico Iamaleava']) { COMBINE_DATA['Nico Iamaleava'].ht='6-6'; COMBINE_DATA['Nico Iamaleava'].wt=215; }
  if (COMBINE_DATA['Nyck Harbor']) { COMBINE_DATA['Nyck Harbor'].ht='6-5'; COMBINE_DATA['Nyck Harbor'].wt=235; }
  // 2026-09-30 retired (Ryan Coleman-Williams): if (COMBINE_DATA['Ryan Williams']) { COMBINE_DATA['Ryan Williams'].ht='6-0'; COMBINE_DATA['Ryan Will
  if (COMBINE_DATA['Ryan Wingo']) { COMBINE_DATA['Ryan Wingo'].ht='6-2'; COMBINE_DATA['Ryan Wingo'].wt=214; }
  if (COMBINE_DATA['Sam Leavitt']) { COMBINE_DATA['Sam Leavitt'].ht='6-2'; COMBINE_DATA['Sam Leavitt'].wt=205; }
  if (COMBINE_DATA['T.J. Moore']) { COMBINE_DATA['T.J. Moore'].ht='6-3'; COMBINE_DATA['T.J. Moore'].wt=200; }
  if (COMBINE_DATA["Trey'Dez Green"]) { COMBINE_DATA["Trey'Dez Green"].ht='6-7'; COMBINE_DATA["Trey'Dez Green"].wt=240; }
  // --- Projected draft capital (NFLDraftBuzz, Apr 2026) -> draftProj ONLY when nothing newer exists (2026-09-30: was writing .draft, overriding the weekly consensus draftProj) ---
  if (COMBINE_DATA['Jeremiah Smith'] && COMBINE_DATA['Jeremiah Smith'].draft == null && COMBINE_DATA['Jeremiah Smith'].draftProj == null) COMBINE_DATA['Jeremiah Smith'].draftProj = 3;
  if (COMBINE_DATA['Arch Manning'] && COMBINE_DATA['Arch Manning'].draft == null && COMBINE_DATA['Arch Manning'].draftProj == null) COMBINE_DATA['Arch Manning'].draftProj = 7;
  if (COMBINE_DATA['Nate Frazier'] && COMBINE_DATA['Nate Frazier'].draft == null && COMBINE_DATA['Nate Frazier'].draftProj == null) COMBINE_DATA['Nate Frazier'].draftProj = 7;
  if (COMBINE_DATA['Bryant Wesco Jr.'] && COMBINE_DATA['Bryant Wesco Jr.'].draft == null && COMBINE_DATA['Bryant Wesco Jr.'].draftProj == null) COMBINE_DATA['Bryant Wesco Jr.'].draftProj = 16;
  if (COMBINE_DATA['Cam Coleman'] && COMBINE_DATA['Cam Coleman'].draft == null && COMBINE_DATA['Cam Coleman'].draftProj == null) COMBINE_DATA['Cam Coleman'].draftProj = 16;
  // 2026-09-30: "Ryan Williams" (Alabama WR) now plays as Ryan Coleman-Williams (same ESPN id 5141711) - retired stub: if (COMBINE_DATA['Ryan Williams'] && COMBINE_DATA['Ryan Williams'].draft == null && COMBINE_DATA['Ryan Williams'].draftP
  if (COMBINE_DATA['T.J. Moore'] && COMBINE_DATA['T.J. Moore'].draft == null && COMBINE_DATA['T.J. Moore'].draftProj == null) COMBINE_DATA['T.J. Moore'].draftProj = 16;
  if (COMBINE_DATA['Mario Craver'] && COMBINE_DATA['Mario Craver'].draft == null && COMBINE_DATA['Mario Craver'].draftProj == null) COMBINE_DATA['Mario Craver'].draftProj = 28;
  if (COMBINE_DATA['Ryan Wingo'] && COMBINE_DATA['Ryan Wingo'].draft == null && COMBINE_DATA['Ryan Wingo'].draftProj == null) COMBINE_DATA['Ryan Wingo'].draftProj = 36;
  if (COMBINE_DATA['Mike Matthews'] && COMBINE_DATA['Mike Matthews'].draft == null && COMBINE_DATA['Mike Matthews'].draftProj == null) COMBINE_DATA['Mike Matthews'].draftProj = 36;
  if (COMBINE_DATA['Kewan Lacy'] && COMBINE_DATA['Kewan Lacy'].draft == null && COMBINE_DATA['Kewan Lacy'].draftProj == null) COMBINE_DATA['Kewan Lacy'].draftProj = 48;
  if (COMBINE_DATA['Isaac Brown'] && COMBINE_DATA['Isaac Brown'].draft == null && COMBINE_DATA['Isaac Brown'].draftProj == null) COMBINE_DATA['Isaac Brown'].draftProj = 58;
  if (COMBINE_DATA['Braylon Staley'] && COMBINE_DATA['Braylon Staley'].draft == null && COMBINE_DATA['Braylon Staley'].draftProj == null) COMBINE_DATA['Braylon Staley'].draftProj = 58;
  if (COMBINE_DATA['Ian Strong'] && COMBINE_DATA['Ian Strong'].draft == null && COMBINE_DATA['Ian Strong'].draftProj == null) COMBINE_DATA['Ian Strong'].draftProj = 80;
  if (COMBINE_DATA['Jadan Baugh'] && COMBINE_DATA['Jadan Baugh'].draft == null && COMBINE_DATA['Jadan Baugh'].draftProj == null) COMBINE_DATA['Jadan Baugh'].draftProj = 80;
  if (COMBINE_DATA['John Mateer'] && COMBINE_DATA['John Mateer'].draft == null && COMBINE_DATA['John Mateer'].draftProj == null) COMBINE_DATA['John Mateer'].draftProj = 80;
  if (COMBINE_DATA['Jordan Marshall'] && COMBINE_DATA['Jordan Marshall'].draft == null && COMBINE_DATA['Jordan Marshall'].draftProj == null) COMBINE_DATA['Jordan Marshall'].draftProj = 80;
  if (COMBINE_DATA['Nick Marsh'] && COMBINE_DATA['Nick Marsh'].draft == null && COMBINE_DATA['Nick Marsh'].draftProj == null) COMBINE_DATA['Nick Marsh'].draftProj = 80;
  if (COMBINE_DATA['Sam Leavitt'] && COMBINE_DATA['Sam Leavitt'].draft == null && COMBINE_DATA['Sam Leavitt'].draftProj == null) COMBINE_DATA['Sam Leavitt'].draftProj = 80;
  if (COMBINE_DATA["Trey'Dez Green"] && COMBINE_DATA["Trey'Dez Green"].draft == null && COMBINE_DATA["Trey'Dez Green"].draftProj == null) COMBINE_DATA["Trey'Dez Green"].draftProj = 80;
  if (COMBINE_DATA['Eugene Wilson III'] && COMBINE_DATA['Eugene Wilson III'].draft == null && COMBINE_DATA['Eugene Wilson III'].draftProj == null) COMBINE_DATA['Eugene Wilson III'].draftProj = 112;
  if (COMBINE_DATA['Justice Haynes'] && COMBINE_DATA['Justice Haynes'].draft == null && COMBINE_DATA['Justice Haynes'].draftProj == null) COMBINE_DATA['Justice Haynes'].draftProj = 112;
  if (COMBINE_DATA['Nyck Harbor'] && COMBINE_DATA['Nyck Harbor'].draft == null && COMBINE_DATA['Nyck Harbor'].draftProj == null) COMBINE_DATA['Nyck Harbor'].draftProj = 112;
  if (COMBINE_DATA['Luke Reynolds'] && COMBINE_DATA['Luke Reynolds'].draft == null && COMBINE_DATA['Luke Reynolds'].draftProj == null) COMBINE_DATA['Luke Reynolds'].draftProj = 144;
  if (COMBINE_DATA['Nic Anderson'] && COMBINE_DATA['Nic Anderson'].draft == null && COMBINE_DATA['Nic Anderson'].draftProj == null) COMBINE_DATA['Nic Anderson'].draftProj = 144;
  if (COMBINE_DATA['Brandon Inniss'] && COMBINE_DATA['Brandon Inniss'].draft == null && COMBINE_DATA['Brandon Inniss'].draftProj == null) COMBINE_DATA['Brandon Inniss'].draftProj = 176;
  if (COMBINE_DATA['Corey Kiner'] && COMBINE_DATA['Corey Kiner'].draft == null && COMBINE_DATA['Corey Kiner'].draftProj == null) COMBINE_DATA['Corey Kiner'].draftProj = 208;
  // 2026-09-30 retired: Dane Key signed with DEN as a 2026 UDFA (Sleeper) - if (COMBINE_DATA['Dane Key'] && COMBINE_DATA['Dane Key'].draft == null && COMBINE_DATA['Dane Key'].draftProj =
  if (COMBINE_DATA['Johntay Cook II'] && COMBINE_DATA['Johntay Cook II'].draft == null && COMBINE_DATA['Johntay Cook II'].draftProj == null) COMBINE_DATA['Johntay Cook II'].draftProj = 208;
  if (COMBINE_DATA['Barion Brown'] && COMBINE_DATA['Barion Brown'].draft == null && COMBINE_DATA['Barion Brown'].draftProj == null) COMBINE_DATA['Barion Brown'].draftProj = 'U';
  // Moliki Matavao — in NFL, no draft projection needed
  // --- Projected forty times (NFLDraftBuzz, Apr 2026) -> fortyProj (2026-09-30: was writing .forty as if official; the model synthesizes a PROJECTED RAS from fortyProj) ---
  // These set baseline values. Admin edits via bio editor persist to Firestore
  // and will override these on page load (prospect_bio collection loads after this).
  if (COMBINE_DATA['Jeremiah Smith'] && !COMBINE_DATA['Jeremiah Smith'].forty && !COMBINE_DATA['Jeremiah Smith'].ras && !COMBINE_DATA['Jeremiah Smith'].fortyProj) { COMBINE_DATA['Jeremiah Smith'].fortyProj = 4.32; COMBINE_DATA['Jeremiah Smith'].fortyProjSrc = 'NFL Draft Buzz (Apr 2026)'; }
  if (COMBINE_DATA['Cam Coleman'] && !COMBINE_DATA['Cam Coleman'].forty && !COMBINE_DATA['Cam Coleman'].ras && !COMBINE_DATA['Cam Coleman'].fortyProj) { COMBINE_DATA['Cam Coleman'].fortyProj = 4.42; COMBINE_DATA['Cam Coleman'].fortyProjSrc = 'NFL Draft Buzz (Apr 2026)'; }
  // 2026-09-30: "Ryan Williams" (Alabama WR) now plays as Ryan Coleman-Williams (same ESPN id 5141711) - retired stub: if (COMBINE_DATA['Ryan Williams'] && !COMBINE_DATA['Ryan Williams'].forty && !COMBINE_DATA['Ryan Williams'].ras && !COMB
  if (COMBINE_DATA['Ryan Wingo'] && !COMBINE_DATA['Ryan Wingo'].forty && !COMBINE_DATA['Ryan Wingo'].ras && !COMBINE_DATA['Ryan Wingo'].fortyProj) { COMBINE_DATA['Ryan Wingo'].fortyProj = 4.36; COMBINE_DATA['Ryan Wingo'].fortyProjSrc = 'NFL Draft Buzz (Apr 2026)'; }
  if (COMBINE_DATA['Bryant Wesco Jr.'] && !COMBINE_DATA['Bryant Wesco Jr.'].forty && !COMBINE_DATA['Bryant Wesco Jr.'].ras && !COMBINE_DATA['Bryant Wesco Jr.'].fortyProj) { COMBINE_DATA['Bryant Wesco Jr.'].fortyProj = 4.40; COMBINE_DATA['Bryant Wesco Jr.'].fortyProjSrc = 'NFL Draft Buzz (Apr 2026)'; }
  if (COMBINE_DATA['Nick Marsh'] && !COMBINE_DATA['Nick Marsh'].forty && !COMBINE_DATA['Nick Marsh'].ras && !COMBINE_DATA['Nick Marsh'].fortyProj) { COMBINE_DATA['Nick Marsh'].fortyProj = 4.38; COMBINE_DATA['Nick Marsh'].fortyProjSrc = 'NFL Draft Buzz (Apr 2026)'; }
  if (COMBINE_DATA['Brandon Inniss'] && !COMBINE_DATA['Brandon Inniss'].forty && !COMBINE_DATA['Brandon Inniss'].ras && !COMBINE_DATA['Brandon Inniss'].fortyProj) { COMBINE_DATA['Brandon Inniss'].fortyProj = 4.38; COMBINE_DATA['Brandon Inniss'].fortyProjSrc = 'NFL Draft Buzz (Apr 2026)'; }
  if (COMBINE_DATA['Eugene Wilson III'] && !COMBINE_DATA['Eugene Wilson III'].forty && !COMBINE_DATA['Eugene Wilson III'].ras && !COMBINE_DATA['Eugene Wilson III'].fortyProj) { COMBINE_DATA['Eugene Wilson III'].fortyProj = 4.43; COMBINE_DATA['Eugene Wilson III'].fortyProjSrc = 'NFL Draft Buzz (Apr 2026)'; }
  if (COMBINE_DATA['Nyck Harbor'] && !COMBINE_DATA['Nyck Harbor'].forty && !COMBINE_DATA['Nyck Harbor'].ras && !COMBINE_DATA['Nyck Harbor'].fortyProj) { COMBINE_DATA['Nyck Harbor'].fortyProj = 4.24; COMBINE_DATA['Nyck Harbor'].fortyProjSrc = 'NFL Draft Buzz (Apr 2026)'; }
  if (COMBINE_DATA['T.J. Moore'] && !COMBINE_DATA['T.J. Moore'].forty && !COMBINE_DATA['T.J. Moore'].ras && !COMBINE_DATA['T.J. Moore'].fortyProj) { COMBINE_DATA['T.J. Moore'].fortyProj = 4.42; COMBINE_DATA['T.J. Moore'].fortyProjSrc = 'NFL Draft Buzz (Apr 2026)'; }
  if (COMBINE_DATA['Eric Singleton Jr.'] && !COMBINE_DATA['Eric Singleton Jr.'].forty && !COMBINE_DATA['Eric Singleton Jr.'].ras && !COMBINE_DATA['Eric Singleton Jr.'].fortyProj) { COMBINE_DATA['Eric Singleton Jr.'].fortyProj = 4.34; COMBINE_DATA['Eric Singleton Jr.'].fortyProjSrc = 'NFL Draft Buzz (Apr 2026)'; }
  if (COMBINE_DATA['Nic Anderson'] && !COMBINE_DATA['Nic Anderson'].forty && !COMBINE_DATA['Nic Anderson'].ras && !COMBINE_DATA['Nic Anderson'].fortyProj) { COMBINE_DATA['Nic Anderson'].fortyProj = 4.52; COMBINE_DATA['Nic Anderson'].fortyProjSrc = 'NFL Draft Buzz (Apr 2026)'; }
  if (COMBINE_DATA['Barion Brown'] && !COMBINE_DATA['Barion Brown'].forty && !COMBINE_DATA['Barion Brown'].ras && !COMBINE_DATA['Barion Brown'].fortyProj) { COMBINE_DATA['Barion Brown'].fortyProj = 4.40; COMBINE_DATA['Barion Brown'].fortyProjSrc = 'NFL Draft Buzz (Apr 2026)'; }
  // 2026-09-30 retired: Dane Key signed with DEN as a 2026 UDFA (Sleeper) - if (COMBINE_DATA['Dane Key'] && !COMBINE_DATA['Dane Key'].forty && !COMBINE_DATA['Dane Key'].ras && !COMBINE_D
  if (COMBINE_DATA['Mario Craver'] && !COMBINE_DATA['Mario Craver'].forty && !COMBINE_DATA['Mario Craver'].ras && !COMBINE_DATA['Mario Craver'].fortyProj) { COMBINE_DATA['Mario Craver'].fortyProj = 4.25; COMBINE_DATA['Mario Craver'].fortyProjSrc = 'NFL Draft Buzz (Apr 2026)'; }
  if (COMBINE_DATA['Braylon Staley'] && !COMBINE_DATA['Braylon Staley'].forty && !COMBINE_DATA['Braylon Staley'].ras && !COMBINE_DATA['Braylon Staley'].fortyProj) { COMBINE_DATA['Braylon Staley'].fortyProj = 4.34; COMBINE_DATA['Braylon Staley'].fortyProjSrc = 'NFL Draft Buzz (Apr 2026)'; }
  if (COMBINE_DATA['Mike Matthews'] && !COMBINE_DATA['Mike Matthews'].forty && !COMBINE_DATA['Mike Matthews'].ras && !COMBINE_DATA['Mike Matthews'].fortyProj) { COMBINE_DATA['Mike Matthews'].fortyProj = 4.41; COMBINE_DATA['Mike Matthews'].fortyProjSrc = 'NFL Draft Buzz (Apr 2026)'; }
  if (COMBINE_DATA['Ian Strong'] && !COMBINE_DATA['Ian Strong'].forty && !COMBINE_DATA['Ian Strong'].ras && !COMBINE_DATA['Ian Strong'].fortyProj) { COMBINE_DATA['Ian Strong'].fortyProj = 4.60; COMBINE_DATA['Ian Strong'].fortyProjSrc = 'NFL Draft Buzz (Apr 2026)'; }
  if (COMBINE_DATA['Johntay Cook II'] && !COMBINE_DATA['Johntay Cook II'].forty && !COMBINE_DATA['Johntay Cook II'].ras && !COMBINE_DATA['Johntay Cook II'].fortyProj) { COMBINE_DATA['Johntay Cook II'].fortyProj = 4.40; COMBINE_DATA['Johntay Cook II'].fortyProjSrc = 'NFL Draft Buzz (Apr 2026)'; }
  if (COMBINE_DATA['Julian Sayin'] && !COMBINE_DATA['Julian Sayin'].forty && !COMBINE_DATA['Julian Sayin'].ras && !COMBINE_DATA['Julian Sayin'].fortyProj) { COMBINE_DATA['Julian Sayin'].fortyProj = 4.70; COMBINE_DATA['Julian Sayin'].fortyProjSrc = 'NFL Draft Buzz (Apr 2026)'; }
  if (COMBINE_DATA['Dante Moore'] && !COMBINE_DATA['Dante Moore'].forty && !COMBINE_DATA['Dante Moore'].ras && !COMBINE_DATA['Dante Moore'].fortyProj) { COMBINE_DATA['Dante Moore'].fortyProj = 4.90; COMBINE_DATA['Dante Moore'].fortyProjSrc = 'NFL Draft Buzz (Apr 2026)'; }
  if (COMBINE_DATA['Arch Manning'] && !COMBINE_DATA['Arch Manning'].forty && !COMBINE_DATA['Arch Manning'].ras && !COMBINE_DATA['Arch Manning'].fortyProj) { COMBINE_DATA['Arch Manning'].fortyProj = 4.62; COMBINE_DATA['Arch Manning'].fortyProjSrc = 'NFL Draft Buzz (Apr 2026)'; }
  if (COMBINE_DATA['Nico Iamaleava'] && !COMBINE_DATA['Nico Iamaleava'].forty && !COMBINE_DATA['Nico Iamaleava'].ras && !COMBINE_DATA['Nico Iamaleava'].fortyProj) { COMBINE_DATA['Nico Iamaleava'].fortyProj = 4.75; COMBINE_DATA['Nico Iamaleava'].fortyProjSrc = 'NFL Draft Buzz (Apr 2026)'; }
  if (COMBINE_DATA['LaNorris Sellers'] && !COMBINE_DATA['LaNorris Sellers'].forty && !COMBINE_DATA['LaNorris Sellers'].ras && !COMBINE_DATA['LaNorris Sellers'].fortyProj) { COMBINE_DATA['LaNorris Sellers'].fortyProj = 4.55; COMBINE_DATA['LaNorris Sellers'].fortyProjSrc = 'NFL Draft Buzz (Apr 2026)'; }
  if (COMBINE_DATA['John Mateer'] && !COMBINE_DATA['John Mateer'].forty && !COMBINE_DATA['John Mateer'].ras && !COMBINE_DATA['John Mateer'].fortyProj) { COMBINE_DATA['John Mateer'].fortyProj = 4.65; COMBINE_DATA['John Mateer'].fortyProjSrc = 'NFL Draft Buzz (Apr 2026)'; }
  if (COMBINE_DATA['Sam Leavitt'] && !COMBINE_DATA['Sam Leavitt'].forty && !COMBINE_DATA['Sam Leavitt'].ras && !COMBINE_DATA['Sam Leavitt'].fortyProj) { COMBINE_DATA['Sam Leavitt'].fortyProj = 4.65; COMBINE_DATA['Sam Leavitt'].fortyProjSrc = 'NFL Draft Buzz (Apr 2026)'; }
  if (COMBINE_DATA['DJ Lagway'] && !COMBINE_DATA['DJ Lagway'].forty && !COMBINE_DATA['DJ Lagway'].ras && !COMBINE_DATA['DJ Lagway'].fortyProj) { COMBINE_DATA['DJ Lagway'].fortyProj = 4.65; COMBINE_DATA['DJ Lagway'].fortyProjSrc = 'NFL Draft Buzz (Apr 2026)'; }
  if (COMBINE_DATA['Dylan Raiola'] && !COMBINE_DATA['Dylan Raiola'].forty && !COMBINE_DATA['Dylan Raiola'].ras && !COMBINE_DATA['Dylan Raiola'].fortyProj) { COMBINE_DATA['Dylan Raiola'].fortyProj = 4.80; COMBINE_DATA['Dylan Raiola'].fortyProjSrc = 'NFL Draft Buzz (Apr 2026)'; }
  if (COMBINE_DATA['Josh Hoover'] && !COMBINE_DATA['Josh Hoover'].forty && !COMBINE_DATA['Josh Hoover'].ras && !COMBINE_DATA['Josh Hoover'].fortyProj) { COMBINE_DATA['Josh Hoover'].fortyProj = 4.90; COMBINE_DATA['Josh Hoover'].fortyProjSrc = 'NFL Draft Buzz (Apr 2026)'; }
  if (COMBINE_DATA['Darian Mensah'] && !COMBINE_DATA['Darian Mensah'].forty && !COMBINE_DATA['Darian Mensah'].ras && !COMBINE_DATA['Darian Mensah'].fortyProj) { COMBINE_DATA['Darian Mensah'].fortyProj = 4.75; COMBINE_DATA['Darian Mensah'].fortyProjSrc = 'NFL Draft Buzz (Apr 2026)'; }
  if (COMBINE_DATA['CJ Carr'] && !COMBINE_DATA['CJ Carr'].forty && !COMBINE_DATA['CJ Carr'].ras && !COMBINE_DATA['CJ Carr'].fortyProj) { COMBINE_DATA['CJ Carr'].fortyProj = 4.70; COMBINE_DATA['CJ Carr'].fortyProjSrc = 'NFL Draft Buzz (Apr 2026)'; }
  if (COMBINE_DATA['Nate Frazier'] && !COMBINE_DATA['Nate Frazier'].forty && !COMBINE_DATA['Nate Frazier'].ras && !COMBINE_DATA['Nate Frazier'].fortyProj) { COMBINE_DATA['Nate Frazier'].fortyProj = 4.35; COMBINE_DATA['Nate Frazier'].fortyProjSrc = 'NFL Draft Buzz (Apr 2026)'; }
  if (COMBINE_DATA['Justice Haynes'] && !COMBINE_DATA['Justice Haynes'].forty && !COMBINE_DATA['Justice Haynes'].ras && !COMBINE_DATA['Justice Haynes'].fortyProj) { COMBINE_DATA['Justice Haynes'].fortyProj = 4.49; COMBINE_DATA['Justice Haynes'].fortyProjSrc = 'NFL Draft Buzz (Apr 2026)'; }
  if (COMBINE_DATA['Isaac Brown'] && !COMBINE_DATA['Isaac Brown'].forty && !COMBINE_DATA['Isaac Brown'].ras && !COMBINE_DATA['Isaac Brown'].fortyProj) { COMBINE_DATA['Isaac Brown'].fortyProj = 4.48; COMBINE_DATA['Isaac Brown'].fortyProjSrc = 'NFL Draft Buzz (Apr 2026)'; }
  if (COMBINE_DATA['Kewan Lacy'] && !COMBINE_DATA['Kewan Lacy'].forty && !COMBINE_DATA['Kewan Lacy'].ras && !COMBINE_DATA['Kewan Lacy'].fortyProj) { COMBINE_DATA['Kewan Lacy'].fortyProj = 4.48; COMBINE_DATA['Kewan Lacy'].fortyProjSrc = 'NFL Draft Buzz (Apr 2026)'; }
  if (COMBINE_DATA['Jordan Marshall'] && !COMBINE_DATA['Jordan Marshall'].forty && !COMBINE_DATA['Jordan Marshall'].ras && !COMBINE_DATA['Jordan Marshall'].fortyProj) { COMBINE_DATA['Jordan Marshall'].fortyProj = 4.42; COMBINE_DATA['Jordan Marshall'].fortyProjSrc = 'NFL Draft Buzz (Apr 2026)'; }
  if (COMBINE_DATA['Jadan Baugh'] && !COMBINE_DATA['Jadan Baugh'].forty && !COMBINE_DATA['Jadan Baugh'].ras && !COMBINE_DATA['Jadan Baugh'].fortyProj) { COMBINE_DATA['Jadan Baugh'].fortyProj = 4.46; COMBINE_DATA['Jadan Baugh'].fortyProjSrc = 'NFL Draft Buzz (Apr 2026)'; }
  if (COMBINE_DATA['Quinten Joyner'] && !COMBINE_DATA['Quinten Joyner'].forty && !COMBINE_DATA['Quinten Joyner'].ras && !COMBINE_DATA['Quinten Joyner'].fortyProj) { COMBINE_DATA['Quinten Joyner'].fortyProj = 4.47; COMBINE_DATA['Quinten Joyner'].fortyProjSrc = 'NFL Draft Buzz (Apr 2026)'; }
  if (COMBINE_DATA['Corey Kiner'] && !COMBINE_DATA['Corey Kiner'].forty && !COMBINE_DATA['Corey Kiner'].ras && !COMBINE_DATA['Corey Kiner'].fortyProj) { COMBINE_DATA['Corey Kiner'].fortyProj = 4.57; COMBINE_DATA['Corey Kiner'].fortyProjSrc = 'NFL Draft Buzz (Apr 2026)'; }
  if (COMBINE_DATA['Raleek Brown'] && !COMBINE_DATA['Raleek Brown'].forty && !COMBINE_DATA['Raleek Brown'].ras && !COMBINE_DATA['Raleek Brown'].fortyProj) { COMBINE_DATA['Raleek Brown'].fortyProj = 4.32; COMBINE_DATA['Raleek Brown'].fortyProjSrc = 'NFL Draft Buzz (Apr 2026)'; }
  if (COMBINE_DATA['LJ Martin'] && !COMBINE_DATA['LJ Martin'].forty && !COMBINE_DATA['LJ Martin'].ras && !COMBINE_DATA['LJ Martin'].fortyProj) { COMBINE_DATA['LJ Martin'].fortyProj = 4.46; COMBINE_DATA['LJ Martin'].fortyProjSrc = 'NFL Draft Buzz (Apr 2026)'; }
  if (COMBINE_DATA["Trey'Dez Green"] && !COMBINE_DATA["Trey'Dez Green"].forty && !COMBINE_DATA["Trey'Dez Green"].ras && !COMBINE_DATA["Trey'Dez Green"].fortyProj) { COMBINE_DATA["Trey'Dez Green"].fortyProj = 4.65; COMBINE_DATA["Trey'Dez Green"].fortyProjSrc = 'NFL Draft Buzz (Apr 2026)'; }
  if (COMBINE_DATA['Luke Reynolds'] && !COMBINE_DATA['Luke Reynolds'].forty && !COMBINE_DATA['Luke Reynolds'].ras && !COMBINE_DATA['Luke Reynolds'].fortyProj) { COMBINE_DATA['Luke Reynolds'].fortyProj = 4.50; COMBINE_DATA['Luke Reynolds'].fortyProjSrc = 'NFL Draft Buzz (Apr 2026)'; }
  if (COMBINE_DATA['Luke Hasz'] && !COMBINE_DATA['Luke Hasz'].forty && !COMBINE_DATA['Luke Hasz'].ras && !COMBINE_DATA['Luke Hasz'].fortyProj) { COMBINE_DATA['Luke Hasz'].fortyProj = 4.68; COMBINE_DATA['Luke Hasz'].fortyProjSrc = 'NFL Draft Buzz (Apr 2026)'; }
  // === END NFLDRAFTBUZZ UPDATE ===
  if (!COMBINE_DATA['Keelon Russell']) COMBINE_DATA['Keelon Russell'] = { school: 'Alabama', pos: 'QB', devy: true, eligYr: 2028 };
  if (!COMBINE_DATA['Kamario Taylor']) COMBINE_DATA['Kamario Taylor'] = { school: 'Mississippi St.', pos: 'QB', devy: true, eligYr: 2028 }; // 2026-09-30 (Jack): KTC devy #100, MSST true freshman 2025
  // 2026-12-21: 2028 players the boards were missing - the 2028 big board's top 100 (NFL Draft Buzz) plus everyone it ranks who is on the KTC devy list.
  if (!COMBINE_DATA['Kaleb Edwards']) COMBINE_DATA['Kaleb Edwards'] = { school: 'Alabama', pos: 'TE', devy: true, eligYr: 2028 };
  if (!COMBINE_DATA['Nolan James Jr.']) COMBINE_DATA['Nolan James Jr.'] = { school: 'Notre Dame', pos: 'RB', devy: true, eligYr: 2028 };
  if (!COMBINE_DATA['Donovan Olugbode']) COMBINE_DATA['Donovan Olugbode'] = { school: 'Missouri', pos: 'WR', devy: true, eligYr: 2028 };
  if (!COMBINE_DATA['Marshall Pritchett']) COMBINE_DATA['Marshall Pritchett'] = { school: 'Alabama', pos: 'TE', devy: true, eligYr: 2028 };
  if (!COMBINE_DATA['JJ Buchanan']) COMBINE_DATA['JJ Buchanan'] = { school: 'Michigan', pos: 'WR', devy: true, eligYr: 2028 };
  if (!COMBINE_DATA['Vernell Brown III']) COMBINE_DATA['Vernell Brown III'] = { school: 'Florida', pos: 'WR', devy: true, eligYr: 2028 };
  if (!COMBINE_DATA['Daunte Bacheyie']) COMBINE_DATA['Daunte Bacheyie'] = { school: 'Syracuse', pos: 'TE', devy: true, eligYr: 2028 };
  if (!COMBINE_DATA['Kiotti Armstrong']) COMBINE_DATA['Kiotti Armstrong'] = { school: 'Texas A&M', pos: 'TE', devy: true, eligYr: 2028 };
  if (!COMBINE_DATA['Jeffrey Overton Jr.']) COMBINE_DATA['Jeffrey Overton Jr.'] = { school: 'Virginia Tech', pos: 'RB', devy: true, eligYr: 2028 };
  if (!COMBINE_DATA['Nick Townsend']) COMBINE_DATA['Nick Townsend'] = { school: 'Texas', pos: 'TE', devy: true, eligYr: 2028 };
  if (!COMBINE_DATA['DaSaahn Brame']) COMBINE_DATA['DaSaahn Brame'] = { school: 'Tennessee', pos: 'TE', devy: true, eligYr: 2028 };
  if (!COMBINE_DATA['Lotzeir Brooks']) COMBINE_DATA['Lotzeir Brooks'] = { school: 'Alabama', pos: 'WR', devy: true, eligYr: 2028 };
  if (!COMBINE_DATA['Braden Atkinson']) COMBINE_DATA['Braden Atkinson'] = { school: 'Oregon St.', pos: 'QB', devy: true, eligYr: 2028 };
  if (!COMBINE_DATA['Shekai Mills-Knight']) COMBINE_DATA['Shekai Mills-Knight'] = { school: 'Mississippi', pos: 'RB', devy: true, eligYr: 2028 };
  if (!COMBINE_DATA['Tanook Hines']) COMBINE_DATA['Tanook Hines'] = { school: 'USC', pos: 'WR', devy: true, eligYr: 2028 };
  if (!COMBINE_DATA['Davian Jackson']) COMBINE_DATA['Davian Jackson'] = { school: 'Texas State', pos: 'RB', devy: true, eligYr: 2028 };
  if (!COMBINE_DATA['Jaylin Carter']) COMBINE_DATA['Jaylin Carter'] = { school: 'Memphis', pos: 'RB', devy: true, eligYr: 2028 };
  if (!COMBINE_DATA['Winston Watkins Jr.']) COMBINE_DATA['Winston Watkins Jr.'] = { school: 'LSU', pos: 'WR', devy: true, eligYr: 2028 };
  if (!COMBINE_DATA['Michael Terry III']) COMBINE_DATA['Michael Terry III'] = { school: 'Texas', pos: 'RB', devy: true, eligYr: 2028 };
  if (!COMBINE_DATA['Aidan Chiles']) COMBINE_DATA['Aidan Chiles'] = { school: 'Northwestern', pos: 'QB', devy: true, eligYr: 2028 };
  if (!COMBINE_DATA['Dezmen Roebuck']) COMBINE_DATA['Dezmen Roebuck'] = { school: 'Washington', pos: 'WR', devy: true, eligYr: 2028 };
  if (!COMBINE_DATA['Jaime Ffrench Jr.']) COMBINE_DATA['Jaime Ffrench Jr.'] = { school: 'Michigan', pos: 'WR', devy: true, eligYr: 2028 };
  if (!COMBINE_DATA['Ethan Davis']) COMBINE_DATA['Ethan Davis'] = { school: 'Tennessee', pos: 'TE', devy: true, eligYr: 2028 };

  // === DEVY DRAFT YEAR CLEANUP ===
  // 2026-09-30: 21 stubs still said eligYr 2026 although every one of them is on a 2026 college roster (CFBD) -> 2027.
  // combine_data.js may have stale data for devy players (missing devy flag, wrong yr).
  // Force devy:true, eligYr, and yr on ALL known devy players regardless of combine_data.js values.
  (function() {
    var cb;
    // 2026-12-21 class update - moved from 2027 to 2028 (here, in the stubs above and in combine_data.js).
    // yrAt = date of the move: app.js _bioLoad ignores a class year typed in on the site before it.
    [// announced they are returning
      'Dante Moore', 'LaNorris Sellers', 'Demond Williams Jr.', 'Julian Sayin', 'Lincoln Kienholz', 'Nico Iamaleava', 'Dylan Raiola',
      'Fluff Bothwell', 'Caleb Komolafe', 'Griffin Wilde', "Que'Sean Brown", 'Luke Hasz', 'Caleb Odom', 'Benjamin Brahmer',
      // entering the transfer portal
      'DJ Lagway', 'Drake Lindsey', 'CJ Bailey', 'Quintrevion Wisner', 'Yannick Smith', 'Jayce Brown', 'Quinten Joyner',
      // high school class of 2025, too young for the 2027 draft
      'Tavien St. Clair', 'Caleb Hawkins', 'Dierre Hill Jr.', 'Ousmane Kromah'
    ].forEach(function(n) { if (COMBINE_DATA[n]) COMBINE_DATA[n].yrAt = '2026-12-21'; });
    // Cam Edwards is the Michigan St. RB (was the Western Illinois WR of the same name).
    cb=COMBINE_DATA['Jeremiah Smith']; if(cb){cb.devy=true;cb.eligYr=2027;cb.yr=2027;}
    cb=COMBINE_DATA['Malachi Toney']; if(cb){cb.devy=true;cb.eligYr=2028;cb.yr=2028;}
    cb=COMBINE_DATA['Cam Coleman']; if(cb){cb.devy=true;cb.eligYr=2027;cb.yr=2027;}
  // 2026-09-30: "Ryan Williams" (Alabama WR) now plays as Ryan Coleman-Williams (same ESPN id 5141711) - retired stub: cb=COMBINE_DATA['Ryan Williams']; if(cb){cb.devy=true;cb.eligYr=2027;cb.yr=2027;}
    cb=COMBINE_DATA['Bryant Wesco Jr.']; if(cb){cb.devy=true;cb.eligYr=2027;cb.yr=2027;}
    cb=COMBINE_DATA['Bo Jackson']; if(cb){cb.devy=true;cb.eligYr=2028;cb.yr=2028;cb.pos='RB';cb.school='Ohio St.';delete cb.pb;delete cb.dt;delete cb.draft;} // devy Bo Jackson (Ohio St. RB, 2028) overwrites the 1986 Auburn legend's stub - same precedent as Ryan Williams
    cb=COMBINE_DATA['Jackson Harris']; if(cb){cb.devy=true;cb.eligYr=2027;cb.yr=2027;cb.pos='WR';cb.school='LSU';delete cb.ras;if(cb.draftProj==null)cb.draftProj=30;} // devy Jackson Harris (Stanford -> Hawai'i -> LSU WR, 2027) overwrites the 2019 Georgia TE stub (RAS 8.77) - same precedent as Bo Jackson
    cb=COMBINE_DATA['Kewan Lacy']; if(cb){cb.devy=true;cb.eligYr=2027;cb.yr=2027;}
    cb=COMBINE_DATA['Justice Haynes']; if(cb){cb.devy=true;cb.eligYr=2027;cb.yr=2027;}
    cb=COMBINE_DATA['Hollywood Smothers']; if(cb){cb.devy=true;cb.eligYr=2027;cb.yr=2027;}
    cb=COMBINE_DATA['Dante Moore']; if(cb){cb.devy=true;cb.eligYr=2028;cb.yr=2028;}
    cb=COMBINE_DATA['Arch Manning']; if(cb){cb.devy=true;cb.eligYr=2027;cb.yr=2027;}
    cb=COMBINE_DATA['Isaac Brown']; if(cb){cb.devy=true;cb.eligYr=2027;cb.yr=2027;}
    cb=COMBINE_DATA['Mark Fletcher Jr.']; if(cb){cb.devy=true;cb.eligYr=2027;cb.yr=2027;}
    cb=COMBINE_DATA['Jordon Davison']; if(cb){cb.devy=true;cb.eligYr=2028;cb.yr=2028;}
    cb=COMBINE_DATA['Ryan Wingo']; if(cb){cb.devy=true;cb.eligYr=2027;cb.yr=2027;}
    cb=COMBINE_DATA['LJ Martin']; if(cb){cb.devy=true;cb.eligYr=2027;cb.yr=2027;}
    cb=COMBINE_DATA['Eugene Wilson III']; if(cb){cb.devy=true;cb.eligYr=2027;cb.yr=2027;}
    cb=COMBINE_DATA['LaNorris Sellers']; if(cb){cb.devy=true;cb.eligYr=2028;cb.yr=2028;}
    cb=COMBINE_DATA['Ahmad Hardy']; if(cb){cb.devy=true;cb.eligYr=2027;cb.yr=2027;}
    cb=COMBINE_DATA['Dallas Wilson']; if(cb){cb.devy=true;cb.eligYr=2028;cb.yr=2028;}
    cb=COMBINE_DATA['Kamario Taylor']; if(cb){cb.devy=true;cb.eligYr=2028;cb.yr=2028;}
    cb=COMBINE_DATA['Jayce Brown']; if(cb){cb.devy=true;cb.eligYr=2028;cb.yr=2028;}
    cb=COMBINE_DATA['Dakorien Moore']; if(cb){cb.devy=true;cb.eligYr=2028;cb.yr=2028;}
    cb=COMBINE_DATA["Trey'Dez Green"]; if(cb){cb.devy=true;cb.eligYr=2027;cb.yr=2027;}
    cb=COMBINE_DATA['Nick Marsh']; if(cb){cb.devy=true;cb.eligYr=2027;cb.yr=2027;}
    cb=COMBINE_DATA['Brandon Inniss']; if(cb){cb.devy=true;cb.eligYr=2027;cb.yr=2027;}
    cb=COMBINE_DATA['Brendan Sorsby']; if(cb){cb.devy=true;cb.eligYr=2027;cb.yr=2027;}
    cb=COMBINE_DATA['Terrance Carter Jr.']; if(cb){cb.devy=true;cb.eligYr=2027;cb.yr=2027;}
    cb=COMBINE_DATA['Micah Hudson']; if(cb){cb.devy=true;cb.eligYr=2027;cb.yr=2027;}
    cb=COMBINE_DATA['Quinten Joyner']; if(cb){cb.devy=true;cb.eligYr=2028;cb.yr=2028;}
    cb=COMBINE_DATA['Jerrick Gibson']; if(cb){cb.devy=true;cb.eligYr=2027;cb.yr=2027;}
    cb=COMBINE_DATA['Bryce Underwood']; if(cb){cb.devy=true;cb.eligYr=2028;cb.yr=2028;}
    cb=COMBINE_DATA['Isaiah Sategna III']; if(cb){cb.devy=true;cb.eligYr=2027;cb.yr=2027;}
    cb=COMBINE_DATA['Caden Durham']; if(cb){cb.devy=true;cb.eligYr=2027;cb.yr=2027;}
    cb=COMBINE_DATA['Nate Frazier']; if(cb){cb.devy=true;cb.eligYr=2027;cb.yr=2027;}
    cb=COMBINE_DATA['Luke Hasz']; if(cb){cb.devy=true;cb.eligYr=2028;cb.yr=2028;}
    cb=COMBINE_DATA['Raleek Brown']; if(cb){cb.devy=true;cb.eligYr=2027;cb.yr=2027;}
    cb=COMBINE_DATA['Marcel Reed']; if(cb){cb.devy=true;cb.eligYr=2027;cb.yr=2027;}
    cb=COMBINE_DATA['Julian Sayin']; if(cb){cb.devy=true;cb.eligYr=2028;cb.yr=2028;}
    cb=COMBINE_DATA['Dylan Raiola']; if(cb){cb.devy=true;cb.eligYr=2028;cb.yr=2028;}
    cb=COMBINE_DATA['Cam Cook']; if(cb){cb.devy=true;cb.eligYr=2027;cb.yr=2027;}
    cb=COMBINE_DATA['Nico Iamaleava']; if(cb){cb.devy=true;cb.eligYr=2028;cb.yr=2028;}
    cb=COMBINE_DATA['Josh Hoover']; if(cb){cb.devy=true;cb.eligYr=2027;cb.yr=2027;}
    cb=COMBINE_DATA['Byrum Brown']; if(cb){cb.devy=true;cb.eligYr=2027;cb.yr=2027;}
    cb=COMBINE_DATA['DJ Lagway']; if(cb){cb.devy=true;cb.eligYr=2028;cb.yr=2028;}
    cb=COMBINE_DATA['John Mateer']; if(cb){cb.devy=true;cb.eligYr=2027;cb.yr=2027;}
    cb=COMBINE_DATA['CJ Bailey']; if(cb){cb.devy=true;cb.eligYr=2028;cb.yr=2028;}
    cb=COMBINE_DATA['Demond Williams Jr.']; if(cb){cb.devy=true;cb.eligYr=2028;cb.yr=2028;}
    cb=COMBINE_DATA['Isaiah Horton']; if(cb){cb.devy=true;cb.eligYr=2027;cb.yr=2027;}
    cb=COMBINE_DATA['Caleb Cunningham']; if(cb){cb.devy=true;cb.eligYr=2028;cb.yr=2028;}
    cb=COMBINE_DATA['Eric Singleton Jr.']; if(cb){cb.devy=true;cb.eligYr=2027;cb.yr=2027;}
    cb=COMBINE_DATA['Deuce Knight']; if(cb){cb.devy=true;cb.eligYr=2028;cb.yr=2028;}
    cb=COMBINE_DATA['Darian Mensah']; if(cb){cb.devy=true;cb.eligYr=2027;cb.yr=2027;}
    cb=COMBINE_DATA['CJ Carr']; if(cb){cb.devy=true;cb.eligYr=2027;cb.yr=2027;} // 2024 HS class, on the 2027 consensus board (fixed 2026-09-30)
    cb=COMBINE_DATA['Julian Lewis']; if(cb){cb.devy=true;cb.eligYr=2028;cb.yr=2028;}
    cb=COMBINE_DATA['Tavien St. Clair']; if(cb){cb.devy=true;cb.eligYr=2028;cb.yr=2028;}
    cb=COMBINE_DATA['Keelon Russell']; if(cb){cb.devy=true;cb.eligYr=2028;cb.yr=2028;}
    cb=COMBINE_DATA['T.J. Moore']; if(cb){cb.devy=true;cb.eligYr=2027;cb.yr=2027;}
    cb=COMBINE_DATA['Quincy Porter']; if(cb){cb.devy=true;cb.eligYr=2028;cb.yr=2028;}
    cb=COMBINE_DATA['Kaliq Lockett']; if(cb){cb.devy=true;cb.eligYr=2028;cb.yr=2028;}
    cb=COMBINE_DATA['Andrew Marsh']; if(cb){cb.devy=true;cb.eligYr=2028;cb.yr=2028;}
    cb=COMBINE_DATA['Talyn Taylor']; if(cb){cb.devy=true;cb.eligYr=2028;cb.yr=2028;}
    cb=COMBINE_DATA['Jordan Marshall']; if(cb){cb.devy=true;cb.eligYr=2027;cb.yr=2027;}
    // 2026-12-21: Taylor Tatum left football for baseball (Michigan, Aug 2026) - retired stub: cb=COMBINE_DATA['Taylor Tatum']; if(cb){cb.devy=true;cb.eligYr=2027;cb.yr=2027;}
    cb=COMBINE_DATA['Jadan Baugh']; if(cb){cb.devy=true;cb.eligYr=2027;cb.yr=2027;}
    cb=COMBINE_DATA['Dierre Hill Jr.']; if(cb){cb.devy=true;cb.eligYr=2028;cb.yr=2028;}
    cb=COMBINE_DATA['Harlem Berry']; if(cb){cb.devy=true;cb.eligYr=2028;cb.yr=2028;}
    cb=COMBINE_DATA['Nate Sheppard']; if(cb){cb.devy=true;cb.eligYr=2028;cb.yr=2028;}
    cb=COMBINE_DATA['Caleb Hawkins']; if(cb){cb.devy=true;cb.eligYr=2028;cb.yr=2028;}
    cb=COMBINE_DATA['Ousmane Kromah']; if(cb){cb.devy=true;cb.eligYr=2028;cb.yr=2028;}
    cb=COMBINE_DATA['Gideon Davidson']; if(cb){cb.devy=true;cb.eligYr=2028;cb.yr=2028;}
    cb=COMBINE_DATA['Sam Leavitt']; if(cb){cb.devy=true;cb.eligYr=2027;cb.yr=2027;}
    cb=COMBINE_DATA['Jayden Maiava']; if(cb){cb.devy=true;cb.eligYr=2027;cb.yr=2027;}
    cb=COMBINE_DATA['Braylon Staley']; if(cb){cb.devy=true;cb.eligYr=2027;cb.yr=2027;}
    cb=COMBINE_DATA['Ian Strong']; if(cb){cb.devy=true;cb.eligYr=2027;cb.yr=2027;}
    cb=COMBINE_DATA['Johntay Cook II']; if(cb){cb.devy=true;cb.eligYr=2027;cb.yr=2027;}
    cb=COMBINE_DATA['Mario Craver']; if(cb){cb.devy=true;cb.eligYr=2027;cb.yr=2027;}
    cb=COMBINE_DATA['Mike Matthews']; if(cb){cb.devy=true;cb.eligYr=2027;cb.yr=2027;}
  })();

  // === NAME COLLISION FIXES: Veterans appearing in wrong draft class ===
  // Deebo Samuel was drafted in 2019 — combine_data.js may have wrong yr
  if (COMBINE_DATA['Deebo Samuel']) COMBINE_DATA['Deebo Samuel'].yr = 2019;

  // === 2026 DRAFT CLASS ADDITIONS ===
  if (!COMBINE_DATA['KC Concepcion']) COMBINE_DATA['KC Concepcion'] = { school: 'Texas A&M', pos: 'WR', yr: 2026 };
  if (COMBINE_DATA['KC Concepcion'] && !COMBINE_DATA['KC Concepcion'].pos) COMBINE_DATA['KC Concepcion'].pos = 'WR';
  if (!COMBINE_DATA['Jaydn Ott']) COMBINE_DATA['Jaydn Ott'] = { school: 'Oklahoma', pos: 'RB', yr: 2026 };
  if (COMBINE_DATA['Jaydn Ott']) COMBINE_DATA['Jaydn Ott'].school = 'Oklahoma';
  if (COMBINE_DATA['Jaydn Ott'] && !COMBINE_DATA['Jaydn Ott'].pos) COMBINE_DATA['Jaydn Ott'].pos = 'RB';
  if (!COMBINE_DATA["Ja'Kobi Lane"]) COMBINE_DATA["Ja'Kobi Lane"] = { school: 'USC', pos: 'WR', yr: 2026, ht: '6-1', wt: 200 };
  if (!COMBINE_DATA['Mike Washington Jr.']) COMBINE_DATA['Mike Washington Jr.'] = { school: 'Arkansas', pos: 'RB', yr: 2026 };
  if (COMBINE_DATA['Mike Washington Jr.'] && !COMBINE_DATA['Mike Washington Jr.'].pos) COMBINE_DATA['Mike Washington Jr.'].pos = 'RB';
  COMBINE_DATA['Justin Joly'] = Object.assign({ school: 'NC State', pos: 'TE', yr: 2026, ht: '6-4', wt: 241 }, COMBINE_DATA['Justin Joly']);
  if (!COMBINE_DATA['John Michael Gyllenborg']) COMBINE_DATA['John Michael Gyllenborg'] = { school: 'Wyoming', pos: 'WR', yr: 2026 };
  if (COMBINE_DATA['John Michael Gyllenborg'] && !COMBINE_DATA['John Michael Gyllenborg'].pos) COMBINE_DATA['John Michael Gyllenborg'].pos = 'WR';
  if (!COMBINE_DATA['Jam Miller']) COMBINE_DATA['Jam Miller'] = { school: 'Alabama', pos: 'RB', yr: 2026 };
  if (COMBINE_DATA['Jam Miller'] && !COMBINE_DATA['Jam Miller'].pos) COMBINE_DATA['Jam Miller'].pos = 'RB';
  // Harold Fannin Jr. — TE, not WR. Fix pos in both name variants.
  if (COMBINE_DATA['Harold Fannin']) COMBINE_DATA['Harold Fannin'].pos = 'TE';
  if (COMBINE_DATA['Harold Fannin Jr.']) COMBINE_DATA['Harold Fannin Jr.'].pos = 'TE';
  if (!COMBINE_DATA['Gunner Gray']) COMBINE_DATA['Gunner Gray'] = { school: 'Buffalo', pos: 'QB', yr: 2026, ht: '6-2', wt: 215 };
  // 2026 class — defaults that fill in missing fields without nuking what
  // data/combine_data.js already provides (draft, dt, ras, etc.). The inline
  // version is a fallback only — anything already in combine_data.js wins.
  COMBINE_DATA['Chris Bell'] = Object.assign({ school: 'Louisville', pos: 'WR', yr: 2026, ht: '6-2', wt: 220 }, COMBINE_DATA['Chris Bell']);
  COMBINE_DATA['Antonio Williams'] = Object.assign({ school: 'Clemson', pos: 'WR', yr: 2026, ht: '5-11', wt: 187, forty: 4.41 }, COMBINE_DATA['Antonio Williams']);
  COMBINE_DATA["De'Zhaun Stribling"] = Object.assign({ school: 'Ole Miss', pos: 'WR', yr: 2026 }, COMBINE_DATA["De'Zhaun Stribling"]);
  COMBINE_DATA['Carson Beck'] = Object.assign({ school: 'Miami', pos: 'QB', yr: 2026, ht: '6-4', wt: 220 }, COMBINE_DATA['Carson Beck']);
  COMBINE_DATA['CJ Daniels'] = Object.assign({ school: 'Miami', pos: 'WR', yr: 2026, ht: '6-2', wt: 202 }, COMBINE_DATA['CJ Daniels']);
  COMBINE_DATA['Seth McGowan'] = Object.assign({ school: 'Kentucky', pos: 'RB', yr: 2026, ht: '5-11', wt: 215 }, COMBINE_DATA['Seth McGowan']);
  COMBINE_DATA['Reggie Virgil'] = Object.assign({ school: 'Texas Tech', pos: 'WR', yr: 2026 }, COMBINE_DATA['Reggie Virgil']);
  COMBINE_DATA['Jack Endries'] = Object.assign({ school: 'Texas', pos: 'TE', yr: 2026, ht: '6-4', wt: 245, forty: 4.62 }, COMBINE_DATA['Jack Endries']);
  COMBINE_DATA['Max Klare'] = Object.assign({ school: 'Ohio State', pos: 'TE', yr: 2026, ht: '6-4', wt: 246 }, COMBINE_DATA['Max Klare']);
  // --- 2026 class additions from PROSPECTS-rankings.csv ---
  if (!COMBINE_DATA['Jeremiyah Love']) COMBINE_DATA['Jeremiyah Love'] = { school: 'Notre Dame', pos: 'RB', ht: '6-0', wt: 214, devy: true, eligYr: 2026, yr: 2026 };
  if (!COMBINE_DATA['Makai Lemon']) COMBINE_DATA['Makai Lemon'] = { school: 'USC', pos: 'WR', ht: '5-11', wt: 195, devy: true, eligYr: 2026, yr: 2026 };
  if (!COMBINE_DATA['Carnell Tate']) COMBINE_DATA['Carnell Tate'] = { school: 'Ohio State', pos: 'WR', devy: true, eligYr: 2026, yr: 2026 };
  if (!COMBINE_DATA['Jordyn Tyson']) COMBINE_DATA['Jordyn Tyson'] = { school: 'Arizona State', pos: 'WR', ht: '6-2', wt: 200, devy: true, eligYr: 2026, yr: 2026 };
  if (!COMBINE_DATA['Kenyon Sadiq']) COMBINE_DATA['Kenyon Sadiq'] = { school: 'Oregon', pos: 'TE', ht: '6-3', wt: 245, devy: true, eligYr: 2026, yr: 2026 };
  // Omar Cooper Jr. lives under "Omar Cooper Jr." in data/combine_data.js with full combine (forty:4.42, ras:8.85, draftProj:25). Removed no-suffix stub (was shadowing).
  if (!COMBINE_DATA['Jadarian Price']) COMBINE_DATA['Jadarian Price'] = { school: 'Notre Dame', pos: 'RB', ht: '5-11', wt: 209, devy: true, eligYr: 2026, yr: 2026 };
  if (!COMBINE_DATA['Denzel Boston']) COMBINE_DATA['Denzel Boston'] = { school: 'Washington', pos: 'WR', ht: '6-4', wt: 209, devy: true, eligYr: 2026, yr: 2026 };
  if (!COMBINE_DATA['Jonah Coleman']) COMBINE_DATA['Jonah Coleman'] = { school: 'Arizona', pos: 'RB', devy: true, eligYr: 2026, yr: 2026 };
  if (!COMBINE_DATA['Fernando Mendoza']) COMBINE_DATA['Fernando Mendoza'] = { school: 'California', pos: 'QB', devy: true, eligYr: 2026, yr: 2026 };
  if (!COMBINE_DATA['Eli Stowers']) COMBINE_DATA['Eli Stowers'] = { school: 'New Mexico State', pos: 'TE', devy: true, eligYr: 2026, yr: 2026 };
  // [REMOVED] 'Chris Brazzell' duplicate — the canonical record is 'Chris Brazzell II' (has CS, weekly, school=Tennessee).
  if (!COMBINE_DATA['Kaytron Allen']) COMBINE_DATA['Kaytron Allen'] = { school: 'Penn State', pos: 'RB', ht: '5-11', wt: 217, devy: true, eligYr: 2026, yr: 2026 };
  if (!COMBINE_DATA['Germie Bernard']) COMBINE_DATA['Germie Bernard'] = { school: 'Alabama', pos: 'WR', ht: '6-1', wt: 204, devy: true, eligYr: 2026, yr: 2026 };
  if (!COMBINE_DATA['Emmett Johnson']) COMBINE_DATA['Emmett Johnson'] = { school: 'Nebraska', pos: 'RB', ht: '5-11', wt: 200, devy: true, eligYr: 2026, yr: 2026 };
  if (!COMBINE_DATA['Zachariah Branch']) COMBINE_DATA['Zachariah Branch'] = { school: 'Georgia', pos: 'WR', ht: '5-10', wt: 180, devy: true, eligYr: 2026, yr: 2026 };
  if (!COMBINE_DATA['Ted Hurst']) COMBINE_DATA['Ted Hurst'] = { school: 'Georgia State', pos: 'WR', devy: true, eligYr: 2026, yr: 2026 };
  if (!COMBINE_DATA['Nicholas Singleton']) COMBINE_DATA['Nicholas Singleton'] = { school: 'Penn State', pos: 'RB', devy: true, eligYr: 2026, yr: 2026 };
  if (!COMBINE_DATA['Skyler Bell']) COMBINE_DATA['Skyler Bell'] = { school: 'UConn', pos: 'WR', devy: true, eligYr: 2026, yr: 2026 };
  if (!COMBINE_DATA['Ty Simpson']) COMBINE_DATA['Ty Simpson'] = { school: 'Alabama', pos: 'QB', devy: true, eligYr: 2026, yr: 2026 };
  if (!COMBINE_DATA['Bryce Lance']) COMBINE_DATA['Bryce Lance'] = { school: 'North Dakota State', pos: 'WR', devy: true, eligYr: 2026, yr: 2026 };
  if (!COMBINE_DATA['Eric McAlister']) COMBINE_DATA['Eric McAlister'] = { school: 'Boise State', pos: 'WR', devy: true, eligYr: 2026, yr: 2026 };
  if (!COMBINE_DATA['Demond Claiborne']) COMBINE_DATA['Demond Claiborne'] = { school: 'Wake Forest', pos: 'RB', ht: '5-10', wt: 195, devy: true, eligYr: 2026, yr: 2026 };
  if (!COMBINE_DATA['Dean Connors']) COMBINE_DATA['Dean Connors'] = { school: 'Houston', pos: 'RB', ht: '6-0', wt: 206, devy: true, eligYr: 2026, yr: 2026 };
  if (!COMBINE_DATA['Oscar Delp']) COMBINE_DATA['Oscar Delp'] = { school: 'Georgia', pos: 'TE', ht: '6-5', wt: 245, devy: true, eligYr: 2026, yr: 2026 };
  if (!COMBINE_DATA['Eli Raridon']) COMBINE_DATA['Eli Raridon'] = { school: 'Notre Dame', pos: 'TE', ht: '6-7', wt: 251, devy: true, eligYr: 2026, yr: 2026 };
  if (!COMBINE_DATA["Le'Veon Moss"]) COMBINE_DATA["Le'Veon Moss"] = { school: 'Texas A&M', pos: 'RB', ht: '5-11', wt: 210, devy: true, eligYr: 2026, yr: 2026 };
  if (!COMBINE_DATA['Michael Trigg']) COMBINE_DATA['Michael Trigg'] = { school: 'Baylor', pos: 'TE', ht: '6-4', wt: 240, devy: true, eligYr: 2026, yr: 2026 };
  if (!COMBINE_DATA["J'Mari Taylor"]) COMBINE_DATA["J'Mari Taylor"] = { school: 'North Carolina Central', pos: 'RB', devy: true, eligYr: 2026, yr: 2026 };
  if (!COMBINE_DATA['Malachi Fields']) COMBINE_DATA['Malachi Fields'] = { school: 'Notre Dame', pos: 'WR', ht: '6-4', wt: 223, devy: true, eligYr: 2026, yr: 2026 };
  if (!COMBINE_DATA['Eli Heidenreich']) COMBINE_DATA['Eli Heidenreich'] = { school: 'Navy', pos: 'WR', ht: '6-0', wt: 206, devy: true, eligYr: 2026, yr: 2026 };
  if (!COMBINE_DATA['Adam Randall']) COMBINE_DATA['Adam Randall'] = { school: 'Clemson', pos: 'RB', ht: '6-2', wt: 230, devy: true, eligYr: 2026, yr: 2026 };
  if (!COMBINE_DATA['Deion Burks']) COMBINE_DATA['Deion Burks'] = { school: 'Oklahoma', pos: 'WR', ht: '5-9', wt: 188, devy: true, eligYr: 2026, yr: 2026 };
  if (!COMBINE_DATA['Drew Allar']) COMBINE_DATA['Drew Allar'] = { school: 'Penn State', pos: 'QB', ht: '6-5', wt: 235, devy: true, eligYr: 2026, yr: 2026 };
  if (!COMBINE_DATA['Desmond Reid']) COMBINE_DATA['Desmond Reid'] = { school: 'Pittsburgh', pos: 'RB', ht: '5-8', wt: 175, devy: true, eligYr: 2026, yr: 2026 };
  if (!COMBINE_DATA['Brenen Thompson']) COMBINE_DATA['Brenen Thompson'] = { school: 'Mississippi State', pos: 'WR', devy: true, eligYr: 2026, yr: 2026 };
  if (!COMBINE_DATA['Kaelon Black']) COMBINE_DATA['Kaelon Black'] = { school: 'Indiana', pos: 'RB', ht: '5-10', wt: 210, devy: true, eligYr: 2026, yr: 2026 };
  if (!COMBINE_DATA['Garrett Nussmeier']) COMBINE_DATA['Garrett Nussmeier'] = { school: 'LSU', pos: 'QB', ht: '6-1', wt: 205, devy: true, eligYr: 2026, yr: 2026 };
  if (!COMBINE_DATA['Zavion Thomas']) COMBINE_DATA['Zavion Thomas'] = { school: 'LSU', pos: 'WR', ht: '5-10', wt: 192, devy: true, eligYr: 2026, yr: 2026 };
  // [REMOVED] 'Kevin Coleman' duplicate — the canonical record is 'Kevin Coleman Jr.' (has CS, weekly, school=Jackson State).
  if (!COMBINE_DATA['Amare Thomas']) COMBINE_DATA['Amare Thomas'] = { school: 'Houston', pos: 'WR', ht: '6-0', wt: 205, devy: true, eligYr: 2026, yr: 2026 };
  if (!COMBINE_DATA['Cole Payton']) COMBINE_DATA['Cole Payton'] = { school: 'North Dakota State', pos: 'QB', devy: true, eligYr: 2026, yr: 2026 };
  if (!COMBINE_DATA['Jeff Caldwell']) COMBINE_DATA['Jeff Caldwell'] = { school: 'Cincinnati', pos: 'WR', ht: '6-5', wt: 215, devy: true, eligYr: 2026, yr: 2026 };
  if (!COMBINE_DATA['Terion Stewart']) COMBINE_DATA['Terion Stewart'] = { school: 'Bowling Green', pos: 'RB', devy: true, eligYr: 2026, yr: 2026 };
  if (!COMBINE_DATA['Sam Roush']) COMBINE_DATA['Sam Roush'] = { school: 'Stanford', pos: 'TE', ht: '6-5', wt: 260, devy: true, eligYr: 2026, yr: 2026 };
  if (!COMBINE_DATA['Cade Klubnik']) COMBINE_DATA['Cade Klubnik'] = { school: 'Clemson', pos: 'QB', ht: '6-2', wt: 210, devy: true, eligYr: 2026, yr: 2026 };
  if (!COMBINE_DATA['Taylen Green']) COMBINE_DATA['Taylen Green'] = { school: 'Arkansas', pos: 'QB', ht: '6-6', wt: 224, devy: true, eligYr: 2026, yr: 2026 };
  if (!COMBINE_DATA['Diego Pavia']) COMBINE_DATA['Diego Pavia'] = { school: 'New Mexico State', pos: 'QB', devy: true, eligYr: 2026, yr: 2026 };
  if (!COMBINE_DATA['Josh Cameron']) COMBINE_DATA['Josh Cameron'] = { school: 'Baylor', pos: 'WR', ht: '6-1', wt: 224, devy: true, eligYr: 2026, yr: 2026 };
  if (!COMBINE_DATA['Robert Henry Jr.']) COMBINE_DATA['Robert Henry Jr.'] = { pos: 'RB', devy: true, eligYr: 2026, yr: 2026 };
  if (!COMBINE_DATA['Aaron Anderson']) COMBINE_DATA['Aaron Anderson'] = { school: 'Alabama', pos: 'WR', devy: true, eligYr: 2026, yr: 2026 };
  if (!COMBINE_DATA['Malik Benson']) COMBINE_DATA['Malik Benson'] = { school: 'Alabama', pos: 'WR', devy: true, eligYr: 2026, yr: 2026 };
  if (!COMBINE_DATA['Eric Rivers']) COMBINE_DATA['Eric Rivers'] = { school: 'Kansas', pos: 'WR', devy: true, eligYr: 2026, yr: 2026 };
  if (!COMBINE_DATA['Chase Roberts']) COMBINE_DATA['Chase Roberts'] = { school: 'Georgia Tech', pos: 'WR', devy: true, eligYr: 2026, yr: 2026 };
  if (!COMBINE_DATA['Lewis Bond']) COMBINE_DATA['Lewis Bond'] = { school: 'Boston College', pos: 'WR', ht: '5-11', wt: 190, devy: true, eligYr: 2026, yr: 2026 };
  if (!COMBINE_DATA['Tanner Koziol']) COMBINE_DATA['Tanner Koziol'] = { school: 'Ball State', pos: 'TE', devy: true, eligYr: 2026, yr: 2026 };
  if (!COMBINE_DATA['Caleb Douglas']) COMBINE_DATA['Caleb Douglas'] = { school: 'Florida', pos: 'WR', devy: true, eligYr: 2026, yr: 2026 };
  if (!COMBINE_DATA['Jordan Hudson']) COMBINE_DATA['Jordan Hudson'] = { school: 'SMU', pos: 'WR', ht: '6-1', wt: 200, devy: true, eligYr: 2026, yr: 2026 };
  if (!COMBINE_DATA['Rahsul Faison']) COMBINE_DATA['Rahsul Faison'] = { school: 'South Carolina', pos: 'RB', ht: '6-0', wt: 218, devy: true, eligYr: 2026, yr: 2026 };
  if (!COMBINE_DATA['Noah Whittington']) COMBINE_DATA['Noah Whittington'] = { school: 'Oregon', pos: 'RB', devy: true, eligYr: 2026, yr: 2026 };
  if (!COMBINE_DATA['Jamal Haynes']) COMBINE_DATA['Jamal Haynes'] = { school: 'Georgia Tech', pos: 'RB', ht: '5-9', wt: 190, devy: true, eligYr: 2026, yr: 2026 };
  if (!COMBINE_DATA['Colbie Young']) COMBINE_DATA['Colbie Young'] = { school: 'Georgia', pos: 'WR', devy: true, eligYr: 2026, yr: 2026 };
  if (!COMBINE_DATA['Marlin Klein']) COMBINE_DATA['Marlin Klein'] = { school: 'Michigan', pos: 'TE', ht: '6-6', wt: 250, devy: true, eligYr: 2026, yr: 2026 };
  if (!COMBINE_DATA['Jalon Daniels']) COMBINE_DATA['Jalon Daniels'] = { school: 'Kansas', pos: 'QB', ht: '6-0', wt: 220, devy: true, eligYr: 2026, yr: 2026 };
  if (!COMBINE_DATA['Jalen Walthall']) COMBINE_DATA['Jalen Walthall'] = { school: "Hawai'i", pos: 'WR', devy: true, eligYr: 2026, yr: 2026 };
  // [REMOVED] 'Emmanuel Henderson' duplicate — the canonical record is 'Emmanuel Henderson Jr' (has CS, weekly, school=Kansas after transfer).
  if (!COMBINE_DATA['Caullin Lacy']) COMBINE_DATA['Caullin Lacy'] = { school: 'Louisville', pos: 'WR', ht: '5-10', wt: 190, devy: true, eligYr: 2026, yr: 2026 };
  if (!COMBINE_DATA['CJ Donaldson']) COMBINE_DATA['CJ Donaldson'] = { school: 'Ohio State', pos: 'RB', ht: '6-2', wt: 232, devy: true, eligYr: 2026, yr: 2026 };
  if (!COMBINE_DATA['Kentrel Bullock']) COMBINE_DATA['Kentrel Bullock'] = { school: 'Ole Miss', pos: 'RB', devy: true, eligYr: 2026, yr: 2026 };
  if (!COMBINE_DATA['Chip Trayanum']) COMBINE_DATA['Chip Trayanum'] = { pos: 'RB', devy: true, eligYr: 2026, yr: 2026 };
  if (!COMBINE_DATA['Dallen Bentley']) COMBINE_DATA['Dallen Bentley'] = { school: 'Utah', pos: 'TE', ht: '6-4', wt: 264, devy: true, eligYr: 2026, yr: 2026 };
  if (!COMBINE_DATA['Joe Royer']) COMBINE_DATA['Joe Royer'] = { school: 'Cincinnati', pos: 'TE', ht: '6-5', wt: 250, devy: true, eligYr: 2026, yr: 2026 };
  // [REMOVED] "Dae'quan Wright" duplicate (lowercase q) — canonical is "Dae'Quan Wright" (has CS, weekly, school=Ole Miss).
  if (!COMBINE_DATA['Josh Cuevas']) COMBINE_DATA['Josh Cuevas'] = { school: 'Alabama', pos: 'TE', ht: '6-3', wt: 256, devy: true, eligYr: 2026, yr: 2026 };
  if (!COMBINE_DATA['RJ Maryland']) COMBINE_DATA['RJ Maryland'] = { pos: 'TE', devy: true, eligYr: 2026, yr: 2026 };
  if (!COMBINE_DATA['Lake McRee']) COMBINE_DATA['Lake McRee'] = { school: 'USC', pos: 'TE', ht: '6-4', wt: 250, devy: true, eligYr: 2026, yr: 2026 };
  if (!COMBINE_DATA['J. Michael Sturdivant']) COMBINE_DATA['J. Michael Sturdivant'] = { pos: 'WR', devy: true, eligYr: 2026, yr: 2026 };
  if (!COMBINE_DATA['Kendrick Law']) COMBINE_DATA['Kendrick Law'] = { school: 'Alabama', pos: 'WR', devy: true, eligYr: 2026, yr: 2026 };
  // NOTE: COLLEGE_STATS patches moved BELOW, after college_stats.js loads (see post line ~4563)
  // Travis Hunter college stats also set after college_stats.js loads
  COMBINE_DATA['Elijah Moore'] = { yr: 2021, school: 'Mississippi', pos: 'WR', ht: '5-10', wt: 178, draft: 34, dt: 'NYJ', forty: 4.35, bench: null, vert: 36.5, broad: 126, cone: 6.61, shuttle: 4.09 };
  if (COMBINE_DATA['Kenneth Gainwell']) { if (!COMBINE_DATA['Kenneth Gainwell'].ht) COMBINE_DATA['Kenneth Gainwell'].ht = '5-9'; if (!COMBINE_DATA['Kenneth Gainwell'].wt) COMBINE_DATA['Kenneth Gainwell'].wt = 201; }
  if (COMBINE_DATA['Larry Rountree']) { if (!COMBINE_DATA['Larry Rountree'].ht) COMBINE_DATA['Larry Rountree'].ht = '5-10'; if (!COMBINE_DATA['Larry Rountree'].wt) COMBINE_DATA['Larry Rountree'].wt = 211; }
  if (COMBINE_DATA['Dax Milne']) { if (!COMBINE_DATA['Dax Milne'].ht) COMBINE_DATA['Dax Milne'].ht = '6-1'; if (!COMBINE_DATA['Dax Milne'].wt) COMBINE_DATA['Dax Milne'].wt = 190; }
  if (!COMBINE_DATA['Tyler Huntley']) COMBINE_DATA['Tyler Huntley'] = { yr: 2020, school: 'Utah', pos: 'QB', ht: '6-1', wt: 196, draft: 'U' };
  if (!COMBINE_DATA['P.J. Walker']) COMBINE_DATA['P.J. Walker'] = { yr: 2017, school: 'Temple', pos: 'QB', ht: '5-11', wt: 196, draft: 'U' };
  if (!COMBINE_DATA['Tommy DeVito']) COMBINE_DATA['Tommy DeVito'] = { yr: 2024, school: 'Illinois', pos: 'QB', ht: '6-0', wt: 210, draft: 'U' };
  if (!COMBINE_DATA['Bryce Perkins']) COMBINE_DATA['Bryce Perkins'] = { yr: 2020, school: 'Virginia', pos: 'QB', ht: '6-3', wt: 210, draft: 'U' };
  // Merge Brian Thomas Jr. RAS into Brian Thomas entry
  if (COMBINE_DATA['Brian Thomas'] && COMBINE_DATA['Brian Thomas Jr.']) {
    if (!COMBINE_DATA['Brian Thomas'].ras && COMBINE_DATA['Brian Thomas Jr.'].ras) {
      COMBINE_DATA['Brian Thomas'].ras = COMBINE_DATA['Brian Thomas Jr.'].ras;
    }
  }

  // === DEVY BIO DATA (height/weight from ESPN college rosters) ===
  if (COMBINE_DATA['AK Dear']) { COMBINE_DATA['AK Dear'].ht='6-1'; COMBINE_DATA['AK Dear'].wt=212; }
  if (COMBINE_DATA['Ahmad Hardy']) { COMBINE_DATA['Ahmad Hardy'].ht='5-10'; COMBINE_DATA['Ahmad Hardy'].wt=206; }
  if (COMBINE_DATA['Andrew Marsh']) { COMBINE_DATA['Andrew Marsh'].ht='6-0'; COMBINE_DATA['Andrew Marsh'].wt=190; }
  if (COMBINE_DATA['Arch Manning']) { COMBINE_DATA['Arch Manning'].ht='6-4'; COMBINE_DATA['Arch Manning'].wt=219; }
  if (COMBINE_DATA['Bear Bachmeier']) { COMBINE_DATA['Bear Bachmeier'].ht='6-2'; COMBINE_DATA['Bear Bachmeier'].wt=220; }
  if (COMBINE_DATA['Bo Jackson']) { COMBINE_DATA['Bo Jackson'].ht='6-0'; COMBINE_DATA['Bo Jackson'].wt=217; }
  if (COMBINE_DATA['Brandon Inniss']) { COMBINE_DATA['Brandon Inniss'].ht='6-0'; COMBINE_DATA['Brandon Inniss'].wt=199; }
  if (COMBINE_DATA['CJ Bailey']) { COMBINE_DATA['CJ Bailey'].ht='6-6'; COMBINE_DATA['CJ Bailey'].wt=210; }
  if (COMBINE_DATA['CJ Carr']) { COMBINE_DATA['CJ Carr'].ht='6-3'; COMBINE_DATA['CJ Carr'].wt=210; }
  if (COMBINE_DATA['Caden Durham']) { COMBINE_DATA['Caden Durham'].ht='5-9'; COMBINE_DATA['Caden Durham'].wt=205; }
  if (COMBINE_DATA['Caleb Cunningham']) { COMBINE_DATA['Caleb Cunningham'].ht='6-3'; COMBINE_DATA['Caleb Cunningham'].wt=190; }
  if (COMBINE_DATA['Dakorien Moore']) { COMBINE_DATA['Dakorien Moore'].ht='5-11'; COMBINE_DATA['Dakorien Moore'].wt=195; }
  if (COMBINE_DATA['Dante Moore']) { COMBINE_DATA['Dante Moore'].ht='6-3'; COMBINE_DATA['Dante Moore'].wt=206; }
  if (COMBINE_DATA['Dierre Hill Jr.']) { COMBINE_DATA['Dierre Hill Jr.'].ht='5-11'; COMBINE_DATA['Dierre Hill Jr.'].wt=205; }
  if (COMBINE_DATA['Gideon Davidson']) { COMBINE_DATA['Gideon Davidson'].ht='6-0'; COMBINE_DATA['Gideon Davidson'].wt=200; }
  if (COMBINE_DATA['Harlem Berry']) { COMBINE_DATA['Harlem Berry'].ht='5-11'; COMBINE_DATA['Harlem Berry'].wt=190; }
  if (COMBINE_DATA['Isaac Brown']) { COMBINE_DATA['Isaac Brown'].ht='5-9'; COMBINE_DATA['Isaac Brown'].wt=190; }
  if (COMBINE_DATA['Isaiah Sategna III']) { COMBINE_DATA['Isaiah Sategna III'].ht='5-10'; COMBINE_DATA['Isaiah Sategna III'].wt=182; }
  if (COMBINE_DATA['Jadan Baugh']) { COMBINE_DATA['Jadan Baugh'].ht='6-1'; COMBINE_DATA['Jadan Baugh'].wt=231; }
  if (COMBINE_DATA['Jaron-Keawe Sagapolutele']) { COMBINE_DATA['Jaron-Keawe Sagapolutele'].ht='6-3'; COMBINE_DATA['Jaron-Keawe Sagapolutele'].wt=225; }
  if (COMBINE_DATA['Jayden Maiava']) { COMBINE_DATA['Jayden Maiava'].ht='6-4'; COMBINE_DATA['Jayden Maiava'].wt=230; }
  if (COMBINE_DATA['Jeremiah Smith']) { COMBINE_DATA['Jeremiah Smith'].ht='6-3'; COMBINE_DATA['Jeremiah Smith'].wt=223; }
  if (COMBINE_DATA['John Mateer']) { COMBINE_DATA['John Mateer'].ht='6-1'; COMBINE_DATA['John Mateer'].wt=224; }
  if (COMBINE_DATA['Jordan Marshall']) { COMBINE_DATA['Jordan Marshall'].ht='5-11'; COMBINE_DATA['Jordan Marshall'].wt=216; }
  if (COMBINE_DATA['Jordon Davison']) { COMBINE_DATA['Jordon Davison'].ht='6-0'; COMBINE_DATA['Jordon Davison'].wt=236; }
  if (COMBINE_DATA['Joshua Moore']) { COMBINE_DATA['Joshua Moore'].ht='6-4'; }
  if (COMBINE_DATA['Julian Lewis']) { COMBINE_DATA['Julian Lewis'].ht='6-1'; COMBINE_DATA['Julian Lewis'].wt=190; }
  if (COMBINE_DATA['Julian Sayin']) { COMBINE_DATA['Julian Sayin'].ht='6-1'; COMBINE_DATA['Julian Sayin'].wt=208; }
  if (COMBINE_DATA['Kaelan Chudzinski']) { COMBINE_DATA['Kaelan Chudzinski'].ht='6-3'; COMBINE_DATA['Kaelan Chudzinski'].wt=236; }
  if (COMBINE_DATA['Kaliq Lockett']) { COMBINE_DATA['Kaliq Lockett'].ht='6-2'; COMBINE_DATA['Kaliq Lockett'].wt=185; }
  if (COMBINE_DATA['Kewan Lacy']) { COMBINE_DATA['Kewan Lacy'].ht='5-11'; COMBINE_DATA['Kewan Lacy'].wt=200; }
  if (COMBINE_DATA['LJ Martin']) { COMBINE_DATA['LJ Martin'].ht='6-2'; COMBINE_DATA['LJ Martin'].wt=220; }
  if (COMBINE_DATA['LaNorris Sellers']) { COMBINE_DATA['LaNorris Sellers'].ht='6-3'; COMBINE_DATA['LaNorris Sellers'].wt=240; }
  if (COMBINE_DATA['Linkon Cure']) { COMBINE_DATA['Linkon Cure'].ht='6-5'; COMBINE_DATA['Linkon Cure'].wt=230; }
  if (COMBINE_DATA['Luke Hasz']) { COMBINE_DATA['Luke Hasz'].ht='6-3'; COMBINE_DATA['Luke Hasz'].wt=240; }
  if (COMBINE_DATA['Malik Washington (QB)']) { COMBINE_DATA['Malik Washington (QB)'].ht='6-5'; COMBINE_DATA['Malik Washington (QB)'].wt=231; }
  if (COMBINE_DATA['Marcel Reed']) { COMBINE_DATA['Marcel Reed'].ht='6-1'; COMBINE_DATA['Marcel Reed'].wt=185; }
  if (COMBINE_DATA['Mark Fletcher Jr.']) { COMBINE_DATA['Mark Fletcher Jr.'].ht='6-2'; COMBINE_DATA['Mark Fletcher Jr.'].wt=225; }
  if (COMBINE_DATA['Micah Hudson']) { COMBINE_DATA['Micah Hudson'].ht='6-0'; COMBINE_DATA['Micah Hudson'].wt=195; }
  if (COMBINE_DATA['Nate Frazier']) { COMBINE_DATA['Nate Frazier'].ht='5-10'; COMBINE_DATA['Nate Frazier'].wt=210; }
  if (COMBINE_DATA['Nate Sheppard']) { COMBINE_DATA['Nate Sheppard'].ht='5-10'; COMBINE_DATA['Nate Sheppard'].wt=195; }
  if (COMBINE_DATA['Nico Iamaleava']) { COMBINE_DATA['Nico Iamaleava'].ht='6-6'; COMBINE_DATA['Nico Iamaleava'].wt=215; }
  if (COMBINE_DATA['Nyck Harbor']) { COMBINE_DATA['Nyck Harbor'].ht='6-5'; COMBINE_DATA['Nyck Harbor'].wt=235; }
  if (COMBINE_DATA['Ousmane Kromah']) { COMBINE_DATA['Ousmane Kromah'].ht='6-1'; COMBINE_DATA['Ousmane Kromah'].wt=214; }
  // Quinten Joyner — no DraftBuzz measurables available
  if (COMBINE_DATA['Quinton Martin Jr.']) { COMBINE_DATA['Quinton Martin Jr.'].ht='6-1'; COMBINE_DATA['Quinton Martin Jr.'].wt=206; }
  // 2026-09-30 retired (Ryan Coleman-Williams): if (COMBINE_DATA['Ryan Williams']) { COMBINE_DATA['Ryan Williams'].ht='6-0'; COMBINE_DATA['Ryan Will
  if (COMBINE_DATA['T.J. Moore']) { COMBINE_DATA['T.J. Moore'].ht='6-3'; COMBINE_DATA['T.J. Moore'].wt=200; }
  if (COMBINE_DATA['Terrance Carter Jr.']) { COMBINE_DATA['Terrance Carter Jr.'].ht='6-2'; COMBINE_DATA['Terrance Carter Jr.'].wt=245; }
  if (COMBINE_DATA["Trey'Dez Green"]) { COMBINE_DATA["Trey'Dez Green"].ht='6-7'; COMBINE_DATA["Trey'Dez Green"].wt=240; }
  // === ADDITIONAL DEVY BIOS (from CFBD) ===
  if (COMBINE_DATA['Brendan Sorsby']) { COMBINE_DATA['Brendan Sorsby'].ht='6-3'; COMBINE_DATA['Brendan Sorsby'].wt=235; }
  if (COMBINE_DATA['Bryant Wesco Jr.']) { COMBINE_DATA['Bryant Wesco Jr.'].ht='6-2'; COMBINE_DATA['Bryant Wesco Jr.'].wt=185; }
  if (COMBINE_DATA['Bryce Underwood']) { COMBINE_DATA['Bryce Underwood'].ht='6-4'; COMBINE_DATA['Bryce Underwood'].wt=228; }
  if (COMBINE_DATA['Byrum Brown']) { COMBINE_DATA['Byrum Brown'].ht='6-3'; COMBINE_DATA['Byrum Brown'].wt=231; }
  if (COMBINE_DATA['CJ Baxter Jr.']) { COMBINE_DATA['CJ Baxter Jr.'].ht='6-1'; COMBINE_DATA['CJ Baxter Jr.'].wt=227; }
  if (COMBINE_DATA['Caleb Hawkins']) { COMBINE_DATA['Caleb Hawkins'].ht='6-2'; COMBINE_DATA['Caleb Hawkins'].wt=200; }
  if (COMBINE_DATA['Cam Coleman']) { COMBINE_DATA['Cam Coleman'].ht='6-3'; COMBINE_DATA['Cam Coleman'].wt=201; }
  if (COMBINE_DATA['Cam Cook']) { COMBINE_DATA['Cam Cook'].ht='5-11'; COMBINE_DATA['Cam Cook'].wt=195; }
  if (COMBINE_DATA['Cam Edwards']) { COMBINE_DATA['Cam Edwards'].ht='5-11'; COMBINE_DATA['Cam Edwards'].wt=206; }
  if (COMBINE_DATA['Dallas Wilson']) { COMBINE_DATA['Dallas Wilson'].ht='6-3'; COMBINE_DATA['Dallas Wilson'].wt=213; }
  if (COMBINE_DATA['Danny Scudero']) { COMBINE_DATA['Danny Scudero'].ht='5-9'; COMBINE_DATA['Danny Scudero'].wt=174; }
  if (COMBINE_DATA['Darian Mensah']) { COMBINE_DATA['Darian Mensah'].ht='6-3'; COMBINE_DATA['Darian Mensah'].wt=205; }
  if (COMBINE_DATA['Demond Williams Jr.']) { COMBINE_DATA['Demond Williams Jr.'].ht='5-11'; COMBINE_DATA['Demond Williams Jr.'].wt=190; }
  if (COMBINE_DATA['Deuce Knight']) { COMBINE_DATA['Deuce Knight'].ht='6-4'; COMBINE_DATA['Deuce Knight'].wt=217; }
  if (COMBINE_DATA['Dilin Jones']) { COMBINE_DATA['Dilin Jones'].ht='6-0'; COMBINE_DATA['Dilin Jones'].wt=205; }
  if (COMBINE_DATA['Dylan Raiola']) { COMBINE_DATA['Dylan Raiola'].ht='6-3'; COMBINE_DATA['Dylan Raiola'].wt=230; }
  if (COMBINE_DATA['Elyiss Williams']) { COMBINE_DATA['Elyiss Williams'].ht='6-6'; COMBINE_DATA['Elyiss Williams'].wt=255; }
  if (COMBINE_DATA['Eric Singleton Jr.']) { COMBINE_DATA['Eric Singleton Jr.'].ht='5-10'; COMBINE_DATA['Eric Singleton Jr.'].wt=180; }
  if (COMBINE_DATA['Husan Longstreet']) { COMBINE_DATA['Husan Longstreet'].ht='6-0'; COMBINE_DATA['Husan Longstreet'].wt=200; }
  if (COMBINE_DATA['Isaiah Horton']) { COMBINE_DATA['Isaiah Horton'].ht='6-4'; COMBINE_DATA['Isaiah Horton'].wt=208; }
  if (COMBINE_DATA['Jayce Brown']) { COMBINE_DATA['Jayce Brown'].ht='6-0'; COMBINE_DATA['Jayce Brown'].wt=179; }
  if (COMBINE_DATA['Jerrick Gibson']) { COMBINE_DATA['Jerrick Gibson'].ht='5-10'; COMBINE_DATA['Jerrick Gibson'].wt=206; }
  if (COMBINE_DATA['Josh Hoover']) { COMBINE_DATA['Josh Hoover'].ht='6-2'; COMBINE_DATA['Josh Hoover'].wt=200; }
  if (COMBINE_DATA['Joshisa Trader']) { COMBINE_DATA['Joshisa Trader'].ht='6-1'; COMBINE_DATA['Joshisa Trader'].wt=180; }
  if (COMBINE_DATA['Justice Haynes']) { COMBINE_DATA['Justice Haynes'].ht='5-11'; COMBINE_DATA['Justice Haynes'].wt=210; }
  if (COMBINE_DATA['Kam Davis']) { COMBINE_DATA['Kam Davis'].ht='5-10'; COMBINE_DATA['Kam Davis'].wt=217; }
  if (COMBINE_DATA['Keelon Russell']) { COMBINE_DATA['Keelon Russell'].ht='6-3'; COMBINE_DATA['Keelon Russell'].wt=194; }
  if (COMBINE_DATA['Kenny Johnson']) { COMBINE_DATA['Kenny Johnson'].ht='6-1'; COMBINE_DATA['Kenny Johnson'].wt=205; }
  if (COMBINE_DATA['Luke Reynolds']) { COMBINE_DATA['Luke Reynolds'].ht='6-4'; COMBINE_DATA['Luke Reynolds'].wt=250; }
  if (COMBINE_DATA['Malachi Toney']) { COMBINE_DATA['Malachi Toney'].ht='5-11'; }
  if (COMBINE_DATA['Nic Anderson']) { COMBINE_DATA['Nic Anderson'].ht='6-4'; COMBINE_DATA['Nic Anderson'].wt=208; }
  if (COMBINE_DATA['Nick Marsh']) { COMBINE_DATA['Nick Marsh'].ht='6-3'; COMBINE_DATA['Nick Marsh'].wt=203; }
  if (COMBINE_DATA['Perry Thompson']) { COMBINE_DATA['Perry Thompson'].ht='6-3'; COMBINE_DATA['Perry Thompson'].wt=220; }
  if (COMBINE_DATA['Quincy Porter']) { COMBINE_DATA['Quincy Porter'].ht='6-4'; COMBINE_DATA['Quincy Porter'].wt=210; }
  if (COMBINE_DATA['Raleek Brown']) { COMBINE_DATA['Raleek Brown'].ht='5-9'; COMBINE_DATA['Raleek Brown'].wt=195; }
  if (COMBINE_DATA['Ryan Wingo']) { COMBINE_DATA['Ryan Wingo'].ht='6-2'; COMBINE_DATA['Ryan Wingo'].wt=214; }
  if (COMBINE_DATA['Sam Leavitt']) { COMBINE_DATA['Sam Leavitt'].ht='6-2'; COMBINE_DATA['Sam Leavitt'].wt=205; }
  if (COMBINE_DATA['Talyn Taylor']) { COMBINE_DATA['Talyn Taylor'].ht='6-0'; COMBINE_DATA['Talyn Taylor'].wt=190; }
  if (COMBINE_DATA['Tavien St. Clair']) { COMBINE_DATA['Tavien St. Clair'].ht='6-4'; COMBINE_DATA['Tavien St. Clair'].wt=230; }
  // Taylor Tatum — no DraftBuzz measurables available
  if (COMBINE_DATA['Malachi Toney']) { COMBINE_DATA['Malachi Toney'].wt=175; }
  if (COMBINE_DATA['Hollywood Smothers']) { COMBINE_DATA['Hollywood Smothers'].ht='6-1'; COMBINE_DATA['Hollywood Smothers'].wt=215; }
  if (COMBINE_DATA['Eugene Wilson III']) { COMBINE_DATA['Eugene Wilson III'].ht='6-0'; COMBINE_DATA['Eugene Wilson III'].wt=185; }
  if (COMBINE_DATA['Joshua Moore']) { COMBINE_DATA['Joshua Moore'].wt=195; }
  if (COMBINE_DATA['DJ Lagway']) { COMBINE_DATA['DJ Lagway'].ht='6-2'; COMBINE_DATA['DJ Lagway'].wt=228; }
  if (COMBINE_DATA['Naeem Burroughs']) { COMBINE_DATA['Naeem Burroughs'].ht='6-1'; COMBINE_DATA['Naeem Burroughs'].wt=200; }

  // === MISSING DRAFT CAPITAL FIX (2012-2025) ===
  // Players in COMBINE_DATA with NFL teams but missing draft pick
  if (COMBINE_DATA['A.J. Derby'] && !COMBINE_DATA['A.J. Derby'].draft) COMBINE_DATA['A.J. Derby'].draft = 229;
  if (COMBINE_DATA['Aaron Ripkowski'] && !COMBINE_DATA['Aaron Ripkowski'].draft) COMBINE_DATA['Aaron Ripkowski'].draft = 206;
  if (COMBINE_DATA['Adrien Robinson'] && !COMBINE_DATA['Adrien Robinson'].draft) COMBINE_DATA['Adrien Robinson'].draft = 127;
  if (COMBINE_DATA['Alex McGough'] && !COMBINE_DATA['Alex McGough'].draft) COMBINE_DATA['Alex McGough'].draft = 220;
  if (COMBINE_DATA['Andre Debose'] && !COMBINE_DATA['Andre Debose'].draft) COMBINE_DATA['Andre Debose'].draft = 'U';
  if (COMBINE_DATA['Andrew Ogletree'] && !COMBINE_DATA['Andrew Ogletree'].draft) COMBINE_DATA['Andrew Ogletree'].draft = 235;
  if (COMBINE_DATA['Anthony Johnson'] && !COMBINE_DATA['Anthony Johnson'].draft) COMBINE_DATA['Anthony Johnson'].draft = 'U';
  if (COMBINE_DATA['Austin Proehl'] && !COMBINE_DATA['Austin Proehl'].draft) COMBINE_DATA['Austin Proehl'].draft = 'U';
  if (COMBINE_DATA['B.J. Daniels'] && !COMBINE_DATA['B.J. Daniels'].draft) COMBINE_DATA['B.J. Daniels'].draft = 'U';
  if (COMBINE_DATA['Ben Mason'] && !COMBINE_DATA['Ben Mason'].draft) COMBINE_DATA['Ben Mason'].draft = 184;
  if (COMBINE_DATA['Ben Skowronek'] && !COMBINE_DATA['Ben Skowronek'].draft) COMBINE_DATA['Ben Skowronek'].draft = 249;
  if (COMBINE_DATA['Boston Scott'] && !COMBINE_DATA['Boston Scott'].draft) COMBINE_DATA['Boston Scott'].draft = 201;
  if (COMBINE_DATA['Brad Anderson'] && !COMBINE_DATA['Brad Anderson'].draft) COMBINE_DATA['Brad Anderson'].draft = 'U';
  if (COMBINE_DATA['Brad Smelley'] && !COMBINE_DATA['Brad Smelley'].draft) COMBINE_DATA['Brad Smelley'].draft = 175;
  if (COMBINE_DATA['Brian Robinson Jr.'] && !COMBINE_DATA['Brian Robinson Jr.'].draft) COMBINE_DATA['Brian Robinson Jr.'].draft = 98;
  if (COMBINE_DATA['Brian Williams'] && !COMBINE_DATA['Brian Williams'].draft) COMBINE_DATA['Brian Williams'].draft = 'U';
  if (COMBINE_DATA['Brice Butler'] && !COMBINE_DATA['Brice Butler'].draft) COMBINE_DATA['Brice Butler'].draft = 209;
  if (COMBINE_DATA['Brittain Brown'] && !COMBINE_DATA['Brittain Brown'].draft) COMBINE_DATA['Brittain Brown'].draft = 'U';
  if (COMBINE_DATA['Bryce Brown'] && !COMBINE_DATA['Bryce Brown'].draft) COMBINE_DATA['Bryce Brown'].draft = 229;
  if (COMBINE_DATA['Bud Sasser'] && !COMBINE_DATA['Bud Sasser'].draft) COMBINE_DATA['Bud Sasser'].draft = 'U';
  if (COMBINE_DATA['C.J. Uzomah'] && !COMBINE_DATA['C.J. Uzomah'].draft) COMBINE_DATA['C.J. Uzomah'].draft = 164;
  if (COMBINE_DATA['Caleb Lohner'] && !COMBINE_DATA['Caleb Lohner'].draft) COMBINE_DATA['Caleb Lohner'].draft = 'U';
  if (COMBINE_DATA['Cam Miller'] && !COMBINE_DATA['Cam Miller'].draft) COMBINE_DATA['Cam Miller'].draft = 215;
  if (COMBINE_DATA['Casey Washington'] && !COMBINE_DATA['Casey Washington'].draft) COMBINE_DATA['Casey Washington'].draft = 'U';
  if (COMBINE_DATA['Chad Williams'] && !COMBINE_DATA['Chad Williams'].draft) COMBINE_DATA['Chad Williams'].draft = 98;
  if (COMBINE_DATA['Chandler Cox'] && !COMBINE_DATA['Chandler Cox'].draft) COMBINE_DATA['Chandler Cox'].draft = 'U';
  if (COMBINE_DATA['Chris Smith'] && !COMBINE_DATA['Chris Smith'].draft) COMBINE_DATA['Chris Smith'].draft = 'U';
  if (COMBINE_DATA['Chris Warren'] && !COMBINE_DATA['Chris Warren'].draft) COMBINE_DATA['Chris Warren'].draft = 'U';
  if (COMBINE_DATA['Colton Dowell'] && !COMBINE_DATA['Colton Dowell'].draft) COMBINE_DATA['Colton Dowell'].draft = 'U';
  if (COMBINE_DATA['Cullen Gillaspia'] && !COMBINE_DATA['Cullen Gillaspia'].draft) COMBINE_DATA['Cullen Gillaspia'].draft = 220;
  if (COMBINE_DATA['DaeSean Hamilton'] && !COMBINE_DATA['DaeSean Hamilton'].draft) COMBINE_DATA['DaeSean Hamilton'].draft = 113;
  if (COMBINE_DATA['Damion Ratley'] && !COMBINE_DATA['Damion Ratley'].draft) COMBINE_DATA['Damion Ratley'].draft = 175;
  if (COMBINE_DATA['Daniel Braverman'] && !COMBINE_DATA['Daniel Braverman'].draft) COMBINE_DATA['Daniel Braverman'].draft = 230;
  if (COMBINE_DATA['Dareke Young'] && !COMBINE_DATA['Dareke Young'].draft) COMBINE_DATA['Dareke Young'].draft = 233;
  if (COMBINE_DATA['Darius Jackson'] && !COMBINE_DATA['Darius Jackson'].draft) COMBINE_DATA['Darius Jackson'].draft = 216;
  if (COMBINE_DATA['Darwin Thompson'] && !COMBINE_DATA['Darwin Thompson'].draft) COMBINE_DATA['Darwin Thompson'].draft = 214;
  if (COMBINE_DATA['Daryl Richardson'] && !COMBINE_DATA['Daryl Richardson'].draft) COMBINE_DATA['Daryl Richardson'].draft = 252;
  if (COMBINE_DATA['Daurice Fountain'] && !COMBINE_DATA['Daurice Fountain'].draft) COMBINE_DATA['Daurice Fountain'].draft = 159;
  if (COMBINE_DATA['David Moore'] && !COMBINE_DATA['David Moore'].draft) COMBINE_DATA['David Moore'].draft = 'U';
  if (COMBINE_DATA['David Williams'] && !COMBINE_DATA['David Williams'].draft) COMBINE_DATA['David Williams'].draft = 'U';
  if (COMBINE_DATA['DeAndre Washington'] && !COMBINE_DATA['DeAndre Washington'].draft) COMBINE_DATA['DeAndre Washington'].draft = 143;
  if (COMBINE_DATA['DeAngelo Yancey'] && !COMBINE_DATA['DeAngelo Yancey'].draft) COMBINE_DATA['DeAngelo Yancey'].draft = 182;
  if (COMBINE_DATA['DeWayne McBride'] && !COMBINE_DATA['DeWayne McBride'].draft) COMBINE_DATA['DeWayne McBride'].draft = 222;
  if (COMBINE_DATA['Dennis Johnson'] && !COMBINE_DATA['Dennis Johnson'].draft) COMBINE_DATA['Dennis Johnson'].draft = 'U';
  if (COMBINE_DATA['Derek Watt'] && !COMBINE_DATA['Derek Watt'].draft) COMBINE_DATA['Derek Watt'].draft = 198;
  if (COMBINE_DATA['Devante Mays'] && !COMBINE_DATA['Devante Mays'].draft) COMBINE_DATA['Devante Mays'].draft = 247;
  if (COMBINE_DATA['Devin Fuller'] && !COMBINE_DATA['Devin Fuller'].draft) COMBINE_DATA['Devin Fuller'].draft = 'U';
  if (COMBINE_DATA['Devin Lucien'] && !COMBINE_DATA['Devin Lucien'].draft) COMBINE_DATA['Devin Lucien'].draft = 'U';
  if (COMBINE_DATA['Dezmin Lewis'] && !COMBINE_DATA['Dezmin Lewis'].draft) COMBINE_DATA['Dezmin Lewis'].draft = 'U';
  if (COMBINE_DATA['Don Jones'] && !COMBINE_DATA['Don Jones'].draft) COMBINE_DATA['Don Jones'].draft = 'U';
  if (COMBINE_DATA['Dwayne Washington'] && !COMBINE_DATA['Dwayne Washington'].draft) COMBINE_DATA['Dwayne Washington'].draft = 236;
  if (COMBINE_DATA['Dylan Laube'] && !COMBINE_DATA['Dylan Laube'].draft) COMBINE_DATA['Dylan Laube'].draft = 'U';
  if (COMBINE_DATA['EJ Manuel'] && !COMBINE_DATA['EJ Manuel'].draft) COMBINE_DATA['EJ Manuel'].draft = 16;
  if (COMBINE_DATA['Equanimeous St. Brown'] && !COMBINE_DATA['Equanimeous St. Brown'].draft) COMBINE_DATA['Equanimeous St. Brown'].draft = 207;
  if (COMBINE_DATA['Evan Hull'] && !COMBINE_DATA['Evan Hull'].draft) COMBINE_DATA['Evan Hull'].draft = 197;
  if (COMBINE_DATA['Evan Spencer'] && !COMBINE_DATA['Evan Spencer'].draft) COMBINE_DATA['Evan Spencer'].draft = 'U';
  if (COMBINE_DATA['Garrett Gilbert'] && !COMBINE_DATA['Garrett Gilbert'].draft) COMBINE_DATA['Garrett Gilbert'].draft = 214;
  if (COMBINE_DATA['Geoff Swaim'] && !COMBINE_DATA['Geoff Swaim'].draft) COMBINE_DATA['Geoff Swaim'].draft = 246;
  if (COMBINE_DATA['George Farmer'] && !COMBINE_DATA['George Farmer'].draft) COMBINE_DATA['George Farmer'].draft = 'U';
  if (COMBINE_DATA['Gerrid Doaks'] && !COMBINE_DATA['Gerrid Doaks'].draft) COMBINE_DATA['Gerrid Doaks'].draft = 244;
  if (COMBINE_DATA['Greg Bell'] && !COMBINE_DATA['Greg Bell'].draft) COMBINE_DATA['Greg Bell'].draft = 'U';
  if (COMBINE_DATA['Hunter Long'] && !COMBINE_DATA['Hunter Long'].draft) COMBINE_DATA['Hunter Long'].draft = 81;
  if (COMBINE_DATA['Ito Smith'] && !COMBINE_DATA['Ito Smith'].draft) COMBINE_DATA['Ito Smith'].draft = 126;
  if (COMBINE_DATA['J.T. Thomas'] && !COMBINE_DATA['J.T. Thomas'].draft) COMBINE_DATA['J.T. Thomas'].draft = 'U';
  if (COMBINE_DATA['Jacob Harris'] && !COMBINE_DATA['Jacob Harris'].draft) COMBINE_DATA['Jacob Harris'].draft = 141;
  if (COMBINE_DATA['Jacory Croskey-Merritt'] && !COMBINE_DATA['Jacory Croskey-Merritt'].draft) COMBINE_DATA['Jacory Croskey-Merritt'].draft = 245;
  if (COMBINE_DATA['Jake Rudock'] && !COMBINE_DATA['Jake Rudock'].draft) COMBINE_DATA['Jake Rudock'].draft = 240;
  if (COMBINE_DATA['Jakeem Grant'] && !COMBINE_DATA['Jakeem Grant'].draft) COMBINE_DATA['Jakeem Grant'].draft = 186;
  if (COMBINE_DATA['Jalen Camp'] && !COMBINE_DATA['Jalen Camp'].draft) COMBINE_DATA['Jalen Camp'].draft = 250;
  if (COMBINE_DATA['James Wilder'] && !COMBINE_DATA['James Wilder'].draft) COMBINE_DATA['James Wilder'].draft = 'U';
  if (COMBINE_DATA['James Wright'] && !COMBINE_DATA['James Wright'].draft) COMBINE_DATA['James Wright'].draft = 210;
  if (COMBINE_DATA['Jason Huntley'] && !COMBINE_DATA['Jason Huntley'].draft) COMBINE_DATA['Jason Huntley'].draft = 172;
  if (COMBINE_DATA['Jay Prosch'] && !COMBINE_DATA['Jay Prosch'].draft) COMBINE_DATA['Jay Prosch'].draft = 116;
  if (COMBINE_DATA['Jeff George'] && !COMBINE_DATA['Jeff George'].draft) COMBINE_DATA['Jeff George'].draft = 'U';
  if (COMBINE_DATA['Jeff Smith'] && !COMBINE_DATA['Jeff Smith'].draft) COMBINE_DATA['Jeff Smith'].draft = 'U';
  if (COMBINE_DATA['Jeremy Ebert'] && !COMBINE_DATA['Jeremy Ebert'].draft) COMBINE_DATA['Jeremy Ebert'].draft = 235;
  if (COMBINE_DATA['Jimmy Horn'] && !COMBINE_DATA['Jimmy Horn'].draft) COMBINE_DATA['Jimmy Horn'].draft = 'U';
  if (COMBINE_DATA['Joe Mixon'] && !COMBINE_DATA['Joe Mixon'].draft) COMBINE_DATA['Joe Mixon'].draft = 48;
  if (COMBINE_DATA['John Bates'] && !COMBINE_DATA['John Bates'].draft) COMBINE_DATA['John Bates'].draft = 166;
  if (COMBINE_DATA['John Ursua'] && !COMBINE_DATA['John Ursua'].draft) COMBINE_DATA['John Ursua'].draft = 236;
  if (COMBINE_DATA['Jordan Watkins'] && !COMBINE_DATA['Jordan Watkins'].draft) COMBINE_DATA['Jordan Watkins'].draft = 'U';
  if (COMBINE_DATA['Josh Johnson'] && !COMBINE_DATA['Josh Johnson'].draft) COMBINE_DATA['Josh Johnson'].draft = 'U';
  if (COMBINE_DATA['Junior Bergen'] && !COMBINE_DATA['Junior Bergen'].draft) COMBINE_DATA['Junior Bergen'].draft = 'U';
  if (COMBINE_DATA['Justin Watson'] && !COMBINE_DATA['Justin Watson'].draft) COMBINE_DATA['Justin Watson'].draft = 223;
  if (COMBINE_DATA['Juwann Winfree'] && !COMBINE_DATA['Juwann Winfree'].draft) COMBINE_DATA['Juwann Winfree'].draft = 187;
  if (COMBINE_DATA['Kawaan Baker'] && !COMBINE_DATA['Kawaan Baker'].draft) COMBINE_DATA['Kawaan Baker'].draft = 203;
  if (COMBINE_DATA['KeeSean Johnson'] && !COMBINE_DATA['KeeSean Johnson'].draft) COMBINE_DATA['KeeSean Johnson'].draft = 174;
  if (COMBINE_DATA['Keenan Reynolds'] && !COMBINE_DATA['Keenan Reynolds'].draft) COMBINE_DATA['Keenan Reynolds'].draft = 182;
  if (COMBINE_DATA['Kene Nwangwu'] && !COMBINE_DATA['Kene Nwangwu'].draft) COMBINE_DATA['Kene Nwangwu'].draft = 178;
  if (COMBINE_DATA['Kennard Backman'] && !COMBINE_DATA['Kennard Backman'].draft) COMBINE_DATA['Kennard Backman'].draft = 234;
  if (COMBINE_DATA['Kenneth Walker III'] && !COMBINE_DATA['Kenneth Walker III'].draft) COMBINE_DATA['Kenneth Walker III'].draft = 41;
  if (COMBINE_DATA['Kevin Dorsey'] && !COMBINE_DATA['Kevin Dorsey'].draft) COMBINE_DATA['Kevin Dorsey'].draft = 'U';
  if (COMBINE_DATA['Khalfani Muhammad'] && !COMBINE_DATA['Khalfani Muhammad'].draft) COMBINE_DATA['Khalfani Muhammad'].draft = 'U';
  if (COMBINE_DATA['Kiero Small'] && !COMBINE_DATA['Kiero Small'].draft) COMBINE_DATA['Kiero Small'].draft = 'U';
  if (COMBINE_DATA['Ko Kieft'] && !COMBINE_DATA['Ko Kieft'].draft) COMBINE_DATA['Ko Kieft'].draft = 218;
  if (COMBINE_DATA['Kyle Juszczyk'] && !COMBINE_DATA['Kyle Juszczyk'].draft) COMBINE_DATA['Kyle Juszczyk'].draft = 130;
  if (COMBINE_DATA['Kylen Granson'] && !COMBINE_DATA['Kylen Granson'].draft) COMBINE_DATA['Kylen Granson'].draft = 127;
  if (COMBINE_DATA['Latavius Murray'] && !COMBINE_DATA['Latavius Murray'].draft) COMBINE_DATA['Latavius Murray'].draft = 181;
  if (COMBINE_DATA['Luke Willson'] && !COMBINE_DATA['Luke Willson'].draft) COMBINE_DATA['Luke Willson'].draft = 158;
  // The Steelers' fifth-round receiver of 1999, on file as 2025 (Dec 22 2026: he showed up as a prospect with the college numbers of the
  // tight end Malcolm Johnson, class of 2015).
  if (COMBINE_DATA['Malcolm Johnson']) Object.assign(COMBINE_DATA['Malcolm Johnson'], { yr: 1999, school: 'Notre Dame', draft: 166 });
  if (COMBINE_DATA['Marcus Green'] && !COMBINE_DATA['Marcus Green'].draft) COMBINE_DATA['Marcus Green'].draft = 203;
  if (COMBINE_DATA['Marquez Williams'] && !COMBINE_DATA['Marquez Williams'].draft) COMBINE_DATA['Marquez Williams'].draft = 'U';
  if (COMBINE_DATA['Mason Schreck'] && !COMBINE_DATA['Mason Schreck'].draft) COMBINE_DATA['Mason Schreck'].draft = 245;
  if (COMBINE_DATA['Michael Cox'] && !COMBINE_DATA['Michael Cox'].draft) COMBINE_DATA['Michael Cox'].draft = 'U';
  if (COMBINE_DATA['Michael Pittman Jr.'] && !COMBINE_DATA['Michael Pittman Jr.'].draft) COMBINE_DATA['Michael Pittman Jr.'].draft = 34;
  if (COMBINE_DATA['Michael Smith'] && !COMBINE_DATA['Michael Smith'].draft) COMBINE_DATA['Michael Smith'].draft = 'U';
  if (COMBINE_DATA['Michael Wiley'] && !COMBINE_DATA['Michael Wiley'].draft) COMBINE_DATA['Michael Wiley'].draft = 'U';
  if (COMBINE_DATA['Michael Williams'] && !COMBINE_DATA['Michael Williams'].draft) COMBINE_DATA['Michael Williams'].draft = 245;
  if (COMBINE_DATA['Montrell Washington'] && !COMBINE_DATA['Montrell Washington'].draft) COMBINE_DATA['Montrell Washington'].draft = 162;
  if (COMBINE_DATA['Moritz Boehringer'] && !COMBINE_DATA['Moritz Boehringer'].draft) COMBINE_DATA['Moritz Boehringer'].draft = 180;
  if (COMBINE_DATA['Neal Sterling'] && !COMBINE_DATA['Neal Sterling'].draft) COMBINE_DATA['Neal Sterling'].draft = 242;
  if (COMBINE_DATA['Nick Muse'] && !COMBINE_DATA['Nick Muse'].draft) COMBINE_DATA['Nick Muse'].draft = 229;
  if (COMBINE_DATA['Odell Beckham Jr.'] && !COMBINE_DATA['Odell Beckham Jr.'].draft) COMBINE_DATA['Odell Beckham Jr.'].draft = 12;
  if (COMBINE_DATA['Ray-Ray McCloud'] && !COMBINE_DATA['Ray-Ray McCloud'].draft) COMBINE_DATA['Ray-Ray McCloud'].draft = 187;
  if (COMBINE_DATA['Ricky Jones'] && !COMBINE_DATA['Ricky Jones'].draft) COMBINE_DATA['Ricky Jones'].draft = 'U';
  if (COMBINE_DATA['Ricky White'] && !COMBINE_DATA['Ricky White'].draft) COMBINE_DATA['Ricky White'].draft = 238;
  if (COMBINE_DATA['Rico Gathers'] && !COMBINE_DATA['Rico Gathers'].draft) COMBINE_DATA['Rico Gathers'].draft = 'U';
  if (COMBINE_DATA['Russell Gage'] && !COMBINE_DATA['Russell Gage'].draft) COMBINE_DATA['Russell Gage'].draft = 194;
  if (COMBINE_DATA['Ryan Griffin'] && !COMBINE_DATA['Ryan Griffin'].draft) COMBINE_DATA['Ryan Griffin'].draft = 'U';
  if (COMBINE_DATA['Samori Toure'] && !COMBINE_DATA['Samori Toure'].draft) COMBINE_DATA['Samori Toure'].draft = 258;
  if (COMBINE_DATA['Scott Miller'] && !COMBINE_DATA['Scott Miller'].draft) COMBINE_DATA['Scott Miller'].draft = 208;
  if (COMBINE_DATA['Sean Clifford'] && !COMBINE_DATA['Sean Clifford'].draft) COMBINE_DATA['Sean Clifford'].draft = 149;
  if (COMBINE_DATA['Shi Smith'] && !COMBINE_DATA['Shi Smith'].draft) COMBINE_DATA['Shi Smith'].draft = 204;
  if (COMBINE_DATA['Tahj Washington'] && !COMBINE_DATA['Tahj Washington'].draft) COMBINE_DATA['Tahj Washington'].draft = 'U';
  if (COMBINE_DATA['Taylor Thompson'] && !COMBINE_DATA['Taylor Thompson'].draft) COMBINE_DATA['Taylor Thompson'].draft = 205;
  if (COMBINE_DATA['Ted Bolser'] && !COMBINE_DATA['Ted Bolser'].draft) COMBINE_DATA['Ted Bolser'].draft = 'U';
  if (COMBINE_DATA['Tejhaun Palmer'] && !COMBINE_DATA['Tejhaun Palmer'].draft) COMBINE_DATA['Tejhaun Palmer'].draft = 'U';
  if (COMBINE_DATA['Terrace Marshall Jr.'] && !COMBINE_DATA['Terrace Marshall Jr.'].draft) COMBINE_DATA['Terrace Marshall Jr.'].draft = 59;
  if (COMBINE_DATA['Theo Johnson'] && !COMBINE_DATA['Theo Johnson'].draft) COMBINE_DATA['Theo Johnson'].draft = 100;
  if (COMBINE_DATA['Tommy Mellott'] && !COMBINE_DATA['Tommy Mellott'].draft) COMBINE_DATA['Tommy Mellott'].draft = 'U';
  if (COMBINE_DATA['Toney Clemons'] && !COMBINE_DATA['Toney Clemons'].draft) COMBINE_DATA['Toney Clemons'].draft = 230;
  if (COMBINE_DATA['Tony Jones'] && !COMBINE_DATA['Tony Jones'].draft) COMBINE_DATA['Tony Jones'].draft = 'U';
  if (COMBINE_DATA['Trenton Cannon'] && !COMBINE_DATA['Trenton Cannon'].draft) COMBINE_DATA['Trenton Cannon'].draft = 204;
  if (COMBINE_DATA['Tyler Davis'] && !COMBINE_DATA['Tyler Davis'].draft) COMBINE_DATA['Tyler Davis'].draft = 206;
  if (COMBINE_DATA['Tyreek Hill'] && !COMBINE_DATA['Tyreek Hill'].draft) COMBINE_DATA['Tyreek Hill'].draft = 165;
  if (COMBINE_DATA['Velus Jones Jr.'] && !COMBINE_DATA['Velus Jones Jr.'].draft) COMBINE_DATA['Velus Jones Jr.'].draft = 174;
  if (COMBINE_DATA['Walt Powell'] && !COMBINE_DATA['Walt Powell'].draft) COMBINE_DATA['Walt Powell'].draft = 'U';
  if (COMBINE_DATA['Wayne Capers'] && !COMBINE_DATA['Wayne Capers'].draft) COMBINE_DATA['Wayne Capers'].draft = 'U';
  if (COMBINE_DATA['Willie Snead'] && !COMBINE_DATA['Willie Snead'].draft) COMBINE_DATA['Willie Snead'].draft = 'U';
  if (COMBINE_DATA['Woody Marks'] && !COMBINE_DATA['Woody Marks'].draft) COMBINE_DATA['Woody Marks'].draft = 116;
  if (COMBINE_DATA['Zac Brooks'] && !COMBINE_DATA['Zac Brooks'].draft) COMBINE_DATA['Zac Brooks'].draft = 'U';
  if (COMBINE_DATA['Zach Davidson'] && !COMBINE_DATA['Zach Davidson'].draft) COMBINE_DATA['Zach Davidson'].draft = 168;
  if (COMBINE_DATA['Zander Horvath'] && !COMBINE_DATA['Zander Horvath'].draft) COMBINE_DATA['Zander Horvath'].draft = 260;

  // === 2025 NFL DRAFT — SKILL POSITION PICKS (QB/RB/WR/TE) ===
  // Source: Wikipedia 2025 NFL Draft, verified via NFL.com/CBS/ESPN
  // Helper: set draft pick if player exists and doesn't already have it
  function _sd25(name, pick, team, pos, school) {
    if (!COMBINE_DATA[name]) COMBINE_DATA[name] = { yr: 2025, pos: pos, school: school };
    COMBINE_DATA[name].draft = pick;   // force — this is confirmed draft capital
    COMBINE_DATA[name].yr = 2025;      // force — this is a 2025 drafted player
    if (!COMBINE_DATA[name].dt) COMBINE_DATA[name].dt = team;
  }
  // Round 1
  _sd25('Cam Ward', 1, 'TEN', 'QB', 'Miami (FL)');
  _sd25('Travis Hunter', 2, 'JAX', 'WR', 'Colorado');
  _sd25('Ashton Jeanty', 6, 'LV', 'RB', 'Boise State');
  _sd25('Tetairoa McMillan', 8, 'CAR', 'WR', 'Arizona');
  _sd25('Colston Loveland', 10, 'CHI', 'TE', 'Michigan');
  _sd25('Tyler Warren', 14, 'IND', 'TE', 'Penn State');
  _sd25('Emeka Egbuka', 19, 'TB', 'WR', 'Ohio State');
  _sd25('Omarion Hampton', 22, 'LAC', 'RB', 'North Carolina');
  _sd25('Matthew Golden', 23, 'GB', 'WR', 'Texas');
  _sd25('Jaxson Dart', 25, 'NYG', 'QB', 'Ole Miss');
  // Round 2
  _sd25("Jayden Higgins", 34, 'HOU', 'WR', 'Iowa State');  // was Jaylin Noel
  _sd25('Quinshon Judkins', 36, 'CLE', 'RB', 'Ohio State');
  _sd25('TreVeyon Henderson', 38, 'NE', 'RB', 'Ohio State');
  _sd25('Luther Burden III', 39, 'CHI', 'WR', 'Missouri');
  _sd25('Tyler Shough', 40, 'NO', 'QB', 'Louisville');
  _sd25('Mason Taylor', 42, 'NYJ', 'TE', 'LSU');
  _sd25('Terrance Ferguson', 46, 'LAR', 'TE', 'Oregon');
  _sd25('Elijah Arroyo', 50, 'SEA', 'TE', 'Miami (FL)');
  _sd25('Tre Harris', 55, 'LAC', 'WR', 'Ole Miss');
  _sd25('Jack Bech', 58, 'LV', 'WR', 'TCU');   // was 'Josh Hoover' (TCU QB, now an Indiana 2027 devy) - stamped him as drafted (fixed 2026-10-17)
  _sd25('RJ Harvey', 60, 'DEN', 'RB', 'UCF');
  // Round 3
  _sd25('Harold Fannin Jr.', 67, 'CLE', 'TE', 'Bowling Green');
  // Kyle Williams — combine_data.js's entry is the OLD 49ers WR (ASU 2010, pick 206, SFO),
  // so _sd25's soft merge left a corrupt hybrid (rookie draft slot + old player's school/
  // measurables/dt). Force-overwrite with the 2025 Patriots rookie (same idiom as Ryan
  // Williams above). His college stats are patched separately in index.html _csPatch1.
  COMBINE_DATA['Kyle Williams'] = { yr: 2025, school: 'Washington State', pos: 'WR', ht: '5-11', wt: 190, forty: 4.40, draft: 69, ras: 8.24, dt: 'NWE' };
  _sd25('Kyle Williams', 69, 'NE', 'WR', 'Washington State');
  _sd25("Isaac TeSlaa", 70, 'DET', 'WR', 'Arkansas');  // was Andrew Armstrong
  _sd25("Pat Bryant", 74, 'DEN', 'WR', 'Illinois');  // was Zakhari Franklin
  _sd25("Jaylin Noel", 79, 'HOU', 'WR', 'Iowa State');  // was Jayden Higgins
  _sd25('Kaleb Johnson', 83, 'PIT', 'RB', 'Iowa');
  _sd25('Savion Williams', 87, 'GB', 'WR', 'TCU');
  _sd25('Jalen Milroe', 92, 'SEA', 'QB', 'Alabama');
  _sd25('Dillon Gabriel', 94, 'CLE', 'QB', 'Oregon');
  _sd25('Tai Felton', 102, 'MIN', 'WR', 'Maryland');
  _sd25('Chimere Dike', 103, 'TEN', 'WR', 'Florida');
  // Round 4
  _sd25('Bhayshul Tuten', 104, 'JAX', 'RB', 'Virginia Tech');
  _sd25('Cam Skattebo', 105, 'NYG', 'RB', 'Arizona State');
  _sd25("Dont'e Thornton Jr.", 108, 'LV', 'WR', 'Tennessee');
  _sd25("Arian Smith", 110, 'NYJ', 'WR', 'Georgia');  // was Dillon Bell
  _sd25("Trevor Etienne", 114, 'CAR', 'RB', 'Georgia');  // was Nate Frazier
  _sd25('Woody Marks', 116, 'HOU', 'RB', 'USC');
  _sd25('Jarquez Hunter', 117, 'LAR', 'RB', 'Auburn');
  _sd25('Gunnar Helm', 120, 'TEN', 'TE', 'Texas');
  _sd25('Dylan Sampson', 126, 'CLE', 'RB', 'Tennessee');
  _sd25("Jaylin Lane", 128, 'WAS', 'WR', 'Virginia Tech');  // was Da'Quan Felton
  _sd25('Jalen Royals', 133, 'KC', 'WR', 'Utah State');
  _sd25('Elic Ayomanor', 136, 'TEN', 'WR', 'Stanford');
  _sd25("Jordan Watkins", 138, 'SF', 'WR', 'Ole Miss');  // was Juice Wells
  // Round 5
  _sd25('Shedeur Sanders', 144, 'CLE', 'QB', 'Colorado');
  _sd25('Jordan James', 147, 'SF', 'RB', 'Oregon');
  _sd25('Jaydon Blue', 149, 'DAL', 'RB', 'Texas');
  _sd25('DJ Giddens', 151, 'IND', 'RB', 'Kansas State');
  _sd25("KeAndre Lambert-Smith", 158, 'LAC', 'WR', 'Auburn');  // was Camden Brown
  _sd25('Mitchell Evans', 163, 'CAR', 'TE', 'Notre Dame');
  _sd25('Oronde Gadsden II', 165, 'LAC', 'TE', 'Syracuse');
  _sd25('Tory Horton', 166, 'SEA', 'WR', 'Colorado State');
  // Round 6
  _sd25('Ollie Gordon II', 179, 'MIA', 'RB', 'Oklahoma State');
  _sd25('Kyle McCord', 181, 'PHI', 'QB', 'Syracuse');
  _sd25('Devin Neal', 184, 'NO', 'RB', 'Kansas');
  _sd25('Will Howard', 185, 'PIT', 'QB', 'Ohio State');
  _sd25('Kalel Mullings', 188, 'TEN', 'RB', 'Michigan');
  _sd25('Riley Leonard', 189, 'IND', 'QB', 'Notre Dame');
  _sd25('Tahj Brooks', 193, 'CIN', 'RB', 'Texas Tech');
  _sd25('Graham Mertz', 197, 'HOU', 'QB', 'Florida');  // was typed as DJ Lagway (a 2027 prospect) - fixed Dec 21 2026
  _sd25('Gavin Bartholomew', 202, 'MIN', 'TE', 'Pittsburgh');
  _sd25('LaJohntay Wester', 203, 'BAL', 'WR', 'Colorado');
  _sd25("Jimmy Horn Jr.", 208, 'CAR', 'WR', 'Colorado');  // was Drelon Miller
  _sd25("Tommy Mellott", 213, 'LV', 'WR', 'Montana State');  // was Ty Okada
  _sd25('Cam Miller', 215, 'LV', 'QB', 'North Dakota State');
  // Round 7
  _sd25('Thomas Fidone II', 219, 'NYG', 'TE', 'Nebraska');
  _sd25("Damien Martinez", 223, 'SEA', 'RB', 'Miami (FL)');  // was Mark Fletcher Jr.
  _sd25('Brashard Smith', 228, 'KC', 'RB', 'SMU');
  _sd25('Quinn Ewers', 231, 'MIA', 'QB', 'Texas');
  _sd25('Kyle Monangai', 233, 'CHI', 'RB', 'Rutgers');
  _sd25("Tez Johnson", 235, 'TB', 'WR', 'Oregon');  // was Traeshon Holden
  _sd25('LeQuint Allen Jr.', 236, 'JAX', 'RB', 'Syracuse');
  _sd25('Ricky White III', 238, 'SEA', 'WR', 'UNLV');
  _sd25('Phil Mafah', 239, 'DAL', 'RB', 'Clemson');
  _sd25("Caleb Lohner", 241, 'DEN', 'TE', 'Utah');  // was Brant Kuithe
  _sd25('Konata Mumpfield', 242, 'LAR', 'WR', 'Pittsburgh');
  _sd25('Dominic Lovett', 244, 'DET', 'WR', 'Georgia');
  _sd25('Jacory Croskey-Merritt', 245, 'WAS', 'RB', 'Arizona');
  _sd25('Moliki Matavao', 248, 'NO', 'TE', 'UCLA');
  _sd25("Junior Bergen", 252, 'SF', 'WR', 'Montana');  // was Aaron Fontes
  _sd25("Tre' Harris", 55, 'LAC', 'WR', 'Ole Miss');  // the site's key has the apostrophe; combine_data had pick 22
  // 2025 undrafted players that carried a projected or another player's pick (checked against the nflverse draft list, Dec 21 2026)
  ['Andrew Armstrong', 'Zakhari Franklin', "Da'Quan Felton", 'Antwane Wells Jr.', 'Traeshon Holden', 'Brant Kuithe', 'Aaron Fontes',
   'Isaiah Bond', 'Corey Kiner', 'Nathan Carter'].forEach(function (n) {
    if (COMBINE_DATA[n]) COMBINE_DATA[n].draft = 'U';
  });
  _sd25('Luke Lachey', 255, 'HOU', 'TE', 'Iowa');

  // === 2025 NOTABLE UDFAs — SKILL POSITIONS ===
  // Players likely in COLLEGE_STATS/COMBINE_DATA who went undrafted
  function _udfa25(name, team, pos, school) {
    if (!COMBINE_DATA[name]) COMBINE_DATA[name] = { yr: 2025, pos: pos, school: school };
    COMBINE_DATA[name].draft = 'U';    // force — confirmed UDFA
    COMBINE_DATA[name].yr = 2025;      // force — 2025 class
    if (!COMBINE_DATA[name].dt) COMBINE_DATA[name].dt = team;
  }
  _udfa25('Xavier Restrepo', 'TB', 'WR', 'Miami (FL)');
  _udfa25('Raheim Sanders', 'LAC', 'RB', 'South Carolina');
  _udfa25('Jacolby George', 'CAR', 'WR', 'Miami (FL)');
  _udfa25('Julian Fleming', 'GB', 'WR', 'Penn State');
  _udfa25('Muhsin Muhammad III', 'CAR', 'WR', 'Texas A&M');
  _udfa25('Seth Henigan', 'JAX', 'QB', 'Memphis');
  _udfa25('Max Brosmer', 'MIN', 'QB', 'Minnesota');
  _udfa25('Quali Conley', 'CIN', 'RB', 'Arizona');
  _udfa25('Silas Bolden', 'MIN', 'WR', 'Texas');
  _udfa25('Nick Nash', 'ARI', 'WR', 'San Jose State');
  _udfa25('DJ Uiagalelei', 'LV', 'QB', 'Florida State');
  _udfa25('Luke Grimm', 'LAC', 'WR', 'Kansas');
  _udfa25('Ethan Garbers', 'CAR', 'QB', 'UCLA');
  _udfa25('Theo Wease Jr.', 'DET', 'WR', 'Memphis');
  _udfa25('Ben Yurosek', 'DET', 'TE', 'Georgia');
  _udfa25('Bryson Nesbit', 'DET', 'TE', 'North Carolina');
  _udfa25('Rocket Sanders', 'LAC', 'RB', 'South Carolina');
  _udfa25('Donovan Edwards', 'NYJ', 'RB', 'Michigan');
  _udfa25('Ahmani Marshall', 'CLE', 'RB', 'Appalachian State');
  _udfa25('Brady Cook', 'NYJ', 'QB', 'Missouri');
  _udfa25('Payton Thorne', 'CIN', 'QB', 'Auburn');
  _udfa25('Connor Bazelak', 'TB', 'QB', 'Bowling Green');
  _udfa25('Marcus Major Jr.', 'MIN', 'RB', 'Minnesota');
  _udfa25('Keleki Latu', 'BUF', 'TE', 'Washington');
  _udfa25('Lan Larison', 'NE', 'RB', 'UC Davis');
  _udfa25('Marcus Yarns', 'NO', 'RB', 'Delaware');
  // Tanner Koziol removed Dec 21 2026: he went back to school (Houston) and was a 2026 pick (164, JAX) - combine_data.js has the right row
  if (COMBINE_DATA['Dallen Bentley']) { COMBINE_DATA['Dallen Bentley'].draft = 256; COMBINE_DATA['Dallen Bentley'].dt = 'DEN'; }  // was 'U'; official 2026 pick 256

  // Sync 2025 draft/UDFA teams from COMBINE_DATA.dt back to D[].t
  // d.js may have pre-draft teams (e.g., Gadsden as MIA instead of LAC)
  // NOTE: cb.dt stores ABBREVIATIONS but the codes are not consistent — most
  // entries use 2-letter codes (TEN, BAL, ATL) while some recent imports use
  // 3-letter codes (TAM, GNB, KAN, LVR, NWE, NOR, SFO). D[].t stores FULL
  // NAMES (e.g., "Tennessee Titans"). We first normalize the 3-letter codes
  // to their 2-letter equivalents, then look up the full team name. Without
  // the normalization step, a player like Emeka Egbuka (cb.dt="TAM") would
  // miss the lookup and have d.t corrupted to the bare abbreviation.
  var _SD25_3TO2 = {GNB:'GB',KAN:'KC',LVR:'LV',NWE:'NE',NOR:'NO',SFO:'SF',TAM:'TB'};
  var _SD25_ABBR_TO_FULL = {
    'ARI':'Arizona Cardinals','ATL':'Atlanta Falcons','BAL':'Baltimore Ravens','BUF':'Buffalo Bills',
    'CAR':'Carolina Panthers','CHI':'Chicago Bears','CIN':'Cincinnati Bengals','CLE':'Cleveland Browns',
    'DAL':'Dallas Cowboys','DEN':'Denver Broncos','DET':'Detroit Lions','GB':'Green Bay Packers',
    'HOU':'Houston Texans','IND':'Indianapolis Colts','JAX':'Jacksonville Jaguars','KC':'Kansas City Chiefs',
    'LAC':'Los Angeles Chargers','LAR':'Los Angeles Rams','LV':'Las Vegas Raiders','MIA':'Miami Dolphins',
    'MIN':'Minnesota Vikings','NE':'New England Patriots','NO':'New Orleans Saints','NYG':'New York Giants',
    'NYJ':'New York Jets','PHI':'Philadelphia Eagles','PIT':'Pittsburgh Steelers','SF':'San Francisco 49ers',
    'SEA':'Seattle Seahawks','TB':'Tampa Bay Buccaneers','TEN':'Tennessee Titans','WAS':'Washington Commanders'
  };
  D.forEach(function(d) {
    var cb = COMBINE_DATA[d.n];
    if (cb && cb.yr === 2025 && cb.dt) {
      // Normalize 3-letter combine-data codes to standard 2-letter codes first
      var abbr = _SD25_3TO2[cb.dt] || cb.dt;
      var fullTeam = _SD25_ABBR_TO_FULL[abbr];
      // Only overwrite d.t if we got a real full name. If lookup misses
      // (unusual abbreviation), keep d.t as-is rather than corrupting it
      // with the raw abbreviation.
      // FILL ONLY (2026-09-24): d.js teams now come from the daily roster
      // refresh, so a set d.t is current — overwriting it reverted 2025
      // draftees who have moved since (Kaleb Johnson GB -> PIT, Jaydon Blue,
      // Jarquez Hunter, Quinn Ewers, Phil Mafah; Devin Neal FA -> NO).
      if (fullTeam && !d.t) d.t = fullTeam;
    }
  });

  // === NAME ALIASES: create COMBINE_DATA entries under alternate name spellings ===
  // D[] uses curly apostrophes, COMBINE_DATA uses plain names. Create cross-references.
  var _cbNameAliases = {
    "Tre' Harris": "Tre Harris", "Josh Palmer": "Josh Palmer",
    "Mitchell Tinsley": "Mitchell Tinsley", "Chris Brooks": "Christopher Brooks",
    "John Metchie III": "John Metchie", "Mitch Trubisky": "Mitchell Trubisky"
  };
  Object.keys(_cbNameAliases).forEach(function(alt) {
    var canonical = _cbNameAliases[alt];
    if (COMBINE_DATA[canonical] && !COMBINE_DATA[alt]) COMBINE_DATA[alt] = COMBINE_DATA[canonical];
    if (COMBINE_DATA[alt] && !COMBINE_DATA[canonical]) COMBINE_DATA[canonical] = COMBINE_DATA[alt];
  });

  // === DRAFT SLOT CORRECTIONS (Dec 21 2026) ===
  // 48 prospects had the wrong overall pick, no pick at all (the model then guessed the middle of the round) or a wrong
  // draft year. Checked against two separate draft lists, nflverse and ESPN, 2017-2026: they agree on every slot here.
  // The year is set too because the prospect model trusts yr as soon as a record has a pick.
  COMBINE_DATA['D.J. Chark'] = COMBINE_DATA['DJ Chark'];  // same player, his college stats sit under the dotted name
  COMBINE_DATA['Frank Gore Jr.'] = COMBINE_DATA['Frank Gore Jr.'] || { school: 'Southern Miss' };  // was borrowing his father's 2005 record (pick 65)
  if (COMBINE_DATA['Tank Dell'] && COMBINE_DATA['Nathaniel Dell']) {  // same player: bring over his measurables
    Object.keys(COMBINE_DATA['Nathaniel Dell']).forEach(function(k) { if (COMBINE_DATA['Tank Dell'][k] == null) COMBINE_DATA['Tank Dell'][k] = COMBINE_DATA['Nathaniel Dell'][k]; });
  }
  (function() {
  // Keep one-letter strings ('U') out of these two lists: scripts/split_combine.js finds the names by their quotes.
  var _slotFixes = {
    2017: { "DeAngelo Yancey": 175, "Devante Mays": 238, "Marquez Williams": 240, "Khalfani Muhammad": 241, "Mason Schreck": 251 },
    2018: { "Tre'Quan Smith": 91, "J'Mon Moore": 133, "David Williams": 226, "Austin Proehl": 255 },
    2019: { "Ty Johnson": 186, "Kerrith Whyte Jr.": 222, "Chandler Cox": 233, "Olabisi Johnson": 247 },
    2020: { "Tommy Stevens": 240 },
    2021: { "Jaylen Waddle": 6, "DeVonta Smith": 10, "Kellen Mond": 66, "Kene Nwangwu": 119, "John Bates": 124, "Jalen Camp": 209, "Kawaan Baker": 255 },
    2022: { "Ty Chandler": 169, "Andrew Ogletree": 192, "John FitzPatrick": 213, "Nick Muse": 227, "Brittain Brown": 250 },
    2023: { "Tank Dell": 69, "De'Von Achane": 84, "Stetson Bennett IV": 128, "Evan Hull": 176, "Chris Rodriguez Jr.": 193, "Scott Matlock": 200, "Lew Nichols": 235 },
    2024: { "Theo Johnson": 107, "Ray Davis": 128, "Sione Vaki": 132, "Isaiah Davis": 173, "Casey Washington": 187, "Tejhaun Palmer": 191, "Dylan Laube": 208, "Ryan Flournoy": 216, "Tahj Washington": 241 },
    2026: { "Max Bredeson": 159 }
  };
  var _wentUndrafted = { "Brock Wright": 2021, "Frank Gore Jr.": 2024, "Dane Key": 2026, "Miles Kitselman": 2026, "Noah Thomas": 2026,
    "Cash Jones": 2026, "Jordan Dingle": 2026, "Zach Calzada": 2026, "Maverick McIvor": 2026, "Montorie Foster Jr.": 2025 };
  function _setSlot(n, yr, pick) { var r = COMBINE_DATA[n] || (COMBINE_DATA[n] = {}); r.yr = yr; r.draft = pick; delete r.draftProj; }
  COMBINE_DATA["Montorie Foster Jr."] = COMBINE_DATA["Montorie Foster Jr."] || COMBINE_DATA["Montorie Foster"];
  Object.keys(_slotFixes).forEach(function(yr) { Object.keys(_slotFixes[yr]).forEach(function(n) { _setSlot(n, +yr, _slotFixes[yr][n]); }); });
  Object.keys(_wentUndrafted).forEach(function(n) { _setSlot(n, _wentUndrafted[n], 'U'); });
  // Drafted players the prospect page left out or misfiled: no position, the wrong pick or year, or a namesake's record.
  // Picks from the draft lists, sizes and testing from the combine or his pro day. Same rule on quotes as above.
  COMBINE_DATA["De'Angelo Henderson Sr."] = COMBINE_DATA["De'Angelo Henderson Sr."] || COMBINE_DATA["DeAngelo Henderson"];
  delete COMBINE_DATA["DeAngelo Henderson"];  // filed without the apostrophe, so his seasons and his pick never met
  delete COMBINE_DATA["Christopher Brooks"];  // second copy of Chris Brooks
  delete COMBINE_DATA["Mike Williams"];       // was the 2010 Syracuse receiver
  delete COMBINE_DATA["Rodney Smith"];        // was the 2013 Florida State receiver; the running back is Minnesota, 2020
  delete COMBINE_DATA["David Moore"];         // was a 2021 Central Michigan quarterback with some of his testing
  var _fixed = {
    "Mike Williams": { yr: 2017, draft: 7, school: "Clemson", pos: "WR", ht: "6-4", wt: 218, forty: 4.54, bench: 15, vert: 32.5, broad: 121, ras: 7.23, dt: "LAC" },
    "Chad Kelly": { yr: 2017, draft: 253, school: "Mississippi", pos: "QB", ht: "6-2", wt: 228, dt: "DEN" },
    "De'Angelo Henderson Sr.": { yr: 2017, draft: 203, pos: "RB" },
    "David Moore": { yr: 2017, draft: 226, school: "East Central", pos: "WR", ht: "6-0", wt: 219, forty: 4.43, bench: 26, vert: 36.5, broad: 124, cone: 6.98, shuttle: 4.38, ras: 8.99, dt: "SEA" },
    "Justin Watson": { draft: 144 },
    "Trenton Cannon": { school: "Virginia State", pos: "RB", ht: "5-10", wt: 185, forty: 4.4 },
    "John Ursua": { school: "Hawai'i", pos: "WR", ht: "5-9", wt: 178, forty: 4.56, bench: 17, vert: 37, broad: 120, cone: 6.77, shuttle: 4.16 },
    "Cole McDonald": { school: "Hawai'i", pos: "QB" },
    "Ben DiNucci": { yr: 2020, draft: 231, pos: "QB", ht: "6-2", wt: 210 },
    "Nate Stanley": { pos: "QB" },
    "Mike Strachan": { yr: 2021, draft: 229, pos: "WR", ht: "6-5", wt: 226, forty: 4.54, bench: 20, vert: 35, broad: 127, cone: 6.96, shuttle: 4.36 },
    "Zach Davidson": { school: "Central Missouri", pos: "TE" },
    "DeWayne McBride": { school: "UAB", pos: "RB" },
    "Colton Dowell": { draft: 228, school: "UT Martin", pos: "WR", ht: "6-3", wt: 212 },
    "Grant DuBose": { draft: 256, pos: "WR" },
    "Bub Means": { pos: "WR" },
    "Cash Jones": { school: "Georgia", pos: "RB" },
    "Jordan Dingle": { school: "South Carolina", pos: "TE" },
    "Zach Calzada": { school: "Kentucky", pos: "QB" },
    "Maverick McIvor": { school: "Western Kentucky", pos: "QB" },
    "Jalen Hurd": { pos: "WR" },         // a running back at Tennessee, drafted as a receiver
    "Donaven McCulley": { pos: "WR" },   // a quarterback for one year, a receiver since
    "Justin Jones": { pos: "RB" }
  };
  Object.keys(_fixed).forEach(function(n) {
    var r = COMBINE_DATA[n] || (COMBINE_DATA[n] = {});
    Object.keys(_fixed[n]).forEach(function(k) { r[k] = _fixed[n][k]; });
  });
  // Played college ball again in fall 2026 (ESPN game logs), so they are 2027 seniors, not undrafted 2026 players.
  // One plain line each: the weekly stats and birthday jobs read this file and only recognize that form.
  if (!COMBINE_DATA['Braylin Presley']) COMBINE_DATA['Braylin Presley'] = { school: 'Oklahoma State', pos: 'WR', devy: true, eligYr: 2027, yr: 2027, draftProj: 'U' };
  if (!COMBINE_DATA['Jarvis Rush']) COMBINE_DATA['Jarvis Rush'] = { school: 'Alcorn State', pos: 'WR', devy: true, eligYr: 2027, yr: 2027, draftProj: 'U' };
  if (!COMBINE_DATA['Kyndon Fuselier']) COMBINE_DATA['Kyndon Fuselier'] = { school: 'Lamar', pos: 'WR', devy: true, eligYr: 2027, yr: 2027, draftProj: 'U' };
  if (!COMBINE_DATA['Trenton Leary']) COMBINE_DATA['Trenton Leary'] = { school: 'Texas Southern', pos: 'WR', devy: true, eligYr: 2027, yr: 2027, draftProj: 'U' };
  })();

  // === BACKFILL D[] draft capital from COMBINE_DATA ===
  // Many D[] entries are missing the dr field (184 skill players). COMBINE_DATA has
  // draft pick info for most of them. Merge it back so player cards, prospect table DC
  // column, and all other displays have access to draft capital.
  if (typeof D !== 'undefined' && typeof COMBINE_DATA !== 'undefined') {
    // Name alias map: D[] name → COMBINE_DATA name (for known mismatches)
    const _drAliases = {
      "Tre' Harris": "Tre Harris", "Josh Palmer": "Josh Palmer",
      "Mitchell Tinsley": "Mitchell Tinsley", "Chris Brooks": "Christopher Brooks",
      "John Metchie III": "John Metchie", "Mitch Trubisky": "Mitchell Trubisky"
    };
    D.forEach(function(d) {
      if (!d.n) return;
      // Try exact name, then alias, then suffix variations
      var cb = COMBINE_DATA[d.n] || (_drAliases[d.n] ? COMBINE_DATA[_drAliases[d.n]] : null);
      if (!cb) {
        // Try Jr./Sr. suffix variations
        var noSuffix = d.n.replace(/\s+(Jr\.?|Sr\.?|II|III|IV|V)$/i, '').trim();
        var withSuffix = d.n + ' Jr.';
        cb = (noSuffix !== d.n) ? COMBINE_DATA[noSuffix] : (COMBINE_DATA[withSuffix] || COMBINE_DATA[d.n + ' Jr']);
      }
      if (!cb) {
        // Try stripping apostrophes/special chars
        var cleaned = d.n.replace(/[''`]/g, '');
        if (cleaned !== d.n) cb = COMBINE_DATA[cleaned];
      }
      // For 2026 prospects, ALWAYS overwrite d.dr from COMBINE_DATA so post-draft
      // updates flow through. For older years, preserve existing d.dr.
      var force2026 = cb && cb.yr === 2026;
      if (d.dr != null && !force2026) return; // already has dr
      if (cb && cb.draft != null) {
        d.dr = (cb.draft === 'U' || cb.draft === 'u') ? 'U' : parseInt(cb.draft) || cb.draft;
      } else if (cb && cb.draftProj != null) {
        d.dr = (cb.draftProj === 'U' || cb.draftProj === 'u') ? 'U' : parseInt(cb.draftProj) || cb.draftProj;
      }
    });
  }
}
