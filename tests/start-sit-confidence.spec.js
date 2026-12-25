const { test, expect } = require('@playwright/test');

// The FLEX line above the Start/Sit cards: the chance that the top open RB / WR / TE outscores the next one.
// Every number is made up here, so the daily data files cannot change the result.
const WK = 16;
const line = page => page.locator('#sstConfidence');

// Five real players of five teams stand in. Returns their names: rb, wr, wr2, te, qb.
async function open(page) {
  await page.route('https://**/*', r => r.abort());
  await page.addInitScript(() => localStorage.setItem('mff_seen_intro', '1'));
  await page.goto('/#startsit');
  await page.waitForFunction(() => window.SIM_PROJ_2026 && typeof window._sstChoose === 'function');
  return page.evaluate(WK => {
    const teams = new Set(['HOU']);   // everybody plays HOU unless a test says otherwise
    const men = ['RB', 'WR', 'WR', 'TE', 'QB'].map(s => {
      const d = D.find(d => d.s === s && d.t && !d._retired && !d.rm && !d.devy && !teams.has(teamAbbr(d.t)));
      teams.add(teamAbbr(d.t));
      return d;
    });
    window._fx = {};
    window._weeklyActiveWeek = WK;
    window.getNflScheduleForTeam = t => ({ [WK]: window._fx.sched?.[t] || { opp: 'HOU', home: true } });
    window._liveGameFor = d => window._fx.live?.[d.n] || null;
    window._weeklyAdjustPpg = (d, base, meta) => {
      if (meta) meta.src = window._fx.src?.[d.n] || 'sim';
      return window._fx.proj?.[d.n] ?? null;
    };
    window._fxTeam = Object.fromEntries(men.map(d => [d.n, teamAbbr(d.t)]));
    return men.map(d => d.n);
  }, WK);
}

// The players on the page and everything the line looks at: proj {name: points}, tag {name: injury tag},
// inj (the sim file's own injury list), src, live, sched.
async function show(page, proj, more = {}) {
  await page.evaluate(({ proj, more, WK }) => {
    window._fx = { proj, ...more };
    window.SIM_PROJ_2026 = { ...window.SIM_PROJ_2026, season: 2026, currentWeek: more.simWeek || WK, inj: more.inj || {} };
    Object.keys(proj).forEach(n => {
      const d = D.find(p => p.n === n);
      if (d) d.inj = more.tag?.[n] || '';
    });
    window._sstChoose(Object.keys(proj));
  }, { proj, more, WK });
  await expect(page.locator('#sstGrid .sst-card')).toHaveCount(Object.keys(proj).length);
}

test('gives the odds between the two best open FLEX players, in every scoring format', async ({ page }) => {
  const [rb, wr, wr2, te, qb] = await open(page);
  await show(page, { [rb]: 12, [wr]: 11.5 });
  await expect(line(page)).toHaveText(`Toss-up · ${rb} has about a 52% chance to outscore ${wr}.`);
  // the quarterback and the third man stay out of it
  await show(page, { [rb]: 12, [te]: 6, [wr2]: 20, [qb]: 25 });
  await expect(line(page)).toHaveText(`FLEX · ${wr2} has about a 74% chance to outscore ${rb}.`);
  await page.locator('#sstFmt [data-fmt="half"]').click();
  await expect(line(page)).toContainText('about a 75% chance');
  await page.locator('#sstFmt [data-fmt="std"]').click();
  await expect(line(page)).toContainText('about a 76% chance');
  await page.locator('#sstFmt [data-fmt="ppr"]').click();
  await show(page, { [rb]: 22, [wr]: 9 });
  await expect(line(page)).toHaveText(`FLEX · ${rb} has about an 85% chance to outscore ${wr}.`);
  await show(page, { [rb]: 30, [wr]: 6 });
  await expect(line(page)).toHaveText(`FLEX · ${rb} has a strong edge over ${wr}.`);
  await show(page, { [rb]: 14, [wr]: 14 });
  await expect(line(page)).toHaveText(`Toss-up · ${rb} and ${wr} have the same projection.`);
});

