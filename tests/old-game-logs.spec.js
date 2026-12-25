const {test, expect} = require('@playwright/test');

// The game logs of 1970-1998 (data/weekly_stats_1970s/80s/90s.js) on cards, in Compare and in the games.
// Every number here is in the record books, so the daily data cannot change the result.
const OLD_FILES = /weekly_stats_19\d0s\.js/;

test.beforeEach(async ({page}) => {
  await page.route('https://**/*', route => route.abort());
  await page.addInitScript(() => localStorage.setItem('mff_seen_intro','1'));
});

// A visitor finds a legend through the search, which has the retired players in. The page opens the card named in
// its address 1.2 s after loading, so a card opened before that opens twice.
async function open(page, hash='') {
  await page.goto('/' + hash);
  await page.waitForTimeout(1300);
  await page.waitForFunction(() => window._loadRetiredData && window._loadWeeklyLegacy && typeof openPlayerCard === 'function');
  await page.evaluate(() => window._loadRetiredData());
}
// Keeps the old files back until the returned function is called.
async function holdOldGames(page) {
  let release;
  const gate = new Promise(done => { release = done; });
  await page.route(OLD_FILES, async route => { await gate; await route.continue(); });
  return release;
}
const card = (page, name) => page.evaluate(n => openPlayerCard(D.find(d => d.n === n)), name);
const games = page => page.locator('#gameLogContent');
const rows = page => games(page).locator('tbody tr').evaluateAll(trs => trs.map(tr => [...tr.cells].map(c => c.textContent.trim())));
// One season of a card: {head, weeks: {week: {column: text}}, total: {column: text}, notes: [lines across the table]}
async function season(page, year) {
  await page.locator('#glYearSelect').selectOption(year);
  await expect(games(page)).not.toContainText('Loading games');
  const head = await games(page).locator('thead th').allTextContents(), out = {weeks:{}, notes:[]};
  for (const r of await rows(page)) {
    if (r.length < 5) { out.notes.push(r[0]); continue; }
    const named = Object.fromEntries(head.map((h,i) => [h.trim(), r[i]]));
    if (/^\d+$/.test(r[0])) out.weeks[r[0]] = named; else if (!out.total) out.total = named;
  }
  return out;
}

test('A legend\'s card holds the place of his games and then shows them', async ({page}) => {
  await page.setViewportSize({width:390, height:844});
  const release = await holdOldGames(page);
  await open(page);
  await card(page, 'Barry Sanders');
  await expect(games(page)).toContainText('Loading games');
  await expect(page.locator('#glYearSelect')).toHaveValue('1998');
  await page.waitForFunction(() => document.fonts.status === 'loaded');
  const height = () => page.locator('#cardLogsView').evaluate(el => Math.round(el.getBoundingClientRect().height));
  await page.waitForTimeout(600);   // the card's opening movement
  const before = await height();
  expect(before).toBeGreaterThan(300);
  release();
  await expect(games(page)).not.toContainText('Loading games');
  await expect.poll(height).toBe(before);   // (0 while the card is being put together again)
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  const best = await season(page, '1997');
  expect([best.total['CAR'], best.total['RUSH YDS']]).toEqual(['335', '2053']);
  expect(Object.values(best.weeks).filter(g => +g['RUSH YDS'] >= 100)).toHaveLength(14);   // still the record
});

