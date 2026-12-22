// Lazy app chunks (scripts/split_app.js): each page whose code lives in a chunk must load
// it on entry and work — via nav click, deep link and back/forward. Runs against the unsplit
// checkout by default (chunks inline: everything must behave exactly the same) and against
// the deploy-style split build with MFF_SPLIT=1 (see playwright.config.js).
const { test, expect } = require('@playwright/test');

const SPLIT = process.env.MFF_SPLIT === '1';

async function boot(page, path = '/') {
  // Rankings also loads player images. Retain the later lazy script request
  // even if those images fill the browser's default resource timing buffer.
  await page.addInitScript(() => performance.setResourceTimingBufferSize(2000));
  await page.addInitScript(() => { try { localStorage.setItem('mff_seen_intro', '1'); } catch (e) {} });
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  await page.goto(path);
  // Only the Rankings route mounts player rows. Wait for the requested
  // page's shell instead of requiring a hidden table on every page.
  await page.waitForFunction(()=>typeof window.switchPage==='function' && document.querySelector('.page.active'));
  return errors;
}
const chunkRequests = page => page.evaluate(() =>
  performance.getEntriesByType('resource').map(e => e.name).filter(n => /app-chunk-/.test(n)).map(n => n.split('/').pop().split('?')[0]));

test.describe('lazy app chunks', () => {
  test('first paint loads no chunk', async ({ page }) => {
    // A Wednesday: Home's daily game, Blind Rank, needs the games chunk. It may only load
    // once someone scrolls to it. Without the cloud the board above it stays empty for
    // 3 s, which leaves the game on screen until the rankings push it down.
    await page.clock.setFixedTime(new Date('2026-12-16T18:00:00Z'));
    await page.route('https://firestore.googleapis.com/**', r => r.abort());
    // A held clock empties the browser's resource list, so count the requests instead.
    const chunks = [];
    page.on('request', r => { if (/app-chunk-/.test(r.url())) chunks.push(r.url()); });
    const errors = await boot(page);
    await expect(page.locator('#homeRankPreview .preview-name').first()).toBeVisible();
    await page.waitForTimeout(1500);
    expect(chunks).toEqual([]);
    expect(errors).toEqual([]);
  });

  test('mock draft: nav loads its chunk and the draft starts', async ({ page }) => {
    const errors = await boot(page);
    await page.evaluate(() => window.switchPage('mockdraft'));
    await expect(page.locator('#pageMockdraft')).toHaveClass(/active/);
    await expect.poll(() => page.evaluate(() => window._chunkLoaded('mock'))).toBe(true);
    if (SPLIT) expect(await chunkRequests(page)).toContain('app-chunk-mock.js');
    // the mock IIFE wired the start button on load — clicking it starts a draft board
    await page.locator('#mdStartBtn').click();
    await expect.poll(() => page.evaluate(() => document.querySelectorAll('#pageMockdraft .md-pick, #pageMockdraft [class*="md-board"] *, #pageMockdraft table tr').length), { timeout: 20_000 }).toBeGreaterThan(5);
    expect(errors).toEqual([]);
  });

  test('draft strategy: renders after its chunk loads', async ({ page }) => {
    const errors = await boot(page);
    await page.evaluate(() => window.switchPage('draftstrategy'));
    await expect.poll(() => page.evaluate(() => (document.getElementById('dsBody') || {}).innerText || ''), { timeout: 30_000 }).toMatch(/\w{20,}/);
    if (SPLIT) expect(await chunkRequests(page)).toContain('app-chunk-draftstrategy.js');
    expect(errors).toEqual([]);
  });

  test('deep link #mockdraft loads the chunk; back returns to it from another page', async ({ page }) => {
    const errors = await boot(page, '/#mockdraft');
    await expect(page.locator('#pageMockdraft')).toHaveClass(/active/);
    await expect.poll(() => page.evaluate(() => window._chunkLoaded('mock'))).toBe(true);
    await page.evaluate(() => window.switchPage('draftstrategy'));
    await expect(page.locator('#pageDraftStrategy')).toHaveClass(/active/);
    await page.goBack();
    await expect(page.locator('#pageMockdraft')).toHaveClass(/active/);
    expect(errors).toEqual([]);
  });

  test('a guest opening a restricted Trivia link keeps working navigation', async ({ page }) => {
    const errors = await boot(page, '/?embed=trivia&id=ExampleBoard');
    await expect(page.locator('#pageHome')).toHaveClass(/active/);
    await expect(page.locator('#navTriviaBtn')).toBeHidden();
    await expect(page.locator('#pageTrivia')).toBeHidden();
    await page.locator('.mff-top [data-page=myteams]').click();
    await expect(page.locator('#pageMyTeams')).toHaveClass(/active/);
    if (SPLIT) expect(await chunkRequests(page)).not.toContain('app-chunk-trivia.js');
    expect(errors).toEqual([]);
  });

  test('Trivia loads its chunk for an admin', async ({ page }) => {
    const errors = await boot(page);
    await page.evaluate(() => { window.isAdmin = () => true; window.switchPage('trivia'); });
    await expect.poll(() => page.evaluate(() => typeof window._triviaTabSwitch), { timeout: 30_000 }).toBe('function');
    await expect(page.locator('#pageTrivia')).toHaveClass(/active/);
    if (SPLIT) expect(await chunkRequests(page)).toContain('app-chunk-trivia.js');
    expect(errors).toEqual([]);
  });

  test('prospect page loads its chunk and builds the model', async ({ page }) => {
    const errors = await boot(page);
    await page.evaluate(() => window.switchPage('prospect'));
    await expect(page.locator('#pageProspect')).toHaveClass(/active/);
    await expect.poll(() => page.evaluate(() => window._pmBuiltData ? window._pmBuiltData().length : 0), { timeout: 60_000 }).toBeGreaterThan(100);
    if (SPLIT) expect(await chunkRequests(page)).toContain('app-chunk-prospect.js');
    expect(errors).toEqual([]);
  });

  test('dynasty board pulls the prospect chunk and attaches JM scores', async ({ page }) => {
    const errors = await boot(page);
    expect(await chunkRequests(page)).toEqual([]);
    await page.click('.mff-top [data-page=rankings]');
    await page.click('#rnkMobCtlToggle');
    await page.click('.mode-tab[data-mode="dynasty"]');
    await expect.poll(() => page.evaluate(() => D.filter(d => d._pmJm != null).length), { timeout: 60_000 }).toBeGreaterThan(50);
    if (SPLIT) expect(await chunkRequests(page)).toContain('app-chunk-prospect.js');
    expect(errors).toEqual([]);
  });

  test('player card pulls the prospect chunk and shows the JM tile', async ({ page }) => {
    const errors = await boot(page);
    await page.evaluate(() => window.openPlayerCard(D.find(d => d.n === 'Ashton Jeanty')));
    await expect.poll(() => page.evaluate(() => window._chunkLoaded('prospect'))).toBe(true);
    await expect.poll(() => page.evaluate(() => /\bJM\b/.test(document.getElementById('playerCard').innerText)), { timeout: 60_000 }).toBe(true);
    expect(await page.evaluate(() => window._cardOpenName)).toBe('Ashton Jeanty');
    expect(errors).toEqual([]);
  });

  test('games: chunk loads after ep_retired; daily Guess Who pick is the pinned one', async ({ page }) => {
    const errors = await boot(page);
    await page.evaluate(() => window.switchPage('games'));
    await expect(page.locator('#pageGames')).toHaveClass(/active/);
    await expect.poll(() => page.evaluate(() => typeof window._gwDailyPickInfo), { timeout: 30_000 }).toBe('function');
    const info = await page.evaluate(() => window._gwDailyPickInfo());
    expect(info.retired).toBeGreaterThan(400);          // expanded retired pool, not the empty/311 one
    if (process.env.MFF_DAILY_PICK) expect(info.name + '|' + info.pool).toBe(process.env.MFF_DAILY_PICK);
    console.log('daily pick', JSON.stringify(info));
    if (SPLIT) {
      const order = await page.evaluate(() => performance.getEntriesByType('resource').map(e => e.name.split('/').pop().split('?')[0]).filter(n => /ep_retired|app-chunk-games/.test(n)));
      expect(order).toEqual(['ep_retired.js', 'app-chunk-games.js']);
    }
    expect(errors).toEqual([]);
  });

  test('retired players reach D (search) after first paint without visiting games', async ({ page }) => {
    const errors = await boot(page);
    await expect.poll(() => page.evaluate(() => window._RETIRED_NAMES ? window._RETIRED_NAMES.size : 0), { timeout: 30_000 }).toBeGreaterThan(400);
    expect(await page.evaluate(() => !!D.find(d => d.n === 'Tom Brady' && d._retired))).toBe(true);
    if (SPLIT) expect(await chunkRequests(page)).toEqual([]);
    expect(errors).toEqual([]);
  });

  test('rankings rows (incl. SOS) render without the my teams chunk', async ({ page }) => {
    await page.addInitScript(()=>localStorage.setItem('mff_board_mode','redraft'));
    const errors = await boot(page, '/#rankings');
    await expect(page.locator('#tbody tr[data-idx]').first()).toBeAttached();
    await page.waitForTimeout(2500);
    const sos = await page.evaluate(() => [...document.querySelectorAll('#tbody tr[data-idx] .psos-cell')].slice(0, 40).map(td => td.textContent.trim()));
    expect(sos.filter(s => /^\d+$/.test(s)).length).toBeGreaterThan(30);
    if (SPLIT) expect((await chunkRequests(page)).filter(n => /myteams|trade/.test(n))).toEqual([]);
    expect(errors).toEqual([]);
  });

  test('my teams page loads trade + my teams and renders', async ({ page }) => {
    const errors = await boot(page);
    await page.evaluate(() => window.switchPage('myteams'));
    await expect(page.locator('#pageMyTeams')).toHaveClass(/active/);
    await expect.poll(() => page.evaluate(() => window._chunkLoaded('myteams') && window._chunkLoaded('trade')), { timeout: 30_000 }).toBe(true);
    await expect.poll(() => page.evaluate(() => typeof window._mtImportSleeper)).toBe('function');
    await expect(page.locator('#mtQuickInput')).toBeVisible();
    await expect(page.locator('#mtImportGrid')).toBeHidden();
    await page.locator('#mtImportMore').click();
    await expect(page.locator('#mtImportMore')).toHaveAttribute('aria-expanded','true');
    await expect(page.locator('#mtSleeperImportBtn')).toBeVisible();
    await expect(page.locator('#mtEspnImportBtn')).toBeVisible();
    await expect(page.locator('#mtYahooImportBtn')).toBeVisible();
    if (SPLIT) { const c = await chunkRequests(page); expect(c.indexOf('app-chunk-trade.js')).toBeLessThan(c.indexOf('app-chunk-myteams.js')); }
    expect(errors).toEqual([]);
  });

  test('trade page loads its chunk and values a trade', async ({ page }) => {
    const errors = await boot(page);
    await page.evaluate(() => window.switchPage('trade'));
    await expect.poll(() => page.evaluate(() => typeof window._getTradeValue), { timeout: 30_000 }).toBe('function');
    for (const [id, q] of [['tradeSearchA', 'Bijan'], ['tradeSearchB', 'Jahmyr']]) {
      await page.fill('#' + id, q);
      await page.locator('#' + id).locator('xpath=..').locator('.trade-dropdown > *').first().click();
    }
    await expect.poll(() => page.evaluate(() => (document.querySelector('.trade-verdict') || {}).textContent || '')).toMatch(/WINS|EVEN|FAIR/i);
    if (SPLIT) expect(await chunkRequests(page)).toEqual(['app-chunk-trade.js']);
    expect(errors).toEqual([]);
  });

  // A page shows before its code lands, so on a slow connection people can already type.
  for (const [name, box, results] of [
    ['trade', '#tradeSearchA', '#tradeDropA.show .trade-drop-item'],
    ['prospect', '#pmSearch', '#pmTbody .pm-name'],
    ['research', '#rsSearch', '#rsSuggest .rs-sug-item'],   // admin only
  ]) test(name + ': a name typed before the code lands still searches', async ({ page }) => {
    let land;
    const landed = new Promise(r => { land = r; });
    await page.route('**/app-chunk-*.js*', async r => { await landed; await r.continue(); });
    const errors = await boot(page);
    await page.evaluate(n => { if (n === 'research') window.isAdmin = () => true; window.switchPage(n); }, name);
    await page.fill(box, 'Robinson');
    if (SPLIT) expect(await page.evaluate(n => window._chunkLoaded(n), name)).toBe(false);
    land();
    const found = page.locator(results);
    await expect(found.first()).toContainText('Robinson');
    await expect(found.filter({ hasNotText: 'Robinson' })).toHaveCount(0);
    expect(errors).toEqual([]);
  });

  test('returning My Teams user: chunk auto-loads after first paint', async ({ page }) => {
    await page.addInitScript(() => { try { localStorage.setItem('mt_last_opened', String(Date.now())); } catch (e) {} });
    const errors = await boot(page);
    await expect.poll(() => page.evaluate(() => window._chunkLoaded('myteams')), { timeout: 30_000 }).toBe(true);
    await expect(page.locator('#pageHome')).toHaveClass(/active/);
    expect(errors).toEqual([]);
  });

  test('extension calls/events before my teams loads are replayed into it', async ({ page }) => {
    const errors = await boot(page);
    const res = await page.evaluate(async () => {
      let seen = 0;
      document.addEventListener('mff-espn-league-from-extension', () => { seen++; });
      // what the Underdog page-bridge / ESPN mff-bridge do on an MFF tab
      window._mffSetPortfolio({ drafts: { t1: { id: 't1', tournament: 'Test', fee: 5, picks: [{ name: 'Bijan Robinson', pos: 'RB', team: 'ATL', pick: 1 }] } }, syncedAt: Date.now() });
      document.dispatchEvent(new CustomEvent('mff-espn-league-from-extension', { detail: { leagues: {}, pushedAt: Date.now() } }));
      for (let i = 0; i < 100 && !window._chunkLoaded('myteams'); i++) await new Promise(r => setTimeout(r, 200));
      await new Promise(r => setTimeout(r, 1000));
      return { loaded: window._chunkLoaded('myteams'), realFn: !/calls\.push/.test(String(window._mffSetPortfolio)), seen,
               portfolio: !!(window._udPortfolio && window._udPortfolio.drafts && Object.keys(window._udPortfolio.drafts).length) };
    });
    expect(res.loaded).toBe(true);
    expect(res.realFn).toBe(true);
    expect(res.portfolio).toBe(true);
    if (SPLIT) expect(res.seen).toBe(2);   // original + replay after the chunk's listener exists
    expect(errors).toEqual([]);
  });

  test('research (admin) loads its chunk and renders', async ({ page }) => {
    const errors = await boot(page);
    await page.evaluate(() => { window.isAdmin = () => true; window.switchPage('research'); });
    await expect(page.locator('#pageResearch')).toHaveClass(/active/);
    await expect.poll(() => page.evaluate(() => typeof window._renderResearch), { timeout: 30_000 }).toBe('function');
    if (SPLIT) expect(await chunkRequests(page)).toContain('app-chunk-research.js');
    expect(errors).toEqual([]);
  });
});