test('uses the same words as the cards at a gap of one point', async ({ page }) => {
  const [rb, wr] = await open(page);
  const card = page.locator('#sstGrid .sst-verdict-lbl').nth(1);
  await show(page, { [rb]: 16.4, [wr]: 15.4 });
  await expect(card).toHaveText('TOSS-UP');
  await expect(line(page)).toContainText('Toss-up');
  await show(page, { [rb]: 12, [wr]: 11 });
  await expect(card).toHaveText('SIT');
  await expect(line(page)).toContainText('FLEX');
});

test('marks a questionable player and leaves out one who is not playing', async ({ page }) => {
  const [rb, wr, wr2] = await open(page);
  const two = { [rb]: 12, [wr]: 11.5 };
  await show(page, two, { tag: { [rb]: 'Ankle, Questionable' } });
  await expect(line(page)).toHaveText(`Toss-up · ${rb} (if active) has about a 52% chance to outscore ${wr}.`);
  // only the sim file knows about him, under another spelling
  await show(page, two, { inj: { [wr.toUpperCase()]: { f: WK, t: WK, m: .8, pl: .9 } } });
  await expect(line(page)).toHaveText(`Toss-up · ${rb} has about a 52% chance to outscore ${wr} (if active).`);
  // hurt earlier in the season, fine now
  await show(page, two, { inj: { [wr]: { f: 3, t: 5, m: 0, pl: 0 } } });
  await expect(line(page)).toHaveText(`Toss-up · ${rb} has about a 52% chance to outscore ${wr}.`);
  await show(page, { ...two, [wr2]: 0 }, { src: { [wr2]: 'out' }, tag: { [wr2]: 'Knee, IR' } });
  await expect(line(page)).toHaveText(`Toss-up · ${rb} has about a 52% chance to outscore ${wr}.`);
  await show(page, { [rb]: 12, [wr2]: 0 }, { src: { [wr2]: 'out' }, tag: { [wr2]: 'Knee, IR' } });
  await expect(line(page)).toBeEmpty();
  await show(page, two, { tag: { [wr]: 'Knee, Doubtful' } });
  await expect(line(page)).toBeEmpty();
});

test('stays silent when there is nothing to compare', async ({ page }) => {
  const [rb, wr, wr2, , qb] = await open(page);
  const two = { [rb]: 12, [wr]: 11.5 }, shown = () => expect(line(page)).toContainText('52% chance');
  await show(page, two);
  await shown();
  await page.locator('#sstClear').click();
  await expect(line(page)).toBeEmpty();
  await show(page, two);
  await shown();
  await page.locator('#sstGrid .sst-x').first().click();
  await expect(line(page)).toBeEmpty();
  // two players of one game, a bye, a game under way, a number that is not the sim's, last week's sims
  const team = await page.evaluate(() => window._fxTeam);
  for (const more of [
    { sched: { [team[rb]]: { opp: team[wr], home: true }, [team[wr]]: { opp: team[rb], home: false } } },
    { sched: { [team[wr]]: { bye: true } } },
    { live: { [wr]: { st: 'in', tag: 'Q2' } } },
    { src: { [wr]: 'consensus' } },
    { simWeek: WK - 1 },
  ]) {
    await show(page, two, more);
    await expect(line(page)).toBeEmpty();
  }
  await show(page, { [rb]: 12, [qb]: 20 });
  await expect(line(page)).toBeEmpty();
  // once a game has kicked off, the line moves on to the two who are still open
  await show(page, { ...two, [wr2]: 25 }, { live: { [wr2]: { st: 'in', tag: 'Q2' } } });
  await shown();
});

test('fits a small phone', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  const [rb, wr] = await open(page);
  await show(page, { [rb]: 22, [wr]: 9 }, { tag: { [rb]: 'Ankle, Questionable', [wr]: 'Knee, Questionable' } });
  await expect(line(page)).toContainText('(if active)');
  expect(await line(page).evaluate(el => el.getBoundingClientRect().right <= innerWidth && document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
