const {test, expect} = require('@playwright/test');

// The label under a player's opponent on the WEEKLY board while his game is on ("LIVE Q4 1:16 · 10.1") or over
// ("FINAL · 14.3"). On phones that column is 40px wide: the whole label ran off the screen, so there it is the
// clock or FINAL alone, and the points stand beside it. The games are made up and come through the site's own feed.
const WK = 16;
const KICK = '2026-12-27T18:00:00Z';
const clock = (period, displayClock, name='') => ({type:{state:'in', name}, period, displayClock});
const PRE = {type:{state:'pre'}}, OVER = {type:{state:'post'}, period:4, displayClock:'0:00'};
// Q4 10:00 is the widest a clock can get.
const STATES = [clock(4,'10:00'), clock(2,'14:59'), clock(2,'0:00','STATUS_HALFTIME'), clock(5,'1:16'), OVER, PRE];
const POINTS = [10.1, 45.6, 0, -1.2, 14.3];

// Opens the board as a first-time visitor gets it. Six of the first players each get their own game, not started yet.
async function open(page, width) {
  await page.setViewportSize({width, height:844});
  await page.clock.install({time:new Date('2026-12-27T19:20:00Z')});
  await page.addInitScript(() => localStorage.setItem('mff_seen_intro','1'));
  await page.route('https://**/*', route => route.abort());
  const feed = {states: STATES.map(() => PRE), men: [], pointsAt: 1};
  await page.route('**/liveNfl', async route => route.fulfill({json: {
    at: await page.evaluate(() => Date.now()), year: 2026, week: {number: WK}, pointsAt: feed.pointsAt,
    points: feed.men.filter((_, i) => POINTS[i] !== undefined)
      .map((man, i) => ({name: man.n, team: man.team, ppr: POINTS[i], half: POINTS[i], std: POINTS[i]})),
    events: feed.men.map((man, i) => ({date: KICK, competitions: [{status: feed.states[i], competitors: [
      {homeAway:'home', team:{abbreviation: man.team}, score: 21}, {homeAway:'away', team:{abbreviation: 'V'+i}, score: 17}]}]})),
  }}));
  await page.goto('/#rankings');
  await page.waitForFunction(() => window.BETTING_2026 && window.SIM_PROJ_2026 && window._consensusWeeklyMeta);
  await page.evaluate(WK => { window._weeklyActiveWeek = window._weeklyPublishedWeek = WK; window._weeklyAdminCheck(); }, WK);
  await expect(page.locator('body')).toHaveClass(/format-weekly/);
  await expect.poll(() => page.locator('#tbody tr[data-idx]').count()).toBeGreaterThan(20);
  feed.men = await page.evaluate(count => {
    const teams = new Set();
    return [...document.querySelectorAll('#tbody tr[data-idx]')].map(tr => D[+tr.dataset.idx])
      .filter(d => d.s !== 'DST' && !teams.has(teamAbbr(d.t)) && teams.add(teamAbbr(d.t)))
      .slice(0, count).map(d => ({n: d.n, team: teamAbbr(d.t), idx: D.indexOf(d)}));
  }, STATES.length);
  expect(feed.men).toHaveLength(STATES.length);
  await next(page);
  await expect.poll(() => page.evaluate(() => Object.keys(window._liveWeekState.games).length)).toBe(STATES.length * 2);
  return feed;
}

const row = (page, man) => page.locator(`#tbody tr[data-idx="${man.idx}"]`);
const label = (page, man) => row(page, man).locator('.opp-cell .wk-live');
const next = page => page.clock.fastForward(31000);   // the page asks for the scores every 30 seconds
const heights = (page, men) => page.evaluate(men => men.map(m => document.querySelector(`#tbody tr[data-idx="${m.idx}"]`).getBoundingClientRect().height), men);
// The first game's clock moves on. Only the label's text may change: rebuilding the rows would lose a tap in progress.
async function tick(page, feed) {
  await row(page, feed.men[0]).evaluate(tr => { tr.sameRow = true; });
  feed.states = [clock(4,'9:31'), ...STATES.slice(1)];
  await next(page);
  await expect(label(page, feed.men[0])).toHaveText('LIVE Q4 9:31 · 10.1');   // with the parts a phone hides
  expect(await row(page, feed.men[0]).evaluate(tr => tr.sameRow)).toBe(true);
}

