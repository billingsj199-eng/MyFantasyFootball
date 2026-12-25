const {test, expect} = require('@playwright/test');
const fs = require('fs'), os = require('os'), path = require('path');
const {execFileSync} = require('child_process');

// A hurt player shows 0 when he is out, else what he is projected for if he plays, and the same number everywhere
// (Jack 2026-12-25). The export prices him by his chance to play; the rule fenced in app.js undoes that.
// Every number is made up here, so the daily data files cannot change the result.
const ROOT = path.join(__dirname, '..');
const APP = fs.readFileSync(path.join(ROOT, 'app.js'), 'utf8');
const RULE = /^\/\/#rule in-or-out\s*\n([\s\S]*?)^\/\/#endrule in-or-out/m.exec(APP)[1];
const WK = 16;

const row = (full, share=1) => [full, full*1.2, full*.8].map(v => Math.round(v*share*10)/10).concat(20, 20);
const runs = (...full) => full.flatMap(v => row(v).slice(0,3));
// The men, by name: tag = the injury feed, share = how much of a full game the export's number holds.
const MEN = {
  star:     {tag:'Knee, Questionable'},                 // 20% to play
  mate:     {tag:''},                                   // healthy, his number moves with star and doubtful
  doubtful: {tag:'Ankle, Doubtful'},                    // 10%
  reserve:  {tag:'Hamstring, IR'},                      // the export still gives him 50%
  unlikely: {tag:''},                                   // 30% by our own odds, but nobody ruled him out
  limited:  {tag:'Hip, Questionable'},                  // practice report: 80% to play, a little less when he does
  played:   {tag:'Knee, IR'},                           // hurt in this week's game, on IR since
};
const full = {star:15, mate:9, doubtful:7, reserve:8, unlikely:9, limited:10, played:13};
const made = n => ({
  currentWeek: WK, injKd: ['BB'], teamOf: Object.fromEntries(Object.keys(MEN).map(k => [n[k], k==='played' ? 'BB' : 'AA'])),
  weeks: {
    [WK]: {[n.star]:row(15,.2), [n.mate]:row(11), [n.doubtful]:row(7,.1), [n.reserve]:row(8,.5), [n.unlikely]:row(9,.3), [n.limited]:row(10,.72), [n.played]:row(13)},
    [WK+1]: {[n.reserve]:row(8,.6), [n.unlikely]:row(9,.4), [n.mate]:row(9)},
  },
  inj: {
    [n.star]:     {f:WK, t:WK, m:.2, pl:.2},
    [n.doubtful]: {f:WK, t:WK, m:.1, pl:.1},
    [n.reserve]:  {f:WK, t:WK, m:.5, pl:.5, c:{[WK+1]:.6}},
    [n.unlikely]: {f:WK, t:WK, m:.3, pl:.3, c:{[WK+1]:.4}},
    [n.limited]:  {f:WK, t:WK, m:.72, pl:.8},
    [n.played]:   {f:WK, t:WK, m:0, pl:0, src:'out-gameday', kd:1, pd:1},
  },
  // one full set of numbers per combination: everyone in, star out, doubtful out, both out
  qs: {wk:WK, teams:{AA:{q:[n.star,n.doubtful], st:1, bb:{}, v:{[n.star]:runs(15,0,16,0), [n.doubtful]:runs(7,8,0,0), [n.mate]:runs(9,12,10,13)}}}},
});

// Seven real receivers stand in for the men; returns their names.
async function open(page) {
  await page.route('https://**/*', route => route.abort());
  await page.addInitScript(() => localStorage.setItem('mff_seen_intro','1'));
  await page.goto('/#rankings');
  await page.waitForFunction(() => window.BETTING_2026 && window.SIM_PROJ_2026 && window._consensusWeeklyMeta);
  const n = await page.evaluate(({MEN,WK}) => {
    window._weeklyActiveWeek = WK;
    window._weeklyScheduleWeek = () => WK;
    window._isOffseasonNow = () => false;
    window._weeklyLastSettings = {assumeOutFrozenWeek:WK};    // Jack's own out list is in charge of the rankings
    window._weeklyAssumeOutMap = {}; window._weeklyActivatedMap = {};
    window.PRACTICE_2026 = window.WEEKLY_PROJ = null;
    currentVersion = 'jacks'; currentMode = 'weekly'; rankingScoringFmt = 'half';
    const keys = Object.keys(MEN), men = D.filter(d => d.s==='WR' && d.t && !d._retired && clayLookup(d.n)).slice(0,keys.length);
    window._men = {};
    men.forEach((d,i) => {
      d.inj = MEN[keys[i]].tag;
      d._qbOutWeek = d._skillOutWeek = d._kOutWeek = d._roleWeek = d._injPreAct = undefined;
      window._men[keys[i]] = d;
    });
    const live = window._men.played;
    window._liveActualFor = d => d===live ? 6.1 : null;
    return Object.fromEntries(men.map((d,i) => [keys[i], d.n]));
  }, {MEN,WK});
  await page.evaluate(sp => { window.SIM_PROJ_2026 = sp; window._simAvailIdx = null; }, made(n));
  await page.evaluate(RULE);
  return n;
}
// {man: number}, where = 'column' (rankings), 'card' (player card), 'log' (card's week by week) or 'home' (home, My Teams, Start/Sit)
const show = (page, where) => page.evaluate(({where,WK}) => {
  const read = {
    column: d => _displayProjPpg(d),
    card: d => window._weeklyAdjustPpg(d, adjProjPpg(d), {}),
    home: d => window._weeklyAdjustPpg(d, adjProjPpg(d), {mt:true}),
    log: d => (_simProjRow(d, WK) || [null])[0],
  }[where];
  return Object.fromEntries(Object.entries(window._men).map(([k,d]) => [k, Math.round(read(d)*10)/10]));
}, {where,WK});

