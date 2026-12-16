const { test, expect } = require('@playwright/test');

test('Blind Rank keeps picks across tabs, scores pairs and replays', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('mff_seen_intro','1'));
  await page.route(/^https:/, route => route.abort());

  await page.goto('/#games-blindrank');
  const game = page.locator('#gamesBlindrank');
  await expect(game.locator('button')).toHaveCount(5);
  await expect(game).toBeInViewport();
  await page.setViewportSize({width:375,height:812});
  await expect(page.locator('#arcBack')).toBeInViewport({ratio:1});
  await game.locator('[data-slot="2"]').click();
  await page.locator('#arcBack').click();
  await page.locator('[data-games-tab="daily"]').click();
  await expect(page.locator('#gamesDaily')).toBeVisible();
  await page.locator('#arcBack').click();
  await page.locator('[data-games-tab="blindrank"]').click();
  await expect(game.locator('button')).toHaveCount(4);
  for (const n of [0,4,1,3]) await game.locator('[data-slot="'+n+'"]').click();
  const pts = (await game.locator('em').allTextContents()).map(Number);
  expect(new Set(pts).size).toBe(5);
  const pairs = pts.reduce((s,x,i)=>s+pts.slice(i+1).filter(y=>x>y).length,0);
  await expect(game.locator('strong')).toHaveText(pairs===10?'Perfect order!':pairs+' / 10 pairs right');
  await expect(page.locator('#brCopy')).toBeVisible();
  await page.locator('#brAgain').click();
  await expect(game.locator('button')).toHaveCount(5);
});
