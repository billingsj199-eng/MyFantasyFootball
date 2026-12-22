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
  // Christian Watson: a Tennessee Tech player's row was blocking the real North Dakota State seasons in patch 1.
  _csSet('Christian Watson', [{yr:2019,tm:"North Dakota State",conf:"MVFC",gp:10,rec:7,rcy:85,rctd:0,fpts:12.0},
    {yr:2020,tm:"North Dakota State",conf:"MVFC",gp:6,rec:22,rcy:360,rctd:4,fpts:71.0},
    {yr:2021,tm:"North Dakota State",conf:"MVFC",gp:12,ra:21,ry:152,rtd:1,rec:43,rcy:800,rctd:7,fpts:164.7}]);
  delete COLLEGE_STATS['Kyle Williams (WSU)'];  // second copy of Kyle Williams (2025, pick 69), graded 81 with no draft slot

  // === END COLLEGE STATS BACKFILL ===
  // === END MISSING SEASON BACKFILL ===
}
};
