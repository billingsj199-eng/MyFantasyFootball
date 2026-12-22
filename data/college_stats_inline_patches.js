// College stats patches 1-3 (Travis Hunter, Chris Bell, 2025 QB + missing-season backfill).
// Moved out of index.html 2026-12-16 (site speed: ~85 KB every visit downloaded for the Prospect
// model only). Loaded by window._ensureCollegeStatsData() (index.html), which applies
// _csPatch1/2/3 after college_stats.js. Edit the rows here; bump this file's ?v= there.
// === Travis Hunter — complete college stats (Jackson State + Colorado) ===
// Lazy-applied by _ensureCollegeStatsData() after college_stats.js loads.
window._csPatch1 = function() {
if (typeof COLLEGE_STATS !== 'undefined') {
  // Bucky Irving, Christian Watson, Trey Lance patches (moved from earlier in file)
  if (!COLLEGE_STATS['Bucky Irving']) COLLEGE_STATS['Bucky Irving'] = [];
  if (COLLEGE_STATS['Bucky Irving'].length === 0) {
    COLLEGE_STATS['Bucky Irving'].push({yr:2021,tm:"Minnesota",conf:"Big Ten",gp:9,ra:81,ry:380,rtd:3,rec:5,rcy:35,fpts:62.0});
    COLLEGE_STATS['Bucky Irving'].push({yr:2022,tm:"Oregon",conf:"Pac-12",gp:13,ra:152,ry:832,rtd:8,rec:19,rcy:157,rctd:1,fpts:162.4});
    COLLEGE_STATS['Bucky Irving'].push({yr:2023,tm:"Oregon",conf:"Pac-12",gp:14,ra:252,ry:1180,rtd:11,rec:30,rcy:280,rctd:2,fl:2,fpts:235.0});
  }
  if (!COLLEGE_STATS['Christian Watson']) COLLEGE_STATS['Christian Watson'] = [];
  if (COLLEGE_STATS['Christian Watson'].length === 0) {
    COLLEGE_STATS['Christian Watson'].push({yr:2019,tm:"North Dakota State",conf:"MVFC",gp:10,rec:7,rcy:85,rctd:0,fpts:12.0});
    COLLEGE_STATS['Christian Watson'].push({yr:2020,tm:"North Dakota State",conf:"MVFC",gp:6,rec:22,rcy:360,rctd:4,fpts:71.0});
    COLLEGE_STATS['Christian Watson'].push({yr:2021,tm:"North Dakota State",conf:"MVFC",gp:12,ra:21,ry:152,rtd:1,rec:43,rcy:800,rctd:7,fpts:164.7});
  }
  if (!COLLEGE_STATS['Trey Lance']) COLLEGE_STATS['Trey Lance'] = [];
  if (COLLEGE_STATS['Trey Lance'].length === 0) {
    COLLEGE_STATS['Trey Lance'].push({yr:2019,tm:"North Dakota State",conf:"MVFC",gp:16,pa:287,pc:192,py:2786,ptd:28,int:0,ra:169,ry:1100,rtd:14,fl:1,fpts:415.4});
  }
  COLLEGE_STATS['Travis Hunter'] = [
    // Jackson State 2022 (PFF OFF 85.8, PASS 85.8 — 18 rec, 190 yds, 4 TD per PFF)
    {yr:2022,tm:"Jackson State",conf:"SWAC",gp:11,py:0,ptd:0,int:0,pc:0,pa:0,ry:8,rtd:0,ra:2,rec:18,rcy:190,rctd:4,fl:0,fpts:52.8,pff:85.8},
    // Colorado 2023 (PFF OFF 77.6, PASS 78.9 — 9 GP, broke foot)
    {yr:2023,tm:"Colorado",conf:"Big 12",gp:9,py:0,ptd:0,int:0,pc:0,pa:0,ry:19,rtd:0,ra:4,rec:57,rcy:721,rctd:5,fl:1,fpts:130.5,pff:77.6},
    // Colorado 2024 Heisman (PFF OFF 86.3, PASS 89.0 — 13 GP)
    {yr:2024,tm:"Colorado",conf:"Big 12",gp:13,py:0,ptd:0,int:0,pc:0,pa:0,ry:54,rtd:0,ra:8,rec:96,rcy:1258,rctd:15,fl:0,fpts:269.2,pff:86.3}
  ];

  // === Tetairoa McMillan — add PFF per-season grades from PFF receiving_summary CSVs ===
  // 2024: 84.8, 2023: 87.4, 2022: 66.5
  if (COLLEGE_STATS['Tetairoa McMillan']) {
    COLLEGE_STATS['Tetairoa McMillan'].forEach(function(s) {
      if (s.yr === 2024) s.pff = 84.8;
      else if (s.yr === 2023) s.pff = 87.4;
      else if (s.yr === 2022) s.pff = 66.5;
    });
  }

  // === Quinshon Judkins — complete college stats (Ole Miss + Ohio State) ===
  COLLEGE_STATS['Quinshon Judkins'] = [
    // Ole Miss 2022 (true freshman — immediate starter, 1567 rush yds)
    {yr:2022,tm:"Ole Miss",conf:"SEC",gp:13,py:0,ptd:0,int:0,pc:0,pa:0,ry:1567,rtd:16,ra:219,rec:22,rcy:132,rctd:1,fl:0,fpts:282.9},
    // Ole Miss 2023 (sophomore — 1158 rush yds, declared after season)
    {yr:2023,tm:"Ole Miss",conf:"SEC",gp:12,py:0,ptd:0,int:0,pc:0,pa:0,ry:1158,rtd:15,ra:194,rec:22,rcy:149,rctd:2,fl:0,fpts:243.7},
    // Ohio State 2024 (transfer — split carries with TreVeyon Henderson)
    {yr:2024,tm:"Ohio State",conf:"Big Ten",gp:16,py:0,ptd:0,int:0,pc:0,pa:0,ry:995,rtd:11,ra:193,rec:22,rcy:161,rctd:2,fl:0,fpts:204.6}
  ];

  // === Matthew Golden — complete college stats (Houston + Texas) from PFF CSVs ===
  COLLEGE_STATS['Matthew Golden'] = [
    // Houston 2022 (true freshman — PFF offense 65.3)
    {yr:2022,tm:"Houston",conf:"AAC",gp:11,py:0,ptd:0,int:0,pc:0,pa:0,ry:0,rtd:0,ra:0,rec:38,rcy:584,rctd:7,fl:0,fpts:119.4,pff:65.3},
    // Houston 2023 (sophomore — 9 GP, PFF offense 68.4)
    {yr:2023,tm:"Houston",conf:"Big 12",gp:9,py:0,ptd:0,int:0,pc:0,pa:0,ry:0,rtd:0,ra:0,rec:39,rcy:419,rctd:6,fl:0,fpts:97.4,pff:68.4},
    // Texas 2024 (transfer — breakout, PFF offense 74.0, 16 GP playoff run)
    {yr:2024,tm:"Texas",conf:"SEC",gp:16,py:0,ptd:0,int:0,pc:0,pa:0,ry:0,rtd:0,ra:0,rec:58,rcy:987,rctd:9,fl:0,fpts:181.7,pff:74.0}
  ];

  // === Kyle Williams — complete college stats (UNLV + Washington State) from PFF CSVs ===
  COLLEGE_STATS['Kyle Williams'] = [
    // UNLV 2020 (true freshman — 6 GP COVID season, PFF offense 73.3)
    {yr:2020,tm:"UNLV",conf:"Mountain West",gp:6,py:0,ptd:0,int:0,pc:0,pa:0,ry:0,rtd:0,ra:0,rec:35,rcy:426,rctd:2,fl:0,fpts:72.1,pff:73.3},
    // UNLV 2021 (PFF offense 71.7)
    {yr:2021,tm:"UNLV",conf:"Mountain West",gp:10,py:0,ptd:0,int:0,pc:0,pa:0,ry:0,rtd:0,ra:0,rec:42,rcy:601,rctd:2,fl:0,fpts:93.1,pff:71.7},
    // UNLV 2022 (PFF offense 71.4, 9 GP)
    {yr:2022,tm:"UNLV",conf:"Mountain West",gp:9,py:0,ptd:0,int:0,pc:0,pa:0,ry:0,rtd:0,ra:0,rec:40,rcy:541,rctd:5,fl:0,fpts:104.1,pff:71.4},
    // Washington State 2023 (transfer — PFF offense 67.3)
    {yr:2023,tm:"Washington State",conf:"Pac-12",gp:12,py:0,ptd:0,int:0,pc:0,pa:0,ry:0,rtd:0,ra:0,rec:61,rcy:842,rctd:6,fl:0,fpts:150.7,pff:67.3},
    // Washington State 2024 (breakout — 14 TD, PFF offense 79.8)
    {yr:2024,tm:"Washington State",conf:"Pac-12",gp:13,py:0,ptd:0,int:0,pc:0,pa:0,ry:0,rtd:0,ra:0,rec:70,rcy:1196,rctd:14,fl:0,fpts:238.6,pff:79.8}
  ];

  // === Elijah Sarratt — complete college stats (James Madison + Indiana) from PFF CSVs ===
  COLLEGE_STATS['Elijah Sarratt'] = [
    // James Madison 2023 (PFF offense 89.9, route 90.2 — elite production at FBS level)
    {yr:2023,tm:"James Madison",conf:"Sun Belt",gp:13,py:0,ptd:0,int:0,pc:0,pa:0,ry:0,rtd:0,ra:0,rec:82,rcy:1199,rctd:8,fl:0,fpts:208.9,pff:89.9},
    // Indiana 2024 (transfer — PFF offense 80.0)
    {yr:2024,tm:"Indiana",conf:"Big Ten",gp:13,py:0,ptd:0,int:0,pc:0,pa:0,ry:0,rtd:0,ra:0,rec:53,rcy:957,rctd:8,fl:0,fpts:170.2,pff:80.0},
    // Indiana 2025 (PFF offense 86.1, 15 TD breakout)
    {yr:2025,tm:"Indiana",conf:"Big Ten",gp:14,py:0,ptd:0,int:0,pc:0,pa:0,ry:0,rtd:0,ra:0,rec:64,rcy:824,rctd:15,fl:0,fpts:204.4,pff:86.1}
  ];

  // === Tanner Koziol — complete college stats (Ball State + Houston) from PFF CSVs ===
  COLLEGE_STATS['Tanner Koziol'] = [
    // Ball State 2022 (PFF offense 65.3)
    {yr:2022,tm:"Ball State",conf:"MAC",gp:12,py:0,ptd:0,int:0,pc:0,pa:0,ry:0,rtd:0,ra:0,rec:35,rcy:379,rctd:7,fl:0,fpts:97.4,pff:65.3},
    // Ball State 2023 (PFF offense 59.9)
    {yr:2023,tm:"Ball State",conf:"MAC",gp:12,py:0,ptd:0,int:0,pc:0,pa:0,ry:0,rtd:0,ra:0,rec:34,rcy:290,rctd:3,fl:0,fpts:64.0,pff:59.9},
    // Ball State 2024 (breakout — PFF offense 87.9, 94 rec)
    {yr:2024,tm:"Ball State",conf:"MAC",gp:12,py:0,ptd:0,int:0,pc:0,pa:0,ry:0,rtd:0,ra:0,rec:94,rcy:840,rctd:8,fl:0,fpts:179.0,pff:87.9},
    // Houston 2025 (transfer — PFF offense 78.9)
    {yr:2025,tm:"Houston",conf:"Big 12",gp:13,py:0,ptd:0,int:0,pc:0,pa:0,ry:0,rtd:0,ra:0,rec:74,rcy:727,rctd:6,fl:0,fpts:145.7,pff:78.9}
  ];

  // === Tyler Shough — complete college stats (Oregon + Texas Tech + Louisville) ===
  // Sources: Saints.com bio, SI draft profile, sports-reference
  COLLEGE_STATS['Tyler Shough'] = [
    // Oregon 2020 (COVID season, 7 GP starter — Pac-12 champ)
    {yr:2020,tm:"Oregon",conf:"Pac-12",gp:7,py:1559,ptd:13,int:6,pc:106,pa:167,ry:271,rtd:2,ra:66,rec:0,rcy:0,rctd:0,fl:0,fpts:147.5},
    // Texas Tech 2021 (4 GP — broken collarbone in conference opener)
    {yr:2021,tm:"Texas Tech",conf:"Big 12",gp:4,py:872,ptd:6,int:3,pc:59,pa:83,ry:50,rtd:2,ra:20,rec:0,rcy:0,rctd:0,fl:0,fpts:72.9},
    // Texas Tech 2022 (7 GP — Texas Bowl MVP, 111 rush yds in bowl game)
    {yr:2022,tm:"Texas Tech",conf:"Big 12",gp:7,py:1304,ptd:7,int:5,pc:0,pa:0,ry:130,rtd:2,ra:40,rec:0,rcy:0,rctd:0,fl:0,fpts:100.2},
    // Texas Tech 2023 (4 GP — broken fibula W4 vs West Virginia)
    {yr:2023,tm:"Texas Tech",conf:"Big 12",gp:4,py:746,ptd:7,int:4,pc:0,pa:0,ry:149,rtd:2,ra:48,rec:0,rcy:0,rctd:0,fl:0,fpts:80.7},
    // Louisville 2024 (12 GP — Comeback Player of Year, full healthy season)
    {yr:2024,tm:"Louisville",conf:"ACC",gp:12,py:3195,ptd:23,int:6,pc:244,pa:389,ry:19,rtd:1,ra:42,rec:0,rcy:0,rctd:0,fl:0,fpts:221.7}
  ];

  // === Chimere Dike — complete college stats (Wisconsin + Florida) from PFF CSVs ===
  COLLEGE_STATS['Chimere Dike'] = [
    // Wisconsin 2020 (COVID season — 7 GP, PFF offense 63.3)
    {yr:2020,tm:"Wisconsin",conf:"Big Ten",gp:7,py:0,ptd:0,int:0,pc:0,pa:0,ry:0,rtd:0,ra:0,rec:12,rcy:189,rctd:1,fl:0,fpts:30.9,pff:63.3},
    // Wisconsin 2021 (PFF offense 65.5)
    {yr:2021,tm:"Wisconsin",conf:"Big Ten",gp:13,py:0,ptd:0,int:0,pc:0,pa:0,ry:0,rtd:0,ra:0,rec:19,rcy:272,rctd:1,fl:0,fpts:42.7,pff:65.5},
    // Wisconsin 2022 (best Badger season — 47 rec, 6 TD, PFF offense 74.4)
    {yr:2022,tm:"Wisconsin",conf:"Big Ten",gp:13,py:0,ptd:0,int:0,pc:0,pa:0,ry:0,rtd:0,ra:0,rec:47,rcy:689,rctd:6,fl:0,fpts:128.4,pff:74.4},
    // Wisconsin 2023 (down year — PFF offense 58.0, 11 GP)
    {yr:2023,tm:"Wisconsin",conf:"Big Ten",gp:11,py:0,ptd:0,int:0,pc:0,pa:0,ry:0,rtd:0,ra:0,rec:19,rcy:328,rctd:1,fl:0,fpts:48.3,pff:58.0},
    // Florida 2024 (transfer — PFF offense 72.9, 13 GP)
    {yr:2024,tm:"Florida",conf:"SEC",gp:13,py:0,ptd:0,int:0,pc:0,pa:0,ry:0,rtd:0,ra:0,rec:42,rcy:783,rctd:2,fl:0,fpts:111.3,pff:72.9}
  ];
}
};

// === Chris Bell — Louisville WR, 2026 class ===
// Lazy-applied by _ensureCollegeStatsData(). Missing from CFBD; manual entry.
window._csPatch2 = function() {
if (typeof COLLEGE_STATS !== 'undefined') {
  COLLEGE_STATS['Chris Bell'] = [
    {yr:2022,tm:"Louisville",conf:"ACC",gp:7,py:0,ptd:0,int:0,pc:0,pa:0,ry:0,rtd:0,ra:0,rec:7,rcy:105,rctd:0,fl:0,fpts:10.5},
    {yr:2023,tm:"Louisville",conf:"ACC",gp:14,py:0,ptd:0,int:0,pc:0,pa:0,ry:0,rtd:0,ra:0,rec:29,rcy:407,rctd:2,fl:0,fpts:67.2},
    {yr:2024,tm:"Louisville",conf:"ACC",gp:13,py:0,ptd:0,int:0,pc:0,pa:0,ry:0,rtd:0,ra:0,rec:43,rcy:737,rctd:4,fl:0,fpts:119.2},
    {yr:2025,tm:"Louisville",conf:"ACC",gp:11,py:0,ptd:0,int:0,pc:0,pa:0,ry:0,rtd:0,ra:0,rec:72,rcy:917,rctd:6,fl:0,fpts:163.2}
  ];
}
};