test('on phones the label is the clock or FINAL alone, whole, readable and always the same size', async ({page}) => {
  const feed = await open(page, 390);
  const before = {};
  for (const width of [320, 360, 390, 600]) {
    await page.setViewportSize({width, height:844});
    before[width] = await heights(page, feed.men);
  }
  feed.states = STATES;
  feed.pointsAt++;
  await next(page);
  await expect(label(page, feed.men[4])).toHaveClass(/wk-live-post/);
  for (const width of [320, 360, 390, 600]) {
    await page.setViewportSize({width, height:844});
    const got = await page.evaluate(men => men.map(m => {
      const el = document.querySelector(`#tbody tr[data-idx="${m.idx}"] .opp-cell .wk-live`), text = document.createRange();
      text.selectNodeContents(el);
      const pill = el.getBoundingClientRect(), t = text.getBoundingClientRect(), card = el.closest('tr').getBoundingClientRect();
      return {says: el.checkVisibility() ? el.innerText.trim() : '', wide: Math.round(pill.width*10)/10, size: parseFloat(getComputedStyle(el).fontSize),
        inCard: pill.left >= card.left && pill.right <= card.right && pill.right <= innerWidth && pill.bottom <= card.bottom,
        fits: t.left >= pill.left+1 && t.right <= pill.right-1};
    }), feed.men);
    expect(got.map(l => l.says), `at ${width}px`).toEqual(['Q4 10:00', 'Q2 14:59', 'HALF', 'OT 1:16', 'FINAL', '']);   // no kickoff times on phones
    const shown = got.slice(0, 5);
    expect(shown.filter(l => !l.inCard || !l.fits || l.size < 11), `cut off or too small at ${width}px`).toEqual([]);
    expect(new Set(shown.map(l => l.wide)).size, `sizes at ${width}px`).toBe(1);
    expect(await heights(page, feed.men), `the rows keep their height at ${width}px`).toEqual(before[width]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  }
  // The points the label leaves out stand in the same row.
  await expect(row(page, feed.men[0]).locator('.wk-scored')).toContainText('10.1');
  await expect(row(page, feed.men[4]).locator('.wk-scored')).toContainText('14.3');
  // A running clock keeps it short.
  await tick(page, feed);
  expect(await label(page, feed.men[0]).evaluate(el => el.innerText.trim())).toBe('Q4 9:31');
});

test('on desktop it has everything, and a running clock changes it without rebuilding the row', async ({page}) => {
  const feed = await open(page, 1440), [man] = feed.men;
  await expect(label(page, man)).toHaveText(/^Sun /);   // kickoff time
  feed.states = STATES;
  feed.pointsAt++;
  await next(page);
  await expect(label(page, man)).toHaveText('LIVE Q4 10:00 · 10.1');
  await expect(label(page, feed.men[2])).toHaveText('LIVE HALF · 0.0');
  await expect(label(page, feed.men[3])).toHaveText('LIVE OT 1:16 · -1.2');
  await expect(label(page, feed.men[4])).toHaveText('FINAL · 14.3');
  await tick(page, feed);
  await expect(label(page, man)).toHaveAttribute('title', /Q4 9:31 · vs V0 21–17 · 10\.1 pts so far/);
});

test('Start/Sit has room for the whole label on a small phone', async ({page}) => {
  const feed = await open(page, 320), [man] = feed.men;
  feed.states = STATES;
  feed.pointsAt++;
  await next(page);
  await page.evaluate(n => { switchPage('startsit'); window._sstChoose([n]); }, man.n);
  const chip = page.locator('#sstGrid .sst-card .wk-live');
  await expect(chip).toHaveText('LIVE Q4 10:00 · 10.1');
  expect(await chip.evaluate(el => el.innerText)).toBe('LIVE Q4 10:00 · 10.1');
  expect(await chip.evaluate(el => el.getBoundingClientRect().right <= Math.min(innerWidth, el.closest('.sst-card').getBoundingClientRect().right))).toBe(true);
});