test('What the old box scores left out is a dash, and a strike is named', async ({page}) => {
  await open(page);
  await card(page, 'Walter Payton');
  const payton = await season(page, '1977');
  expect([payton.total['CAR'], payton.total['RUSH YDS'], payton.weeks['10']['RUSH YDS']]).toEqual(['339', '1852', '275']);
  expect([payton.total['TGT'], payton.total['TGT%'], payton.total['FL'], payton.weeks['10']['TGT']]).toEqual(['—', '—', '—', '—']);
  expect(payton.weeks['10']['RUSH%']).toBe('63.5%');   // his share of the team's carries is known: 40 of 63
  await expect(games(page)).toContainText('Lost fumbles are missing before 1994');

  await card(page, 'Jerry Rice');
  const rice = await season(page, '1987');
  expect(rice.notes).toContain('NO GAMES IN WEEK 3 (PLAYERS ON STRIKE)');
  expect(rice.weeks['3']).toBeUndefined();
  expect([rice.total['TGT'], rice.total['REC'], rice.total['TD']]).toEqual(['112', '65', '23']);
  const later = await season(page, '1995');
  expect([later.total['REC'], later.total['REC YDS'], later.total['FL']]).toEqual(['122', '1848', '3']);
  await expect(games(page)).not.toContainText('Lost fumbles are missing');

  await card(page, 'Dan Fouts');
  expect((await season(page, '1982')).notes).toContain('NO GAMES IN WEEKS 3-10 (PLAYERS ON STRIKE)');
});

test('A season somebody picked stays picked when the old games arrive', async ({page}) => {
  const release = await holdOldGames(page);
  await open(page);
  await card(page, 'Jerry Rice');
  await expect(games(page)).not.toContainText('Loading');   // his games since 1999 are in
  await page.locator('#glYearSelect').selectOption('1995');
  await expect(games(page)).toContainText('Loading games');
  release();
  await expect(games(page)).toContainText('1848');
  await expect(page.locator('#glYearSelect')).toHaveValue('1995');
  await page.evaluate(() => _reopenCardInPlace(window._cardOpenD));   // what a small extra file does when it lands
  await expect(page.locator('#glYearSelect')).toHaveValue('1995');
  await expect(games(page)).toContainText('1848');
});

test('The old games fill gaps and change nothing that was there', async ({page}) => {
  const asked = [];
  page.on('request', r => { if (OLD_FILES.test(r.url())) asked.push(r.url()); });
  await open(page, '#games');
  await page.waitForFunction(() => typeof window._gwInitPool === 'function');
  const today = await page.evaluate(async () => {
    await window._loadWeeklyData();
    const d = D.filter(d => !d._retired && d.s === 'RB' && d.career && d.career.length > 2 && hasWeeklyData(d))[0];
    openPlayerCard(d);
    return d.n;
  });
  await expect(games(page)).not.toContainText('Loading');
  expect(asked).toEqual([]);   // 1.5 MB that only a legend needs

  const look = () => page.evaluate(today => {
    const table = (n, mode) => {
      const box = document.createElement('div');
      box.innerHTML = buildCareerTable(D.find(d => d.n === n), 'ppr', mode);
      return [...box.querySelectorAll('tr')].map(tr => [...tr.children].map(c => c.textContent.trim()));
    };
    window._gwInitPool();
    const names = ['Warren Moon', 'Barry Sanders', 'Tim Brown', 'Marcus Allen', 'Emmitt Smith', 'Steve Young'];
    return {
      legends: names.flatMap(n => ['season', 'ppg'].map(m => table(n, m))),
      today: table(today, 'season'),
      pools: [window._gwGetPoolCurrent(), window._gwGetPool2010s()].map(p => p.map(x => [x.name, x.team, x.bestSzn, x.bestWk])),
    };
  }, today);
  const before = await look();
  await page.evaluate(() => window._loadWeeklyLegacy());
  const after = await look();
  expect(after.today).toEqual(before.today);
  expect(after.pools).toEqual(before.pools);
  let filled = 0;
  before.legends.forEach((t, i) => t.forEach((r, j) => r.forEach((cell, k) => {
    const now = after.legends[i][j][k];
    if (cell === '—' && now !== '—') filled++; else expect(now).toBe(cell);
  })));
  expect(filled).toBeGreaterThan(50);
  expect(before.legends[0].some(r => r.includes('HOU'))).toBe(true);   // Warren Moon was an Oiler, not a Titan
});

