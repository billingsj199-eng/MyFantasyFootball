const { test, expect } = require('@playwright/test');

// Use the actual tool renderers. Horizontal player carousels and data tables
// may scroll internally, but the surrounding page and its controls must fit.
async function openTool(page, key) {
  await page.evaluate(k => window.switchPage(k), key);
  // The shell can paint before the tool script has registered its handlers.
  const chunk = {trade:'trade', mockdraft:'mock', prospect:'prospect', draftstrategy:'draftstrategy'}[key];
  if (chunk) await page.waitForFunction(name => window._chunkLoaded(name), chunk);
}

async function fits(page, ...selectors) {
  const overflow = await page.locator(['.page.active', ...selectors].join(',')).evaluateAll(nodes =>
    nodes.filter(n => n.clientWidth && n.scrollWidth > n.clientWidth + 1)
      .map(n => [n.id || n.className, n.scrollWidth - n.clientWidth]));
  expect(overflow).toEqual([]);
}

async function flush(list) {
  await expect(list.nth(1)).toBeVisible();
  const gaps = await list.evaluateAll(rows => {
    const rects = rows.filter(r => r.clientHeight).map(r => r.getBoundingClientRect());
    return rects.slice(1).map((r,i) => r.top - rects[i].bottom).filter(gap => Math.abs(gap) > 0.5);
  });
  expect(gaps).toEqual([]);
}

test.beforeEach(async ({page}) => {
  // Keep late Firebase script loads from replacing a test account.
  await page.route('https://**/firebasejs/**',r=>r.fulfill({body:'',contentType:'application/javascript'}));
  await page.setViewportSize({width:320,height:812});
  await page.addInitScript(() => localStorage.setItem('mff_seen_intro','1'));
  await page.goto('/');
  await expect(page.locator('#pageHome')).toHaveClass(/active/);
});

test('Start/Sit and Compare keep full names clear of controls', async ({page}) => {
  await openTool(page, 'startsit');
  await flush(page.locator('#sstSuggestions button'));
  await page.locator('#sstSuggestions button').first().click();
  await flush(page.locator('#sstSummary .sst-sum-row'));
  await fits(page, '#pageStartSit .tool-shell', '.sst-sum-name', '.sst-card', '#sstPosFilter');
  const edges = page.locator('.sst-edges-cols > div').first().locator('.sst-edge-row');
  if (await edges.count() > 5) {
    await flush(edges);
    await page.locator('.sst-edges-more').click();
    await expect(edges.nth(5)).toBeVisible();
  }
  await page.locator('#sstClear').click();
  await expect(page.locator('.sst-card')).toHaveCount(0);
  await openTool(page, 'compare');
  await flush(page.locator('.cmp-suggest-btn'));
  await page.locator('.cmp-suggest-btn').first().click();
  const cards = page.locator('#compareGrid .compare-col');
  await expect(cards).toHaveCount(2);
  for (const width of [320,375,768,1440]) {
    await page.setViewportSize({width,height:812});
    await fits(page, '#pageCompare .tool-shell', '#lgPosFilter', '#compareGrid .card-header');
    expect(await cards.evaluateAll(cols => cols.every(col => {
      const name = col.querySelector('.card-name').getBoundingClientRect();
      return [...col.querySelectorAll('.cmp-dup-btn,.remove-from-compare')].every(btn =>
        btn.getBoundingClientRect().left >= name.right);
    }))).toBe(true);
  }
  await cards.first().locator('.remove-from-compare').click();
  await expect(cards).toHaveCount(1);
});

test('Trade calculator keeps consecutive searches open and players flush on both sides', async ({page}) => {
  await openTool(page, 'trade');
  for (const [side, name] of [['A','Jaxon Smith'],['A','McCaffrey'],['B','Bijan Robin'],['B','Gibbs']]) {
    const input = page.locator('#tradeSearch' + side);
    await input.fill(name);
    // The previous result's delayed blur must not close a second search.
    const first = page.locator('#tradeDrop' + side + '.show .trade-drop-item').first();
    if (name === 'McCaffrey' || name === 'Gibbs') await page.waitForTimeout(250);
    await expect(first).toBeVisible();
    await first.click();
    await expect(input).toHaveValue('');
  }
  await expect(page.locator('#tradeResult')).not.toHaveClass(/is-empty/);
  for (const width of [320,390,768,1440]) {
    await page.setViewportSize({width,height:812});
    await fits(page, '.trade-wrapper', '.trade-mode-tabs', '.trade-player-chip', '.tp-name', '.tp-sub');
    for (const side of ['A','B']) await flush(page.locator('#tradePlayers' + side + ' .trade-player-chip'));
  }
  await page.locator('#tradePlayersA .tp-remove').first().click();
  await expect(page.locator('#tradePlayersA .trade-player-chip')).toHaveCount(1);
  await page.locator('[data-tview=finder]').click();
  await expect(page.locator('#tradeFinderView')).toBeVisible();
  await page.locator('[data-tview=calc]').click();
  await expect(page.locator('#tradeCalcView')).toBeVisible();
  await page.setViewportSize({width:320,height:812});
  await page.locator('[data-tmode=dynasty]').click();
  await page.locator('#tradePicksA [data-round="1st"]').click();
  await page.locator('#tradeSlotPop [data-slot=early]').click();
  const pick = page.locator('#tradePlayersA [data-pick-idx]');
  await expect(pick).toHaveAccessibleName(/Remove .*pick/);
  await fits(page, '.trade-mode-tabs', '.trade-player-chip');
  await pick.click();
  await expect(pick).toHaveCount(0);
});

test('Mock draft stays in bounds and accepts a pick on a small phone', async ({page}) => {
  await openTool(page, 'mockdraft');
  await page.locator('#mdStartBtn').click();
  const rows = page.locator('.md-avail-row');
  await flush(rows);
  await fits(page, '#mdDraft', '.md-board-area', '#mdUserPick', '.md-avail-list', '#mdPosFilters');
  const player = await rows.first().locator('.md-card-link').innerText();
  const draft = rows.first().locator('.md-ar-btn');
  await expect(draft).toBeInViewport({ratio:0.99});
  await draft.click();
  await expect(page.locator('#mdYourRoster')).toContainText(player);
});

test('Draft strategy, prospects and Ask Jack fit narrow and wide screens', async ({page}) => {
  await openTool(page, 'draftstrategy');
  await flush(page.locator('.ds-rule'));
  await page.locator('.ds-jump select').selectOption('1');
  await expect(page.locator('#dsSec1')).toBeInViewport();
  for (const [key, ready] of [['draftstrategy','.ds-rule'],['prospect','#pmPosTabs'],['askjack','#pageAskJack .compare-title']]) {
    await openTool(page, key);
    await expect(page.locator(ready).first()).toBeVisible();
    for (const width of [320,768,1440]) {
      await page.setViewportSize({width,height:812});
      await fits(page, '.ds-wrapper', '#pmPosTabs', '.pm-controls', '#pageAskJack .tool-shell');
    }
  }
});
