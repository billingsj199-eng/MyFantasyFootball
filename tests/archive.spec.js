const {test, expect} = require('@playwright/test');

test.use({viewport:{width:375,height:812}});
test.beforeEach(async ({page})=>{
  await page.addInitScript(()=>localStorage.setItem('mff_seen_intro','1'));
  await page.route('**/*', route => {
    const url = new URL(route.request().url());
    return ['127.0.0.1','localhost'].includes(url.hostname) ? route.continue() : route.abort();
  });
});

test('Career Path reveals each player once and starts a fresh quiz', async ({page})=>{
  await page.goto('/#games-careerpath');
  const game = page.locator('#gamesCareerpath');
  for(let i=0;i<5;i++) {
    await expect(game.locator('[data-pick]')).toHaveCount(4);
    await game.locator('[data-act=hint]').click();
    await expect(game.locator('[data-act=hint]')).toBeDisabled();
    await game.locator('[data-pick="0"]').click();
    await expect(game.locator('.ag-right')).toHaveCount(1);
    await expect(game.locator('[data-pick]:disabled')).toHaveCount(4);
    if(i===4) await expect(game).toContainText('Final score');
    await game.locator('[data-act=next]').click();
  }
  await expect(game).toContainText('Route 1 / 5');
});

test('Draft Battles supports pass and play, computer and replaying a shared deal', async ({page,context,baseURL})=>{
  await context.grantPermissions(['clipboard-read','clipboard-write']);
  await page.goto('/#games-draftbattle');
  const game = page.locator('#gamesDraftbattle');
  const click = name=>game.locator('[data-act="'+name+'"]').click();
  async function draft() {
    const options = [];
    for(let i=0;i<5;i++) {
      const cards = game.locator('[data-pick]');
      await expect(cards).toHaveCount(3);
      options.push(await cards.locator('span').allTextContents());
      await cards.first().click();
    }
    return options;
  }
  await click('local');
  const first = await draft();
  await expect(game).toContainText('Pass to manager 2');
  await click('ready');
  expect(await draft()).toEqual(first);
  await expect(game).toContainText('Tie game!');
  await click('menu');
  await click('cpu');
  await draft();
  await expect(game.locator('.ag-line')).toHaveCount(5);
  await click('menu');
  await click('link');
  const deal = await draft();
  await click('copy');
  await expect(game).toContainText('Link copied!');
  const url = new URL(await page.evaluate(()=>navigator.clipboard.readText()));
  expect(url.origin).toBe('https://www.myfantasyfootball.co');
  await page.goto(baseURL+'/'+url.search+url.hash);
  await click('ready');
  expect(await draft()).toEqual(deal);
  await expect(game).toContainText('Tie game!');
});

test('Connections keeps selections on shuffle and rejects repeated misses', async ({page})=>{
  await page.goto('/#games-connections');
  const game = page.locator('#gamesConnections');
  const tiles = game.locator('[data-tile]');
  await expect(tiles).toHaveCount(16);
  expect(new Set(await tiles.allTextContents()).size).toBe(16);
  await game.locator('[data-act=hint]').click();
  for(let i=0;i<4;i++) await tiles.nth(i).click();
  await game.locator('[data-act=shuffle]').click();
  await expect(game.locator('[aria-pressed=true]')).toHaveCount(4);
  await game.locator('[data-act=check]').click();
  if(await game.locator('.ag-solved').count()) {
    await expect(tiles).toHaveCount(12);
  } else {
    await game.locator('[data-act=check]').click();
    await expect(game).toContainText('Already tried');
    await expect(game).toContainText('3 misses left');
  }
});

test('Beat the Clock counts names once and ends after 60 seconds', async ({page})=>{
  await page.clock.install();
  await page.goto('/#games-clock');
  const game = page.locator('#gamesClock');
  await game.locator('[data-act=start]').click();
  const entry = game.locator('input');
  for (const name of ['Derrick Henry','henry','no such player']) {
    await entry.fill(name);
    await entry.press('Enter');
  }
  await expect(game.locator('#agCount')).toHaveText('1');
  await page.clock.fastForward(61000);
  await expect(game).toContainText('Time’s up!');
  await expect(game).toContainText('Best 1');
  await game.locator('[data-act=menu]').click();
  await game.locator('#agEra').selectOption('2010');
  await expect(game.locator('#agBest')).toContainText('0');
});