test('a hurt player shows his full number or 0, the same on the list, the card and the log', async ({page}) => {
  await open(page);
  // Doubtful alone waits for Jack's call on the rankings.
  const want = {...full, reserve:0};
  for (const where of ['column','card','log']) expect(await show(page, where), where).toEqual(want);
});

test('home, My Teams and Start/Sit: doubtful is out and his teammates follow', async ({page}) => {
  await open(page);
  expect(await show(page, 'home')).toEqual({...full, star:16, mate:10, doubtful:0, reserve:0});
});

test("Jack's out list puts a player at 0 on the rankings only", async ({page}) => {
  const n = await open(page);
  await page.evaluate(({name,WK}) => { window._weeklyAssumeOutMap = {[WK]:[name]}; }, {name:n.star,WK});
  for (const where of ['column','card','log']) expect(await show(page, where), where).toEqual({...full, star:0, mate:12, doubtful:8, reserve:0});
  expect((await show(page, 'home')).star).toBe(16);
});

test('a player hurt in this week\'s game keeps the number he went in with', async ({page}) => {
  await open(page);
  expect((await show(page, 'column')).played).toBe(13);
  await page.evaluate(() => { window._liveActualFor = () => null; });    // the same tag on a man who did not play
  expect((await show(page, 'column')).played).toBe(0);
});

test('no "Why this projection" under a 0', async ({page}) => {
  await open(page);
  const has = await page.evaluate(WK => {
    window._weeklyLastSettings = {};     // the week is not locked to Jack's list yet: under 50% by our own odds = 0
    window._PROJ_WHY = {week:WK, players:Object.fromEntries(Object.values(window._men).map(d => [d.n, {c:[9,9,9], p:[9,9,9], s:[]}]))};
    return ['mate','limited','unlikely','reserve'].map(k => buildWeeklyCardView(window._men[k]).includes('Why this projection'));
  }, WK);
  expect(has).toEqual([true, true, false, false]);
});

test('later weeks: likely back = full number, not likely = 0', async ({page}) => {
  await open(page);
  const got = await page.evaluate(wk => ['reserve','unlikely','mate'].map(k => _simProjRow(window._men[k], wk)[0]), WK+1);
  expect(got).toEqual([8, 0, 9]);
});

test('the published file the helpers read says what home says', async ({page}) => {
  const n = await open(page), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mff-proj-'));
  try {
    const file = path.join(dir, 'data', 'sim_proj_2026.json'), raw = JSON.stringify(made(n));
    const publish = app => {
      fs.writeFileSync(path.join(dir, 'app.js'), app);
      fs.writeFileSync(file, raw);
      execFileSync(process.execPath, [path.join(ROOT, 'scripts', 'in_or_out_json.js'), dir]);
      return fs.readFileSync(file, 'utf8');
    };
    fs.mkdirSync(path.dirname(file));
    fs.writeFileSync(path.join(dir, 'data', 'weekly_stats_active.js'), 'const WEEKLY_STATS_ACTIVE = ' + JSON.stringify({[n.played]:{seasons:{2026:[{wk:WK,fpts:6.1}]}}}) + ';');
    fs.writeFileSync(path.join(dir, 'data', 'injury_updates.js'), 'window.INJURY_UPDATES = ' + JSON.stringify({players:Object.fromEntries(Object.keys(MEN).filter(k => MEN[k].tag).map(k => [n[k], MEN[k].tag]))}) + ';');
    const got = JSON.parse(publish(RULE_FILE));
    expect(Object.fromEntries(Object.keys(MEN).map(k => [k, got.weeks[WK][n[k]][0]]))).toEqual(await show(page, 'home'));
    expect([got.weeks[WK+1][n.reserve][0], got.weeks[WK+1][n.unlikely][0]]).toEqual([8, 0]);
    // no rule to be found: the file goes out as the export wrote it
    expect(publish('// nothing here')).toBe(raw);
  } finally { fs.rmSync(dir, {recursive:true, force:true}); }
});
const RULE_FILE = '//#rule in-or-out\n' + RULE + '//#endrule in-or-out\n';
