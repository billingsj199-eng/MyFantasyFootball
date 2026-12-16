const { test, expect } = require('@playwright/test');

async function openRankings(page, width, height) {
  await page.setViewportSize({ width, height });
  await page.addInitScript(() => localStorage.setItem('mff_seen_intro', '1'));
  await page.goto('/#rankings');
  await expect(page.locator('#tbody tr[data-idx]').first()).toBeVisible();
}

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