test('Two players with one name keep their own games', async ({page}) => {
  await open(page, '#games');
  // Irving Fryar, Anthony Miller of the Chargers and Andre Rison were ahead of Sterling Sharpe that week. The site
  // knows a later Anthony Miller, so the Charger's games are in no player's log, but they count for the ranks.
  await card(page, 'Sterling Sharpe');
  const sharpe = await season(page, '1992');
  expect(await page.evaluate(() => WEEKLY_STATS['Anthony Miller'].seasons[1992])).toBeUndefined();
  expect(sharpe.weeks['5']['RK']).toBe('4');

  // The 1986 Lions in the Fantasy Game: their back James Jones, not the Packers' receiver of 2007.
  await page.keyboard.press('Escape');
  await page.locator('.games-tab[data-games-tab=fantasygame]').evaluate(tab => tab.click());
  await page.locator('#fgModeWeek').evaluate(b => b.click());
  await page.locator('#fgYearSelect').selectOption('1986');
  await page.locator('#fgCheatBtn').evaluate(b => b.click());   // shows each player's points
  await expect(page.locator('#fgStartBtn')).toBeEnabled();
  await page.evaluate(() => {
    const random = Math.random;
    Math.random = () => 8.5/28;                                 // the Lions, ninth of the 28 teams of 1986
    document.getElementById('fgStartBtn').click();
    Math.random = random;
  });
  await page.locator('#fgSpinnerStop').click();
  await expect(page.locator('#fgTeamName')).toHaveText('DETROIT LIONS');
  const jones = page.locator('.fg-player-card', {hasText:'James Jones'});
  await expect(jones).toHaveCount(1);
  await expect(jones.locator('.fg-pc-score')).toHaveText('33.3');
});

test('Compare counts the old games for legends and only for them', async ({page}) => {
  await open(page, '#compare');
  const stats = () => page.locator('#compareGrid .cmp-fullstats').evaluateAll(boxes => boxes.map(b => [...b.querySelectorAll('tbody tr')].map(r => [...r.children].map(c => c.textContent.trim()).join(' '))));
  const today = await page.evaluate(async () => {
    await window._loadWeeklyData();
    const names = D.filter(d => !d._retired && ['RB','WR'].includes(d.s) && d.myRank && d.career && d.career.length > 2).slice(0,2).map(d => d.n);
    window._cmpResume(names);
    return names;
  });
  await expect(page.locator('#compareGrid .cmp-fullstats')).toHaveCount(2);
  const before = await stats();
  await page.evaluate(() => window._cmpResume(['Barry Sanders', 'Jerry Rice']));
  await expect(page.locator('#compareGrid .cmp-fullstats').first()).toContainText('153');
  const [barry, rice] = await stats();
  expect(barry).toContain('GP 153 ');
  expect(barry.find(x => x.startsWith('Rush Yds'))).toBe('Rush Yds 99.8 (1)');   // nobody since 1970 had more
  expect(barry.find(x => x.startsWith('Targets'))).toBe('Targets — —');
  expect(rice.find(x => x.startsWith('GP'))).toBe('GP 298 ');
  // Raiders together from 1988 to 1992, though their career lines write the club in two ways (LV, RAI)
  expect(await page.evaluate(() => {
    const st = _cmpSplitSt('Marcus Allen');
    st.mate = 'Tim Brown'; st.side = 'with';
    const box = document.createElement('div');
    box.innerHTML = _cmpFullStatsHtml('Marcus Allen');
    st.mate = null; st.side = 'both';
    return box.querySelector('.cmp-stats-desc').textContent;
  })).toContain('52G');
  await page.evaluate(names => window._cmpResume(names), today);
  await expect.poll(stats).toEqual(before);
});

test('Single-game trivia boards still start in 1999', async ({page}) => {
  await open(page, '#games');
  await page.evaluate(async () => {
    await window._loadWeeklyLegacy();
    window.switchPage('trivia');
    await window._ensureChunk('trivia');
    window._triviaEntryPick('library');
    await window._triviaLibraryPlay({type:'game', stat:'ry', era:'all', pos:['QB','RB','WR','TE'], count:25});
    window._triviaRevealAll();
  });
  const board = page.locator('#triviaBoardArea');
  await expect(board).toContainText('Adrian Peterson');   // 296 yards in 2007
  await expect(board).not.toContainText('Walter Payton'); // 275 in 1977
  await expect(board).not.toContainText('Simpson');       // 273 in 1976
});
