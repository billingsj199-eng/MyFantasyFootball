const { test, expect } = require('@playwright/test');

async function openRankings(page, width, height) {
  await page.setViewportSize({ width, height });
  await page.addInitScript(() => localStorage.setItem('mff_seen_intro', '1'));
  await page.goto('/#rankings');
  await expect(page.locator('#tbody tr[data-idx]').first()).toBeVisible();
}

test('Scoring aligns with the board and consecutive player rows are flush', async ({page})=>{
  await openRankings(page,1891,900);
  await page.click('#viewOptsToggle');
  const scoring = page.locator('.rnk-scoring-row>div').first();
  await expect(scoring).toBeVisible();
  await expect(page.locator('#rankTopNLbl')).toBeHidden();
  const rows = page.locator('#tbody tr[data-idx]');
  // Read all three edges in the same frame. Loading the weekly settings
  // replaces the rows, invalidating bounds read from an earlier render.
  await expect.poll(()=>page.evaluate(()=>{
    const edges=['.rnk-scoring-row>div','#whHeading','#tbody tr[data-idx]']
      .map(selector=>document.querySelector(selector)?.getBoundingClientRect().left);
    return Math.max(...edges)-Math.min(...edges);
  })).toBeLessThan(1);
  for (const width of [1891,375,320]) {
    await page.setViewportSize({width,height:900});
    await expect.poll(()=>rows.evaluateAll(list=>{
      const [a,b]=list.filter(el=>el.offsetHeight).slice(0,2).map(el=>el.getBoundingClientRect());
      return b ? Math.abs(b.top-a.bottom) : Infinity;
    })).toBeLessThanOrEqual(1);
  }
});

test('Games dropdown at phone width opens individual games and the hub', async ({page})=>{
  await openRankings(page,320,640);
  const games=page.locator('#navGamesBtn');
  await expect(games).toBeInViewport({ratio:1});
  await page.click('#navMoreBtn');
  await games.click();
  await expect(page.locator('#toolLinks')).toBeHidden();
  await expect(page.locator('#gameLinks [data-page=games]')).toBeVisible();
  await page.click('#gameLinks a[href="#games-blindrank"]');
  await expect(page.locator('#gamesBlindrank')).toBeVisible();
  await expect(games).toHaveAttribute('aria-expanded','false');
  await games.press('Enter');
  await page.keyboard.press('Escape');
  await expect(games).toBeFocused();
  await games.click();
  await page.click('#gameLinks [data-page=games]');
  await expect(page.locator('#gamesBlindrank')).toBeHidden();
  await expect(page.locator('.games-tab[data-games-tab=blindrank]')).toBeVisible();
});

test('compact board fits and keeps scoring accessible, including after rotation', async ({ page }) => {
  await openRankings(page, 768, 1024);
  const toggle = page.locator('#rnkMobCtlToggle');
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await page.click('#viewOptsToggle');
  await expect(page.locator('#pageRankings .rnk-scoring-row')).toBeVisible();
  await page.click('#viewOptsToggle');
  for (const [width, height] of [[601, 820], [768, 1024], [1024, 768], [1280, 720], [1440, 900], [2560, 1440]]) {
    await page.setViewportSize({ width, height });
    await expect.poll(() => page.locator('#pageRankings').evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
  }
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await page.setViewportSize({ width: 375, height: 812 });
  expect(await page.locator('.sidebar').evaluate(side => side.clientWidth)).toBe(375);
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await toggle.click();
  await expect(page.locator('.version-tabs').first()).toBeVisible();
  await page.reload();
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
});

test('phone shortcuts, keyboard menu and draft steppers fit at 320px', async ({ page }) => {
  await openRankings(page, 320, 568);
  await page.click('.mff-top [data-page=myteams]');
  await expect(page.locator('#navMyTeamsBtn')).toHaveAttribute('aria-current', 'page');
  await page.waitForFunction(() => typeof window._mtToggleSetup === 'function');
  const leagues = page.locator('#mtSetupToggle');
  await leagues.click();
  await expect(page.locator('#mtQuickInput')).toBeHidden();
  await expect(leagues).toHaveAttribute('aria-expanded', 'false');
  await leagues.press('Enter');
  await expect(page.locator('#mtQuickInput')).toBeVisible();
  const more = page.locator('#navMoreBtn');
  await more.press('Enter');
  await expect(more).toHaveAttribute('aria-expanded', 'true');
  await expect(page.locator('#toolLinks [data-page=startsit]')).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect(page.locator('#toolLinks [data-page=trade]')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(more).toBeFocused();
  await expect(more).toHaveAttribute('aria-expanded', 'false');
  await more.click();
  await page.click('.nav-btn[data-page=mockdraft]');
  await expect(page.locator('#mdStartBtn')).toBeVisible();
  const overflows = await page.locator('#mdSetup button:visible').evaluateAll(buttons =>
    buttons.filter(b => {
      const r = b.getBoundingClientRect();
      return r.left < -1 || r.right > innerWidth + 1 || b.scrollWidth > b.clientWidth + 1;
    }).map(b => b.id || b.textContent.trim()));
  expect(overflows).toEqual([]);
  await page.getByRole('button', { name: 'Add QB slot', exact: true }).click();
  await expect(page.locator('.md-lu-val[data-lupos=QB]')).toHaveText('2');
});
