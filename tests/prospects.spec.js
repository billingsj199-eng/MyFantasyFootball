const {test, expect} = require('@playwright/test');

const split = process.env.MFF_SPLIT === '1';
const logs = page => page.locator('script[src*="college_weekly_1."],script[src*="college_weekly_2."],script[src*="college_weekly_3."]');

async function openProspects(page, width) {
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.setViewportSize({width, height:850});
  await page.route('https://**/*', r => r.abort());
  await page.addInitScript(() => {
    localStorage.setItem('mff_seen_intro','1');
    localStorage.setItem('mff_board_mode','redraft');
  });
  await page.goto('/#prospect');
  await page.waitForFunction(() => window._pmBuiltData?.().length > 100 && document.querySelectorAll('#pmTbody tr').length > 10);
  return errors;
}

for (const width of [390,1440]) {
  test('Prospects preserves scores, filters and player logs at ' + width + 'px', async ({page}) => {
    const errors = await openProspects(page, width);
    if (split) {
      await expect(logs(page)).toHaveCount(0);
      expect(await page.evaluate(() => Object.keys(window._collegeGamesPlayed).length)).toBeGreaterThan(1000);
    }
    // Exercise the member display on localhost only.
    expect(new URL(page.url()).hostname).toBe('127.0.0.1');
    await page.evaluate(() => { window.hasPremium = () => true; window._authCurrentUser = {uid:'fixture'}; });
    const row = page.locator('#pmTbody [data-pmplayer="Ashton Jeanty"]');
    await page.locator('[data-pmpos="RB"]').click();
    await expect(page.locator('[data-pmpos="RB"]')).toHaveClass(/active/);
    await page.selectOption('#pmDraftClassFilter','2025');
    await page.fill('#pmSearch','Jeanty');
    await expect(row).toBeVisible();
    const compare = page.locator('#pmTbody [data-pmcmp="Ashton Jeanty"]');
    await compare.click();
    await page.locator('#pmToggle').click();
    await expect(compare).toHaveClass(/selected/);
    await compare.click();
    await expect(compare).not.toHaveClass(/selected/);
    for (const score of ['half','std','ppr']) {
      await page.locator('[data-pmscoring="'+score+'"]').click();
      await expect(row).toBeVisible();
    }
    if (split) await expect(logs(page)).toHaveCount(0);
    const snapshot = () => page.evaluate(() => window._pmBuiltData().map(p => [p.name,p.pos,p.gp,p.bestPpg,p.jm,p.jmFloor,p.jmCeil]));
    const before = await snapshot();
    await row.click();
    await expect(page.locator('#cardClose')).toBeVisible();
    await page.waitForFunction(() => window._collegeWeeklyReady);
    await expect(logs(page)).toHaveCount(3);
    await page.locator('#playerCard [data-cardview="prospect"]').click();
    await page.locator('#playerCard [data-cclmode="weekly"]').click();
    await expect(page.locator('#cclYearSelect')).toBeVisible();
    await expect(page.locator('#collegeLogContent tr').nth(2)).toBeVisible();
    await page.locator('#cardClose').click();
    await page.evaluate(() => { window._jmClearCache(); window._pmRebuildSync(); });
    expect(await snapshot()).toEqual(before);
    expect(errors).toEqual([]);
  });
}

test('Prospects still scores from game logs if the counts file is unavailable', async ({page}) => {
  test.skip(!split,'Local unsplit builds always use full logs');
  await page.route('**/college_games_played.js*',r => r.abort());
  const errors = await openProspects(page, 390);
  await expect(logs(page)).toHaveCount(3);
  expect(await page.evaluate(() => window._collegeWeeklyReady)).toBe(true);
  expect(errors).toEqual([]);
});

test('College mode after Prospects waits for weekly clues', async ({page}) => {
  const errors = await openProspects(page, 390);
  await page.evaluate(() => switchPage('games'));
  await page.waitForFunction(() => window.MffArcade);
  await page.click('[data-games-tab="guesswho"]');
  await page.click('#gwModeCollege');
  await page.waitForFunction(() => window._collegeWeeklyReady && window._gwGetPoolCollege?.()?.length > 100);
  await expect(page.locator('#gwInput')).toBeEnabled();
  await expect(logs(page)).toHaveCount(3);
  expect(errors).toEqual([]);
});

test('Drafted players and transfers carry all their college seasons', async ({page}) => {
  const errors = await openProspects(page, 1440);
  const got = await page.evaluate(() => {
    const out = {};
    window._pmBuiltData().forEach(p => { (out[p.name] = out[p.name] || []).push([p.pos, p.draftYr, p.dr, p.numSeasons]); });
    return out;
  });
  // [position, draft class, pick, college seasons] - each one listed exactly once.
  const want = {
    'Mike Williams': ['WR', 2017, 7, 4], 'Adam Shaheen': ['TE', 2017, 45, 3], 'Chad Kelly': ['QB', 2017, 253, 3],
    "De'Angelo Henderson Sr.": ['RB', 2017, 203, 4], 'Trenton Cannon': ['RB', 2018, 204, 4], 'Justin Watson': ['WR', 2018, 144, 4],
    "La'Mical Perine": ['RB', 2020, 120, 4], 'Zach Evans': ['RB', 2023, 215, 3], 'DeWayne McBride': ['RB', 2023, 222, 3],
    'Dillon Gabriel': ['QB', 2025, 94, 6], 'Cam Ward': ['QB', 2025, 1, 5], 'Michael Penix Jr.': ['QB', 2024, 8, 6],
    'Tarik Cohen': ['RB', 2017, 119, 4], 'Chase Edmonds': ['RB', 2018, 134, 4], 'Chris Brooks': ['RB', 2023, 'U', 5]
  };
  for (const n of Object.keys(want)) expect(got[n], n).toEqual([want[n]]);
  // Second spellings and a cornerback that used to sit on the page.
  for (const n of ['Christopher Brooks', 'DeAngelo Henderson', 'Avery Williams']) expect(got[n], n).toBeUndefined();
  expect(errors).toEqual([]);
});

test('Prospect grade: no yards-per-carry penalty, and season inputs survive a second spelling', async ({page}) => {
  const errors = await openProspects(page, 1440);
  const got = await page.evaluate(() => {
    const by = {}; window._pmBuiltData().forEach(p => { by[p.name] = p; });
    return {
      backs: ['David Montgomery', 'Cam Akers', 'Kerryon Johnson'].map(n => [n, by[n].ypc < 5.5, by[n].bustAdj]),
      rows: ['Harold Fannin Jr.', 'Ollie Gordon II', 'Pierre Strong Jr.'].map(n => [n, !(n in COLLEGE_STATS), by[n].compScores.totalColFpts > 0]),
      leaks: Object.keys(by).filter(n => Object.keys(by[n]).includes('colRows')).length
    };
  });
  // A clean profile under 5.5 a carry takes no points off (-4 / -2 before v10.8).
  for (const [n, low, bust] of got.backs) { expect(low, n).toBe(true); expect(bust, n).toBe(0); }
  // Filed under another spelling in COLLEGE_STATS, still scored on his own seasons.
  for (const [n, elsewhere, scored] of got.rows) { expect(elsewhere, n).toBe(true); expect(scored, n).toBe(true); }
  expect(got.leaks).toBe(0);
  expect(errors).toEqual([]);
});
