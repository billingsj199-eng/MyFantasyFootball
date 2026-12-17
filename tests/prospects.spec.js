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
