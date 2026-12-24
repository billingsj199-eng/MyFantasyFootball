const { test, expect } = require('@playwright/test');

// Every search list, player card and trivia choice shows a face: his photo, else his initials.
const PIXEL = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('mff_seen_intro', '1'));
  await page.route(/^https?:\/\/(a\.espncdn\.com|static\.www\.nfl\.com)\//, r => r.fulfill({ contentType: 'image/png', body: PIXEL }));
});
const ready = page => page.waitForFunction(() => typeof D !== 'undefined' && window._mffFaceOf);

test('site search and rankings search show a face on every player', async ({ page }) => {
  await page.goto('/#rankings');
  await ready(page);
  await page.evaluate(() => window._openCmdK());
  await page.fill('#cmdkInput', 'smith');
  const rows = page.locator('#cmdkResults .cmdk-row');
  await expect(rows.first()).toContainText('Smith');
  await expect(rows.locator('.mff-face')).toHaveCount(await rows.count());
  await expect(rows.first().locator('.mff-face.on')).toHaveCount(1);
  await page.keyboard.press('Escape');
  await page.fill('#search', 'josh');
  const hits = page.locator('.search-suggest-item');
  await expect(hits.locator('.mff-face.on')).toHaveCount(5);
  // Initials are drawn by CSS: they must not end up in the row's text.
  await expect(hits.first().locator('.ss-name')).toHaveText(/^Josh/);
});

test('player cards: photo, portrait for an older player, helmet when there is no picture', async ({ page }) => {
  await page.goto('/#rankings');
  await ready(page);
  await page.evaluate(() => window._loadRetiredData());
  await page.waitForFunction(() => D.some(d => d.n === 'Jamal Lewis') && D.some(d => d.n === 'Donnell Bennett'));
  const src = async name => {
    await page.evaluate(n => openPlayerCard(D.find(d => d.n === n)), name);
    const img = page.locator('.card-hero img');
    await expect(img).toBeVisible();
    return img;
  };
  await expect(await src('Josh Allen')).toHaveAttribute('src', /headshots\/nfl/);
  await expect(await src('Jamal Lewis')).toHaveAttribute('src', /headshots\/384\/jamal-lewis/);
  await expect(await src('Donnell Bennett')).toHaveAttribute('src', /^data:image\/svg/);
});

test('a namesake never lends his face to another season', async ({ page }) => {
  await page.goto('/#rankings');
  await ready(page);
  const got = await page.evaluate(async () => {
    await window._loadRetiredData(); await window._loadLegendHeadshots();
    const pic = (name, yr, tm) => window._mffSeasonPhoto({ name, yr, tm, pos: 'WR' }).src;
    return [pic('Marvin Harrison', 2003, 'IND'), pic('Marvin Harrison Jr.', 2025, 'ARI'), pic('Mike Williams', 2012, 'TB'), pic('Mike Williams', 2020, 'LAC')];
  });
  expect(got[0]).toContain('marvin-harrison-sr');
  expect(got[1]).toContain('/4432708.png');
  expect(got[2]).toContain('/13489.png');
  expect(got[3]).toContain('/3045138.png');
});