// === 2025 COLLEGE QB STATS (from PFF passing_summary) ===
// Lazy-applied by _ensureCollegeStatsData().
window._csPatch3 = function() {
// One row per (player, season). college_stats.js is regenerated from CFBD and now
// carries most seasons this block was written to supply, so a blind push doubled
// them (Arch Manning read as 6 seasons / 44 GP in the JM model). Keep the first
// row seen for a year (base file wins), unless it has no GP and the new one does;
// fill in any keys the kept row lacks (e.g. pff) from the discarded row.
var _csPush = function(name, row) {
  if (!COLLEGE_STATS[name]) COLLEGE_STATS[name] = [];
  var arr = COLLEGE_STATS[name];
  var i = -1;
  for (var k = 0; k < arr.length; k++) { if (arr[k] && arr[k].yr === row.yr) { i = k; break; } }
  if (i < 0) { arr.push(row); return; }
  var keep = arr[i], drop = row;
  if (!(keep.gp > 0) && row.gp > 0) { keep = row; drop = arr[i]; arr[i] = row; }
  for (var key in drop) { if (keep[key] == null && drop[key] != null) keep[key] = drop[key]; }
};
if (typeof COLLEGE_STATS !== 'undefined') {
    if (!COLLEGE_STATS['D.J. Moore']) COLLEGE_STATS['D.J. Moore'] = [];
  _csPush('D.J. Moore', {yr:2015,tm:"Maryland",conf:"Big Ten",gp:11,py:0,ptd:0,int:0,pc:0,pa:1,ry:9,rtd:0,ra:1,rec:29,rcy:357,rctd:3,fl:0,fpts:52.6});
  _csPush('D.J. Moore', {yr:2016,tm:"Maryland",conf:"Big Ten",gp:12,py:21,ptd:0,int:0,pc:1,pa:2,ry:48,rtd:0,ra:9,rec:38,rcy:597,rctd:6,fl:0,fpts:101.8});
  _csPush('D.J. Moore', {yr:2017,tm:"Maryland",conf:"Big Ten",gp:12,py:15,ptd:0,int:0,pc:2,pa:3,ry:61,rtd:1,ra:5,rec:80,rcy:1033,rctd:8,fl:0,fpts:171.8});
if (!COLLEGE_STATS['Darian Mensah']) COLLEGE_STATS['Darian Mensah'] = [];
  _csPush('Darian Mensah', {yr:2025,tm:"DUKE",conf:"ACC",gp:14,py:3951,ptd:34,int:6,pc:335,pa:503,ry:147,rtd:3,ra:21,rec:0,rcy:0,rctd:0,fl:0,fpts:314.7,pff:85.0});
  if (!COLLEGE_STATS['Jaron-Keawe Sagapolutele']) COLLEGE_STATS['Jaron-Keawe Sagapolutele'] = [];
  _csPush('Jaron-Keawe Sagapolutele', {yr:2025,tm:"CAL",conf:"ACC",gp:13,py:3454,ptd:18,int:9,pc:315,pa:495,ry:112,rtd:2,ra:16,rec:0,rcy:0,rctd:0,fl:0,fpts:215.4,pff:79.4});
  if (!COLLEGE_STATS['Malik Washington (QB)']) COLLEGE_STATS['Malik Washington (QB)'] = [];
  _csPush('Malik Washington (QB)', {yr:2025,tm:"MARYLAND",conf:"Big Ten",gp:12,py:2963,ptd:17,int:9,pc:273,pa:474,ry:168,rtd:4,ra:24,rec:0,rcy:0,rctd:0,fl:0,fpts:209.3,pff:67.6});
  if (!COLLEGE_STATS['Josh Hoover']) COLLEGE_STATS['Josh Hoover'] = [];
  _csPush('Josh Hoover', {yr:2025,tm:"TCU",conf:"Big 12",gp:12,py:3445,ptd:28,int:13,pc:272,pa:413,ry:133,rtd:3,ra:19,rec:0,rcy:0,rctd:0,fl:0,fpts:255.1,pff:78.9});
  if (!COLLEGE_STATS['Dante Moore']) COLLEGE_STATS['Dante Moore'] = [];
  _csPush('Dante Moore', {yr:2024,tm:"Oregon",conf:"Big Ten",gp:8,pa:72,pc:45,py:562,ptd:4,int:2,ra:18,ry:45,rtd:1,fpts:45.0});
  _csPush('Dante Moore', {yr:2023,tm:"UCLA",conf:"Pac-12",gp:10,pa:245,pc:135,py:1610,ptd:9,int:6,ra:56,ry:86,rtd:2,fpts:109.0});
  _csPush('Dante Moore', {yr:2025,tm:"OREGON",conf:"Big Ten",gp:15,py:3550,ptd:30,int:10,pc:295,pa:412,ry:154,rtd:3,ra:22,rec:0,rcy:0,rctd:0,fl:0,fpts:275.4,pff:90.2});
  if (!COLLEGE_STATS['Arch Manning']) COLLEGE_STATS['Arch Manning'] = [];
  _csPush('Arch Manning', {yr:2024,tm:"Texas",conf:"SEC",gp:6,pa:79,pc:54,py:939,ptd:9,int:2,ra:22,ry:108,rtd:4,fpts:104.4});
  _csPush('Arch Manning', {yr:2025,tm:"TEXAS",conf:"SEC",gp:13,py:3163,ptd:26,int:7,pc:248,pa:408,ry:224,rtd:5,ra:32,rec:0,rcy:0,rctd:0,fl:0,fpts:268.9,pff:81.0});
  if (!COLLEGE_STATS['Jayden Maiava']) COLLEGE_STATS['Jayden Maiava'] = [];
  _csPush('Jayden Maiava', {yr:2025,tm:"USC",conf:"Big Ten",gp:13,py:3711,ptd:24,int:10,pc:265,pa:406,ry:56,rtd:1,ra:8,rec:0,rcy:0,rctd:0,fl:0,fpts:236.0,pff:81.0});
  if (!COLLEGE_STATS['John Mateer']) COLLEGE_STATS['John Mateer'] = [];
  _csPush('John Mateer', {yr:2025,tm:"OKLAHOMA",conf:"SEC",gp:12,py:2884,ptd:14,int:11,pc:249,pa:402,ry:196,rtd:4,ra:28,rec:0,rcy:0,rctd:0,fl:0,fpts:193.0,pff:61.7});
  if (!COLLEGE_STATS['CJ Bailey']) COLLEGE_STATS['CJ Bailey'] = [];
  _csPush('CJ Bailey', {yr:2025,tm:"NC STATE",conf:"ACC",gp:13,py:3105,ptd:25,int:9,pc:273,pa:402,ry:210,rtd:4,ra:30,rec:0,rcy:0,rctd:0,fl:0,fpts:251.2,pff:64.1});
  if (!COLLEGE_STATS['Julian Sayin']) COLLEGE_STATS['Julian Sayin'] = [];
  _csPush('Julian Sayin', {yr:2024,tm:"Ohio St.",conf:"Big Ten",gp:5,pa:30,pc:22,py:249,ptd:3,int:0,ra:8,ry:15,rtd:0,fpts:23.5});
  _csPush('Julian Sayin', {yr:2025,tm:"OHIO STATE",conf:"Big Ten",gp:14,py:3610,ptd:32,int:8,pc:301,pa:392,ry:77,rtd:2,ra:11,rec:0,rcy:0,rctd:0,fl:0,fpts:276.1,pff:92.5});
  if (!COLLEGE_STATS['Bear Bachmeier']) COLLEGE_STATS['Bear Bachmeier'] = [];
  _csPush('Bear Bachmeier', {yr:2025,tm:"BYU",conf:"Big 12",gp:14,py:3022,ptd:15,int:7,pc:251,pa:389,ry:203,rtd:4,ra:29,rec:0,rcy:0,rctd:0,fl:0,fpts:211.2,pff:72.0});
  if (!COLLEGE_STATS['Marcel Reed']) COLLEGE_STATS['Marcel Reed'] = [];
  _csPush('Marcel Reed', {yr:2025,tm:"TEXAS A&M",conf:"SEC",gp:13,py:3156,ptd:25,int:12,pc:234,pa:380,ry:350,rtd:8,ra:50,rec:0,rcy:0,rctd:0,fl:0,fpts:285.2,pff:63.6});
  if (!COLLEGE_STATS['Demond Williams Jr.']) COLLEGE_STATS['Demond Williams Jr.'] = [];
  _csPush('Demond Williams Jr.', {yr:2025,tm:"WASHINGTON",conf:"Big Ten",gp:13,py:3057,ptd:25,int:8,pc:246,pa:355,ry:455,rtd:10,ra:65,rec:0,rcy:0,rctd:0,fl:0,fpts:311.8,pff:74.7});
  if (!COLLEGE_STATS['Byrum Brown']) COLLEGE_STATS['Byrum Brown'] = [];
  _csPush('Byrum Brown', {yr:2025,tm:"USF",conf:"AAC",gp:12,py:3131,ptd:28,int:7,pc:225,pa:342,ry:322,rtd:7,ra:46,rec:0,rcy:0,rctd:0,fl:0,fpts:297.4,pff:85.7});
  if (!COLLEGE_STATS['DJ Lagway']) COLLEGE_STATS['DJ Lagway'] = [];
  _csPush('DJ Lagway', {yr:2025,tm:"FLORIDA",conf:"SEC",gp:12,py:2265,ptd:16,int:14,pc:213,pa:338,ry:147,rtd:3,ra:21,rec:0,rcy:0,rctd:0,fl:0,fpts:159.3,pff:62.6});
  if (!COLLEGE_STATS['Brendan Sorsby']) COLLEGE_STATS['Brendan Sorsby'] = [];
  _csPush('Brendan Sorsby', {yr:2025,tm:"CINCINNATI",conf:"Big 12",gp:12,py:2782,ptd:26,int:5,pc:205,pa:336,ry:238,rtd:5,ra:34,rec:0,rcy:0,rctd:0,fl:0,fpts:259.1,pff:86.3});
  if (!COLLEGE_STATS['Nico Iamaleava']) COLLEGE_STATS['Nico Iamaleava'] = [];
  _csPush('Nico Iamaleava', {yr:2025,tm:"UCLA",conf:"Big Ten",gp:11,py:1941,ptd:13,int:7,pc:210,pa:329,ry:343,rtd:7,ra:49,rec:0,rcy:0,rctd:0,fl:0,fpts:191.9,pff:64.1});
  if (!COLLEGE_STATS['CJ Carr']) COLLEGE_STATS['CJ Carr'] = [];
  _csPush('CJ Carr', {yr:2025,tm:"NOTRE DAME",conf:"FBS Independents",gp:12,py:2741,ptd:24,int:6,pc:195,pa:299,ry:63,rtd:1,ra:9,rec:0,rcy:0,rctd:0,fl:0,fpts:205.9,pff:83.5});
  if (!COLLEGE_STATS['LaNorris Sellers']) COLLEGE_STATS['LaNorris Sellers'] = [];
  _csPush('LaNorris Sellers', {yr:2025,tm:"S CAROLINA",conf:"SEC",gp:12,py:2433,ptd:13,int:8,pc:177,pa:296,ry:329,rtd:7,ra:47,rec:0,rcy:0,rctd:0,fl:0,fpts:208.2,pff:66.9});
  if (!COLLEGE_STATS['Dylan Raiola']) COLLEGE_STATS['Dylan Raiola'] = [];
  _csPush('Dylan Raiola', {yr:2025,tm:"NEBRASKA",conf:"Big Ten",gp:9,py:2000,ptd:18,int:6,pc:181,pa:251,ry:84,rtd:2,ra:12,rec:0,rcy:0,rctd:0,fl:0,fpts:160.4,pff:63.2});
  if (!COLLEGE_STATS['Sam Leavitt']) COLLEGE_STATS['Sam Leavitt'] = [];
  _csPush('Sam Leavitt', {yr:2025,tm:"ARIZONA ST",conf:"Big 12",gp:7,py:1628,ptd:10,int:3,pc:144,pa:239,ry:196,rtd:4,ra:28,rec:0,rcy:0,rctd:0,fl:0,fpts:142.7,pff:67.4});
  if (!COLLEGE_STATS['Julian Lewis']) COLLEGE_STATS['Julian Lewis'] = [];
  _csPush('Julian Lewis', {yr:2025,tm:"COLORADO",conf:"Big 12",gp:4,py:595,ptd:4,int:0,pc:54,pa:96,ry:70,rtd:2,ra:10,rec:0,rcy:0,rctd:0,fl:0,fpts:58.8,pff:71.4});
  // === 2025 COLLEGE WR/RB/TE RECEIVING STATS (from PFF) ===
  if (!COLLEGE_STATS['Jeremiah Smith']) COLLEGE_STATS['Jeremiah Smith'] = [];
  _csPush('Jeremiah Smith', {yr:2024,tm:"Ohio St.",conf:"Big Ten",gp:14,ra:0,ry:0,rtd:0,rec:70,rcy:1227,rctd:15,fpts:247.7});
  _csPush('Jeremiah Smith', {yr:2025,tm:"OHIO STATE",conf:"Big Ten",gp:13,py:0,ptd:0,int:0,pc:0,pa:0,ry:0,rtd:0,ra:0,rec:87,rcy:1243,rctd:12,fl:0,fpts:239.8,pff:90.7});
  if (!COLLEGE_STATS['Malachi Toney']) COLLEGE_STATS['Malachi Toney'] = [];
  _csPush('Malachi Toney', {yr:2025,tm:"MIAMI FL",conf:"ACC",gp:16,py:0,ptd:0,int:0,pc:0,pa:0,ry:0,rtd:0,ra:0,rec:109,rcy:1211,rctd:10,fl:0,fpts:235.6,pff:87.6});
  if (!COLLEGE_STATS['Cam Coleman']) COLLEGE_STATS['Cam Coleman'] = [];
  _csPush('Cam Coleman', {yr:2024,tm:"Auburn",conf:"SEC",gp:11,ra:0,ry:0,rtd:0,rec:37,rcy:556,rctd:5,fpts:104.1});
  _csPush('Cam Coleman', {yr:2025,tm:"AUBURN",conf:"SEC",gp:12,py:0,ptd:0,int:0,pc:0,pa:0,ry:0,rtd:0,ra:0,rec:56,rcy:708,rctd:5,fl:0,fpts:128.8,pff:69.4});
  if (!COLLEGE_STATS['Bryant Wesco Jr.']) COLLEGE_STATS['Bryant Wesco Jr.'] = [];
  _csPush('Bryant Wesco Jr.', {yr:2025,tm:"CLEMSON",conf:"ACC",gp:7,py:0,ptd:0,int:0,pc:0,pa:0,ry:0,rtd:0,ra:0,rec:31,rcy:537,rctd:6,fl:0,fpts:105.2,pff:74.8});
  if (!COLLEGE_STATS['Ryan Wingo']) COLLEGE_STATS['Ryan Wingo'] = [];
  _csPush('Ryan Wingo', {yr:2024,tm:"Texas",conf:"SEC",gp:16,py:0,ptd:0,int:0,pc:0,pa:0,ry:100,rtd:0,ra:10,rec:29,rcy:472,rctd:2,fl:0,fpts:83.7});
  _csPush('Ryan Wingo', {yr:2025,tm:"TEXAS",conf:"SEC",gp:13,py:0,ptd:0,int:0,pc:0,pa:0,ry:0,rtd:0,ra:0,rec:54,rcy:834,rctd:7,fl:0,fpts:152.4,pff:70.9});
  if (!COLLEGE_STATS['Danny Scudero']) COLLEGE_STATS['Danny Scudero'] = [];
  _csPush('Danny Scudero', {yr:2025,tm:"S JOSE ST",conf:"MWC",gp:12,py:0,ptd:0,int:0,pc:0,pa:0,ry:0,rtd:0,ra:0,rec:88,rcy:1299,rctd:10,fl:0,fpts:233.9,pff:74.3});
  if (!COLLEGE_STATS['Isaiah Sategna III']) COLLEGE_STATS['Isaiah Sategna III'] = [];
  _csPush('Isaiah Sategna III', {yr:2025,tm:"OKLAHOMA",conf:"SEC",gp:13,py:0,ptd:0,int:0,pc:0,pa:0,ry:0,rtd:0,ra:0,rec:66,rcy:960,rctd:8,fl:0,fpts:177.0,pff:70.8});
  if (!COLLEGE_STATS['T.J. Moore']) COLLEGE_STATS['T.J. Moore'] = [];
  _csPush('T.J. Moore', {yr:2025,tm:"CLEMSON",conf:"ACC",gp:13,py:0,ptd:0,int:0,pc:0,pa:0,ry:0,rtd:0,ra:0,rec:52,rcy:837,rctd:4,fl:0,fpts:133.7,pff:70.8});
  if (!COLLEGE_STATS['Nick Marsh']) COLLEGE_STATS['Nick Marsh'] = [];
  _csPush('Nick Marsh', {yr:2025,tm:"MICH STATE",conf:"Big Ten",gp:12,py:0,ptd:0,int:0,pc:0,pa:0,ry:0,rtd:0,ra:0,rec:58,rcy:662,rctd:6,fl:0,fpts:131.2,pff:67.5});
  if (!COLLEGE_STATS['Nyck Harbor']) COLLEGE_STATS['Nyck Harbor'] = [];
  _csPush('Nyck Harbor', {yr:2025,tm:"S CAROLINA",conf:"SEC",gp:11,py:0,ptd:0,int:0,pc:0,pa:0,ry:0,rtd:0,ra:0,rec:30,rcy:618,rctd:6,fl:0,fpts:112.8,pff:67.8});
  if (!COLLEGE_STATS['Jayce Brown']) COLLEGE_STATS['Jayce Brown'] = [];
  _csPush('Jayce Brown', {yr:2025,tm:"KANSAS ST",conf:"Big 12",gp:10,py:0,ptd:0,int:0,pc:0,pa:0,ry:0,rtd:0,ra:0,rec:41,rcy:712,rctd:5,fl:0,fpts:121.7,pff:75.0});
  if (!COLLEGE_STATS['Kenny Johnson']) COLLEGE_STATS['Kenny Johnson'] = [];
  _csPush('Kenny Johnson', {yr:2025,tm:"PITTSBURGH",conf:"ACC",gp:13,py:0,ptd:0,int:0,pc:0,pa:0,ry:0,rtd:0,ra:0,rec:48,rcy:695,rctd:5,fl:0,fpts:123.5,pff:69.0});
  if (!COLLEGE_STATS['Isaiah Horton']) COLLEGE_STATS['Isaiah Horton'] = [];
  _csPush('Isaiah Horton', {yr:2025,tm:"ALABAMA",conf:"SEC",gp:15,py:0,ptd:0,int:0,pc:0,pa:0,ry:0,rtd:0,ra:0,rec:42,rcy:511,rctd:8,fl:0,fpts:120.1,pff:64.1});
  if (!COLLEGE_STATS['Andrew Marsh']) COLLEGE_STATS['Andrew Marsh'] = [];
  _csPush('Andrew Marsh', {yr:2025,tm:"MICHIGAN",conf:"Big Ten",gp:13,py:0,ptd:0,int:0,pc:0,pa:0,ry:0,rtd:0,ra:0,rec:45,rcy:651,rctd:4,fl:0,fpts:111.6,pff:75.8});
  if (!COLLEGE_STATS['Eric Singleton Jr.']) COLLEGE_STATS['Eric Singleton Jr.'] = [];
  _csPush('Eric Singleton Jr.', {yr:2025,tm:"Auburn",conf:"SEC",gp:12,py:0,ptd:0,int:0,pc:0,pa:0,ry:61,rtd:0,ra:14,rec:58,rcy:534,rctd:3,fl:0,fpts:106.5,pff:64.7});
  if (!COLLEGE_STATS['Dakorien Moore']) COLLEGE_STATS['Dakorien Moore'] = [];
  _csPush('Dakorien Moore', {yr:2025,tm:"OREGON",conf:"Big Ten",gp:11,py:0,ptd:0,int:0,pc:0,pa:0,ry:0,rtd:0,ra:0,rec:34,rcy:497,rctd:3,fl:0,fpts:84.7,pff:74.5});
  if (!COLLEGE_STATS['Brandon Inniss']) COLLEGE_STATS['Brandon Inniss'] = [];
  _csPush('Brandon Inniss', {yr:2025,tm:"OHIO STATE",conf:"Big Ten",gp:14,py:0,ptd:0,int:0,pc:0,pa:0,ry:0,rtd:0,ra:0,rec:36,rcy:271,rctd:3,fl:0,fpts:63.1,pff:63.4});
  if (!COLLEGE_STATS['Micah Hudson']) COLLEGE_STATS['Micah Hudson'] = [];
  _csPush('Micah Hudson', {yr:2025,tm:"TEXAS TECH",conf:"Big 12",gp:7,py:0,ptd:0,int:0,pc:0,pa:0,ry:0,rtd:0,ra:0,rec:8,rcy:112,rctd:2,fl:0,fpts:27.2,pff:78.0});
  if (!COLLEGE_STATS['Dallas Wilson']) COLLEGE_STATS['Dallas Wilson'] = [];
  _csPush('Dallas Wilson', {yr:2025,tm:"FLORIDA",conf:"SEC",gp:4,py:0,ptd:0,int:0,pc:0,pa:0,ry:0,rtd:0,ra:0,rec:12,rcy:174,rctd:3,fl:0,fpts:41.4,pff:67.8});
  if (!COLLEGE_STATS['Eugene Wilson III']) COLLEGE_STATS['Eugene Wilson III'] = [];
  _csPush('Eugene Wilson III', {yr:2025,tm:"FLORIDA",conf:"SEC",gp:8,py:0,ptd:0,int:0,pc:0,pa:0,ry:0,rtd:0,ra:0,rec:27,rcy:242,rctd:3,fl:0,fpts:55.7,pff:57.0});
  if (!COLLEGE_STATS['Kaliq Lockett']) COLLEGE_STATS['Kaliq Lockett'] = [];
  _csPush('Kaliq Lockett', {yr:2025,tm:"TEXAS",conf:"SEC",gp:4,py:0,ptd:0,int:0,pc:0,pa:0,ry:0,rtd:0,ra:0,rec:5,rcy:47,rctd:1,fl:0,fpts:13.2,pff:68.1});
  if (!COLLEGE_STATS['Perry Thompson']) COLLEGE_STATS['Perry Thompson'] = [];
  _csPush('Perry Thompson', {yr:2025,tm:"AUBURN",conf:"SEC",gp:12,py:0,ptd:0,int:0,pc:0,pa:0,ry:0,rtd:0,ra:0,rec:17,rcy:154,rctd:0,fl:0,fpts:23.9,pff:52.6});
  if (!COLLEGE_STATS['Joshisa Trader']) COLLEGE_STATS['Joshisa Trader'] = [];
  _csPush('Joshisa Trader', {yr:2025,tm:"MIAMI FL",conf:"ACC",gp:12,py:0,ptd:0,int:0,pc:0,pa:0,ry:0,rtd:0,ra:0,rec:13,rcy:178,rctd:1,fl:0,fpts:30.3,pff:58.3});
  if (!COLLEGE_STATS['Joshua Moore']) COLLEGE_STATS['Joshua Moore'] = [];
  _csPush('Joshua Moore', {yr:2025,tm:"MIAMI FL",conf:"ACC",gp:16,py:0,ptd:0,int:0,pc:0,pa:0,ry:0,rtd:0,ra:0,rec:17,rcy:210,rctd:2,fl:0,fpts:41.5,pff:66.9});
  // TEs
  if (!COLLEGE_STATS["Trey'Dez Green"]) COLLEGE_STATS["Trey'Dez Green"] = [];
  _csPush("Trey'Dez Green", {yr:2025,tm:"LSU",conf:"SEC",gp:11,py:0,ptd:0,int:0,pc:0,pa:0,ry:0,rtd:0,ra:0,rec:33,rcy:433,rctd:7,fl:0,fpts:101.8,pff:75.0});
  if (!COLLEGE_STATS['Terrance Carter Jr.']) COLLEGE_STATS['Terrance Carter Jr.'] = [];
  _csPush('Terrance Carter Jr.', {yr:2025,tm:"TEXAS TECH",conf:"Big 12",gp:13,py:0,ptd:0,int:0,pc:0,pa:0,ry:0,rtd:0,ra:0,rec:55,rcy:624,rctd:5,fl:0,fpts:119.9,pff:82.2});
  if (!COLLEGE_STATS['Kaelan Chudzinski']) COLLEGE_STATS['Kaelan Chudzinski'] = [];
  _csPush('Kaelan Chudzinski', {yr:2025,tm:"BOSTON COL",conf:"ACC",gp:12,py:0,ptd:0,int:0,pc:0,pa:0,ry:0,rtd:0,ra:0,rec:24,rcy:313,rctd:4,fl:0,fpts:67.3,pff:73.1});
  if (!COLLEGE_STATS['Luke Hasz']) COLLEGE_STATS['Luke Hasz'] = [];
  _csPush('Luke Hasz', {yr:2025,tm:"OLE MISS",conf:"SEC",gp:9,py:0,ptd:0,int:0,pc:0,pa:0,ry:0,rtd:0,ra:0,rec:3,rcy:28,rctd:1,fl:0,fpts:10.3,pff:58.8});
  if (!COLLEGE_STATS['Luke Reynolds']) COLLEGE_STATS['Luke Reynolds'] = [];
  _csPush('Luke Reynolds', {yr:2025,tm:"PENN STATE",conf:"Big Ten",gp:13,py:0,ptd:0,int:0,pc:0,pa:0,ry:0,rtd:0,ra:0,rec:26,rcy:257,rctd:0,fl:0,fpts:38.7,pff:62.8});
  if (!COLLEGE_STATS['Elyiss Williams']) COLLEGE_STATS['Elyiss Williams'] = [];
  _csPush('Elyiss Williams', {yr:2025,tm:"GEORGIA",conf:"SEC",gp:11,py:0,ptd:0,int:0,pc:0,pa:0,ry:0,rtd:0,ra:0,rec:7,rcy:117,rctd:1,fl:0,fpts:21.2,pff:75.1});
  if (!COLLEGE_STATS['Linkon Cure']) COLLEGE_STATS['Linkon Cure'] = [];
  _csPush('Linkon Cure', {yr:2025,tm:"KANSAS ST",conf:"Big 12",gp:9,py:0,ptd:0,int:0,pc:0,pa:0,ry:0,rtd:0,ra:0,rec:6,rcy:37,rctd:0,fl:0,fpts:6.7,pff:52.0});
  // RBs (receiving stats only - rushing needs separate data)
  if (!COLLEGE_STATS['Bo Jackson']) COLLEGE_STATS['Bo Jackson'] = [];
  _csPush('Bo Jackson', {yr:2025,tm:"OHIO STATE",conf:"Big Ten",gp:13,py:0,ptd:0,int:0,pc:0,pa:0,ry:0,rtd:0,ra:0,rec:19,rcy:200,rctd:1,fl:0,fpts:35.5,pff:87.1});
  if (!COLLEGE_STATS['Ahmad Hardy']) COLLEGE_STATS['Ahmad Hardy'] = [];
  _csPush('Ahmad Hardy', {yr:2025,tm:"MISSOURI",conf:"SEC",gp:13,py:0,ptd:0,int:0,pc:0,pa:0,ry:0,rtd:0,ra:0,rec:6,rcy:22,rctd:0,fl:0,fpts:5.2,pff:91.9});
  if (!COLLEGE_STATS['Kewan Lacy']) COLLEGE_STATS['Kewan Lacy'] = [];
  _csPush('Kewan Lacy', {yr:2025,tm:"OLE MISS",conf:"SEC",gp:15,py:0,ptd:0,int:0,pc:0,pa:0,ry:0,rtd:0,ra:0,rec:29,rcy:177,rctd:0,fl:0,fpts:32.2,pff:86.9});
  if (!COLLEGE_STATS['Jordon Davison']) COLLEGE_STATS['Jordon Davison'] = [];
  _csPush('Jordon Davison', {yr:2025,tm:"OREGON",conf:"Big Ten",gp:14,py:0,ptd:0,int:0,pc:0,pa:0,ry:0,rtd:0,ra:0,rec:12,rcy:62,rctd:0,fl:0,fpts:12.2,pff:89.1});
  if (!COLLEGE_STATS['Caleb Hawkins']) COLLEGE_STATS['Caleb Hawkins'] = [];
  _csPush('Caleb Hawkins', {yr:2025,tm:"N TEXAS",conf:"AAC",gp:13,py:0,ptd:0,int:0,pc:0,pa:0,ry:0,rtd:0,ra:0,rec:32,rcy:370,rctd:4,fl:0,fpts:77.0,pff:92.6});
  if (!COLLEGE_STATS['Nate Sheppard']) COLLEGE_STATS['Nate Sheppard'] = [];
  _csPush('Nate Sheppard', {yr:2025,tm:"DUKE",conf:"ACC",gp:14,py:0,ptd:0,int:0,pc:0,pa:0,ry:0,rtd:0,ra:0,rec:37,rcy:286,rctd:1,fl:0,fpts:53.1,pff:89.5});
  if (!COLLEGE_STATS['Dierre Hill Jr.']) COLLEGE_STATS['Dierre Hill Jr.'] = [];
  _csPush('Dierre Hill Jr.', {yr:2025,tm:"OREGON",conf:"Big Ten",gp:14,py:0,ptd:0,int:0,pc:0,pa:0,ry:0,rtd:0,ra:0,rec:16,rcy:137,rctd:1,fl:0,fpts:27.7,pff:90.8});
  if (!COLLEGE_STATS['Jadan Baugh']) COLLEGE_STATS['Jadan Baugh'] = [];
  _csPush('Jadan Baugh', {yr:2025,tm:"FLORIDA",conf:"SEC",gp:12,py:0,ptd:0,int:0,pc:0,pa:0,ry:0,rtd:0,ra:0,rec:33,rcy:210,rctd:2,fl:0,fpts:49.5,pff:87.7});
  if (!COLLEGE_STATS['Nate Frazier']) COLLEGE_STATS['Nate Frazier'] = [];
  _csPush('Nate Frazier', {yr:2025,tm:"GEORGIA",conf:"SEC",gp:14,py:0,ptd:0,int:0,pc:0,pa:0,ry:0,rtd:0,ra:0,rec:16,rcy:116,rctd:1,fl:0,fpts:25.6,pff:90.0});
  if (!COLLEGE_STATS['LJ Martin']) COLLEGE_STATS['LJ Martin'] = [];
  _csPush('LJ Martin', {yr:2025,tm:"BYU",conf:"Big 12",gp:13,py:0,ptd:0,int:0,pc:0,pa:0,ry:0,rtd:0,ra:0,rec:36,rcy:251,rctd:0,fl:0,fpts:43.1,pff:86.2});
  if (!COLLEGE_STATS['Mark Fletcher Jr.']) COLLEGE_STATS['Mark Fletcher Jr.'] = [];
  _csPush('Mark Fletcher Jr.', {yr:2025,tm:"MIAMI FL",conf:"ACC",gp:14,py:0,ptd:0,int:0,pc:0,pa:0,ry:0,rtd:0,ra:0,rec:17,rcy:140,rctd:2,fl:0,fpts:34.5,pff:86.7});
  if (!COLLEGE_STATS['Jordan Marshall']) COLLEGE_STATS['Jordan Marshall'] = [];
  _csPush('Jordan Marshall', {yr:2025,tm:"MICHIGAN",conf:"Big Ten",gp:11,py:0,ptd:0,int:0,pc:0,pa:0,ry:0,rtd:0,ra:0,rec:9,rcy:92,rctd:0,fl:0,fpts:13.7,pff:87.8});
  if (!COLLEGE_STATS['Justice Haynes']) COLLEGE_STATS['Justice Haynes'] = [];
  _csPush('Justice Haynes', {yr:2025,tm:"MICHIGAN",conf:"Big Ten",gp:7,py:0,ptd:0,int:0,pc:0,pa:0,ry:0,rtd:0,ra:0,rec:13,rcy:50,rctd:0,fl:0,fpts:11.5,pff:81.1});
  if (!COLLEGE_STATS['Isaac Brown']) COLLEGE_STATS['Isaac Brown'] = [];
  _csPush('Isaac Brown', {yr:2025,tm:"LOUISVILLE",conf:"ACC",gp:9,py:0,ptd:0,int:0,pc:0,pa:0,ry:0,rtd:0,ra:0,rec:13,rcy:48,rctd:0,fl:0,fpts:11.3,pff:81.6});
  if (!COLLEGE_STATS['Caden Durham']) COLLEGE_STATS['Caden Durham'] = [];
  _csPush('Caden Durham', {yr:2025,tm:"LSU",conf:"SEC",gp:12,py:0,ptd:0,int:0,pc:0,pa:0,ry:0,rtd:0,ra:0,rec:16,rcy:91,rctd:0,fl:0,fpts:17.1,pff:74.3});
  if (!COLLEGE_STATS['Raleek Brown']) COLLEGE_STATS['Raleek Brown'] = [];
  _csPush('Raleek Brown', {yr:2025,tm:"ARIZONA ST",conf:"Big 12",gp:12,py:0,ptd:0,int:0,pc:0,pa:0,ry:0,rtd:0,ra:0,rec:33,rcy:239,rctd:2,fl:0,fpts:52.4,pff:80.7});
  if (!COLLEGE_STATS['Hollywood Smothers']) COLLEGE_STATS['Hollywood Smothers'] = [];
  _csPush('Hollywood Smothers', {yr:2025,tm:"NC STATE",conf:"ACC",gp:11,py:0,ptd:0,int:0,pc:0,pa:0,ry:0,rtd:0,ra:0,rec:37,rcy:189,rctd:1,fl:0,fpts:43.4,pff:78.7});
  if (!COLLEGE_STATS['Harlem Berry']) COLLEGE_STATS['Harlem Berry'] = [];
  _csPush('Harlem Berry', {yr:2025,tm:"LSU",conf:"SEC",gp:12,py:0,ptd:0,int:0,pc:0,pa:0,ry:0,rtd:0,ra:0,rec:8,rcy:32,rctd:0,fl:0,fpts:7.2,pff:67.8});
  if (!COLLEGE_STATS['Cam Cook']) COLLEGE_STATS['Cam Cook'] = [];
  _csPush('Cam Cook', {yr:2025,tm:"JVILLE ST",conf:"CUSA",gp:13,py:0,ptd:0,int:0,pc:0,pa:0,ry:0,rtd:0,ra:0,rec:30,rcy:291,rctd:0,fl:0,fpts:44.1,pff:85.8});
  if (!COLLEGE_STATS['Cam Edwards']) COLLEGE_STATS['Cam Edwards'] = [];
  _csPush('Cam Edwards', {yr:2025,tm:"UCONN",conf:"American Athletic",gp:13,py:0,ptd:0,int:0,pc:0,pa:0,ry:0,rtd:0,ra:0,rec:19,rcy:187,rctd:1,fl:0,fpts:34.2,pff:86.4});
  if (!COLLEGE_STATS['Ousmane Kromah']) COLLEGE_STATS['Ousmane Kromah'] = [];
  _csPush('Ousmane Kromah', {yr:2025,tm:"FLORIDA ST",conf:"ACC",gp:12,py:0,ptd:0,int:0,pc:0,pa:0,ry:0,rtd:0,ra:0,rec:9,rcy:147,rctd:1,fl:0,fpts:25.2,pff:79.7});
  if (!COLLEGE_STATS['Gideon Davidson']) COLLEGE_STATS['Gideon Davidson'] = [];
  _csPush('Gideon Davidson', {yr:2025,tm:"CLEMSON",conf:"ACC",gp:12,py:0,ptd:0,int:0,pc:0,pa:0,ry:0,rtd:0,ra:0,rec:11,rcy:93,rctd:0,fl:0,fpts:14.8,pff:69.7});
  if (!COLLEGE_STATS['Dilin Jones']) COLLEGE_STATS['Dilin Jones'] = [];
  _csPush('Dilin Jones', {yr:2025,tm:"WISCONSIN",conf:"Big Ten",gp:7,py:0,ptd:0,int:0,pc:0,pa:0,ry:0,rtd:0,ra:0,rec:9,rcy:21,rctd:0,fl:0,fpts:6.6,pff:70.1});
  if (!COLLEGE_STATS['Kam Davis']) COLLEGE_STATS['Kam Davis'] = [];
  _csPush('Kam Davis', {yr:2025,tm:"FLORIDA ST",conf:"ACC",gp:2,py:0,ptd:0,int:0,pc:0,pa:0,ry:0,rtd:0,ra:0,rec:3,rcy:46,rctd:0,fl:0,fpts:6.1,pff:70.1});
}
// === MERGE 2025 RUSHING DATA INTO EXISTING COLLEGE_STATS ===
if (typeof COLLEGE_STATS !== 'undefined') {
  function _mergeRush(n,ra,ry,rtd){var s=COLLEGE_STATS[n]&&COLLEGE_STATS[n].find(function(s){return s.yr===2025});if(s){s.ra=ra;s.ry=ry;s.rtd=rtd;s.fpts=Math.round(((s.py||0)/25+(s.ptd||0)*4+(s.int||0)*(-2)+ry/10+rtd*6+(s.rec||0)*0.5+(s.rcy||0)/10+(s.rctd||0)*6)*10)/10;}}
  _mergeRush('AK Dear',19,140,3);_mergeRush('Ahmad Hardy',257,1648,16);_mergeRush('Arch Manning',80,519,10);
  _mergeRush('Bo Jackson',178,1085,6);_mergeRush('Brendan Sorsby',101,596,9);_mergeRush('Byrum Brown',159,1107,14);
  _mergeRush('CJ Bailey',77,356,6);_mergeRush('Caden Durham',111,505,3);_mergeRush('Caleb Hawkins',231,1431,25);
  _mergeRush('Cam Cook',295,1650,16);_mergeRush('Cam Edwards',209,1226,15);_mergeRush('DJ Lagway',51,244,1);
  _mergeRush('Dante Moore',62,295,2);_mergeRush('Demond Williams Jr.',121,775,6);_mergeRush('Dierre Hill Jr.',74,655,5);
  _mergeRush('Dilin Jones',77,300,2);_mergeRush('Gideon Davidson',60,260,0);_mergeRush('Harlem Berry',104,481,2);
  _mergeRush('Hollywood Smothers',160,939,6);_mergeRush('Isaac Brown',100,878,7);_mergeRush('Jadan Baugh',221,1168,8);
  _mergeRush('Jerrick Gibson',36,151,1);_mergeRush('John Mateer',134,565,8);_mergeRush('Jordan Marshall',150,932,10);
  _mergeRush('Jordon Davison',113,665,15);_mergeRush('Julian Sayin',34,44,0);_mergeRush('Justice Haynes',121,857,10);
  _mergeRush('Kam Davis',8,51,1);_mergeRush('Kewan Lacy',307,1564,24);_mergeRush('LJ Martin',238,1299,12);
  _mergeRush('LaNorris Sellers',111,593,5);_mergeRush('Marcel Reed',97,575,6);_mergeRush('Mark Fletcher Jr.',217,1184,12);
  _mergeRush('Nate Frazier',173,947,6);_mergeRush('Nate Sheppard',200,1132,11);_mergeRush('Nico Iamaleava',84,664,4);
  _mergeRush('Ousmane Kromah',72,405,0);_mergeRush('Quinton Martin Jr.',20,103,0);_mergeRush('Raleek Brown',185,1134,4);
  // Add rushing PFF grades
  function _addPffRush(n,g){var s=COLLEGE_STATS[n]&&COLLEGE_STATS[n].find(function(s){return s.yr===2025});if(s)s.pffRush=g;}
  _addPffRush('AK Dear',78.2);_addPffRush('Ahmad Hardy',92.5);_addPffRush('Bo Jackson',86.4);
  _addPffRush('Caden Durham',78.3);_addPffRush('Caleb Hawkins',94.1);_addPffRush('Cam Cook',89.3);
  _addPffRush('Cam Edwards',87.4);_addPffRush('Dierre Hill Jr.',91.4);_addPffRush('Dilin Jones',73.5);
  _addPffRush('Gideon Davidson',71.4);_addPffRush('Harlem Berry',71.1);_addPffRush('Hollywood Smothers',79.4);
  _addPffRush('Isaac Brown',87.6);_addPffRush('Jadan Baugh',89.5);_addPffRush('Jerrick Gibson',69.2);
  _addPffRush('Jordan Marshall',88.6);_addPffRush('Jordon Davison',91.4);_addPffRush('Justice Haynes',83.5);
  _addPffRush('Kam Davis',68.1);_addPffRush('Kewan Lacy',91.6);_addPffRush('LJ Martin',87.9);
  _addPffRush('Mark Fletcher Jr.',92.0);_addPffRush('Nate Frazier',90.8);_addPffRush('Nate Sheppard',90.9);
  _addPffRush('Ousmane Kromah',80.5);_addPffRush('Quinton Martin Jr.',68.0);_addPffRush('Raleek Brown',88.0);
  _addPffRush('Jerrick Gibson',69.2);
  // === ADDITIONAL DEVY STATS (players found in PFF but not yet in COLLEGE_STATS) ===
  if (!COLLEGE_STATS['Bryce Underwood']) COLLEGE_STATS['Bryce Underwood'] = [];
  _csPush('Bryce Underwood', {yr:2025,tm:"MICHIGAN",conf:"Big Ten",gp:13,py:2428,ptd:11,int:9,pc:202,pa:335,ry:487,rtd:6,ra:73,rec:0,rcy:0,rctd:0,fl:0,fpts:179.3,pff:66.2});
  if (!COLLEGE_STATS['Nic Anderson']) COLLEGE_STATS['Nic Anderson'] = [];
  _csPush('Nic Anderson', {yr:2025,tm:"LSU",conf:"SEC",gp:10,py:0,ptd:0,int:0,pc:0,pa:0,ry:0,rtd:0,ra:0,rec:12,rcy:106,rctd:2,fl:0,fpts:28.6,pff:59.5});
  if (!COLLEGE_STATS['Quincy Porter']) COLLEGE_STATS['Quincy Porter'] = [];
  _csPush('Quincy Porter', {yr:2025,tm:"OHIO STATE",conf:"Big Ten",gp:4,py:0,ptd:0,int:0,pc:0,pa:0,ry:0,rtd:0,ra:0,rec:4,rcy:59,rctd:0,fl:0,fpts:7.9,pff:0});
  if (!COLLEGE_STATS['Talyn Taylor']) COLLEGE_STATS['Talyn Taylor'] = [];
  _csPush('Talyn Taylor', {yr:2025,tm:"GEORGIA",conf:"SEC",gp:5,py:0,ptd:0,int:0,pc:0,pa:0,ry:0,rtd:0,ra:0,rec:2,rcy:28,rctd:0,fl:0,fpts:3.8,pff:58.8});
  if (!COLLEGE_STATS['Jerrick Gibson']) COLLEGE_STATS['Jerrick Gibson'] = [];
  _csPush('Jerrick Gibson', {yr:2025,tm:"TEXAS",conf:"SEC",gp:4,py:0,ptd:0,int:0,pc:0,pa:0,ry:151,rtd:1,ra:36,rec:0,rcy:0,rctd:0,fl:0,fpts:21.1,pff:68.7});
  // === EXTRA SEASON STATS (from CFBD weekly data — 2026 class + devy 2023 + Lamar) ===
  if (!COLLEGE_STATS['Byrum Brown']) COLLEGE_STATS['Byrum Brown'] = [];
  _csPush('Byrum Brown', {yr:2023,tm:"South Florida",conf:"AAC",gp:13,py:3078,ptd:23,int:11,pc:257,pa:400,ry:745,rtd:11,ra:189,rec:1,rcy:15,rctd:0,fl:5,fpts:325.6});
  if (!COLLEGE_STATS['Eric Singleton Jr.']) COLLEGE_STATS['Eric Singleton Jr.'] = [];
  _csPush('Eric Singleton Jr.', {yr:2023,tm:"Georgia Tech",conf:"ACC",gp:12,py:0,ptd:0,int:0,pc:0,pa:0,ry:9,rtd:0,ra:1,rec:48,rcy:714,rctd:6,fl:0,fpts:132.3,pff:72.1});
  if (!COLLEGE_STATS['Gunner Gray']) COLLEGE_STATS['Gunner Gray'] = [];
  _csPush('Gunner Gray', {yr:2025,tm:"Buffalo",conf:"Mid-American",gp:4,py:228,ptd:2,int:2,pc:29,pa:53,ry:-6,rtd:0,ra:1,rec:0,rcy:0,rctd:0,fl:0,fpts:12.5});
  if (!COLLEGE_STATS["Ja'Kobi Lane"]) COLLEGE_STATS["Ja'Kobi Lane"] = [];
  _csPush("Ja'Kobi Lane", {yr:2025,tm:"USC",conf:"Big Ten",gp:11,py:0,ptd:0,int:0,pc:0,pa:0,ry:0,rtd:0,ra:0,rec:49,rcy:745,rctd:4,fl:0,fpts:123.0});
  _csPush("Ja'Kobi Lane", {yr:2023,tm:"USC",conf:"Big Ten",gp:4,py:0,ptd:0,int:0,pc:0,pa:0,ry:0,rtd:0,ra:0,rec:4,rcy:33,rctd:0,fl:0,fpts:5.3});
  _csPush("Ja'Kobi Lane", {yr:2024,tm:"USC",conf:"Big Ten",gp:12,py:0,ptd:0,int:0,pc:0,pa:0,ry:0,rtd:0,ra:0,rec:28,rcy:398,rctd:2,fl:0,fpts:65.8});
  if (!COLLEGE_STATS['Jam Miller']) COLLEGE_STATS['Jam Miller'] = [];
  _csPush('Jam Miller', {yr:2025,tm:"Alabama",conf:"SEC",gp:9,py:0,ptd:0,int:0,pc:0,pa:0,ry:493,rtd:3,ra:123,rec:18,rcy:108,rctd:0,fl:0,fpts:87.1});
  _csPush('Jam Miller', {yr:2023,tm:"Clemson",conf:"ACC",gp:11,py:0,ptd:0,int:0,pc:0,pa:0,ry:476,rtd:3,ra:98,rec:7,rcy:42,rctd:0,fl:1,fpts:73.3});
  _csPush('Jam Miller', {yr:2024,tm:"Clemson",conf:"ACC",gp:12,py:0,ptd:0,int:0,pc:0,pa:0,ry:538,rtd:5,ra:108,rec:13,rcy:78,rctd:0,fl:2,fpts:97.3});
  if (!COLLEGE_STATS['Jayden Maiava']) COLLEGE_STATS['Jayden Maiava'] = [];
  _csPush('Jayden Maiava', {yr:2023,tm:"UNLV",conf:"MWC",gp:13,py:2794,ptd:14,int:8,pc:200,pa:318,ry:261,rtd:3,ra:69,rec:0,rcy:0,rctd:0,fl:3,fpts:189.9});
  if (!COLLEGE_STATS['Jaydn Ott']) COLLEGE_STATS['Jaydn Ott'] = [];
  _csPush('Jaydn Ott', {yr:2022,tm:"California",conf:"Pac-12",gp:12,py:0,ptd:0,int:0,pc:0,pa:0,ry:896,rtd:8,ra:169,rec:46,rcy:322,rctd:3,fl:1,fpts:208.8});
  if (!COLLEGE_STATS['Jaydn Ott']) COLLEGE_STATS['Jaydn Ott'] = [];
  _csPush('Jaydn Ott', {yr:2023,tm:"California",conf:"Pac-12",gp:11,py:0,ptd:0,int:0,pc:0,pa:0,ry:1265,rtd:11,ra:229,rec:21,rcy:141,rctd:2,fl:2,fpts:225.1});
  if (!COLLEGE_STATS['Jaydn Ott']) COLLEGE_STATS['Jaydn Ott'] = [];
  _csPush('Jaydn Ott', {yr:2024,tm:"California",conf:"Pac-12",gp:9,py:0,ptd:0,int:0,pc:0,pa:0,ry:301,rtd:4,ra:105,rec:24,rcy:222,rctd:1,fl:0,fpts:94.3});
  if (!COLLEGE_STATS['John Mateer']) COLLEGE_STATS['John Mateer'] = [];
  _csPush('John Mateer', {yr:2023,tm:"Washington State",conf:"Pac-12",gp:11,py:225,ptd:2,int:1,pc:13,pa:17,ry:93,rtd:3,ra:21,rec:2,rcy:14,rctd:0,fl:0,fpts:44.7});
  if (!COLLEGE_STATS['John Michael Gyllenborg']) COLLEGE_STATS['John Michael Gyllenborg'] = [];
  _csPush('John Michael Gyllenborg', {yr:2024,tm:"Wyoming",conf:"Mountain West",gp:8,py:0,ptd:0,int:0,pc:0,pa:0,ry:0,rtd:0,ra:0,rec:30,rcy:425,rctd:3,fl:0,fpts:75.5});
  _csPush('John Michael Gyllenborg', {yr:2025,tm:"Wyoming",conf:"Mountain West",gp:6,py:0,ptd:0,int:0,pc:0,pa:0,ry:0,rtd:0,ra:0,rec:24,rcy:217,rctd:1,fl:0,fpts:39.7});
  if (!COLLEGE_STATS['Josh Hoover']) COLLEGE_STATS['Josh Hoover'] = [];
  _csPush('Josh Hoover', {yr:2023,tm:"TCU",conf:"Big 12",gp:9,py:2210,ptd:15,int:9,pc:186,pa:299,ry:5,rtd:2,ra:20,rec:0,rcy:0,rctd:0,fl:1,fpts:140.9});
  if (!COLLEGE_STATS['Justin Joly']) COLLEGE_STATS['Justin Joly'] = [];
  _csPush('Justin Joly', {yr:2024,tm:"NC State",conf:"ACC",gp:12,py:0,ptd:0,int:0,pc:0,pa:0,ry:0,rtd:0,ra:0,rec:40,rcy:620,rctd:3,fl:0,fpts:100.0});
  _csPush('Justin Joly', {yr:2025,tm:"NC State",conf:"ACC",gp:11,py:0,ptd:0,int:0,pc:0,pa:0,ry:0,rtd:0,ra:0,rec:47,rcy:468,rctd:7,fl:0,fpts:112.3});
  if (!COLLEGE_STATS['KC Concepcion']) COLLEGE_STATS['KC Concepcion'] = [];
  _csPush('KC Concepcion', {yr:2023,tm:"NC State",conf:"ACC",gp:12,py:17,ptd:1,int:0,pc:1,pa:2,ry:297,rtd:0,ra:38,rec:64,rcy:767,rctd:10,fl:0,fpts:203.1});
  _csPush('KC Concepcion', {yr:2024,tm:"NC State",conf:"ACC",gp:12,py:28,ptd:0,int:0,pc:1,pa:1,ry:36,rtd:2,ra:19,rec:53,rcy:459,rctd:6,fl:1,fpts:123.1});
  _csPush('KC Concepcion', {yr:2025,tm:"Texas A&M",conf:"SEC",gp:12,py:0,ptd:0,int:0,pc:0,pa:0,ry:63,rtd:1,ra:8,rec:57,rcy:886,rctd:9,fl:0,fpts:183.4});
  if (!COLLEGE_STATS['LJ Martin']) COLLEGE_STATS['LJ Martin'] = [];
  _csPush('LJ Martin', {yr:2023,tm:"BYU",conf:"Big 12",gp:10,py:2,ptd:0,int:0,pc:1,pa:1,ry:518,rtd:4,ra:109,rec:11,rcy:45,rctd:1,fl:0,fpts:91.9});
  if (!COLLEGE_STATS['Lamar Jackson']) COLLEGE_STATS['Lamar Jackson'] = [];
  _csPush('Lamar Jackson', {yr:2015,tm:"Louisville",conf:"ACC",gp:11,py:1613,ptd:10,int:8,pc:123,pa:221,ry:734,rtd:9,ra:141,rec:0,rcy:0,rctd:0,fl:0,fpts:215.9});
  _csPush('Lamar Jackson', {yr:2016,tm:"Louisville",conf:"ACC",gp:12,py:3390,ptd:30,int:9,pc:220,pa:382,ry:1538,rtd:21,ra:234,rec:0,rcy:0,rctd:0,fl:4,fpts:509.4});
  _csPush('Lamar Jackson', {yr:2017,tm:"Louisville",conf:"ACC",gp:12,py:3489,ptd:25,int:6,pc:241,pa:399,ry:1443,rtd:17,ra:208,rec:0,rcy:0,rctd:0,fl:3,fpts:467.9});
  if (!COLLEGE_STATS['Luke Hasz']) COLLEGE_STATS['Luke Hasz'] = [];
  _csPush('Luke Hasz', {yr:2023,tm:"Arkansas",conf:"SEC",gp:5,py:0,ptd:0,int:0,pc:0,pa:0,ry:0,rtd:0,ra:0,rec:16,rcy:253,rctd:3,fl:0,fpts:51.3});
  if (!COLLEGE_STATS['Marcel Reed']) COLLEGE_STATS['Marcel Reed'] = [];
  _csPush('Marcel Reed', {yr:2023,tm:"Texas A&M",conf:"SEC",gp:2,py:13,ptd:1,int:0,pc:1,pa:3,ry:16,rtd:0,ra:3,rec:0,rcy:0,rctd:0,fl:0,fpts:6.1});
  if (!COLLEGE_STATS['Mark Fletcher Jr.']) COLLEGE_STATS['Mark Fletcher Jr.'] = [];
  _csPush('Mark Fletcher Jr.', {yr:2023,tm:"Miami",conf:"ACC",gp:8,py:0,ptd:0,int:0,pc:0,pa:0,ry:512,rtd:5,ra:103,rec:7,rcy:62,rctd:0,fl:0,fpts:90.9});
  if (!COLLEGE_STATS['Mike Washington Jr.']) COLLEGE_STATS['Mike Washington Jr.'] = [];
  _csPush('Mike Washington Jr.', {yr:2025,tm:"ARKANSAS",conf:"SEC",gp:12,py:0,ptd:0,int:0,pc:0,pa:0,ry:1066,rtd:8,ra:167,rec:15,rcy:98,rctd:1,fl:0,fpts:166.3,pff:78.3});
  if (!COLLEGE_STATS['Nico Iamaleava']) COLLEGE_STATS['Nico Iamaleava'] = [];
  _csPush('Nico Iamaleava', {yr:2023,tm:"Tennessee",conf:"SEC",gp:4,py:163,ptd:1,int:0,pc:16,pa:26,ry:44,rtd:0,ra:5,rec:0,rcy:0,rctd:0,fl:0,fpts:14.9});
  if (!COLLEGE_STATS['Nyck Harbor']) COLLEGE_STATS['Nyck Harbor'] = [];
  _csPush('Nyck Harbor', {yr:2023,tm:"South Carolina",conf:"SEC",gp:7,py:0,ptd:0,int:0,pc:0,pa:0,ry:10,rtd:0,ra:2,rec:12,rcy:195,rctd:1,fl:0,fpts:32.5});
  if (!COLLEGE_STATS['Sam Leavitt']) COLLEGE_STATS['Sam Leavitt'] = [];
  _csPush('Sam Leavitt', {yr:2023,tm:"Michigan State",conf:"Big Ten",gp:4,py:139,ptd:2,int:2,pc:15,pa:23,ry:67,rtd:0,ra:13,rec:0,rcy:0,rctd:0,fl:0,fpts:14.3});
  // === MASTER BACKFILL (CFBD: NFL drafted + devy transfers + 2026 class) ===
if (!COLLEGE_STATS['Antonio Gibson']) COLLEGE_STATS['Antonio Gibson'] = [];
  _csPush('Antonio Gibson', {yr:2018,tm:"Memphis",conf:"American Athletic",gp:5,py:0,ptd:0,int:0,pc:0,pa:0,ry:0,rtd:0,ra:0,rec:6,rcy:99,rctd:2,fl:0,fpts:24.9});
  _csPush('Antonio Gibson', {yr:2019,tm:"Memphis",conf:"American Athletic",gp:13,py:0,ptd:0,int:0,pc:0,pa:0,ry:363,rtd:4,ra:31,rec:32,rcy:636,rctd:8,fl:0,fpts:187.9});
  if (!COLLEGE_STATS['Arch Manning']) COLLEGE_STATS['Arch Manning'] = [];
  _csPush('Arch Manning', {yr:2023,tm:"Texas",conf:"Big 12",gp:1,py:30,ptd:0,int:0,pc:2,pa:5,ry:7,rtd:0,ra:3,rec:0,rcy:0,rctd:0,fl:0,fpts:1.9});
  if (!COLLEGE_STATS['Brendan Sorsby']) COLLEGE_STATS['Brendan Sorsby'] = [];
  _csPush('Brendan Sorsby', {yr:2024,tm:"Cincinnati",conf:"Big East",gp:12,py:2813,ptd:18,int:7,pc:249,pa:389,ry:445,rtd:9,ra:106,rec:0,rcy:0,rctd:0,fl:3,fpts:263.0});
  if (!COLLEGE_STATS['Byrum Brown']) COLLEGE_STATS['Byrum Brown'] = [];
  _csPush('Byrum Brown', {yr:2024,tm:"South Florida",conf:"AAC",gp:5,py:836,ptd:2,int:0,pc:78,pa:132,ry:269,rtd:3,ra:68,rec:1,rcy:12,rctd:1,fl:1,fpts:92.0});
  if (!COLLEGE_STATS['Cedrick Wilson']) COLLEGE_STATS['Cedrick Wilson'] = [];
  _csPush('Cedrick Wilson', {yr:2016,tm:"Boise State",conf:"MWC",gp:11,py:84,ptd:1,int:0,pc:2,pa:2,ry:1,rtd:0,ra:2,rec:50,rcy:1041,rctd:10,fl:0,fpts:196.6});
  _csPush('Cedrick Wilson', {yr:2017,tm:"Boise State",conf:"MWC",gp:13,py:46,ptd:0,int:0,pc:2,pa:2,ry:9,rtd:0,ra:7,rec:73,rcy:1290,rctd:6,fl:0,fpts:204.2});
  if (!COLLEGE_STATS['Dan Vitale']) COLLEGE_STATS['Dan Vitale'] = [];
  // Ryan Williams — overwrite to clear old Virginia Tech RB name collision
  COLLEGE_STATS['Ryan Williams'] = [];
  _csPush('Ryan Williams', {yr:2024,tm:"Alabama",conf:"SEC",gp:12,py:0,ptd:0,int:0,pc:0,pa:0,ry:48,rtd:2,ra:4,rec:48,rcy:865,rctd:8,fl:0,fpts:169.0,pff:72.4});
  _csPush('Ryan Williams', {yr:2025,tm:"Alabama",conf:"SEC",gp:14,py:0,ptd:0,int:0,pc:0,pa:0,ry:21,rtd:0,ra:2,rec:49,rcy:689,rctd:4,fl:0,fpts:117.4,pff:66.5});
  _csPush('Dan Vitale', {yr:2014,tm:"Northwestern",conf:"Big Ten",gp:11,py:0,ptd:0,int:0,pc:0,pa:0,ry:0,rtd:0,ra:1,rec:40,rcy:402,rctd:2,fl:0,fpts:72.2});
  _csPush('Dan Vitale', {yr:2015,tm:"Northwestern",conf:"Big Ten",gp:12,py:0,ptd:0,int:0,pc:0,pa:0,ry:0,rtd:0,ra:0,rec:33,rcy:355,rctd:4,fl:0,fpts:76.0});
  if (!COLLEGE_STATS['Darian Mensah']) COLLEGE_STATS['Darian Mensah'] = [];
  _csPush('Darian Mensah', {yr:2024,tm:"Tulane",conf:"American Athletic",gp:13,py:2723,ptd:22,int:6,pc:189,pa:287,ry:132,rtd:1,ra:60,rec:0,rcy:0,rctd:0,fl:2,fpts:200.1});
  if (!COLLEGE_STATS['Dylan Raiola']) COLLEGE_STATS['Dylan Raiola'] = [];
  _csPush('Dylan Raiola', {yr:2024,tm:"Nebraska",conf:"Big Ten",gp:12,py:2582,ptd:12,int:10,pc:252,pa:379,ry:-68,rtd:0,ra:47,rec:0,rcy:0,rctd:0,fl:2,fpts:120.5});
  if (!COLLEGE_STATS['Gunner Gray']) COLLEGE_STATS['Gunner Gray'] = [];
  _csPush('Gunner Gray', {yr:2024,tm:"Buffalo",conf:"Mid-American",gp:1,py:41,ptd:0,int:1,pc:4,pa:11,ry:0,rtd:0,ra:0,rec:0,rcy:0,rctd:0,fl:0,fpts:-0.4});
  if (!COLLEGE_STATS['Isiah Pacheco']) COLLEGE_STATS['Isiah Pacheco'] = [];
  _csPush('Isiah Pacheco', {yr:2018,tm:"Rutgers",conf:"Big Ten",gp:11,py:58,ptd:0,int:1,pc:2,pa:3,ry:551,rtd:3,ra:111,rec:2,rcy:11,rctd:0,fl:1,fpts:73.5});
  _csPush('Isiah Pacheco', {yr:2019,tm:"Rutgers",conf:"Big Ten",gp:11,py:0,ptd:0,int:0,pc:0,pa:1,ry:735,rtd:7,ra:170,rec:13,rcy:83,rctd:0,fl:0,fpts:130.3});
  _csPush('Isiah Pacheco', {yr:2020,tm:"Rutgers",conf:"Big Ten",gp:9,py:0,ptd:0,int:0,pc:0,pa:0,ry:518,rtd:3,ra:115,rec:19,rcy:119,rctd:1,fl:0,fpts:97.2});
  _csPush('Isiah Pacheco', {yr:2021,tm:"Rutgers",conf:"Big Ten",gp:12,py:1,ptd:0,int:0,pc:1,pa:1,ry:647,rtd:5,ra:167,rec:13,rcy:25,rctd:0,fl:0,fpts:103.7});
  if (!COLLEGE_STATS['Ja\'Kobi Lane']) COLLEGE_STATS['Ja\'Kobi Lane'] = [];
  _csPush('Ja\'Kobi Lane', {yr:2023,tm:"USC",conf:"Big Ten",gp:4,py:0,ptd:0,int:0,pc:0,pa:0,ry:0,rtd:0,ra:0,rec:4,rcy:33,rctd:0,fl:0,fpts:5.3});
  _csPush('Ja\'Kobi Lane', {yr:2024,tm:"USC",conf:"Big Ten",gp:12,py:0,ptd:0,int:0,pc:0,pa:0,ry:0,rtd:0,ra:0,rec:36,rcy:398,rctd:9,fl:0,fpts:111.8});
  _csPush('Ja\'Kobi Lane', {yr:2025,tm:"USC",conf:"Big Ten",gp:11,py:0,ptd:0,int:0,pc:0,pa:0,ry:0,rtd:0,ra:0,rec:49,rcy:745,rctd:4,fl:0,fpts:123.0});
  // === CFBD SEASON STATS + PFF GRADES (verified from PFF CSVs) ===
  if (!COLLEGE_STATS['Mario Craver']) COLLEGE_STATS['Mario Craver'] = [];
  _csPush('Mario Craver', {yr:2024,tm:"Mississippi State",conf:"SEC",gp:9,py:0,ptd:0,int:0,pc:0,pa:0,ry:7,rtd:0,ra:3,rec:17,rcy:368,rctd:3,fl:0,fpts:64.0,pff:67.3});
  _csPush('Mario Craver', {yr:2025,tm:"Texas A&M",conf:"SEC",gp:12,py:0,ptd:0,int:0,pc:0,pa:0,ry:81,rtd:1,ra:11,rec:58,rcy:911,rctd:4,fl:0,fpts:158.2,pff:81.4});
  if (!COLLEGE_STATS['Braylon Staley']) COLLEGE_STATS['Braylon Staley'] = [];
  _csPush('Braylon Staley', {yr:2024,tm:"Tennessee",conf:"SEC",gp:4,py:0,ptd:0,int:0,pc:0,pa:0,ry:0,rtd:0,ra:0,rec:3,rcy:21,rctd:0,fl:0,fpts:3.6,pff:52.8});
  _csPush('Braylon Staley', {yr:2025,tm:"Tennessee",conf:"SEC",gp:13,py:0,ptd:0,int:0,pc:0,pa:0,ry:0,rtd:0,ra:0,rec:68,rcy:837,rctd:6,fl:1,fpts:151.7,pff:70.7});
  if (!COLLEGE_STATS['Mike Matthews']) COLLEGE_STATS['Mike Matthews'] = [];
  _csPush('Mike Matthews', {yr:2024,tm:"Tennessee",conf:"SEC",gp:11,py:0,ptd:0,int:0,pc:0,pa:0,ry:0,rtd:0,ra:0,rec:7,rcy:90,rctd:2,fl:0,fpts:24.5,pff:61.1});
  _csPush('Mike Matthews', {yr:2025,tm:"Tennessee",conf:"SEC",gp:13,py:0,ptd:0,int:0,pc:0,pa:0,ry:32,rtd:0,ra:2,rec:53,rcy:813,rctd:4,fl:0,fpts:135.0,pff:67.7});
  if (!COLLEGE_STATS['Ian Strong']) COLLEGE_STATS['Ian Strong'] = [];
  _csPush('Ian Strong', {yr:2023,tm:"Rutgers",conf:"Big Ten",gp:13,py:0,ptd:0,int:0,pc:0,pa:0,ry:0,rtd:0,ra:0,rec:16,rcy:230,rctd:2,fl:0,fpts:43.0,pff:67.3});
  _csPush('Ian Strong', {yr:2024,tm:"Rutgers",conf:"Big Ten",gp:12,py:0,ptd:0,int:0,pc:0,pa:0,ry:0,rtd:0,ra:0,rec:42,rcy:668,rctd:5,fl:0,fpts:117.8,pff:77.4});
  _csPush('Ian Strong', {yr:2025,tm:"Rutgers",conf:"Big Ten",gp:10,py:0,ptd:0,int:0,pc:0,pa:0,ry:0,rtd:0,ra:0,rec:52,rcy:762,rctd:5,fl:0,fpts:132.2,pff:78.9});
  if (!COLLEGE_STATS['Barion Brown']) COLLEGE_STATS['Barion Brown'] = [];
  _csPush('Barion Brown', {yr:2023,tm:"Kentucky",conf:"SEC",gp:13,py:0,ptd:0,int:0,pc:0,pa:0,ry:147,rtd:1,ra:12,rec:43,rcy:539,rctd:4,fl:3,fpts:114.1,pff:64.4});
  _csPush('Barion Brown', {yr:2024,tm:"Kentucky",conf:"SEC",gp:11,py:0,ptd:0,int:0,pc:0,pa:0,ry:50,rtd:1,ra:13,rec:29,rcy:361,rctd:3,fl:0,fpts:79.6,pff:63.9});
  _csPush('Barion Brown', {yr:2025,tm:"LSU",conf:"SEC",gp:13,py:0,ptd:0,int:0,pc:0,pa:0,ry:33,rtd:0,ra:3,rec:53,rcy:532,rctd:1,fl:0,fpts:89.0,pff:68.5});
  if (!COLLEGE_STATS['Dane Key']) COLLEGE_STATS['Dane Key'] = [];
  _csPush('Dane Key', {yr:2022,tm:"Kentucky",conf:"SEC",gp:13,py:0,ptd:0,int:0,pc:0,pa:0,ry:-2,rtd:0,ra:1,rec:37,rcy:519,rctd:6,fl:0,fpts:106.2,pff:69.3});
  _csPush('Dane Key', {yr:2023,tm:"Kentucky",conf:"SEC",gp:13,py:0,ptd:0,int:0,pc:0,pa:0,ry:0,rtd:0,ra:0,rec:42,rcy:636,rctd:6,fl:1,fpts:118.6,pff:69.8});
  _csPush('Dane Key', {yr:2024,tm:"Kentucky",conf:"SEC",gp:12,py:0,ptd:0,int:0,pc:0,pa:0,ry:0,rtd:0,ra:0,rec:47,rcy:715,rctd:2,fl:1,fpts:105.0,pff:79.3});
  _csPush('Dane Key', {yr:2025,tm:"Nebraska",conf:"Big Ten",gp:13,py:0,ptd:0,int:0,pc:0,pa:0,ry:0,rtd:0,ra:0,rec:39,rcy:452,rctd:5,fl:0,fpts:94.7,pff:65.9});
  if (!COLLEGE_STATS['Johntay Cook II']) COLLEGE_STATS['Johntay Cook II'] = [];
  _csPush('Johntay Cook II', {yr:2023,tm:"Texas",conf:"Big 12",gp:14,py:0,ptd:0,int:0,pc:0,pa:0,ry:0,rtd:0,ra:0,rec:8,rcy:136,rctd:0,fl:0,fpts:17.6,pff:69.6});
  _csPush('Johntay Cook II', {yr:2024,tm:"Texas",conf:"SEC",gp:6,py:0,ptd:0,int:0,pc:0,pa:0,ry:0,rtd:0,ra:0,rec:8,rcy:137,rctd:2,fl:0,fpts:29.7,pff:69.9});
  _csPush('Johntay Cook II', {yr:2025,tm:"Syracuse",conf:"ACC",gp:12,py:0,ptd:0,int:0,pc:0,pa:0,ry:18,rtd:0,ra:1,rec:47,rcy:559,rctd:2,fl:2,fpts:89.2,pff:62.2});
  if (!COLLEGE_STATS['Corey Kiner']) COLLEGE_STATS['Corey Kiner'] = [];
  _csPush('Corey Kiner', {yr:2023,tm:"Cincinnati",conf:"Big 12",gp:12,py:0,ptd:0,int:0,pc:0,pa:0,ry:1047,rtd:5,ra:192,rec:12,rcy:49,rctd:0,fl:0,fpts:145.6,pff:81.7});
  _csPush('Corey Kiner', {yr:2024,tm:"Cincinnati",conf:"Big 12",gp:12,py:0,ptd:0,int:0,pc:0,pa:0,ry:1153,rtd:4,ra:204,rec:15,rcy:105,rctd:0,fl:2,fpts:153.3,pff:84.9});
  if (!COLLEGE_STATS['Quinten Joyner']) COLLEGE_STATS['Quinten Joyner'] = [];
  _csPush('Quinten Joyner', {yr:2024,tm:"USC",conf:"Big Ten",gp:12,py:0,ptd:0,int:0,pc:0,pa:0,ry:478,rtd:3,ra:63,rec:12,rcy:89,rctd:1,fl:1,fpts:84.7,pff:80.5});
  if (!COLLEGE_STATS['Quinton Martin Jr.']) COLLEGE_STATS['Quinton Martin Jr.'] = [];
  _csPush('Quinton Martin Jr.', {yr:2024,tm:"Penn State",conf:"Big Ten",gp:5,py:0,ptd:0,int:0,pc:0,pa:0,ry:32,rtd:0,ra:13,rec:3,rcy:18,rctd:0,fl:0,fpts:6.5,pff:65.4});
  _csPush('Quinton Martin Jr.', {yr:2025,tm:"Penn State",conf:"Big Ten",gp:1,py:0,ptd:0,int:0,pc:0,pa:0,ry:103,rtd:0,ra:20,rec:1,rcy:-4,rctd:0,fl:0,fpts:10.4,pff:62.4});
  if (!COLLEGE_STATS['CJ Baxter Jr.']) COLLEGE_STATS['CJ Baxter Jr.'] = [];
  _csPush('CJ Baxter Jr.', {yr:2023,tm:"Texas",conf:"Big 12",gp:15,py:0,ptd:0,int:0,pc:0,pa:0,ry:659,rtd:5,ra:138,rec:24,rcy:156,rctd:0,fl:1,fpts:121.5});
  _csPush('CJ Baxter Jr.', {yr:2025,tm:"Texas",conf:"SEC",gp:10,py:0,ptd:0,int:0,pc:0,pa:0,ry:196,rtd:0,ra:54,rec:12,rcy:41,rctd:1,fl:0,fpts:35.7});
  // Moliki Matavao — drafted by Saints, did not play college in 2025. No stats to add.
  // === END CFBD STATS ===
  // === CFBD MISSING EARLIER SEASONS (55 seasons for 41 players) ===
  if (!COLLEGE_STATS['AK Dear']) COLLEGE_STATS['AK Dear'] = [];
  _csPush('AK Dear', {yr:2025,tm:"Alabama",conf:"SEC",gp:4,py:0,ptd:0,int:0,pc:0,pa:0,ry:140,rtd:3,ra:19,rec:3,rcy:18,rctd:0,fl:0,fpts:35.3,pff:73.5});
  _csPush('Barion Brown', {yr:2022,tm:"Kentucky",conf:"SEC",gp:13,py:0,ptd:0,int:0,pc:0,pa:0,ry:-2,rtd:0,ra:4,rec:50,rcy:628,rctd:4,fl:0,fpts:111.6,pff:70.4});
  _csPush('Brandon Inniss', {yr:2023,tm:"Ohio State",conf:"Big Ten",gp:5,py:0,ptd:0,int:0,pc:0,pa:0,ry:0,rtd:0,ra:0,rec:1,rcy:58,rctd:1,fl:0,fpts:12.3,pff:74.4});
  _csPush('Brandon Inniss', {yr:2024,tm:"Ohio State",conf:"Big Ten",gp:15,py:0,ptd:0,int:0,pc:0,pa:0,ry:0,rtd:0,ra:0,rec:14,rcy:176,rctd:1,fl:0,fpts:30.6,pff:62.2});
  _csPush('Bryant Wesco Jr.', {yr:2024,tm:"Clemson",conf:"ACC",gp:12,py:0,ptd:0,int:0,pc:0,pa:0,ry:0,rtd:0,ra:0,rec:41,rcy:708,rctd:5,fl:0,fpts:121.3,pff:70.8});
  _csPush('CJ Bailey', {yr:2024,tm:"NC State",conf:"ACC",gp:11,py:2412,ptd:17,int:10,pc:196,pa:302,ry:279,rtd:5,ra:99,rec:1,rcy:-6,rctd:0,fl:3,fpts:196.3,pff:74.0});
  _csPush('Caden Durham', {yr:2024,tm:"LSU",conf:"SEC",gp:12,py:0,ptd:0,int:0,pc:0,pa:0,ry:754,rtd:6,ra:138,rec:28,rcy:260,rctd:2,fl:0,fpts:163.4,pff:73.6});
  if (!COLLEGE_STATS['Caleb Cunningham']) COLLEGE_STATS['Caleb Cunningham'] = [];
  _csPush('Caleb Cunningham', {yr:2025,tm:"Ole Miss",conf:"SEC",gp:1,py:0,ptd:0,int:0,pc:0,pa:0,ry:0,rtd:0,ra:0,rec:1,rcy:19,rctd:0,fl:0,fpts:2.4,pff:87.1});
  _csPush('Cam Cook', {yr:2024,tm:"TCU",conf:"Big 12",gp:12,py:0,ptd:0,int:0,pc:0,pa:0,ry:460,rtd:9,ra:119,rec:18,rcy:75,rctd:0,fl:2,fpts:112.5,pff:64.9});
  if (!COLLEGE_STATS['Chris Bell']) COLLEGE_STATS['Chris Bell'] = [];
  _csPush('Chris Bell', {yr:2022,tm:"Louisville",conf:"ACC",gp:9,py:0,ptd:0,int:0,pc:0,pa:0,ry:0,rtd:0,ra:0,rec:7,rcy:105,rctd:0,fl:0,fpts:14.0,pff:62.6});
  _csPush('Chris Bell', {yr:2023,tm:"Louisville",conf:"ACC",gp:14,py:0,ptd:0,int:0,pc:0,pa:0,ry:0,rtd:0,ra:0,rec:29,rcy:407,rctd:2,fl:0,fpts:67.2,pff:62.5});
  _csPush('Chris Bell', {yr:2024,tm:"Louisville",conf:"ACC",gp:13,py:0,ptd:0,int:0,pc:0,pa:0,ry:43,rtd:0,ra:2,rec:43,rcy:737,rctd:4,fl:1,fpts:121.5,pff:67.0});
  _csPush('Chris Bell', {yr:2025,tm:"Louisville",conf:"ACC",gp:11,py:0,ptd:0,int:0,pc:0,pa:0,ry:0,rtd:0,ra:0,rec:72,rcy:917,rctd:6,fl:0,fpts:163.7,pff:81.8});
  _csPush('Demond Williams Jr.', {yr:2024,tm:"Washington",conf:"Big Ten",gp:13,py:944,ptd:8,int:1,pc:82,pa:105,ry:282,rtd:2,ra:83,rec:1,rcy:3,rctd:0,fl:1,fpts:106.8,pff:82.0});
  if (!COLLEGE_STATS['Deuce Knight']) COLLEGE_STATS['Deuce Knight'] = [];
  _csPush('Deuce Knight', {yr:2025,tm:"Auburn",conf:"SEC",gp:2,py:259,ptd:2,int:0,pc:17,pa:25,ry:178,rtd:4,ra:13,rec:0,rcy:0,rctd:0,fl:0,fpts:60.2,pff:69.8});
  _csPush('Dilin Jones', {yr:2024,tm:"Wisconsin",conf:"Big Ten",gp:3,py:0,ptd:0,int:0,pc:0,pa:0,ry:88,rtd:0,ra:16,rec:0,rcy:0,rctd:0,fl:0,fpts:8.8,pff:78.9});
  _csPush('Eugene Wilson III', {yr:2023,tm:"Florida",conf:"SEC",gp:10,py:0,ptd:0,int:0,pc:0,pa:0,ry:44,rtd:0,ra:7,rec:61,rcy:538,rctd:6,fl:0,fpts:124.7,pff:81.8});
  _csPush('Eugene Wilson III', {yr:2024,tm:"Florida",conf:"SEC",gp:4,py:0,ptd:0,int:0,pc:0,pa:0,ry:0,rtd:0,ra:1,rec:19,rcy:266,rctd:1,fl:0,fpts:42.1,pff:71.9});
  if (!COLLEGE_STATS['Husan Longstreet']) COLLEGE_STATS['Husan Longstreet'] = [];
  _csPush('Husan Longstreet', {yr:2025,tm:"USC",conf:"Big Ten",gp:4,py:103,ptd:1,int:0,pc:13,pa:15,ry:76,rtd:2,ra:11,rec:0,rcy:0,rctd:0,fl:1,fpts:25.7,pff:66.1});
  _csPush('Isaac Brown', {yr:2024,tm:"Louisville",conf:"ACC",gp:13,py:0,ptd:0,int:0,pc:0,pa:0,ry:1173,rtd:11,ra:165,rec:30,rcy:152,rctd:1,fl:1,fpts:217.5,pff:83.2});
  _csPush('Isaiah Horton', {yr:2022,tm:"Miami",conf:"ACC",gp:2,py:0,ptd:0,int:0,pc:0,pa:0,ry:0,rtd:0,ra:0,rec:1,rcy:6,rctd:0,fl:0,fpts:1.1,pff:49.4});
  _csPush('Isaiah Horton', {yr:2023,tm:"Miami",conf:"ACC",gp:13,py:0,ptd:0,int:0,pc:0,pa:0,ry:0,rtd:0,ra:0,rec:13,rcy:168,rctd:1,fl:0,fpts:29.3,pff:60.4});
  _csPush('Isaiah Horton', {yr:2024,tm:"Miami",conf:"ACC",gp:12,py:0,ptd:0,int:0,pc:0,pa:0,ry:0,rtd:0,ra:0,rec:56,rcy:616,rctd:5,fl:0,fpts:119.6,pff:70.6});
  _csPush('Isaiah Sategna III', {yr:2022,tm:"Arkansas",conf:"SEC",gp:2,py:0,ptd:0,int:0,pc:0,pa:0,ry:10,rtd:0,ra:1,rec:1,rcy:2,rctd:0,fl:0,fpts:1.7,pff:64.7});
  _csPush('Isaiah Sategna III', {yr:2023,tm:"Arkansas",conf:"SEC",gp:11,py:0,ptd:0,int:0,pc:0,pa:0,ry:28,rtd:0,ra:1,rec:15,rcy:129,rctd:2,fl:1,fpts:33.2,pff:59.4});
  _csPush('Isaiah Sategna III', {yr:2024,tm:"Arkansas",conf:"SEC",gp:12,py:0,ptd:0,int:0,pc:0,pa:0,ry:15,rtd:0,ra:1,rec:37,rcy:490,rctd:1,fl:3,fpts:69.0,pff:63.2});
  _csPush('Jadan Baugh', {yr:2024,tm:"Florida",conf:"SEC",gp:13,py:0,ptd:0,int:0,pc:0,pa:0,ry:673,rtd:7,ra:133,rec:4,rcy:33,rctd:1,fl:1,fpts:118.6,pff:81.8});
  _csPush('Jayce Brown', {yr:2023,tm:"Kansas State",conf:"Big 12",gp:9,py:0,ptd:0,int:0,pc:0,pa:0,ry:3,rtd:0,ra:4,rec:27,rcy:437,rctd:3,fl:0,fpts:75.5,pff:73.9});
  _csPush('Jayce Brown', {yr:2024,tm:"Kansas State",conf:"Big 12",gp:13,py:0,ptd:0,int:0,pc:0,pa:0,ry:42,rtd:0,ra:3,rec:47,rcy:823,rctd:5,fl:2,fpts:136.0,pff:64.0});
  _csPush('Jerrick Gibson', {yr:2024,tm:"Texas",conf:"SEC",gp:9,py:0,ptd:0,int:0,pc:0,pa:0,ry:377,rtd:4,ra:78,rec:3,rcy:25,rctd:0,fl:2,fpts:61.7,pff:71.1});
  _csPush('Jordan Marshall', {yr:2024,tm:"Michigan",conf:"Big Ten",gp:2,py:0,ptd:0,int:0,pc:0,pa:0,ry:120,rtd:0,ra:31,rec:0,rcy:0,rctd:0,fl:0,fpts:12.0,pff:76.9});
  _csPush('Joshisa Trader', {yr:2024,tm:"Miami",conf:"ACC",gp:7,py:0,ptd:0,int:0,pc:0,pa:0,ry:0,rtd:0,ra:0,rec:6,rcy:91,rctd:1,fl:0,fpts:18.1,pff:66.6});
  _csPush('Justice Haynes', {yr:2023,tm:"Alabama",conf:"SEC",gp:6,py:0,ptd:0,int:0,pc:0,pa:0,ry:168,rtd:2,ra:25,rec:0,rcy:0,rctd:0,fl:0,fpts:28.8,pff:79.5});
  _csPush('Justice Haynes', {yr:2024,tm:"Alabama",conf:"SEC",gp:12,py:0,ptd:0,int:0,pc:0,pa:0,ry:448,rtd:7,ra:79,rec:17,rcy:99,rctd:0,fl:0,fpts:105.2,pff:75.3});
  _csPush('Kam Davis', {yr:2024,tm:"Florida State",conf:"ACC",gp:9,py:0,ptd:0,int:0,pc:0,pa:0,ry:173,rtd:0,ra:52,rec:2,rcy:21,rctd:0,fl:2,fpts:16.4,pff:66.6});
  if (!COLLEGE_STATS['Keelon Russell']) COLLEGE_STATS['Keelon Russell'] = [];
  _csPush('Keelon Russell', {yr:2025,tm:"Alabama",conf:"SEC",gp:2,py:143,ptd:2,int:0,pc:11,pa:15,ry:17,rtd:0,ra:3,rec:0,rcy:0,rctd:0,fl:0,fpts:15.4,pff:77.5});
  _csPush('Kenny Johnson', {yr:2023,tm:"Pittsburgh",conf:"ACC",gp:12,py:0,ptd:0,int:0,pc:0,pa:0,ry:72,rtd:0,ra:10,rec:15,rcy:122,rctd:1,fl:0,fpts:32.9,pff:61.7});
  _csPush('Kewan Lacy', {yr:2024,tm:"Missouri",conf:"SEC",gp:5,py:0,ptd:0,int:0,pc:0,pa:0,ry:104,rtd:0,ra:23,rec:2,rcy:9,rctd:0,fl:0,fpts:12.3,pff:71.7});
  _csPush('LaNorris Sellers', {yr:2023,tm:"South Carolina",conf:"SEC",gp:3,py:86,ptd:2,int:0,pc:4,pa:4,ry:51,rtd:1,ra:5,rec:0,rcy:0,rctd:0,fl:0,fpts:22.5,pff:94.1});
  _csPush('LaNorris Sellers', {yr:2024,tm:"South Carolina",conf:"SEC",gp:12,py:2527,ptd:18,int:7,pc:197,pa:300,ry:681,rtd:7,ra:165,rec:0,rcy:0,rctd:0,fl:6,fpts:257.2,pff:76.6});
  _csPush('Luke Reynolds', {yr:2024,tm:"Penn State",conf:"Big Ten",gp:16,py:0,ptd:0,int:0,pc:0,pa:0,ry:32,rtd:0,ra:1,rec:9,rcy:111,rctd:1,fl:0,fpts:24.8,pff:58.6});
  _csPush('Malik Washington', {yr:2021,tm:"Northwestern",conf:"Big Ten",gp:12,ry:-2,ra:5,rec:44,rcy:578,rctd:2,fl:1});
  _csPush('Malik Washington', {yr:2022,tm:"Northwestern",conf:"Big Ten",gp:12,py:6,ptd:0,int:0,pc:1,pa:1,ry:16,rtd:0,ra:9,rec:65,rcy:694,rctd:1,fl:2,fpts:105.7,pff:71.1});
  _csPush('Malik Washington', {yr:2023,tm:"Virginia",conf:"ACC",gp:12,py:0,ptd:0,int:0,pc:0,pa:1,ry:7,rtd:0,ra:3,rec:110,rcy:1426,rctd:9,fl:0,fpts:252.3,pff:91.1});
  _csPush('Marcel Reed', {yr:2024,tm:"Texas A&M",conf:"SEC",gp:11,py:1864,ptd:15,int:6,pc:147,pa:240,ry:547,rtd:7,ra:116,rec:0,rcy:4,rctd:0,fl:2,fpts:215.7,pff:68.5});
  _csPush('Micah Hudson', {yr:2024,tm:"Texas Tech",conf:"Big 12",gp:7,py:0,ptd:0,int:0,pc:0,pa:0,ry:0,rtd:0,ra:0,rec:8,rcy:123,rctd:0,fl:0,fpts:16.3,pff:66.4});
  _csPush('Nate Frazier', {yr:2024,tm:"Georgia",conf:"SEC",gp:12,py:0,ptd:0,int:0,pc:0,pa:0,ry:671,rtd:8,ra:133,rec:12,rcy:85,rctd:0,fl:1,fpts:127.6,pff:79.7});
  _csPush('Nic Anderson', {yr:2023,tm:"Oklahoma",conf:"Big 12",gp:13,py:0,ptd:0,int:0,pc:0,pa:0,ry:0,rtd:0,ra:0,rec:38,rcy:798,rctd:10,fl:0,fpts:158.8,pff:70.1});
  _csPush('Nyck Harbor', {yr:2024,tm:"South Carolina",conf:"SEC",gp:13,py:0,ptd:0,int:0,pc:0,pa:0,ry:1,rtd:0,ra:1,rec:26,rcy:376,rctd:3,fl:0,fpts:68.7,pff:64.2});
  _csPush('Perry Thompson', {yr:2024,tm:"Auburn",conf:"SEC",gp:9,py:0,ptd:0,int:0,pc:0,pa:0,ry:0,rtd:0,ra:0,rec:5,rcy:126,rctd:1,fl:0,fpts:21.1,pff:64.3});
  _csPush('Quinten Joyner', {yr:2023,tm:"USC",conf:"Pac-12",gp:4,py:0,ptd:0,int:0,pc:0,pa:0,ry:125,rtd:1,ra:18,rec:1,rcy:7,rctd:0,fl:1,fpts:17.7,pff:68.8});
  _csPush('Raleek Brown', {yr:2022,tm:"USC",conf:"Pac-12",gp:14,py:0,ptd:0,int:0,pc:0,pa:0,ry:227,rtd:3,ra:42,rec:16,rcy:169,rctd:3,fl:0,fpts:83.6,pff:77.1});
  if (!COLLEGE_STATS['Tavien St. Clair']) COLLEGE_STATS['Tavien St. Clair'] = [];
  _csPush('Tavien St. Clair', {yr:2025,tm:"Ohio State",conf:"Big Ten",gp:1,py:0,ptd:0,int:0,pc:0,pa:2,ry:0,rtd:0,ra:0,rec:0,rcy:0,rctd:0,fl:0,fpts:0.0,pff:49.0});
  _csPush('Terrance Carter Jr.', {yr:2023,tm:"Louisiana",conf:"Sun Belt",gp:12,py:0,ptd:0,int:0,pc:0,pa:0,ry:0,rtd:0,ra:0,rec:28,rcy:255,rctd:3,fl:0,fpts:57.5,pff:78.5});
  _csPush('Terrance Carter Jr.', {yr:2024,tm:"Louisiana",conf:"Sun Belt",gp:13,py:0,ptd:0,int:0,pc:0,pa:0,ry:0,rtd:0,ra:0,rec:48,rcy:689,rctd:4,fl:0,fpts:116.9,pff:82.5});
  _csPush('Hollywood Smothers', {yr:2023,tm:"Oklahoma",conf:"Big 12",gp:4,py:0,ptd:0,int:0,pc:0,pa:0,ry:42,rtd:0,ra:11,rec:1,rcy:1,rctd:0,fl:0,fpts:4.8,pff:64.4});
  _csPush('Hollywood Smothers', {yr:2024,tm:"NC State",conf:"ACC",gp:11,py:0,ptd:0,int:0,pc:0,pa:0,ry:571,rtd:6,ra:89,rec:19,rcy:263,rctd:2,fl:0,fpts:140.9,pff:80.5});
  // === END MISSING SEASONS ===
  if (!COLLEGE_STATS['Joe Reed']) COLLEGE_STATS['Joe Reed'] = [];
  _csPush('Joe Reed', {yr:2016,tm:"Virginia",conf:"ACC",gp:9,py:0,ptd:0,int:0,pc:0,pa:0,ry:3,rtd:0,ra:2,rec:4,rcy:77,rctd:0,fl:0,fpts:10.0});
  _csPush('Joe Reed', {yr:2017,tm:"Virginia",conf:"ACC",gp:11,py:0,ptd:0,int:0,pc:0,pa:0,ry:101,rtd:1,ra:19,rec:21,rcy:232,rctd:2,fl:0,fpts:61.8});
  _csPush('Joe Reed', {yr:2018,tm:"Virginia",conf:"ACC",gp:12,py:0,ptd:0,int:0,pc:0,pa:0,ry:15,rtd:0,ra:3,rec:24,rcy:455,rctd:7,fl:1,fpts:99.0});
  _csPush('Joe Reed', {yr:2019,tm:"Virginia",conf:"ACC",gp:12,py:0,ptd:0,int:0,pc:0,pa:0,ry:28,rtd:0,ra:6,rec:70,rcy:627,rctd:6,fl:1,fpts:134.5});
  if (!COLLEGE_STATS['John Mateer']) COLLEGE_STATS['John Mateer'] = [];
  _csPush('John Mateer', {yr:2024,tm:"Washington State",conf:"Pac-12",gp:12,py:3139,ptd:29,int:7,pc:224,pa:347,ry:826,rtd:15,ra:178,rec:0,rcy:21,rctd:0,fl:2,fpts:398.3});
  if (!COLLEGE_STATS['Josh Hoover']) COLLEGE_STATS['Josh Hoover'] = [];
  _csPush('Josh Hoover', {yr:2024,tm:"TCU",conf:"Big 12",gp:12,py:3697,ptd:23,int:10,pc:293,pa:439,ry:-15,rtd:4,ra:43,rec:0,rcy:0,rctd:0,fl:6,fpts:230.4});
  if (!COLLEGE_STATS['Kevin White']) COLLEGE_STATS['Kevin White'] = [];
  _csPush('Kevin White', {yr:2014,tm:"West Virginia",conf:"Big 12",gp:12,py:0,ptd:0,int:0,pc:0,pa:0,ry:0,rtd:0,ra:0,rec:102,rcy:1318,rctd:9,fl:0,fpts:236.8});
  if (!COLLEGE_STATS['LJ Martin']) COLLEGE_STATS['LJ Martin'] = [];
  _csPush('LJ Martin', {yr:2024,tm:"BYU",conf:"Big 12",gp:9,py:0,ptd:0,int:0,pc:0,pa:0,ry:630,rtd:5,ra:121,rec:8,rcy:65,rctd:2,fl:1,fpts:113.5});
  if (!COLLEGE_STATS['Mark Fletcher Jr.']) COLLEGE_STATS['Mark Fletcher Jr.'] = [];
  _csPush('Mark Fletcher Jr.', {yr:2024,tm:"Miami",conf:"ACC",gp:14,py:0,ptd:0,int:0,pc:0,pa:0,ry:545,rtd:8,ra:100,rec:10,rcy:135,rctd:1,fl:1,fpts:125.0});
  if (!COLLEGE_STATS['Michael Carter']) COLLEGE_STATS['Michael Carter'] = [];
  _csPush('Michael Carter', {yr:2017,tm:"North Carolina",conf:"ACC",gp:11,py:0,ptd:0,int:0,pc:0,pa:0,ry:558,rtd:8,ra:97,rec:11,rcy:100,rctd:1,fl:1,fpts:123.3});
  _csPush('Michael Carter', {yr:2018,tm:"North Carolina",conf:"ACC",gp:9,py:0,ptd:0,int:0,pc:0,pa:0,ry:597,rtd:2,ra:84,rec:25,rcy:135,rctd:1,fl:2,fpts:99.7});
  _csPush('Michael Carter', {yr:2019,tm:"North Carolina",conf:"ACC",gp:13,py:0,ptd:0,int:0,pc:0,pa:0,ry:919,rtd:3,ra:159,rec:23,rcy:201,rctd:3,fl:0,fpts:159.5});
  _csPush('Michael Carter', {yr:2020,tm:"North Carolina",conf:"ACC",gp:11,py:0,ptd:0,int:0,pc:0,pa:0,ry:1245,rtd:9,ra:156,rec:25,rcy:267,rctd:2,fl:0,fpts:229.7});
  if (!COLLEGE_STATS['Mike Washington Jr.']) COLLEGE_STATS['Mike Washington Jr.'] = [];
  _csPush('Mike Washington Jr.', {yr:2021,tm:"Buffalo",conf:"Mid-American",gp:3,py:0,ptd:0,int:0,pc:0,pa:0,ry:132,rtd:1,ra:23,rec:0,rcy:0,rctd:0,fl:0,fpts:19.2});
  _csPush('Mike Washington Jr.', {yr:2022,tm:"Buffalo",conf:"Mid-American",gp:12,py:0,ptd:0,int:0,pc:0,pa:0,ry:587,rtd:7,ra:132,rec:15,rcy:77,rctd:1,fl:3,fpts:115.9});
  _csPush('Mike Washington Jr.', {yr:2023,tm:"Buffalo",conf:"Mid-American",gp:11,py:0,ptd:0,int:0,pc:0,pa:0,ry:362,rtd:2,ra:90,rec:13,rcy:35,rctd:0,fl:0,fpts:58.2});
  _csPush('Mike Washington Jr.', {yr:2024,tm:"New Mexico State",conf:"CUSA",gp:12,py:0,ptd:0,int:0,pc:0,pa:0,ry:697,rtd:8,ra:154,rec:11,rcy:38,rctd:0,fl:0,fpts:117.2,pff:65.5});
  if (!COLLEGE_STATS['Mike Woods']) COLLEGE_STATS['Mike Woods'] = [];
  _csPush('Mike Woods', {yr:2021,tm:"Oklahoma",conf:"Big 12",gp:10,py:0,ptd:0,int:0,pc:0,pa:0,ry:2,rtd:0,ra:1,rec:32,rcy:381,rctd:2,fl:0,fpts:66.3});
  if (!COLLEGE_STATS['Mitchell Trubisky']) COLLEGE_STATS['Mitchell Trubisky'] = [];
  _csPush('Mitchell Trubisky', {yr:2014,tm:"North Carolina",conf:"ACC",gp:8,py:394,ptd:4,int:4,pc:35,pa:69,ry:30,rtd:0,ra:11,rec:0,rcy:0,rctd:0,fl:0,fpts:26.8});
  _csPush('Mitchell Trubisky', {yr:2015,tm:"North Carolina",conf:"ACC",gp:9,py:555,ptd:6,int:0,pc:40,pa:47,ry:101,rtd:3,ra:16,rec:0,rcy:0,rctd:0,fl:0,fpts:74.3});
  _csPush('Mitchell Trubisky', {yr:2016,tm:"North Carolina",conf:"ACC",gp:12,py:3468,ptd:28,int:4,pc:281,pa:408,ry:270,rtd:5,ra:79,rec:1,rcy:8,rctd:0,fl:2,fpts:297.0});
  if (!COLLEGE_STATS['Nick Marsh']) COLLEGE_STATS['Nick Marsh'] = [];
  _csPush('Nick Marsh', {yr:2024,tm:"Michigan State",conf:"Big Ten",gp:11,py:0,ptd:0,int:0,pc:0,pa:0,ry:23,rtd:0,ra:4,rec:41,rcy:649,rctd:3,fl:0,fpts:105.7});
  if (!COLLEGE_STATS['Nico Iamaleava']) COLLEGE_STATS['Nico Iamaleava'] = [];
  _csPush('Nico Iamaleava', {yr:2024,tm:"Tennessee",conf:"SEC",gp:12,py:2512,ptd:19,int:5,pc:199,pa:303,ry:317,rtd:1,ra:89,rec:0,rcy:0,rctd:0,fl:4,fpts:196.2});
  if (!COLLEGE_STATS['Raleek Brown']) COLLEGE_STATS['Raleek Brown'] = [];
  _csPush('Raleek Brown', {yr:2023,tm:"USC",conf:"Big Ten",gp:2,py:0,ptd:0,int:0,pc:0,pa:0,ry:16,rtd:1,ra:3,rec:3,rcy:18,rctd:0,fl:0,fpts:10.9});
  _csPush('Raleek Brown', {yr:2024,tm:"Arizona State",conf:"Big 12",gp:2,py:0,ptd:0,int:0,pc:0,pa:0,ry:42,rtd:0,ra:9,rec:3,rcy:6,rctd:0,fl:0,fpts:6.3});
  if (!COLLEGE_STATS['Sam Leavitt']) COLLEGE_STATS['Sam Leavitt'] = [];
  _csPush('Sam Leavitt', {yr:2024,tm:"Arizona State",conf:"Big 12",gp:12,py:2663,ptd:24,int:5,pc:192,pa:304,ry:383,rtd:5,ra:97,rec:0,rcy:0,rctd:0,fl:0,fpts:260.8});
  // === NAMEFIX BATCH (Jr./III + school corrections) ===
if (!COLLEGE_STATS['Benny Snell']) COLLEGE_STATS['Benny Snell'] = [];
  if (!COLLEGE_STATS['Cam Skattebo']) COLLEGE_STATS['Cam Skattebo'] = [];
  _csPush('Cam Skattebo', {yr:2023,tm:"Arizona State",conf:"Big 12",gp:12,py:130,ptd:1,int:1,pc:6,pa:15,ry:788,rtd:9,ra:164,rec:24,rcy:286,rctd:1,fl:0,fpts:186.6});
  _csPush('Cam Skattebo', {yr:2024,tm:"Arizona State",conf:"Big 12",gp:12,py:0,ptd:0,int:0,pc:0,pa:1,ry:1572,rtd:19,ra:263,rec:37,rcy:506,rctd:3,fl:1,fpts:356.3});
  if (!COLLEGE_STATS['Duke Johnson']) COLLEGE_STATS['Duke Johnson'] = [];
  _csPush('Duke Johnson', {yr:2014,tm:"Miami",conf:"ACC",gp:12,py:0,ptd:0,int:0,pc:0,pa:0,ry:1520,rtd:10,ra:218,rec:33,rcy:370,rctd:3,fl:0,fpts:283.5});
  if (!COLLEGE_STATS['Larry Rountree']) COLLEGE_STATS['Larry Rountree'] = [];
  _csPush('Larry Rountree', {yr:2017,tm:"Missouri",conf:"SEC",gp:12,py:0,ptd:0,int:0,pc:0,pa:0,ry:629,rtd:6,ra:112,rec:2,rcy:20,rctd:0,fl:0,fpts:101.9});
  _csPush('Larry Rountree', {yr:2018,tm:"Missouri",conf:"SEC",gp:12,py:0,ptd:0,int:0,pc:0,pa:0,ry:1012,rtd:10,ra:198,rec:13,rcy:59,rctd:0,fl:0,fpts:173.6});
  _csPush('Larry Rountree', {yr:2019,tm:"Missouri",conf:"SEC",gp:12,py:0,ptd:0,int:0,pc:0,pa:0,ry:829,rtd:9,ra:186,rec:13,rcy:70,rctd:0,fl:2,fpts:146.4});
  _csPush('Larry Rountree', {yr:2020,tm:"Missouri",conf:"SEC",gp:11,py:0,ptd:0,int:0,pc:0,pa:0,ry:972,rtd:14,ra:209,rec:15,rcy:100,rctd:0,fl:1,fpts:196.7});
  if (!COLLEGE_STATS['Melvin Gordon III']) COLLEGE_STATS['Melvin Gordon III'] = [];
  _csPush('Melvin Gordon III', {yr:2014,tm:"Wisconsin",conf:"Big Ten",gp:13,py:0,ptd:0,int:0,pc:0,pa:0,ry:2336,rtd:26,ra:309,rec:17,rcy:151,rctd:3,fl:0,fpts:431.2});
  if (!COLLEGE_STATS['Skylar Thompson']) COLLEGE_STATS['Skylar Thompson'] = [];
  _csPush('Skylar Thompson', {yr:2018,tm:"Kansas State",conf:"Big 12",gp:11,py:1396,ptd:10,int:4,pc:123,pa:209,ry:373,rtd:5,ra:105,rec:0,rcy:0,rctd:0,fl:2,fpts:151.1});
  _csPush('Skylar Thompson', {yr:2019,tm:"Kansas State",conf:"Big 12",gp:13,py:2191,ptd:12,int:5,pc:167,pa:283,ry:486,rtd:11,ra:126,rec:7,rcy:28,rctd:0,fl:2,fpts:242.5});
  _csPush('Skylar Thompson', {yr:2020,tm:"Kansas State",conf:"Big 12",gp:4,py:626,ptd:4,int:0,pc:40,pa:64,ry:84,rtd:3,ra:31,rec:3,rcy:10,rctd:0,fl:0,fpts:69.9});
  _csPush('Skylar Thompson', {yr:2021,tm:"Texas Tech",conf:"Big 12",gp:10,py:1854,ptd:9,int:4,pc:141,pa:205,ry:13,rtd:6,ra:52,rec:1,rcy:21,rctd:0,fl:0,fpts:142.1});
  if (!COLLEGE_STATS['Tetairoa McMillan']) COLLEGE_STATS['Tetairoa McMillan'] = [];
  _csPush('Tetairoa McMillan', {yr:2022,tm:"Arizona",conf:"Pac-12",gp:12,py:8,ptd:0,int:0,pc:2,pa:2,ry:0,rtd:0,ra:0,rec:39,rcy:702,rctd:8,fl:0,fpts:138.0});
  _csPush('Tetairoa McMillan', {yr:2023,tm:"Arizona",conf:"Pac-12",gp:12,py:21,ptd:1,int:0,pc:1,pa:1,ry:3,rtd:0,ra:1,rec:80,rcy:1242,rctd:10,fl:1,fpts:227.3});
  _csPush('Tetairoa McMillan', {yr:2024,tm:"Arizona",conf:"Pac-12",gp:12,py:14,ptd:0,int:0,pc:1,pa:2,ry:0,rtd:0,ra:0,rec:84,rcy:1319,rctd:8,fl:0,fpts:222.5});
  // === MISSING SEASON BACKFILL (CFBD pull) ===
  if (!COLLEGE_STATS['Brendan Sorsby']) COLLEGE_STATS['Brendan Sorsby'] = [];
  _csPush('Brendan Sorsby', {yr:2023,tm:"Ohio State",conf:"Big Ten",gp:1,py:58,ptd:0,int:0,pc:8,pa:15,ry:-2,rtd:0,ra:6,rec:0,rcy:0,rctd:0,fl:0,fpts:2.1});
  if (!COLLEGE_STATS['Cam Cook']) COLLEGE_STATS['Cam Cook'] = [];
  _csPush('Cam Cook', {yr:2023,tm:"West Virginia",conf:"Big 12",gp:1,py:0,ptd:0,int:0,pc:0,pa:0,ry:8,rtd:0,ra:2,rec:0,rcy:0,rctd:0,fl:0,fpts:0.8});
  if (!COLLEGE_STATS['Danny Scudero']) COLLEGE_STATS['Danny Scudero'] = [];
  _csPush('Danny Scudero', {yr:2024,tm:"San Jose State",conf:"MWC",gp:1,py:0,ptd:0,int:0,pc:0,pa:0,ry:0,rtd:0,ra:0,rec:4,rcy:32,rctd:1,fl:0,fpts:11.2});
  if (!COLLEGE_STATS['Eric Singleton Jr.']) COLLEGE_STATS['Eric Singleton Jr.'] = [];
  _csPush('Eric Singleton Jr.', {yr:2024,tm:"Georgia Tech",conf:"ACC",gp:12,py:0,ptd:0,int:0,pc:0,pa:0,ry:131,rtd:1,ra:21,rec:56,rcy:754,rctd:3,fl:0,fpts:140.5,pff:71.3});
  if (!COLLEGE_STATS['Jayden Maiava']) COLLEGE_STATS['Jayden Maiava'] = [];
  _csPush('Jayden Maiava', {yr:2024,tm:"USC",conf:"Big Ten",gp:6,py:906,ptd:7,int:3,pc:79,pa:130,ry:49,rtd:4,ra:17,rec:0,rcy:0,rctd:0,fl:1,fpts:85.1});
  if (!COLLEGE_STATS['Kenny Johnson']) COLLEGE_STATS['Kenny Johnson'] = [];
  _csPush('Kenny Johnson', {yr:2024,tm:"Pittsburgh",conf:"ACC",gp:13,py:0,ptd:0,int:0,pc:0,pa:0,ry:-2,rtd:0,ra:3,rec:44,rcy:520,rctd:3,fl:0,fpts:91.8});
  if (!COLLEGE_STATS['Luke Hasz']) COLLEGE_STATS['Luke Hasz'] = [];
  _csPush('Luke Hasz', {yr:2024,tm:"Arkansas",conf:"SEC",gp:11,py:0,ptd:0,int:0,pc:0,pa:0,ry:0,rtd:0,ra:0,rec:26,rcy:324,rctd:4,fl:0,fpts:69.4});
  // === COLLEGE STATS BACKFILL (CFBD real data + manual supplements) ===
  // Helper: add season only if that year doesn't already exist for the player
  function _csAdd(name, obj) {
    if (!COLLEGE_STATS[name]) COLLEGE_STATS[name] = [];
    if (!COLLEGE_STATS[name].some(function(s){ return s.yr === obj.yr; })) {
      COLLEGE_STATS[name].push(obj);
    }
  }
  // Helper: overwrite entire player (for name collisions with wrong player)
  function _csSet(name, arr) {
    COLLEGE_STATS[name] = arr;
  }

  // --- Antonio Williams: OVERWRITE — external file has wrong player (2018 UNC RB) ---
  _csSet('Antonio Williams', []);
  _csAdd('Antonio Williams',{yr:2022,tm:"Clemson",conf:"ACC",gp:13,py:6,ptd:0,int:0,pc:1,pa:1,ry:14,rtd:0,ra:6,rec:52,rcy:557,rctd:4,fl:2,fpts:103.1});
  _csAdd('Antonio Williams',{yr:2023,tm:"Clemson",conf:"ACC",gp:4,py:0,ptd:0,int:0,pc:0,pa:0,ry:0,rtd:0,ra:0,rec:17,rcy:192,rctd:2,fl:0,fpts:39.7});
  _csAdd('Antonio Williams',{yr:2024,tm:"Clemson",conf:"ACC",gp:13,py:62,ptd:1,int:0,pc:2,pa:2,ry:101,rtd:1,ra:7,rec:70,rcy:836,rctd:10,fl:1,fpts:192.7});
  _csAdd('Antonio Williams',{yr:2025,tm:"Clemson",conf:"ACC",gp:9,py:75,ptd:1,int:0,pc:1,pa:1,ry:78,rtd:1,ra:13,rec:55,rcy:604,rctd:4,fl:0,fpts:125.7});

  // --- Roman Hemby: OVERWRITE — external file only has 2025 Indiana; Maryland 2022-24 added here ---
  _csSet('Roman Hemby', []);
  _csAdd('Roman Hemby',{yr:2022,tm:"Maryland",conf:"Big Ten",gp:12,py:0,ptd:0,int:0,pc:0,pa:0,ry:924,rtd:10,ra:164,rec:31,rcy:276,rctd:1,fl:0,fpts:201.5});
  _csAdd('Roman Hemby',{yr:2023,tm:"Maryland",conf:"Big Ten",gp:12,py:0,ptd:0,int:0,pc:0,pa:0,ry:663,rtd:4,ra:136,rec:37,rcy:288,rctd:3,fl:1,fpts:153.6});
  _csAdd('Roman Hemby',{yr:2024,tm:"Maryland",conf:"Big Ten",gp:12,py:0,ptd:0,int:0,pc:0,pa:0,ry:607,rtd:6,ra:134,rec:40,rcy:273,rctd:1,fl:0,fpts:150.0});
  _csAdd('Roman Hemby',{yr:2025,tm:"Indiana",conf:"Big Ten",gp:16,py:0,ptd:0,int:0,pc:0,pa:0,ry:1120,rtd:7,ra:230,rec:17,rcy:165,rctd:0,fl:0,fpts:187.5});  // transfer season, was dropped

  // Tanner Koziol: old overwrite removed Dec 21 2026 - it deleted his 2025 Houston season (74-727-6) from the full block above.

  // Malachi Fields: the old overwrite blanked his record (it had him at Virginia Tech). college_stats.js is right:
  // Virginia 2021-24, Notre Dame 2025, Giants pick 74 - removed Dec 21 2026 so he gets a grade.

  // --- Germie Bernard: OVERWRITE — external file has 2024 as Alabama but was actually Washington ---
  _csSet('Germie Bernard', []);
  _csAdd('Germie Bernard',{yr:2022,tm:"Michigan State",conf:"Big Ten",gp:5,py:0,ptd:0,int:0,pc:0,pa:0,ry:3,rtd:0,ra:1,rec:7,rcy:128,rctd:2,fl:0,fpts:28.6});
  _csAdd('Germie Bernard',{yr:2023,tm:"Washington",conf:"Big Ten",gp:11,py:14,ptd:0,int:0,pc:1,pa:1,ry:39,rtd:2,ra:12,rec:31,rcy:371,rctd:2,fl:1,fpts:78.5});
  _csAdd('Germie Bernard',{yr:2024,tm:"Alabama",conf:"SEC",gp:12,py:0,ptd:0,int:0,pc:0,pa:0,ry:4,rtd:0,ra:2,rec:50,rcy:794,rctd:2,fl:0,fpts:116.8});
  _csAdd('Germie Bernard',{yr:2025,tm:"Alabama",conf:"SEC",gp:12,py:15,ptd:0,int:0,pc:2,pa:2,ry:101,rtd:2,ra:17,rec:57,rcy:762,rctd:7,fl:0,fpts:168.8});

  // --- Carson Beck: transfer seasons (external file only has 2025 Miami) ---
  _csAdd('Carson Beck',{yr:2022,tm:"Georgia",conf:"SEC",gp:5,py:279,ptd:4,int:0,pc:24,pa:32,ry:43,rtd:0,ra:7,rec:0,rcy:0,rctd:0,fl:1,fpts:29.5});
  _csAdd('Carson Beck',{yr:2023,tm:"Georgia",conf:"SEC",gp:13,py:3738,ptd:22,int:6,pc:289,pa:399,ry:126,rtd:4,ra:59,rec:0,rcy:0,rctd:0,fl:2,fpts:258.1});
  _csAdd('Carson Beck',{yr:2024,tm:"Georgia",conf:"SEC",gp:13,py:3485,ptd:28,int:12,pc:290,pa:448,ry:71,rtd:1,ra:55,rec:0,rcy:0,rctd:0,fl:3,fpts:234.5});

  // --- De'Zhaun Stribling: not in external file ---
  _csAdd("De'Zhaun Stribling",{yr:2021,tm:"Washington State",conf:"Pac-12",gp:12,py:0,ptd:0,int:0,pc:0,pa:0,ry:0,rtd:0,ra:0,rec:42,rcy:458,rctd:4,fl:0,fpts:90.8});
  _csAdd("De'Zhaun Stribling",{yr:2022,tm:"Washington State",conf:"Pac-12",gp:12,py:0,ptd:0,int:0,pc:0,pa:0,ry:0,rtd:0,ra:0,rec:51,rcy:602,rctd:5,fl:0,fpts:115.7});
  _csAdd("De'Zhaun Stribling",{yr:2023,tm:"Oklahoma State",conf:"Big 12",gp:4,py:0,ptd:0,int:0,pc:0,pa:0,ry:0,rtd:0,ra:0,rec:15,rcy:201,rctd:1,fl:0,fpts:33.6});
  _csAdd("De'Zhaun Stribling",{yr:2025,tm:"Ole Miss",conf:"SEC",gp:12,py:0,ptd:0,int:0,pc:0,pa:0,ry:0,rtd:0,ra:0,rec:38,rcy:533,rctd:5,fl:0,fpts:102.3});

  // --- CJ Daniels: not in external file ---
  _csAdd('CJ Daniels',{yr:2020,tm:"Liberty",conf:"CUSA",gp:6,py:0,ptd:0,int:0,pc:0,pa:0,ry:0,rtd:0,ra:0,rec:11,rcy:220,rctd:3,fl:0,fpts:45.5});
  _csAdd('CJ Daniels',{yr:2021,tm:"Liberty",conf:"CUSA",gp:12,py:13,ptd:0,int:0,pc:1,pa:1,ry:0,rtd:1,ra:0,rec:36,rcy:590,rctd:7,fl:0,fpts:125.0});
  _csAdd('CJ Daniels',{yr:2023,tm:"Liberty",conf:"CUSA",gp:13,py:0,ptd:0,int:0,pc:0,pa:0,ry:0,rtd:0,ra:0,rec:47,rcy:988,rctd:10,fl:0,fpts:182.3});
  _csAdd('CJ Daniels',{yr:2024,tm:"LSU",conf:"SEC",gp:11,py:0,ptd:0,int:0,pc:0,pa:0,ry:0,rtd:0,ra:0,rec:42,rcy:480,rctd:0,fl:0,fpts:69.0});
  _csAdd('CJ Daniels',{yr:2025,tm:"Miami",conf:"ACC",gp:8,py:0,ptd:0,int:0,pc:0,pa:0,ry:0,rtd:0,ra:0,rec:35,rcy:391,rctd:7,fl:0,fpts:98.6});

  // --- Seth McGowan: external file only has 2025 Kentucky ---
  _csAdd('Seth McGowan',{yr:2020,tm:"Oklahoma",conf:"Big 12",gp:6,py:0,ptd:0,int:0,pc:0,pa:0,ry:297,rtd:3,ra:57,rec:10,rcy:131,rctd:1,fl:1,fpts:69.8});
  _csAdd('Seth McGowan',{yr:2024,tm:"New Mexico State",conf:"CUSA",gp:12,py:0,ptd:0,int:0,pc:0,pa:0,ry:813,rtd:3,ra:153,rec:23,rcy:277,rctd:3,fl:0,fpts:156.5});

  // --- Reggie Virgil: not in external file ---
  _csAdd('Reggie Virgil',{yr:2022,tm:"Miami (OH)",conf:"MAC",gp:1,py:0,ptd:0,int:0,pc:0,pa:0,ry:0,rtd:0,ra:0,rec:1,rcy:28,rctd:0,fl:0,fpts:3.3});
  _csAdd('Reggie Virgil',{yr:2023,tm:"Miami (OH)",conf:"MAC",gp:1,py:0,ptd:0,int:0,pc:0,pa:0,ry:0,rtd:0,ra:0,rec:1,rcy:34,rctd:1,fl:0,fpts:9.9});
  _csAdd('Reggie Virgil',{yr:2024,tm:"Miami (OH)",conf:"MAC",gp:13,py:0,ptd:0,int:0,pc:0,pa:0,ry:0,rtd:0,ra:0,rec:41,rcy:816,rctd:9,fl:0,fpts:156.1});
  _csAdd('Reggie Virgil',{yr:2025,tm:"Texas Tech",conf:"Big 12",gp:13,py:0,ptd:0,int:0,pc:0,pa:0,ry:35,rtd:2,ra:2,rec:55,rcy:676,rctd:6,fl:0,fpts:146.6});

  // --- Jack Endries: external file only has 2025 ---
  _csAdd('Jack Endries',{yr:2023,tm:"Texas",conf:"Big 12",gp:10,py:0,ptd:0,int:0,pc:0,pa:0,ry:0,rtd:0,ra:0,rec:8,rcy:82,rctd:1,fl:0,fpts:20.1});
  _csAdd('Jack Endries',{yr:2024,tm:"Texas",conf:"SEC",gp:13,py:0,ptd:0,int:0,pc:0,pa:0,ry:0,rtd:0,ra:0,rec:22,rcy:253,rctd:2,fl:0,fpts:48.3});

  // --- Max Klare: external file only has 2025 OSU ---
  _csAdd('Max Klare',{yr:2023,tm:"Purdue",conf:"Big Ten",gp:5,py:0,ptd:0,int:0,pc:0,pa:0,ry:0,rtd:0,ra:0,rec:22,rcy:196,rctd:0,fl:0,fpts:30.6});
  _csAdd('Max Klare',{yr:2024,tm:"Purdue",conf:"Big Ten",gp:12,py:0,ptd:0,int:0,pc:0,pa:0,ry:0,rtd:0,ra:0,rec:51,rcy:685,rctd:4,fl:1,fpts:116.0});

  // --- Jaydn Ott: not in external file ---
  _csAdd('Jaydn Ott',{yr:2025,tm:"Oklahoma",conf:"SEC",gp:5,py:0,ptd:0,int:0,pc:0,pa:0,ry:68,rtd:0,ra:21,rec:2,rcy:10,rctd:0,fl:0,fpts:8.8});

  // --- John Michael Gyllenborg: not in external file ---
  _csAdd('John Michael Gyllenborg',{yr:2023,tm:"Wyoming",conf:"MW",gp:9,py:0,ptd:0,int:0,pc:0,pa:0,ry:0,rtd:0,ra:0,rec:19,rcy:316,rctd:3,fl:0,fpts:59.1});

  // --- Deion Burks: external file has OU 2024-2025, add Purdue transfer years ---
  _csAdd('Deion Burks',{yr:2022,tm:"Purdue",conf:"Big Ten",gp:7,py:0,ptd:0,int:0,pc:0,pa:0,ry:0,rtd:0,ra:0,rec:15,rcy:149,rctd:0,fl:0,fpts:22.4});
  _csAdd('Deion Burks',{yr:2023,tm:"Purdue",conf:"Big Ten",gp:12,py:0,ptd:0,int:0,pc:0,pa:0,ry:12,rtd:0,ra:4,rec:47,rcy:629,rctd:7,fl:0,fpts:129.6});

  // --- Eric Rivers: external file has 2025 GT only ---
  // (CFBD didn't find FIU 2023-2024 — may need "Florida International" as team name)

  // --- Eli Stowers: external file has Vandy 2024-2025, add NMSU transfer year ---
  _csAdd('Eli Stowers',{yr:2023,tm:"New Mexico State",conf:"CUSA",gp:13,py:99,ptd:1,int:0,pc:4,pa:8,ry:105,rtd:2,ra:29,rec:32,rcy:346,rctd:2,fl:0,fpts:85.1});

  // --- Michael Trigg: external file has Baylor 2024-2025, add USC/Ole Miss transfer years ---
  _csAdd('Michael Trigg',{yr:2021,tm:"USC",conf:"Pac-12",gp:4,py:0,ptd:0,int:0,pc:0,pa:0,ry:0,rtd:0,ra:0,rec:7,rcy:109,rctd:1,fl:0,fpts:20.4});
  _csAdd('Michael Trigg',{yr:2023,tm:"Ole Miss",conf:"SEC",gp:2,py:0,ptd:0,int:0,pc:0,pa:0,ry:0,rtd:0,ra:0,rec:4,rcy:65,rctd:1,fl:0,fpts:14.5});

  // --- Skyler Bell: external file has UConn 2024-2025, add Wisconsin transfer years ---
  _csAdd('Skyler Bell',{yr:2022,tm:"Wisconsin",conf:"Big Ten",gp:12,py:0,ptd:0,int:0,pc:0,pa:0,ry:116,rtd:0,ra:12,rec:29,rcy:439,rctd:5,fl:0,fpts:100.0});
  _csAdd('Skyler Bell',{yr:2023,tm:"Wisconsin",conf:"Big Ten",gp:10,py:0,ptd:0,int:0,pc:0,pa:0,ry:0,rtd:0,ra:0,rec:38,rcy:297,rctd:1,fl:0,fpts:54.7});

  // --- Jonah Coleman: external file has Washington 2024-2025, add Arizona transfer year ---
  _csAdd('Jonah Coleman',{yr:2023,tm:"Arizona",conf:"Big 12",gp:12,py:0,ptd:0,int:0,pc:0,pa:0,ry:851,rtd:5,ra:123,rec:23,rcy:282,rctd:1,fl:0,fpts:160.8});

  // --- Zachariah Branch: external file has 2025 UGA only, add USC years ---
  _csAdd('Zachariah Branch',{yr:2023,tm:"USC",conf:"Pac-12",gp:10,py:0,ptd:0,int:0,pc:0,pa:0,ry:70,rtd:1,ra:8,rec:29,rcy:311,rctd:2,fl:1,fpts:68.6});
  _csAdd('Zachariah Branch',{yr:2024,tm:"USC",conf:"Big Ten",gp:12,py:0,ptd:0,int:0,pc:0,pa:0,ry:17,rtd:0,ra:2,rec:47,rcy:503,rctd:1,fl:1,fpts:79.5});

  // --- Fernando Mendoza: external file has 2025 Indiana only, add Cal years ---
  _csAdd('Fernando Mendoza',{yr:2023,tm:"California",conf:"ACC",gp:8,py:1447,ptd:13,int:7,pc:131,pa:210,ry:80,rtd:2,ra:37,rec:0,rcy:0,rctd:0,fl:4,fpts:107.9});
  _csAdd('Fernando Mendoza',{yr:2024,tm:"California",conf:"ACC",gp:11,py:3004,ptd:16,int:6,pc:265,pa:386,ry:105,rtd:2,ra:87,rec:0,rcy:15,rctd:1,fl:0,fpts:202.2});

  // --- Chris Brazzell II: external file has TN 2024-2025, CFBD didn't find Florida years ---
  // (would need separate CFBD pull with name variation for Florida 2022-2023)

  // --- Jordyn Tyson: external file has ASU 2024-2025, add Colorado 2022 ---
  _csAdd('Jordyn Tyson',{yr:2022,tm:"Colorado",conf:"Pac-12",gp:9,py:0,ptd:0,int:0,pc:0,pa:0,ry:0,rtd:0,ra:0,rec:22,rcy:470,rctd:4,fl:0,fpts:82.0});

  // === TIGHT ENDS WITH MISSING OR WRONG COLLEGE STATS (Dec 21 2026) ===
  // Season totals and games with a stat line from ESPN's college player pages. Trautman, Kraft, Ogletree and Hawes played
  // some or all of it below the top division, which the main file only covers for games against top-division teams. Tyler
  // Davis and Andrew Ogletree were carrying other players' records (a Clemson lineman, an Alabama State player).
  // Ray Davis (RB) had one game of his five seasons. Still without full stats: Adam Shaheen, Eric Saubert, Zach Davidson.
  _csSet("Chris Herndon", [{yr:2015,tm:"Miami",conf:"ACC",gp:10,ra:0,ry:0,rtd:0,rec:18,rcy:237,rctd:1,fl:0,fpts:38.7},
    {yr:2016,tm:"Miami",conf:"ACC",gp:13,ra:0,ry:0,rtd:0,rec:28,rcy:334,rctd:2,fl:0,fpts:59.4},
    {yr:2017,tm:"Miami",conf:"ACC",gp:11,ra:0,ry:0,rtd:0,rec:40,rcy:477,rctd:4,fl:0,fpts:91.7}]);
  _csSet("Adam Trautman", [{yr:2018,tm:"Dayton",conf:"Pioneer",gp:10,ra:0,ry:0,rtd:0,rec:40,rcy:595,rctd:9,fl:0,fpts:133.5},
    {yr:2019,tm:"Dayton",conf:"Pioneer",gp:11,ra:0,ry:0,rtd:0,rec:70,rcy:916,rctd:14,fl:0,fpts:210.6}]);
  _csSet("Zack Kuntz", [{yr:2018,tm:"Penn State",conf:"Big Ten",gp:1,ra:0,ry:0,rtd:0,rec:1,rcy:8,rctd:0,fl:0,fpts:1.3},
    {yr:2019,tm:"Penn State",conf:"Big Ten",gp:2,ra:0,ry:0,rtd:0,rec:2,rcy:18,rctd:0,fl:0,fpts:2.8},
    {yr:2021,tm:"Old Dominion",conf:"Conference USA",gp:13,ra:0,ry:0,rtd:0,rec:73,rcy:692,rctd:5,fl:0,fpts:135.7},
    {yr:2022,tm:"Old Dominion",conf:"Sun Belt",gp:4,ra:0,ry:0,rtd:0,rec:12,rcy:144,rctd:2,fl:0,fpts:32.4}]);
  _csSet("Thomas Fidone II", [{yr:2023,tm:"Nebraska",conf:"Big Ten",gp:11,ra:0,ry:0,rtd:0,rec:25,rcy:260,rctd:4,fl:0,fpts:62.5},
    {yr:2024,tm:"Nebraska",conf:"Big Ten",gp:12,ra:0,ry:0,rtd:0,rec:36,rcy:373,rctd:0,fl:0,fpts:55.3}]);
  _csSet("Seydou Traore", [{yr:2021,tm:"Arkansas State",conf:"Sun Belt",gp:5,ra:0,ry:0,rtd:0,rec:11,rcy:79,rctd:0,fl:0,fpts:13.4},
    {yr:2022,tm:"Arkansas State",conf:"Sun Belt",gp:12,ra:0,ry:0,rtd:0,rec:50,rcy:655,rctd:4,fl:0,fpts:114.5},
    {yr:2024,tm:"Mississippi State",conf:"SEC",gp:11,ra:0,ry:0,rtd:0,rec:34,rcy:361,rctd:1,fl:0,fpts:59.1},
    {yr:2025,tm:"Mississippi State",conf:"SEC",gp:11,ra:0,ry:0,rtd:0,rec:35,rcy:369,rctd:5,fl:0,fpts:84.4}]);
  _csSet("Andrew Ogletree", [{yr:2020,tm:"Youngstown State",conf:"MVFC",gp:5,ra:0,ry:0,rtd:0,rec:12,rcy:109,rctd:0,fl:0,fpts:16.9},
    {yr:2021,tm:"Youngstown State",conf:"MVFC",gp:10,ra:0,ry:0,rtd:0,rec:28,rcy:282,rctd:0,fl:0,fpts:42.2}]);
  _csSet("Tyler Davis", [{yr:2016,tm:"UConn",conf:"American Athletic",gp:5,ra:0,ry:0,rtd:0,rec:11,rcy:107,rctd:1,fl:0,fpts:22.2},
    {yr:2017,tm:"UConn",conf:"American Athletic",gp:7,ra:0,ry:0,rtd:0,rec:14,rcy:156,rctd:0,fl:0,fpts:22.6},
    {yr:2018,tm:"UConn",conf:"American Athletic",gp:8,ra:0,ry:0,rtd:0,rec:22,rcy:237,rctd:6,fl:0,fpts:70.7},
    {yr:2019,tm:"Georgia Tech",conf:"ACC",gp:10,ra:0,ry:0,rtd:0,rec:17,rcy:148,rctd:1,fl:0,fpts:29.3}]);
  _csSet("Tucker Kraft", [{yr:2020,tm:"South Dakota State",conf:"MVFC",gp:2,ra:1,ry:4,rtd:0,rec:7,rcy:90,rctd:0,fl:0,fpts:12.9},
    {yr:2021,tm:"South Dakota State",conf:"MVFC",gp:15,ra:3,ry:9,rtd:0,rec:65,rcy:773,rctd:6,fl:0,fpts:146.7},
    {yr:2022,tm:"South Dakota State",conf:"MVFC",gp:7,ra:3,ry:8,rtd:0,rec:27,rcy:348,rctd:3,fl:0,fpts:67.1}]);
  _csSet("Jackson Hawes", [{yr:2021,tm:"Yale",conf:"Ivy",gp:7,ra:0,ry:0,rtd:0,rec:13,rcy:135,rctd:1,fl:0,fpts:26.0},
    {yr:2022,tm:"Yale",conf:"Ivy",gp:8,ra:0,ry:0,rtd:0,rec:13,rcy:139,rctd:4,fl:0,fpts:44.4},
    {yr:2023,tm:"Yale",conf:"Ivy",gp:7,ra:0,ry:0,rtd:0,rec:9,rcy:97,rctd:1,fl:0,fpts:20.2},
    {yr:2024,tm:"Georgia Tech",conf:"ACC",gp:10,ra:0,ry:0,rtd:0,rec:16,rcy:195,rctd:0,fl:0,fpts:27.5}]);
  _csSet("Ray Davis", [{yr:2019,tm:"Temple",conf:"American Athletic",gp:11,ra:193,ry:936,rtd:8,rec:15,rcy:181,rctd:2,fl:0,fpts:179.2},
    {yr:2020,tm:"Temple",conf:"American Athletic",gp:4,ra:78,ry:308,rtd:1,rec:12,rcy:62,rctd:0,fl:0,fpts:49.0},
    {yr:2021,tm:"Vanderbilt",conf:"SEC",gp:3,ra:44,ry:211,rtd:1,rec:5,rcy:27,rctd:0,fl:0,fpts:32.3},
    {yr:2022,tm:"Vanderbilt",conf:"SEC",gp:12,ra:232,ry:1042,rtd:5,rec:29,rcy:169,rctd:3,fl:0,fpts:183.6},
    {yr:2023,tm:"Kentucky",conf:"SEC",gp:13,ra:199,ry:1129,rtd:14,rec:33,rcy:323,rctd:7,fl:0,fpts:287.7}]);
  delete COLLEGE_STATS['Kyle Williams (WSU)'];  // second copy of Kyle Williams (2025, pick 69), graded 81 with no draft slot

  // === MISSING COLLEGE SEASONS (Dec 21 2026) ===
  // 270 players from the 2017-26 classes were missing whole seasons (mostly the school they transferred from), carried a
  // one or two game total for a full year, or had another player's rows under their name. Season totals are ESPN's; the
  // small schools come from the school's own or Wikipedia's season tables. Games and lost fumbles are from box scores.
  // One list per season: [year, team, conference, games, carries, rush yards, rush TD, catches, receiving yards,
  // receiving TD, fumbles lost], plus [pass yards, pass TD, INT, completions, attempts] for anyone who threw.
  // The last argument lists the years already on file that really are his; without it every other row stays.
  function _csFill(name, rows, keep) {
    var old = COLLEGE_STATS[name] || [];
    var years = rows.map(function(r) { return r[0]; });
    var out = old.filter(function(s) { return years.indexOf(s.yr) < 0 && (!keep || keep.indexOf(s.yr) >= 0); });
    rows.forEach(function(r) {
      var s = { yr: r[0], tm: r[1], conf: r[2], gp: r[3], ra: r[4] || 0, ry: r[5] || 0, rtd: r[6] || 0, rec: r[7] || 0, rcy: r[8] || 0, rctd: r[9] || 0, fl: r[10] || 0 };
      if (r.length > 11) { s.py = r[11]; s.ptd = r[12]; s.int = r[13]; s.pc = r[14]; s.pa = r[15]; }
      s.fpts = Math.round(((s.py || 0) / 25 + (s.ptd || 0) * 4 - (s.int || 0) * 2 + s.ry / 10 + s.rtd * 6 + s.rec * 0.5 + s.rcy / 10 + s.rctd * 6 - s.fl * 2) * 10) / 10;
      old.forEach(function(o) {  // a film grade stays with its season
        if (o.yr !== s.yr || o.tm !== s.tm) return;
        if (o.pff != null) s.pff = o.pff;
        if (o.pffRush != null) s.pffRush = o.pffRush;
      });
      out.push(s);
    });
    COLLEGE_STATS[name] = out.sort(function(a, b) { return a.yr - b.yr; });
  }
  // Quarterbacks
  _csFill("Chad Kelly", [[2015,"Ole Miss","SEC",13,107,500,10,0,0,0,0,4042,31,13,298,458],[2016,"Ole Miss","SEC",9,81,332,5,0,0,0,3,2758,19,8,205,328]]);
  _csFill("Kyle Lauletta", [[2013,"Richmond","CAA",3,3,8,0,0,0,0,0,108,2,0,16,21],[2015,"Richmond","CAA",14,78,116,7,0,0,0,0,3598,19,15,241,391],[2016,"Richmond","CAA",11,49,-28,1,0,0,0,0,3022,24,8,220,349],[2017,"Richmond","CAA",11,68,90,4,0,0,0,0,3737,28,12,281,433]]);
  _csFill("Tanner Lee", [[2014,"Tulane","American Athletic",10,36,-125,0,0,0,0,0,1962,12,14,185,336],[2015,"Tulane","American Athletic",9,23,-162,0,0,0,0,0,1639,11,7,143,276]]);
  _csFill("Danny Etling", [[2013,"Purdue","Big Ten",8,55,-99,1,0,0,0,0,1690,10,7,149,267],[2014,"Purdue","Big Ten",5,33,-5,3,0,0,0,0,800,6,5,89,162]]);
  _csFill("Ryan Finley", [[2018,"NC State","ACC",13,42,21,1,0,0,0,0,3928,25,11,326,484]]);
  _csFill("Easton Stick", [[2015,"North Dakota State","MVFC",11,85,498,5,0,0,0,0,1144,13,4,90,147],[2016,"North Dakota State","MVFC",14,113,685,7,0,0,0,0,2331,19,9,169,288],[2017,"North Dakota State","MVFC",15,112,663,12,0,0,0,0,2466,28,8,164,264],[2018,"North Dakota State","MVFC",15,117,677,17,0,0,0,0,2752,28,7,175,281]]);
  _csFill("Gardner Minshew", [[2016,"East Carolina","American Athletic",7,20,-36,0,0,0,0,2,1347,8,4,119,202],[2017,"East Carolina","American Athletic",10,18,-40,0,0,0,0,0,2140,16,7,174,304]]);
  _csFill("Jacob Eason", [[2016,"Georgia","SEC",13,33,-45,1,0,0,0,3,2430,16,8,204,370],[2017,"Georgia","SEC",3,3,-12,0,0,0,0,1,28,0,0,4,7]]);
  _csFill("James Morgan", [[2016,"Bowling Green","Mid-American",11,45,-72,0,0,0,0,1,2082,16,15,183,326],[2017,"Bowling Green","Mid-American",7,26,-37,0,0,0,0,1,1260,9,7,96,212]]);
  _csFill("Jake Luton", [[2015,"Idaho","Sun Belt",6,27,73,5,0,0,0,0,383,1,4,49,78]]);
  _csFill("Cole McDonald", [[2017,"Hawai'i","Mountain West",6,16,138,1,0,0,0,0,22,1,0,5,9],[2018,"Hawai'i","Mountain West",13,134,359,4,0,0,0,2,3875,36,10,285,484],[2019,"Hawai'i","Mountain West",14,101,383,7,0,0,0,4,4135,33,14,326,511]]);
  _csFill("Ben DiNucci", [[2016,"Pittsburgh","ACC",1,2,18,0,0,0,0,0,16,1,2,3,9],[2017,"Pittsburgh","ACC",10,55,126,1,0,0,0,3,1091,5,5,88,158],[2018,"James Madison","CAA",13,107,433,9,0,0,0,0,2275,16,12,211,309],[2019,"James Madison","CAA",16,122,569,7,0,0,0,0,3441,29,6,268,378]]);
  _csFill("Nate Stanley", [[2016,"Iowa","Big Ten",5,0,0,0,0,0,0,0,62,0,0,5,9],[2017,"Iowa","Big Ten",13,49,-115,0,0,0,0,5,2437,26,6,196,351],[2018,"Iowa","Big Ten",13,36,4,1,0,-13,0,1,2852,26,10,235,396],[2019,"Iowa","Big Ten",13,76,7,1,0,0,0,1,2951,16,7,237,399]]);
  _csFill("Trey Lance", [[2018,"North Dakota State","MVFC",2,8,82,2,0,0,0,0,12,0,0,1,1]]);
  _csFill("Justin Fields", [[2018,"Georgia","SEC",12,42,266,4,1,-10,0,0,328,4,0,27,39]]);
  _csFill("Bailey Zappe", [[2018,"Houston Christian","Southland",11,118,179,1,1,21,0,0,2822,23,13,252,436],[2019,"Houston Christian","Southland",12,53,0,0,0,0,0,1,3811,35,15,357,560],[2020,"Houston Christian","Southland",4,19,14,0,1,10,0,0,1833,15,1,141,215]]);
  _csFill("Chris Oladokun", [[2021,"South Dakota State","MVFC",15,73,166,2,2,32,2,3,3164,25,7,238,384]]);
  _csFill("Skylar Thompson", [[2017,"Kansas State","Big 12",8,69,267,3,0,0,0,1,689,5,3,51,83],[2021,"Kansas State","Big 12",10,47,4,4,0,0,0,0,2113,12,4,162,233]]);
  _csFill("Michael Penix Jr.", [[2018,"Indiana","Big Ten",3,7,45,0,0,0,0,0,219,1,0,21,34],[2019,"Indiana","Big Ten",6,22,119,2,0,-26,0,1,1394,10,4,110,160],[2020,"Indiana","Big Ten",6,18,25,2,0,-13,0,0,1645,14,4,124,220],[2021,"Indiana","Big Ten",5,17,-24,2,0,0,0,0,939,4,7,87,162]]);
  _csFill("Jordan Travis", [[2018,"Louisville","ACC",3,8,40,0,0,0,0,0,71,1,1,4,14]]);
  _csFill("Joe Milton", [[2018,"Michigan","Big Ten",4,7,31,1,0,0,0,0,58,0,1,3,4],[2019,"Michigan","Big Ten",3,5,16,1,0,0,0,0,59,1,1,3,7],[2020,"Michigan","Big Ten",6,38,109,1,0,0,0,1,1077,4,4,80,141]]);
  _csFill("Devin Leary", [[2019,"NC State","ACC",8,40,46,0,0,0,0,1,1219,8,5,101,210],[2020,"NC State","ACC",4,19,7,0,0,0,0,1,890,8,2,66,110],[2021,"NC State","ACC",12,54,-73,2,0,0,0,1,3433,35,5,283,431],[2022,"NC State","ACC",6,23,1,3,0,0,0,0,1265,11,4,118,193]]);
  _csFill("Cam Ward", [[2020,"Incarnate Word","Southland",6,38,2,2,0,0,0,0,2260,24,4,183,303],[2021,"Incarnate Word","Southland",13,77,61,1,0,0,0,4,4648,47,10,384,590]]);
  _csFill("Jaxson Dart", [[2021,"USC","Pac-12",6,22,43,2,0,0,0,1,1353,9,5,117,189]]);
  _csFill("Tyler Shough", [[2019,"Oregon","Pac-12",4,2,11,0,0,0,0,0,144,3,0,12,15]]);
  _csFill("Dillon Gabriel", [[2019,"UCF","American Athletic",13,71,78,4,0,0,0,2,3653,29,7,236,398],[2020,"UCF","American Athletic",10,72,169,2,0,0,0,2,3570,32,4,248,413],[2021,"UCF","American Athletic",3,24,125,2,1,20,1,0,814,9,3,70,102],[2022,"Oklahoma","Big 12",12,89,315,6,1,13,0,2,3168,25,6,230,367],[2023,"Oklahoma","Big 12",12,93,373,12,0,0,0,2,3660,30,6,266,384]]);
  _csFill("Shedeur Sanders", [[2021,"Jackson State","SWAC",13,103,-17,3,0,0,0,0,3231,30,8,272,413],[2022,"Jackson State","SWAC",13,85,173,6,0,0,0,0,3732,40,6,341,483]]);
  _csFill("Kyle McCord", [[2021,"Ohio State","Big Ten",5,9,-16,0,0,0,0,0,416,2,2,25,38],[2022,"Ohio State","Big Ten",7,3,4,0,0,0,0,0,190,1,0,16,20],[2023,"Ohio State","Big Ten",12,32,-65,0,0,0,0,3,3170,24,6,229,348]]);
  _csFill("Will Howard", [[2020,"Kansas State","Big 12",9,78,364,3,0,0,0,2,1178,8,10,90,168],[2021,"Kansas State","Big 12",5,32,184,4,0,0,0,2,332,1,1,30,55],[2022,"Kansas State","Big 12",7,35,22,3,0,0,0,1,1633,15,4,119,199],[2023,"Kansas State","Big 12",12,81,351,9,1,8,1,1,2643,24,10,219,357]]);
  _csFill("Riley Leonard", [[2021,"Duke","ACC",6,47,173,2,0,0,0,1,381,1,1,37,62],[2022,"Duke","ACC",13,124,699,13,0,0,0,0,2967,20,6,250,391],[2023,"Duke","ACC",7,58,352,4,0,0,0,0,1102,3,3,95,165]]);
  _csFill("Graham Mertz", [[2019,"Wisconsin","Big Ten",2,2,6,0,0,0,0,0,73,0,0,9,10],[2020,"Wisconsin","Big Ten",7,36,38,2,0,0,0,2,1238,9,5,118,193],[2021,"Wisconsin","Big Ten",13,37,-25,4,0,0,0,4,1958,10,11,169,284],[2022,"Wisconsin","Big Ten",12,50,-40,2,0,0,0,1,2136,19,10,164,286]]);
  _csFill("Cam Miller", [[2020,"North Dakota State","MVFC",8,55,176,4,0,0,0,0,363,2,3,30,59],[2021,"North Dakota State","MVFC",13,69,280,4,0,0,0,1,1444,14,3,103,151],[2023,"North Dakota State","MVFC",15,135,629,13,0,0,0,1,2687,19,4,208,291],[2024,"North Dakota State","MVFC",16,145,631,12,0,0,0,1,3251,33,4,258,351]]);
  _csFill("Kurtis Rourke", [[2019,"Ohio","Mid-American",1,3,20,0,0,0,0,0,0,0,0,0,0],[2020,"Ohio","Mid-American",3,14,17,0,0,0,0,1,386,3,0,30,44],[2021,"Ohio","Mid-American",10,74,327,3,1,38,0,2,1817,11,7,171,261],[2022,"Ohio","Mid-American",11,74,249,4,1,17,0,3,3256,25,4,244,353],[2023,"Ohio","Mid-American",11,67,219,4,1,7,0,2,2207,11,5,195,307]]);
  _csFill("Carson Beck", [[2021,"Georgia","SEC",3,5,15,0,0,0,0,0,176,2,2,10,23]]);
  _csFill("Cole Payton", [[2021,"North Dakota State","MVFC",3,8,78,2,0,0,0,0,6,0,0,1,3]]);
  _csFill("Devlin Hodges", [[2018,"Samford","Southern",11,90,313,8,0,0,0,0,4256,32,16,387,549]]);
  _csFill("Chris Streveler", [[2016,"South Dakota","MVFC",10,161,823,9,0,0,0,0,1947,22,9,164,273],[2017,"South Dakota","MVFC",13,168,720,11,0,0,0,0,4134,32,8,316,481]]);
  _csFill("Dresser Winn", [[2018,"UT Martin","OVC",7,55,56,3,0,0,0,0,1601,12,9,154,234],[2020,"UT Martin","OVC",3,8,16,1,0,0,0,0,30,0,0,6,11],[2021,"UT Martin","OVC",3,11,-28,1,0,0,0,0,438,2,2,45,91]]);
  _csFill("Kedon Slovis", [[2019,"USC","Pac-12",12,45,-57,0,0,0,0,1,3502,30,9,282,392],[2020,"USC","Pac-12",6,23,-57,0,0,0,0,1,1921,17,7,177,264],[2021,"USC","Pac-12",9,26,-36,0,0,0,0,2,2153,11,8,193,297],[2022,"Pittsburgh","ACC",11,25,-68,0,0,0,0,2,2397,10,9,184,315]]);
  _csFill("Max Brosmer", [[2019,"New Hampshire","CAA",10,50,30,3,0,0,0,0,1726,10,11,159,277],[2020,"New Hampshire","CAA",1,4,-8,0,0,0,0,0,128,2,0,20,35],[2022,"New Hampshire","CAA",13,75,117,2,0,0,0,0,3154,27,8,263,420],[2023,"New Hampshire","CAA",11,56,127,5,0,0,0,0,3459,29,6,291,455]]);
  _csFill("Austin Smith", [[2022,"Eastern Michigan","Mid-American",8,61,255,2,0,0,0,0,774,6,4,68,119],[2025,"Austin Peay","UAC",3,9,59,1,0,0,0,0,158,2,0,12,18]], [2021,2023,2024]);
  _csFill("Bronson Barron", [[2020,"Weber State","Big Sky",5,22,61,1,0,0,0,0,1085,7,2,74,132],[2021,"Weber State","Big Sky",8,49,-68,0,0,0,0,2,1515,8,5,129,212],[2025,"Southern Utah","UAC",11,61,-25,1,0,0,0,1,2404,12,4,195,296]]);
  _csFill("Derek Robertson", [[2020,"Maine","CAA",1,0,0,0,0,0,0,0,28,0,0,4,4],[2021,"Maine","CAA",8,19,4,0,0,0,0,0,1506,12,4,121,238]]);
  _csFill("Haynes King", [[2020,"Texas A&M","SEC",2,6,43,0,0,0,0,0,59,1,1,2,4],[2021,"Texas A&M","SEC",2,6,24,0,0,0,0,0,300,2,3,22,35],[2022,"Texas A&M","SEC",6,29,83,1,0,0,0,2,1220,7,6,104,187]]);
  _csFill("Joe Fagnano", [[2019,"Maine","CAA",7,72,162,0,0,0,0,0,1652,16,3,103,153],[2020,"Maine","CAA",4,31,59,2,0,0,0,0,789,8,1,66,115],[2021,"Maine","CAA",3,19,-12,0,0,0,0,0,794,6,2,65,108],[2022,"Maine","CAA",11,93,296,3,0,0,0,0,2231,15,6,208,364]]);
  _csFill("Joe Pesansky", [[2021,"Holy Cross","Patriot",3,1,4,0,0,0,0,0,15,0,0,2,3]]);
  _csFill("Joey Aguilar", [[2023,"App State","Sun Belt",14,81,249,3,0,0,0,6,3757,33,10,293,460],[2024,"App State","Sun Belt",11,59,207,2,0,0,0,1,3003,23,14,218,390]]);
  _csFill("Luke Altmyer", [[2021,"Ole Miss","SEC",4,21,0,0,0,0,0,0,192,1,2,20,37],[2022,"Ole Miss","SEC",4,4,3,1,0,0,0,0,125,2,1,8,17]]);
  _csFill("Mark Gronowski", [[2020,"South Dakota State","MVFC",10,83,577,7,1,24,1,0,1584,15,3,109,189],[2022,"South Dakota State","MVFC",15,111,408,12,1,16,0,1,2967,26,5,232,356]]);
  _csFill("Matthew Caldwell", [[2021,"Jacksonville State","AWC",3,5,27,1,0,0,0,0,136,0,1,14,30]]);
  _csFill("Sawyer Robertson", [[2022,"Mississippi State","SEC",3,2,0,0,0,0,0,0,23,0,1,6,11]]);
  _csFill("Timmy McClain", [[2025,"Bethune-Cookman","SWAC",10,52,127,3,0,0,0,2,1131,7,2,103,144]]);
  // Running backs
  _csFill("Tarik Cohen", [[2013,"North Carolina A&T","MEAC",11,195,1148,8,11,152,1,0],[2014,"North Carolina A&T","MEAC",11,197,1340,15,25,237,1,0],[2015,"North Carolina A&T","MEAC",12,264,1543,15,25,217,0,0],[2016,"North Carolina A&T","MEAC",12,212,1588,18,37,339,1,0]]);
  _csFill("De'Angelo Henderson Sr.", [[2013,"Coastal Carolina","Big South",15,82,599,6,4,39,0,0],[2014,"Coastal Carolina","Big South",14,234,1534,20,33,289,1,0],[2015,"Coastal Carolina","Big South",12,222,1346,16,40,403,3,0],[2016,"Coastal Carolina","FCS Independents",9,183,1156,16,20,190,2,0]]);
  _csFill("Chase Edmonds", [[2014,"Fordham","Patriot",14,294,1838,23,19,121,1,0],[2015,"Fordham","Patriot",12,251,1648,20,31,383,5,0],[2016,"Fordham","Patriot",11,257,1799,19,25,272,1,0],[2017,"Fordham","Patriot",7,136,577,5,11,129,0,0]]);
  _csFill("Trenton Cannon", [[2014,"Shepherd","Mountain East",6,47,218,2,3,0,0,0],[2015,"Virginia State","CIAA",10,174,1183,9,9,182,2,0],[2016,"Virginia State","CIAA",11,168,1214,18,18,203,2,0],[2017,"Virginia State","CIAA",11,212,1638,17,21,225,3,0]]);
  _csFill("David Williams", [[2016,"South Carolina","SEC",9,56,239,3,12,72,0,0]]);
  _csFill("Jonathan Taylor", [[2017,"Wisconsin","Big Ten",14,299,1977,13,8,95,0,6]]);
  _csFill("La'Mical Perine", [[2016,"Florida","SEC",13,91,421,1,9,161,1,0],[2017,"Florida","SEC",11,136,562,8,10,81,1,1],[2018,"Florida","SEC",13,134,826,7,13,170,1,1],[2019,"Florida","SEC",13,132,676,6,40,262,5,0]]);
  _csFill("Larry Rountree", [[2017,"Missouri","SEC",12,126,703,6,5,57,0,0],[2018,"Missouri","SEC",13,225,1216,11,14,62,0,0]]);
  _csFill("Khalil Herbert", [[2016,"Kansas","Big 12",8,44,189,3,5,38,0,0],[2017,"Kansas","Big 12",11,120,663,4,8,38,0,0],[2018,"Kansas","Big 12",12,113,499,5,9,39,0,0],[2019,"Kansas","Big 12",4,43,384,2,1,-1,0,0]]);
  _csFill("Pierre Strong", [[2018,"South Dakota State","MVFC",12,117,1116,11,6,84,1,0],[2019,"South Dakota State","MVFC",11,143,1018,8,14,169,1,0,122,1,0,4,4],[2020,"South Dakota State","MVFC",9,130,688,3,21,197,1,0,24,1,0,1,1],[2021,"South Dakota State","MVFC",15,240,1673,18,22,150,0,0,62,4,0,4,4]]);
  _csFill("Ty Chandler", [[2017,"Tennessee","SEC",11,71,305,2,10,108,0,0],[2018,"Tennessee","SEC",11,115,630,4,19,183,3,1],[2019,"Tennessee","SEC",12,135,655,3,13,63,0,2],[2020,"Tennessee","SEC",10,100,456,4,16,111,0,0]]);
  _csFill("Keaontay Ingram", [[2018,"Texas","Big 12",13,142,708,3,27,170,2,0],[2019,"Texas","Big 12",13,144,853,7,29,242,3,0],[2020,"Texas","Big 12",6,53,250,1,11,103,1,2]]);
  _csFill("Zach Evans", [[2022,"Ole Miss","SEC",12,144,936,9,12,119,1,2]]);
  _csFill("DeWayne McBride", [[2020,"UAB","Conference USA",6,47,439,4,0,0,0,0],[2021,"UAB","Conference USA",13,204,1371,13,3,19,0,3],[2022,"UAB","Conference USA",11,233,1713,19,2,10,0,4]]);
  _csFill("Tyrone Tracy Jr.", [[2018,"Iowa","Big Ten",2,1,-1,0,1,22,0,0],[2019,"Iowa","Big Ten",12,6,39,1,36,589,3,0],[2020,"Iowa","Big Ten",7,2,22,0,14,154,1,0],[2021,"Iowa","Big Ten",10,7,33,1,15,106,1,0]]);
  _csFill("Keilan Robinson", [[2019,"Alabama","SEC",8,39,254,2,0,0,0,0]]);
  _csFill("Isaiah Davis", [[2020,"South Dakota State","MVFC",10,96,818,10,7,107,0,0],[2021,"South Dakota State","MVFC",7,95,701,7,2,8,0,0],[2022,"South Dakota State","MVFC",14,249,1451,15,21,173,0,0],[2023,"South Dakota State","MVFC",15,236,1578,18,23,199,1,0]]);
  _csFill("Jawhar Jordan", [[2019,"Syracuse","ACC",4,15,105,1,2,87,0,1],[2020,"Syracuse","ACC",3,29,72,0,5,34,0,1]]);
  _csFill("Dylan Laube", [[2019,"New Hampshire","CAA",9,54,224,1,26,367,3,0],[2020,"New Hampshire","CAA",1,8,33,0,4,10,0,0],[2021,"New Hampshire","CAA",9,79,501,4,22,203,1,0]]);
  _csFill("Bhayshul Tuten", [[2021,"North Carolina A&T","Big South",10,37,215,3,10,230,1,0],[2022,"North Carolina A&T","Big South",11,208,1363,13,31,342,4,0]]);
  _csFill("Cam Skattebo", [[2021,"Sacramento State","Big Sky",8,57,520,6,12,124,1,0]]);
  _csFill("Trevor Etienne", [[2022,"Florida","SEC",13,118,719,6,9,66,0,0],[2023,"Florida","SEC",11,131,753,8,21,172,1,0]]);
  _csFill("Damien Martinez", [[2022,"Oregon State","Pac-12",13,161,982,7,4,61,0,1],[2023,"Oregon State","Pac-12",12,194,1185,9,11,126,0,1]]);
  _csFill("Brashard Smith", [[2021,"Miami","ACC",9,6,23,0,14,199,2,0],[2022,"Miami","ACC",10,3,22,0,33,308,0,0],[2023,"Miami","ACC",9,9,132,1,22,263,2,0]]);
  _csFill("Jacory Croskey-Merritt", [[2019,"Alabama State","SWAC",11,72,186,2,6,98,0,0],[2020,"Alabama State","SWAC",5,43,164,2,4,21,0,0],[2021,"Alabama State","SWAC",11,121,433,5,10,71,1,0]]);
  _csFill("Kaelon Black", [[2020,"James Madison","CAA",2,25,170,1,0,0,0,0],[2021,"James Madison","CAA",3,27,165,0,3,55,0,0],[2022,"James Madison","Sun Belt",9,69,333,3,17,177,2,0],[2023,"James Madison","Sun Belt",13,142,637,1,27,254,4,0],[2025,"Indiana","Big Ten",16,186,1040,10,4,36,0,0]]);
  _csFill("Mike Washington Jr.", [[2022,"Buffalo","Mid-American",13,150,625,7,23,135,1,3],[2024,"New Mexico State","Conference USA",12,157,725,8,9,74,1,1]]);
  _csFill("Seth McGowan", [[2020,"Oklahoma","Big 12",7,58,370,3,13,201,1,1]]);
  _csFill("Jam Miller", [[2022,"Alabama","SEC",5,33,223,2,1,-1,0,0],[2023,"Alabama","SEC",12,41,201,1,4,73,1,0],[2024,"Alabama","SEC",13,145,668,7,16,155,1,1]]);
  _csFill("Keith Ford", [[2013,"Oklahoma","Big 12",5,23,134,1,0,0,0,0],[2014,"Oklahoma","Big 12",8,71,392,5,11,140,1,0]]);
  _csFill("Dalyn Dawkins", [[2013,"Purdue","Big Ten",8,32,115,0,9,84,0,0]]);
  _csFill("Jon Hilliman", [[2014,"Boston College","ACC",13,210,860,13,1,5,0,0],[2015,"Boston College","ACC",4,51,198,2,3,33,0,0],[2016,"Boston College","ACC",12,184,542,6,1,2,0,1],[2017,"Boston College","ACC",13,167,638,5,24,155,2,3]]);
  _csFill("James Robinson", [[2016,"Illinois State","MVFC",9,63,322,2,12,109,1,0],[2017,"Illinois State","MVFC",11,165,933,12,9,75,0,0],[2018,"Illinois State","MVFC",11,205,1290,12,21,164,1,0],[2019,"Illinois State","MVFC",15,364,1899,18,16,80,0,0]]);
  _csFill("Adam Prentice", [[2017,"Colorado State","Mountain West",5,1,2,0,7,45,1,0],[2018,"Colorado State","Mountain West",7,16,62,0,4,26,0,0],[2019,"Colorado State","Mountain West",5,1,1,0,7,44,0,0]]);
  _csFill("Ty'Son Williams", [[2015,"North Carolina","ACC",6,19,57,0,1,0,0,0],[2017,"South Carolina","SEC",12,95,471,1,12,32,1,1],[2018,"South Carolina","SEC",8,70,328,4,9,152,0,0]]);
  _csFill("Greg Bell", [[2018,"Nebraska","Big Ten",4,35,173,0,4,14,0,1]]);
  _csFill("Raheem Blackshear", [[2017,"Rutgers","Big Ten",10,39,238,3,7,133,2,0],[2018,"Rutgers","Big Ten",12,143,586,3,44,367,2,3],[2019,"Rutgers","Big Ten",4,29,88,0,29,310,2,1]]);
  _csFill("Chris Brooks", [[2018,"California","Pac-12",8,36,148,1,5,31,0,0],[2019,"California","Pac-12",13,208,914,8,22,166,4,0],[2020,"California","Pac-12",3,21,65,1,4,17,0,0],[2021,"California","Pac-12",12,116,607,4,19,131,3,0],[2022,"BYU","FBS Independents",11,130,817,6,9,90,0,0]], []);
  _csFill("Chris Smith", [], [2019,2020,2021,2022]);
  _csFill("Elijah Dotson", [[2018,"Sacramento State","Big Sky",10,185,1154,9,14,160,0,0],[2019,"Sacramento State","Big Sky",13,152,743,7,69,701,4,0],[2021,"Sacramento State","Big Sky",4,28,95,1,18,108,0,0]]);
  _csFill("Hunter Luepke", [[2019,"North Dakota State","MVFC",10,5,43,1,11,96,1,0],[2020,"North Dakota State","MVFC",6,84,458,6,4,37,1,0],[2021,"North Dakota State","MVFC",12,87,543,8,9,165,3,0]]);
  _csFill("Jaleel McLaughlin", [[2020,"Youngstown State","MVFC",7,134,697,5,5,24,0,0],[2021,"Youngstown State","MVFC",10,175,1139,12,20,176,0,0]]);
  _csFill("Jashaun Corbin", [[2018,"Texas A&M","SEC",12,61,346,1,10,85,0,0],[2019,"Texas A&M","SEC",2,35,137,1,6,16,1,0]]);
  _csFill("Carlos Washington Jr.", [[2018,"New Hampshire","CAA",11,99,582,6,17,164,1,0],[2019,"New Hampshire","CAA",10,132,591,3,26,159,0,0],[2020,"New Hampshire","CAA",1,10,30,0,1,7,0,0],[2021,"New Hampshire","CAA",10,117,547,1,20,137,1,1,48,1,0,1,1]]);
  _csFill("Corey Kiner", [[2021,"LSU","SEC",11,79,324,2,2,10,0,0]]);
  _csFill("Josh Williams", [[2024,"LSU","SEC",13,117,482,6,31,263,0,0]], [2020,2021,2022,2023]);
  _csFill("Ky Thomas", [[2022,"Kansas","Big 12",9,53,162,2,5,39,1,0]]);
  _csFill("Lan Larison", [[2020,"UC Davis","Big Sky",5,55,323,4,1,5,0,0],[2021,"UC Davis","Big Sky",12,57,253,3,18,241,1,0],[2023,"UC Davis","Big Sky",8,178,1101,13,21,198,2,0,38,0,0,3,7]]);
  _csFill("Marcus Yarns", [[2021,"Delaware","CAA",6,23,80,0,2,5,0,0]]);
  _csFill("Quali Conley", [[2020,"Utah Tech","FCS Independents",5,83,414,4,14,207,2,0],[2021,"Utah Tech","Western Athletic",11,69,263,1,24,151,1,0]]);
  _csFill("Raheim Sanders", [[2021,"Arkansas","SEC",13,114,578,5,11,109,1,1],[2022,"Arkansas","SEC",13,222,1443,10,28,271,2,2],[2023,"Arkansas","SEC",6,62,209,2,10,75,0,1]]);
  _csFill("Brandon Hayes", [], [2020,2021,2022,2023,2024,2025]);
  _csFill("Chase Belcher", [[2024,"West Georgia","UAC",10,52,240,3,14,182,1,0]]);
  _csFill("Coleman Bennett", [[2020,"Bucknell","Patriot",4,35,97,1,7,61,0,0],[2021,"Bucknell","Patriot",8,45,112,0,17,100,0,0]]);
  _csFill("Damon Bankston", [[2021,"Weber State","Big Sky",9,25,123,3,12,123,0,0],[2023,"Weber State","Big Sky",5,64,388,5,5,31,0,0]]);
  _csFill("Dean Connors", [[2025,"Houston","Big 12",13,200,977,6,34,254,3,1]]);
  _csFill("Desmond Reid", [[2023,"Western Carolina","Southern",8,131,897,13,21,283,0,1]]);
  _csFill("Dontae McMillan", [[2020,"Weber State","Big Sky",6,64,375,5,2,26,0,0],[2021,"Weber State","Big Sky",11,85,475,4,2,10,0,2]]);
  _csFill("Elijah Elliott", [[2021,"Montana State","Big Sky",12,62,319,0,16,163,1,0]]);
  _csFill("Elijah Green", [[2025,"Sam Houston","Conference USA",8,58,391,2,15,133,1,0]]);
  _csFill("Elijah Tau-Tolliver", [[2021,"Sacramento State","Big Sky",1,3,9,0,0,0,0,0]]);
  _csFill("J'Mari Taylor", [[2022,"North Carolina Central","MEAC",12,85,415,7,9,129,3,0],[2023,"North Carolina Central","MEAC",11,73,321,1,16,229,4,0],[2024,"North Carolina Central","MEAC",11,196,1146,15,29,257,2,0]]);
  _csFill("Jadon Turner", [[2019,"Stony Brook","CAA",1,13,101,1,0,0,0,0],[2020,"Stony Brook","CAA",1,10,65,0,2,6,0,0]]);
  _csFill("Jevon Jackson", [[2021,"Austin Peay","OVC",2,7,35,1,1,1,0,0]]);
  _csFill("Lamagea McDowell", [[2021,"Campbell","Big South",3,33,111,0,2,20,0,1]]);
  _csFill("Landon Sims", [[2025,"Hawai'i","Mountain West",13,122,559,3,37,272,2,2]]);
  _csFill("Malachi Thomas", [[2024,"Virginia Tech","ACC",10,43,165,1,4,25,0,0],[2025,"Purdue","Big Ten",11,53,243,0,11,99,2,0]]);
  _csFill("Noah Whittington", [[2020,"Western Kentucky","Conference USA",8,16,39,0,3,5,0,0],[2021,"Western Kentucky","Conference USA",12,101,617,2,12,58,0,1]]);
  _csFill("Rashad Raymond", [[2020,"VMI","Southern",7,58,215,0,13,123,0,0],[2021,"VMI","Southern",11,89,481,3,10,71,0,0]]);
  _csFill("Roman Hemby", [[2021,"Maryland","Big Ten",2,17,71,2,1,1,0,0]]);
  _csFill("Sam Franklin", [[2021,"UT Martin","OVC",2,7,67,1,1,2,0,0]], [2022,2023,2024,2025]);
  _csFill("Terion Stewart", [[2020,"Bowling Green","Mid-American",3,37,295,4,2,10,0,0],[2021,"Bowling Green","Mid-American",9,70,412,5,1,0,0,0]]);
  _csFill("Thad Franklin", [[2025,"Florida A&M","SWAC",12,166,838,7,17,120,0,0]]);
  _csFill("Xavier Leigh", [[2021,"Sacred Heart","NEC",1,6,37,0,0,0,0,0]]);
  // Receivers
  _csFill("Mike Williams", [[2013,"Clemson","ACC",10,0,0,0,20,316,3,0],[2014,"Clemson","ACC",13,0,0,0,57,1030,6,0],[2015,"Clemson","ACC",1,0,0,0,2,20,1,0],[2016,"Clemson","ACC",15,0,0,0,98,1361,11,2]], []);
  _csFill("Chad Williams", [[2013,"Grambling","SWAC",10,0,0,0,11,141,2,0],[2014,"Grambling","SWAC",12,0,0,0,45,572,5,0],[2015,"Grambling","SWAC",12,0,0,0,64,1012,10,0],[2016,"Grambling","SWAC",12,1,6,0,90,1337,11,0]]);
  _csFill("David Moore", [[2013,"East Central","GAC",8,0,0,0,12,275,2,0],[2014,"East Central","GAC",11,0,0,0,33,526,10,0],[2015,"East Central","GAC",11,0,0,0,55,1097,13,0],[2016,"East Central","GAC",11,0,0,0,57,878,10,0]], []);
  _csFill("Anthony Miller", [[2015,"Memphis","American Athletic",12,9,54,2,47,694,5,0],[2016,"Memphis","American Athletic",13,12,69,1,95,1434,14,0],[2017,"Memphis","American Athletic",13,10,25,0,96,1462,18,1,35,0,0,1,3]], []);
  _csFill("James Washington", [], [2014,2015,2016,2017]);
  _csFill("Justin Watson", [[2014,"Pennsylvania","Ivy",10,0,0,0,42,497,2,0],[2015,"Pennsylvania","Ivy",10,10,154,1,74,1082,9,0],[2016,"Pennsylvania","Ivy",10,null,133,0,89,1115,8,0],[2017,"Pennsylvania","Ivy",10,null,52,0,81,1083,14,0]]);
  _csFill("Daurice Fountain", [[2014,"Northern Iowa","MVFC",14,0,0,0,10,117,1,0],[2015,"Northern Iowa","MVFC",14,0,0,0,41,604,5,0],[2016,"Northern Iowa","MVFC",11,0,0,0,33,413,5,0],[2017,"Northern Iowa","MVFC",13,0,0,0,66,943,12,0]]);
  _csFill("Jalen Hurd", [[2014,"Tennessee","SEC",13,190,899,5,35,221,2,0],[2015,"Tennessee","SEC",13,277,1288,12,22,190,2,0],[2016,"Tennessee","SEC",7,122,451,3,10,81,2,1]]);
  _csFill("Juwann Winfree", [[2014,"Maryland","Big Ten",6,0,0,0,11,158,2,0]]);
  _csFill("Marcus Green", [], [2015,2016,2017,2018]);
  _csFill("Kelvin Harmon", [[2018,"NC State","ACC",12,0,0,0,81,1186,7,0]]);
  _csFill("John Ursua", [[2016,"Hawai'i","Mountain West",13,4,8,1,53,652,3,0],[2017,"Hawai'i","Mountain West",6,0,0,0,47,667,5,0],[2018,"Hawai'i","Mountain West",13,2,4,1,89,1343,16,0]]);
  _csFill("Van Jefferson", [[2016,"Ole Miss","SEC",12,5,40,0,49,543,3,0],[2017,"Ole Miss","SEC",10,0,0,0,42,456,1,0]]);
  _csFill("Antonio Gandy-Golden", [[2016,"Liberty","Big South",11,0,0,0,21,315,3,0],[2017,"Liberty","Big South",11,0,0,0,69,1066,10,0],[2018,"Liberty","FBS Independents",11,0,0,0,71,1037,10,0],[2019,"Liberty","FBS Independents",13,0,0,0,79,1396,10,0]]);
  _csFill("Isaiah Coulter", [[2018,"Rhode Island","CAA",11,0,0,0,42,604,3,0],[2019,"Rhode Island","CAA",12,3,6,0,72,1039,8,0]]);
  _csFill("Mike Strachan", [[2017,"Charleston (WV)","Mountain East",7,0,0,0,1,6,0,0],[2018,"Charleston (WV)","Mountain East",11,0,0,0,48,1007,8,0],[2019,"Charleston (WV)","Mountain East",11,1,-1,0,78,1319,19,0]]);
  _csFill("Tre Nixon", [[2017,"Ole Miss","SEC",1,0,0,0,1,19,0,0]]);
  _csFill("Christian Watson", [[2018,"North Dakota State","MVFC",14,0,0,0,9,165,0,0],[2019,"North Dakota State","MVFC",16,13,162,1,34,732,6,0],[2020,"North Dakota State","MVFC",8,21,116,0,18,437,1,0],[2021,"North Dakota State","MVFC",12,15,114,1,43,800,7,0]]);
  _csFill("Wan'Dale Robinson", [[2019,"Nebraska","Big Ten",10,88,340,3,40,453,2,0],[2020,"Nebraska","Big Ten",8,46,240,1,51,461,1,1]]);
  _csFill("Montrell Washington", [[2018,"Samford","Southern",8,17,52,0,14,62,0,0],[2019,"Samford","Southern",10,32,191,2,28,405,3,0],[2020,"Samford","Southern",6,11,44,0,27,406,4,0],[2021,"Samford","Southern",11,19,140,6,61,855,9,0,16,0,0,1,1]]);
  _csFill("Mike Woods", [[2018,"Arkansas","SEC",8,0,0,0,18,206,1,0],[2019,"Arkansas","SEC",10,0,0,0,33,423,4,0],[2020,"Arkansas","SEC",10,1,2,0,32,619,5,0]]);
  _csFill("Dareke Young", [[2017,"Lenoir Rhyne","South Atlantic",8,0,0,0,2,18,0,0],[2018,"Lenoir Rhyne","South Atlantic",14,38,318,4,7,122,2,0],[2019,"Lenoir Rhyne","South Atlantic",14,49,335,4,25,515,8,0],[2020,"Lenoir Rhyne","South Atlantic",2,1,5,0,14,218,2,0],[2021,"Lenoir Rhyne","South Atlantic",5,0,0,0,25,303,4,0]]);
  _csFill("Samori Toure", [[2018,"Montana","Big Sky",11,1,13,0,37,440,2,0],[2019,"Montana","Big Sky",14,1,12,0,87,1495,13,0,24,1,0,1,1]]);
  _csFill("Tank Dell", [[2018,"Alabama A&M","SWAC",4,2,-1,0,12,364,3,0]]);
  _csFill("Charlie Jones Jr.", [[2018,"Buffalo","Mid-American",12,0,0,0,18,395,3,0]]);
  _csFill("Justin Shorter", [[2018,"Penn State","Big Ten",3,1,9,0,3,20,0,0],[2019,"Penn State","Big Ten",7,0,0,0,12,137,0,0]]);
  _csFill("Andrei Iosivas", [[2019,"Princeton","Ivy",8,0,0,0,18,263,4,0],[2021,"Princeton","Ivy",10,1,7,0,41,703,5,0]]);
  _csFill("Colton Dowell", [[2018,"UT Martin","OVC",6,0,0,0,10,138,3,0],[2019,"UT Martin","OVC",12,1,3,0,38,765,4,0],[2020,"UT Martin","OVC",7,0,0,0,40,459,4,0],[2021,"UT Martin","OVC",6,0,0,0,22,398,2,0],[2022,"UT Martin","OVC",11,1,6,0,67,1032,6,0]]);
  _csFill("Jacob Cowing", [[2019,"UTEP","Conference USA",11,0,0,0,31,550,3,0],[2020,"UTEP","Conference USA",8,0,0,0,41,691,3,0],[2021,"UTEP","Conference USA",13,4,75,1,69,1354,7,0]]);
  _csFill("Bub Means", [[2021,"Louisiana Tech","Conference USA",9,1,-8,0,22,430,2,1,22,0,0,1,1],[2022,"Pittsburgh","ACC",10,3,10,0,27,401,2,1],[2023,"Pittsburgh","ACC",11,0,0,0,41,721,6,1]]);
  _csFill("Malik Washington", [[2019,"Northwestern","Big Ten",5,0,0,0,6,25,0,1],[2020,"Northwestern","Big Ten",4,1,8,0,5,51,0,0]]);
  _csFill("Brenden Rice", [[2020,"Colorado","Pac-12",4,0,0,0,6,120,2,0],[2021,"Colorado","Pac-12",9,6,54,0,21,299,3,0]]);
  _csFill("Tahj Washington", [[2019,"Memphis","American Athletic",3,0,0,0,3,32,0,0],[2020,"Memphis","American Athletic",11,4,11,1,43,743,6,1]]);
  _csFill("Jayden Higgins", [[2021,"Eastern Kentucky","AWC",9,0,0,0,29,394,3,0],[2022,"Eastern Kentucky","Atlantic Sun",12,0,0,0,58,757,10,0]]);
  _csFill("Jack Bech", [[2021,"LSU","SEC",12,0,0,0,43,489,3,0],[2022,"LSU","SEC",8,0,0,0,16,200,1,2]]);
  _csFill("Jordan Watkins", [[2020,"Louisville","ACC",4,1,23,1,8,57,0,0],[2021,"Louisville","ACC",12,0,0,0,35,529,4,0]]);
  _csFill("Tory Horton", [[2020,"Nevada","Mountain West",6,0,0,0,20,336,5,0],[2021,"Nevada","Mountain West",11,0,0,0,52,659,5,0,44,0,0,1,1]]);
  _csFill("LaJohntay Wester", [[2020,"Florida Atlantic","Conference USA",7,8,34,0,17,114,1,0],[2021,"Florida Atlantic","Conference USA",12,5,29,0,65,702,4,3],[2022,"Florida Atlantic","Conference USA",12,15,106,1,62,719,8,2],[2023,"Florida Atlantic","American Athletic",12,8,44,1,108,1168,8,0]]);
  _csFill("Jimmy Horn Jr.", [[2021,"South Florida","American Athletic",10,5,12,0,30,408,1,1],[2022,"South Florida","American Athletic",10,9,95,1,37,551,3,0]]);
  _csFill("Tommy Mellott", [[2021,"Montana State","Big Sky",12,113,716,10,2,8,1,1,484,4,0,28,53],[2022,"Montana State","Big Sky",12,167,1061,13,1,12,0,1,1681,10,4,128,210]]);
  _csFill("Tez Johnson", [[2020,"Troy","Sun Belt",10,1,5,0,18,211,0,0],[2021,"Troy","Sun Belt",12,2,35,1,67,735,4,1],[2022,"Troy","Sun Belt",13,5,11,0,56,863,4,1,7,1,0,1,2]]);
  _csFill("Kaden Prather", [[2021,"West Virginia","Big 12",5,0,0,0,12,175,0,0],[2022,"West Virginia","Big 12",10,0,0,0,52,501,3,1]]);
  _csFill("Konata Mumpfield", [[2021,"Akron","Mid-American",12,0,0,0,63,751,8,1]]);
  _csFill("Dominic Lovett", [[2021,"Missouri","SEC",10,4,40,1,26,173,0,0],[2022,"Missouri","SEC",12,7,6,0,56,846,3,0]]);
  _csFill("Junior Bergen", [[2021,"Montana","Big Sky",12,118,493,4,21,230,1,1],[2023,"Montana","Big Sky",15,6,40,0,59,791,5,0,50,0,0,2,2]]);
  _csFill("KC Concepcion", [[2023,"NC State","ACC",13,41,320,0,71,839,10,0,17,1,0,1,3]]);
  _csFill("De'Zhaun Stribling", [[2024,"Oklahoma State","Big 12",11,0,0,0,52,882,6,0],[2025,"Ole Miss","SEC",15,0,0,0,55,811,6,0]]);
  _csFill("Germie Bernard", [[2025,"Alabama","SEC",14,18,101,2,64,862,7,0,15,0,0,2,2]]);
  _csFill("Ja'Kobi Lane", [[2024,"USC","Big Ten",12,0,0,0,43,525,12,0]]);
  _csFill("Elijah Sarratt", [[2022,"Saint Francis","?",12,7,47,0,42,700,13,0]]);
  _csFill("CJ Daniels", [[2022,"Liberty","FBS Independents",2,0,0,0,3,38,1,0,67,1,0,1,1],[2025,"Miami","ACC",12,0,0,0,50,557,7,0]]);
  _csFill("CJ Williams", [], [2022,2023,2024,2025]);
  _csFill("Anthony Smith", [[2020,"NC State","ACC",2,0,0,0,5,69,1,0],[2021,"NC State","ACC",2,0,0,0,4,97,1,0],[2022,"NC State","ACC",1,0,0,0,2,58,1,0],[2023,"NC State","ACC",2,0,0,0,2,19,0,0],[2024,"East Carolina","American Athletic",12,0,0,0,41,799,6,1],[2025,"East Carolina","American Athletic",13,1,45,1,64,1053,7,1]]);
  _csFill("Ricky Jones", [[2014,"Indiana","Big Ten",3,0,0,0,3,58,0,0],[2015,"Indiana","Big Ten",13,2,20,0,54,906,5,0]]);
  _csFill("Gehrig Dieter", [[2012,"SMU","Conference USA",4,0,0,0,10,168,1,0],[2014,"Bowling Green","Mid-American",8,0,0,0,35,460,1,0],[2015,"Bowling Green","Mid-American",14,1,-2,0,94,1033,10,0],[2016,"Alabama","SEC",11,0,0,0,15,214,4,0]]);
  _csFill("Keith Kirkwood", [[2013,"Hawai'i","Mountain West",7,0,0,0,12,250,4,0]]);
  _csFill("Alexander Hollins", [[2018,"Eastern Illinois","OVC",11,0,0,0,79,1090,16,0]]);
  _csFill("Darrius Shepherd", [[2018,"North Dakota State","MVFC",15,7,41,0,62,1065,9,0]]);
  _csFill("Jakobi Meyers", [[2018,"NC State","ACC",12,3,-9,0,92,1047,4,0]]);
  _csFill("Keelan Doss", [[2014,"UC Davis","Big Sky",9,0,0,0,22,325,2,0],[2016,"UC Davis","Big Sky",11,0,0,0,66,911,10,0],[2017,"UC Davis","Big Sky",11,0,0,0,115,1499,7,0],[2018,"UC Davis","Big Sky",13,10,82,0,118,1334,9,0]]);
  _csFill("Preston Williams", [[2015,"Tennessee","SEC",3,0,0,0,7,158,2,0],[2016,"Tennessee","SEC",3,0,0,0,9,89,0,0]]);
  _csFill("Jeff Badet", [[2013,"Kentucky","SEC",8,0,0,0,22,285,1,0],[2015,"Kentucky","SEC",11,0,0,0,29,430,2,0],[2016,"Kentucky","SEC",12,1,25,0,31,670,4,0]]);
  _csFill("Tyron Johnson", [[2015,"LSU","SEC",4,0,0,0,9,150,2,0]]);
  _csFill("D.J. Montgomery", [[2018,"Austin Peay","OVC",11,4,4,0,42,797,10,0]]);
  _csFill("David Sills V", [[2018,"West Virginia","Big 12",12,0,14,0,65,986,15,0]]);
  _csFill("Kirk Merritt", [[2015,"Oregon","Pac-12",5,3,13,0,5,61,0,0]]);
  _csFill("Cade Johnson", [[2018,"South Dakota State","MVFC",13,1,24,0,67,1332,17,0,2,0,0,1,1],[2019,"South Dakota State","MVFC",13,8,149,0,72,1222,8,0]]);
  _csFill("Daylen Baldwin", [[2018,"Morgan State","MEAC",5,0,0,0,14,152,1,0],[2020,"Jackson State","SWAC",6,0,0,0,25,520,7,0]]);
  _csFill("Dennis Houston", [[2019,"Western Illinois","MVFC",8,9,56,0,36,539,3,0],[2020,"Western Illinois","MVFC",6,6,32,0,43,477,2,0],[2021,"Western Illinois","MVFC",11,5,63,2,90,1015,6,1]]);
  _csFill("Lance McCutcheon", [[2018,"Montana State","Big Sky",9,0,0,0,15,197,1,0],[2019,"Montana State","Big Sky",6,0,0,0,13,197,2,0],[2021,"Montana State","Big Sky",15,3,13,1,63,1219,9,0]]);
  _csFill("Nsimba Webster", [[2018,"Eastern Washington","Big Sky",15,2,24,0,84,1379,12,0]]);
  _csFill("Rashid Shaheed", [[2018,"Weber State","Big Sky",13,3,7,0,41,442,5,0],[2019,"Weber State","Big Sky",9,4,19,1,20,231,3,0],[2020,"Weber State","Big Sky",6,1,-3,0,22,260,3,0],[2021,"Weber State","Big Sky",11,6,22,0,39,695,4,0]]);
  _csFill("Elijah Cooks", [[2022,"San José State","Mountain West",12,0,0,0,69,1076,10,0,19,0,1,1,2]]);
  _csFill("Malik Flowers", [[2020,"Montana","Big Sky",2,1,49,0,5,43,0,0],[2021,"Montana","Big Sky",10,12,143,1,14,210,2,0]]);
  _csFill("Mitchell Tinsley", [[2020,"Western Kentucky","Conference USA",12,1,5,0,43,377,4,0],[2021,"Western Kentucky","Conference USA",14,0,0,0,87,1402,14,0]]);
  _csFill("Trishton Jackson", [[2016,"Michigan State","Big Ten",4,1,-1,0,5,89,1,0],[2017,"Michigan State","Big Ten",6,1,-5,0,12,143,0,0,5,0,0,1,1]]);
  _csFill("Xavier Gipson", [[2019,"Stephen F. Austin","Southland",11,9,29,0,52,934,7,0],[2020,"Stephen F. Austin","Southland",10,7,57,0,52,847,9,0],[2021,"Stephen F. Austin","AWC",11,7,25,0,74,1367,14,0]]);
  _csFill("Chris Blair", [[2018,"Alcorn State","SWAC",13,6,73,0,43,529,6,0],[2019,"Alcorn State","SWAC",12,0,0,0,45,945,7,0]]);
  _csFill("Jalen Coker", [[2020,"Holy Cross","Patriot",3,0,0,0,4,72,1,0],[2021,"Holy Cross","Patriot",13,0,0,0,50,663,4,1]]);
  _csFill("Mason Tipton", [[2019,"Yale","Ivy",8,0,0,0,24,325,4,0],[2021,"Yale","Ivy",9,0,0,0,27,570,3,0]]);
  _csFill("Nikko Remigio", [[2018,"California","Pac-12",7,1,-1,0,11,62,0,0],[2019,"California","Pac-12",10,3,8,0,38,513,3,0],[2020,"California","Pac-12",4,3,11,0,10,90,2,1],[2021,"California","Pac-12",11,7,57,0,38,238,2,0]]);
  _csFill("Rickie Johnson", [[2020,"Utah Tech","FCS Independents",1,0,0,0,1,4,0,0],[2021,"Utah Tech","Western Athletic",9,0,0,0,38,387,1,0]]);
  _csFill("Xavier Smith", [[2018,"Florida A&M","MEAC",10,12,58,0,48,668,4,0],[2019,"Florida A&M","MEAC",10,4,36,0,77,1159,11,0],[2021,"Florida A&M","SWAC",10,5,4,1,64,713,3,0,22,0,0,2,2]]);
  _csFill("Aaron Fontes", [[2022,"Montana","Big Sky",12,3,4,0,36,384,2,0],[2023,"Montana","Big Sky",14,14,25,0,48,617,5,1]]);
  _csFill("Andrew Armstrong", [[2022,"East Texas A&M","Southland",11,0,0,0,62,1020,13,0]]);
  _csFill("Antwane Wells Jr.", [[2020,"James Madison","CAA",8,0,0,0,33,603,6,0],[2021,"James Madison","CAA",14,0,0,0,83,1250,15,0],[2022,"South Carolina","SEC",12,3,10,1,68,928,6,1],[2023,"South Carolina","SEC",2,0,0,0,3,37,1,0]]);
  _csFill("Damani Wilks", [[2020,"Utah Tech","FCS Independents",1,0,0,0,1,19,0,0],[2021,"Utah Tech","Western Athletic",6,0,0,0,11,111,0,0]]);
  _csFill("Efton Chism III", [[2020,"Eastern Washington","Big Sky",7,0,0,0,22,264,1,0],[2021,"Eastern Washington","Big Sky",13,2,9,0,57,735,9,0]]);
  _csFill("Isaiah Bond", [[2022,"Alabama","SEC",8,0,0,0,17,220,1,1],[2023,"Alabama","SEC",14,1,3,0,48,668,4,0]]);
  _csFill("Max Hurleman", [[2020,"Colgate","Patriot",2,12,46,0,2,48,0,0],[2021,"Colgate","Patriot",11,92,346,1,30,281,0,0]]);
  _csFill("Theo Wease", [[2019,"Oklahoma","Big 12",6,0,0,0,8,136,2,0],[2020,"Oklahoma","Big 12",11,1,-10,0,37,530,4,0],[2022,"Oklahoma","Big 12",7,0,0,0,19,378,4,0]]);
  _csFill("Traeshon Holden", [[2021,"Alabama","SEC",10,0,0,0,21,239,1,0],[2022,"Alabama","SEC",10,0,0,0,25,331,6,0]]);
  _csFill("Tyler Kirkwood", [[2020,"Southern","SWAC",2,0,0,0,2,12,0,0]]);
  _csFill("Bryson Canty", [[2021,"Columbia","Ivy",4,1,-8,0,5,87,2,0]]);
  _csFill("Chris Harris", [], [2023,2024,2025]);
  _csFill("Cooper Willman", [[2021,"Eastern Illinois","OVC",6,0,0,0,9,97,0,0]]);
  _csFill("Deven Thompson", [[2020,"Stetson","Pioneer",1,0,0,0,1,9,0,0],[2021,"Stetson","Pioneer",6,0,0,0,11,142,1,0]]);
  _csFill("Donaven McCulley", [[2021,"Indiana","Big Ten",7,64,135,2,0,0,0,3,475,2,2,35,82],[2022,"Indiana","Big Ten",10,4,5,1,16,169,1,0,23,0,0,1,1],[2023,"Indiana","Big Ten",12,3,-1,0,48,644,6,0,44,1,0,1,1],[2024,"Indiana","Big Ten",2,0,0,0,2,21,1,0]]);
  _csFill("J. Michael Sturdivant", [[2022,"California","Pac-12",12,2,-8,0,65,755,7,0],[2023,"UCLA","Pac-12",13,0,0,0,36,597,4,0]]);
  _csFill("Jalen Johnson", [[2021,"McNeese","Southland",7,0,0,0,9,102,0,0],[2022,"McNeese","Southland",5,0,0,0,12,135,1,0],[2023,"McNeese","Southland",3,0,0,0,8,62,0,0]], [2024,2025]);
  _csFill("Jalil Farooq", [[2021,"Oklahoma","Big 12",2,0,0,0,4,69,0,0],[2022,"Oklahoma","Big 12",12,15,140,0,37,466,5,0],[2023,"Oklahoma","Big 12",13,17,95,0,45,694,2,4],[2024,"Oklahoma","SEC",2,0,0,0,3,58,0,0]]);
  _csFill("Joey Isabella", [[2020,"Duquesne","NEC",5,3,14,0,17,194,2,0]]);
  _csFill("Julien Stokes", [[2021,"Pennsylvania","Ivy",5,3,13,1,7,93,0,0]]);
  _csFill("Justin Jones", [], [2023,2024,2025]);
  _csFill("Kerien Charlo", [[2025,"Texas Southern","SWAC",11,4,38,0,34,386,3,0]]);
  _csFill("Kolbe Katsis", [[2025,"Northern Arizona","Big Sky",12,5,109,1,60,1016,10,0]]);
  _csFill("Levi Wentz", [[2024,"UAlbany","CAA",11,0,0,0,40,621,1,0]]);
  _csFill("Michael Briscoe", [[2020,"Cal Poly","Big Sky",2,0,0,0,2,57,0,0],[2021,"Cal Poly","Big Sky",4,0,0,0,9,210,1,0]]);
  _csFill("Rara Thomas", [[2021,"Mississippi State","SEC",7,0,0,0,18,252,5,0],[2022,"Mississippi State","SEC",12,0,0,0,44,626,7,0],[2023,"Georgia","SEC",11,0,0,0,23,383,1,0]]);
  _csFill("Tre Shackelford", [[2021,"Austin Peay","OVC",1,0,0,0,2,8,0,0]]);
  // Tight ends
  _csFill("Adam Shaheen", [[2014,"Ashland","GLIAC",9,0,0,0,2,85,0,0],[2015,"Ashland","GLIAC",11,0,0,0,70,803,10,0],[2016,"Ashland","GLIAC",11,0,0,0,57,867,16,0]]);
  _csFill("Eric Saubert", [[2013,"Drake","Pioneer",11,0,0,0,47,549,2,0],[2014,"Drake","Pioneer",8,0,0,0,32,348,2,0],[2015,"Drake","Pioneer",11,0,0,0,55,580,7,0],[2016,"Drake","Pioneer",11,0,0,0,56,776,10,0]]);
  _csFill("Devin Asiasi", [[2016,"Michigan","Big Ten",2,0,0,0,2,18,1,0]]);
  _csFill("Kylen Granson", [[2016,"Rice","Conference USA",7,4,41,0,33,381,2,0],[2017,"Rice","Conference USA",7,6,51,0,18,241,0,1]]);
  _csFill("Zach Davidson", [[2018,"Central Missouri","MIAA",11,0,0,0,11,239,3,0],[2019,"Central Missouri","MIAA",13,5,34,0,40,894,15,0]]);
  _csFill("Jelani Woods", [[2018,"Oklahoma State","Big 12",6,0,0,0,7,120,2,0],[2019,"Oklahoma State","Big 12",8,0,0,0,16,112,1,0],[2020,"Oklahoma State","Big 12",7,1,5,0,8,129,1,0]]);
  _csFill("Nick Muse", [[2018,"William & Mary","CAA",7,0,0,0,29,441,1,0]]);
  _csFill("Dalton Kincaid", [[2018,"San Diego","Pioneer",10,0,0,0,24,374,11,0],[2019,"San Diego","Pioneer",12,0,0,0,44,835,8,0]]);
  _csFill("Tanner McLachlan", [[2019,"Southern Utah","Big Sky",1,0,0,0,3,48,0,0],[2020,"Southern Utah","Big Sky",4,0,0,0,12,120,2,0]]);
  _csFill("Moliki Matavao", [[2021,"Oregon","Pac-12",8,0,0,0,9,75,1,0],[2022,"Oregon","Pac-12",7,1,3,1,10,134,1,0]]);
  _csFill("Nate Boerkircher", [[2021,"Nebraska","Big Ten",2,0,0,0,2,14,0,0],[2022,"Nebraska","Big Ten",5,0,0,0,6,52,1,0],[2023,"Nebraska","Big Ten",5,1,11,0,5,51,0,0],[2024,"Nebraska","Big Ten",4,0,0,0,6,102,0,0]]);
  _csFill("Matthew Hibner", [[2022,"Michigan","Big Ten",2,0,0,0,2,15,0,0]]);
  _csFill("Justin Joly", [[2022,"UConn","FBS Independents",8,1,12,0,18,250,2,0],[2023,"UConn","FBS Independents",11,0,0,0,56,578,2,0]]);
  _csFill("Riley Nowakowski", [[2023,"Wisconsin","Big Ten",5,0,0,0,7,57,1,0],[2024,"Wisconsin","Big Ten",7,0,0,0,11,74,0,0]]);
  _csFill("Josh Cuevas", [[2021,"Cal Poly","Big Sky",2,0,0,0,4,56,0,0]]);
  _csFill("Bauer Sharp", [[2022,"SE Louisiana","Southland",11,10,83,0,11,78,1,1],[2023,"SE Louisiana","Southland",11,25,133,5,29,288,3,2],[2024,"Oklahoma","SEC",12,2,-8,0,42,324,2,0]]);
  _csFill("Jack Endries", [[2023,"California","Pac-12",12,0,0,0,35,408,2,0],[2024,"California","ACC",12,0,0,0,56,623,2,0]]);
  _csFill("Dominique Dafney", [[2018,"Iowa","Big Ten",1,0,0,0,1,19,0,0],[2019,"Indiana State","MVFC",10,62,439,7,15,196,1,0]]);
  _csFill("Daniel Helm", [[2014,"Tennessee","SEC",5,0,0,0,6,37,0,0]]);
  _csFill("Tanner Conner", [[2019,"Idaho State","Big Sky",11,0,0,0,46,783,8,0],[2020,"Idaho State","Big Sky",6,0,0,0,34,685,3,0],[2021,"Idaho State","Big Sky",11,4,39,0,42,735,4,0]]);
  _csFill("Tyler Mabry", [[2016,"Buffalo","Mid-American",7,0,0,0,9,95,0,0],[2017,"Buffalo","Mid-American",11,0,0,0,24,242,1,0],[2018,"Buffalo","Mid-American",11,0,0,0,27,230,2,0]]);
  _csFill("Julian Hill", [[2018,"Campbell","Big South",1,0,0,0,1,5,0,0],[2019,"Campbell","Big South",5,0,0,0,6,85,0,0],[2021,"Campbell","Big South",11,1,2,0,34,367,2,0]]);
  _csFill("Lucas Krull", [[2018,"Florida","SEC",5,0,0,0,6,75,0,0,15,0,0,1,1],[2019,"Florida","SEC",2,0,0,0,3,33,0,0,4,0,0,1,1]]);
  _csFill("Nate Adkins", [[2018,"East Tennessee State","Southern",5,0,0,0,5,50,1,0],[2019,"East Tennessee State","Southern",10,0,0,0,25,241,2,0],[2020,"East Tennessee State","Southern",6,0,0,0,10,101,0,0],[2021,"East Tennessee State","Southern",13,0,0,0,33,357,1,0]]);
  _csFill("Qadir Ismail", [[2018,"Villanova","CAA",7,12,-40,0,0,0,0,0,180,1,1,11,29],[2021,"Villanova","CAA",6,0,0,0,11,182,0,0]]);
  _csFill("Ryan Miller", [[2018,"Furman","Southern",7,1,3,0,10,144,0,0],[2019,"Furman","Southern",8,0,0,0,11,237,3,0],[2020,"Furman","Southern",7,2,16,0,15,254,6,0],[2021,"Furman","Southern",11,0,1,0,43,749,7,0]]);
  _csFill("Aidan Quinn", [[2021,"Southern Illinois","MVFC",1,0,0,0,1,16,0,0]]);
  _csFill("Dae'Quan Wright", [[2022,"Virginia Tech","ACC",6,0,0,0,19,208,0,1],[2023,"Virginia Tech","ACC",11,0,0,0,28,366,0,0],[2024,"Ole Miss","SEC",10,0,0,0,27,394,4,0],[2025,"Ole Miss","SEC",14,1,2,0,39,635,5,0]]);
  _csFill("Javon Charles", [[2021,"Illinois State","MVFC",1,0,0,0,1,4,0,0]]);
  _csFill("Justin Holmes", [], [2022,2023,2024,2025]);
  _csFill("Jyrin Johnson", [[2020,"Texas Southern","SWAC",2,0,0,0,9,81,0,0],[2021,"Texas Southern","SWAC",9,0,0,0,30,452,3,0]]);
  _csFill("Miles Kitselman", [[2022,"Alabama","SEC",1,0,0,0,2,18,0,0]]);
  _csFill("Trey Miller", [], [2025]);
  _csFill("Tyler Moore", [[2022,"Iowa State","Big 12",2,0,0,0,4,42,0,0]], [2023,2024,2025]);
  delete COLLEGE_STATS['Christopher Brooks'];  // same player as Chris Brooks above, his BYU year was the only one on file
  delete COLLEGE_STATS['Avery Williams'];  // drafted as a cornerback (2021, pick 183), no offense in college; was listed as an undrafted back

  // === END COLLEGE STATS BACKFILL ===
  // === END MISSING SEASON BACKFILL ===
}
};
