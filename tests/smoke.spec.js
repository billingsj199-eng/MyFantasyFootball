// Rankings-page smoke suite — covers the 2026-08-27 feature sweep so future
// refactors can't silently break it. Signed-out state throughout (free-tier
// gates are part of what's asserted). See README.md for how to run.
const { test, expect } = require('@playwright/test');

// The table boots asynchronously (deferred data files + app.js + first
// render). Waiting for real rows is the universal readiness signal.
// mff_seen_intro suppresses the first-visit tour overlay — Playwright
// contexts are pristine profiles, so without it #mffTourOverlay intercepts
// every click (this never bites manual testing in a lived-in browser).
async function bootRankings(page) {
  await page.addInitScript(() => {
    try { localStorage.setItem('mff_seen_intro', '1'); } catch (e) {}
  });
  await page.goto('/#rankings');
  await expect(page.locator('#tbody tr[data-idx]').first()).toBeVisible({ timeout: 60_000 });
  if(page.viewportSize().width > 600 && await page.locator('#rnkMobCtlToggle').getAttribute('aria-expanded')==='false') {
    await page.click('#rnkMobCtlToggle');
  }
  // Progressive render appends the tail on idle — settle it. Phones (<=600px,
  // 2026-10-17) never append on idle: the tail waits for the reader to scroll
  // near it, so there the first ~120-row chunk IS the settled state (the
  // scroll-in is pinned by its own test in the mobile block).
  await page.waitForFunction(() => {
    const phone = window.matchMedia('(max-width:600px)').matches;
    return document.querySelectorAll('#tbody tr[data-idx]').length > (phone ? 100 : 200);
  });
}

test.describe('rankings page', () => {
  test('boot: skeleton is replaced by the full progressive render', async ({ page }) => {
    // Skeleton rows are baked into the served HTML (loading state)…
    const html = await (await page.request.get('/')).text();
    expect(html.split('skel-row').length - 1).toBeGreaterThan(5);
    // …and the first render replaces them wholesale with real rows.
    await page.goto('/#rankings');
    await page.waitForFunction(() => document.querySelectorAll('#tbody tr[data-idx]').length > 400);
    expect(await page.locator('#tbody .skel-row').count()).toBe(0);
    // Roster churn moves the exact count — assert the ballpark, not 502. Polled: a
    // re-render as data lands repaints the first ~120 rows and appends the tail on
    // idle (≤1.2s) or scroll-near (2026-10-13), so the count can dip briefly.
    await expect.poll(() => page.locator('#tbody tr[data-idx]').count(), { timeout: 15_000 }).toBeGreaterThan(400);
  });

  test('position filter + TOP-N cap the visible pool', async ({ page }) => {
    await bootRankings(page);
    await page.click('.pos-btn[data-pos="QB"]');
    await page.waitForFunction(() => {
      const rows = document.querySelectorAll('#tbody tr[data-idx]');
      return rows.length > 0 && [...rows].every(r => r.querySelector('.pos-badge').textContent === 'QB');
    });
    await page.fill('#rankTopNInput', '20');
    await page.waitForFunction(() =>
      document.querySelectorAll('#tbody tr[data-idx]').length === 20);
    expect(await page.locator('#tbody tr[data-idx]').count()).toBe(20);
  });

  test('watchlist: star a row, filter by it, persist it', async ({ page }) => {
    await bootRankings(page);
    const star = page.locator('#tbody .watch-star').first();
    const name = await star.getAttribute('data-watch');
    await star.hover(); // Wait for the row to settle and reveal the control.
    await star.click();
    await expect(page.locator('#watchFilterCount')).toHaveText('1');
    await page.click('#watchFilterBtn');
    await page.waitForFunction(() =>
      document.querySelectorAll('#tbody tr[data-idx]').length === 1);
    const stored = await page.evaluate(() => localStorage.getItem('mff_watchlist'));
    expect(JSON.parse(stored)).toEqual([name]);
    await page.click('#watchFilterBtn'); // off again
    await page.waitForFunction(() =>
      document.querySelectorAll('#tbody tr[data-idx]').length > 200);
  });

  test('saved view preset round-trips the control state', async ({ page }) => {
    await page.addInitScript(() => { window.prompt = () => 'Smoke Preset'; });
    await bootRankings(page);
    // Distinct state: Jack's board + Superflex + Half PPR + QB
    await page.click('.version-tab[data-version="jacks"]');
    await page.click('.mode-tab[data-mode="superflex"]');
    await page.evaluate(() => document.querySelector('.rnk-scoring-btn[data-rnkscoring="half"]').click());
    await page.click('.pos-btn[data-pos="QB"]');
    await page.evaluate(() => window._saveViewPreset());
    await expect(page.locator('.vp-chip')).toHaveCount(1);
    // Scramble everything, then apply the chip
    await page.click('.version-tab[data-version="consensus"]');
    await page.click('.mode-tab[data-mode="redraft"]');
    await page.evaluate(() => document.querySelector('.rnk-scoring-btn[data-rnkscoring="ppr"]').click());
    await page.click('.pos-btn[data-pos="ALL"]');
    await page.click('.vp-chip');
    await page.waitForFunction(() =>
      document.querySelector('.version-tab[data-version="jacks"]').classList.contains('active')
      && document.querySelector('.mode-tab[data-mode="superflex"]').classList.contains('active')
      && document.querySelector('.rnk-scoring-btn[data-rnkscoring="half"]').classList.contains('active')
      && document.querySelector('.pos-btn[data-pos="QB"]').classList.contains('active'));
  });

  test('injury pill opens the detail popover, not the player card', async ({ page }) => {
    await bootRankings(page);
    const pill = page.locator('#tbody .inj-pill').first();
    await expect(pill).toBeVisible();
    await pill.click();
    await expect(page.locator('#injPopover')).toBeVisible();
    const popText = await page.locator('#injPopover').textContent();
    expect(popText).toMatch(/Injury/);
    expect(await page.evaluate(() =>
      document.getElementById('modal').classList.contains('open'))).toBe(false);
    await page.keyboard.press('Escape');
    await expect(page.locator('#injPopover')).toBeHidden();
  });

  test("print sheet builds the printable doc from Jack's board", async ({ page }) => {
    await bootRankings(page);
    await page.click('.mode-tab[data-mode="redraft"]');
    await page.click('.pos-btn[data-pos="ALL"]');
    await page.click('.version-tab[data-version="jacks"]');
    // Capture the hidden print iframe and stub its print() before it fires.
    await page.evaluate(() => {
      const orig = Document.prototype.createElement.bind(document);
      window.__printed = false;
      document.createElement = function (tag) {
        const el = orig(tag);
        if (String(tag).toLowerCase() === 'iframe') {
          window.__pf = el;
          setTimeout(() => { try { el.contentWindow.print = () => { window.__printed = true; }; } catch (e) {} }, 50);
        }
        return el;
      };
      document.getElementById('btnPrintSheet').click();
    });
    await page.waitForFunction(() => window.__printed === true);
    const result = await page.evaluate(() => {
      const d = window.__pf.contentDocument;
      return { rows: d.querySelectorAll('.pr').length, tiers: d.querySelectorAll('.tiersep').length };
    });
    // Signed-out Jack's board = free top-36 with tier breaks.
    expect(result.rows).toBe(36);
    expect(result.tiers).toBeGreaterThan(3);
  });

  test('view-options row is collapsed by default with a live summary', async ({ page }) => {
    await bootRankings(page);
    await expect(page.locator('#viewOptsWrap')).toBeHidden();
    await expect(page.locator('#viewOptsSummary')).toContainText('PPR');
    await page.click('#viewOptsToggle');
    // The open wrap is display:contents (no box of its own — sticky children
    // must sit in #pageRankings' flow), so assert on a child, not the wrap.
    await expect(page.locator('#pageRankings .rnk-scoring-row')).toBeVisible();
    await expect(page.locator('#viewOptsSummary')).toHaveText('');
  });

  test('filters scroll away before the first player and only column labels stay pinned', async ({page}) => {
    await bootRankings(page);
    for (const width of [1837,1024,390]) {
      await page.setViewportSize({width,height:840});
      for (const expanded of [true,false]) {
        const pageState = await page.evaluate(async expanded => {
          const pane = document.querySelector('#pageRankings');
          pane.scrollTop = 0;
          const step = () => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
          const scoring = pane.querySelector('.rnk-scoring-row');
          if (!!scoring.offsetHeight !== expanded) window._toggleViewOpts();
          await step();
          const top = pane.getBoundingClientRect().top;
          const table = pane.querySelector('.table-wrap');
          const player = pane.querySelector('#tbody tr[data-idx]');
          const col = [...pane.querySelectorAll('thead th')].find(th=>th.offsetHeight);
          const box = el => el.getBoundingClientRect();
          pane.scrollTop = Math.floor(box(player).top - top - (col?.offsetHeight || 0));
          await step();
          const filtersEnd = Math.max(...['.controls','.stats-row','.rnk-scoring-row']
            .map(s=>box(pane.querySelector(s)).bottom - top));
          const first = box(player).top - (col ? box(col).bottom : top);
          pane.scrollTop += 450;
          await step();
          return {filtersEnd, first, inner:table.scrollTop, pinned:col ? box(col).top - top : null};
        }, expanded);
        expect(pageState.filtersEnd).toBeLessThanOrEqual(2);
        expect(Math.abs(pageState.first)).toBeLessThanOrEqual(2);
        expect(pageState.inner).toBe(0);
        if (width > 600) {
          expect(pageState.pinned).not.toBeNull();
          expect(Math.abs(pageState.pinned)).toBeLessThanOrEqual(1);
        }
      }
    }
  });

  test('season strip states via the time-machine hook', async ({ page }) => {
    await bootRankings(page);
    const probe = () => page.evaluate(() => ({
      shown: document.getElementById('seasonStrip').style.display,
      week: document.getElementById('ssWeek').textContent,
      msg: document.getElementById('ssMsg').textContent,
    }));
    const at = (ms) => page.evaluate((t) => { window._seasonStripNow = t; window._seasonStripRefresh(); }, ms);
    await at(Date.UTC(2026, 8, 1, 12, 0)); // preseason
    expect((await probe()).msg).toContain('Season kicks off');
    await at(Date.UTC(2026, 8, 13, 18, 0)); // W1 Sunday
    expect((await probe()).msg).toContain('in progress');
    await at(Date.UTC(2026, 8, 15, 15, 0)); // Tue after W1 -> W2 countdown
    expect((await probe()).week).toContain('WEEK 2');
    await at(Date.UTC(2027, 1, 1, 0, 0)); // post-season
    expect((await probe()).shown).toBe('none');
    await page.evaluate(() => { window._seasonStripNow = null; window._seasonStripRefresh(); });
  });

  test('published WEEKLY board is live for signed-out users', async ({ page }) => {
    await bootRankings(page);
    // The tab shows for non-admins only while settings/active_week carries a
    // publishedWeek (async Firestore read). The July 2026 regression pair —
    // a click-guard and a signed-out loader gate — published W1 while every
    // free user stayed silently locked out for 3 weeks; this pins the flow.
    const published = await page
      .waitForFunction(() => window._weeklyPublishedWeek != null || null, null, { timeout: 20_000 })
      .catch(() => null);
    if (!published) {
      // Nothing published right now: the gate must keep the tab hidden, and
      // there is no live surface to assert beyond that.
      await expect(page.locator('#weeklyModeTab')).toBeHidden();
      test.skip(true, 'no published week in settings/active_week');
      return;
    }
    await expect(page.locator('#weeklyModeTab')).toBeVisible();
    await page.click('#weeklyModeTab');
    // Hard-locked non-admin weekly state: format class on, LIVE chip up,
    // admin week selector absent.
    await page.waitForFunction(() => document.body.classList.contains('format-weekly'));
    await expect(page.locator('#weeklyPublishedChip')).toBeVisible();
    await expect(page.locator('#weeklyPublishedChipLabel')).toHaveText(/LIVE — WEEK \d+/);
    await expect(page.locator('#weeklyWeekSelectorWrap')).toBeHidden();
    // Weekly-only columns materialize with a real opponent in some row.
    await page.waitForFunction(() => {
      const cells = [...document.querySelectorAll('#tbody .opp-cell')];
      return cells.length > 0
        && cells.some(c => c.offsetParent !== null && /[A-Z]{2,3}/.test(c.textContent));
    });
    await page.click('.mode-tab[data-mode="redraft"]');
  });
});

test.describe('mobile', () => {
  test.use({ viewport: { width: 375, height: 812 } });
  test('one top navigation bar switches pages on a phone', async ({ page }) => {
    await bootRankings(page);
    await expect(page.locator('#bottomNav')).toBeHidden();
    const bar = page.locator('nav.sidebar');
    await expect(bar).toBeVisible();
    const box = await bar.boundingBox();
    expect(box.y).toBe(0);
    await bar.locator('.nav-btn[data-page="myteams"]').click();
    await page.waitForFunction(() =>
      document.querySelector('.page.active').id === 'pageMyTeams');
    await bar.locator('.nav-btn[data-page="rankings"]').click();
    await page.waitForFunction(() =>
      document.querySelector('.page.active').id === 'pageRankings');
  });

  test('rankings tail is held back until the reader scrolls near it', async ({ page }) => {
    await bootRankings(page);
    const count = () => page.locator('#tbody tr[data-idx]').count();
    // No idle append on phones (2026-10-17: all ~570 rows were enough DOM for iOS
    // Safari to discard the backgrounded tab). Desktop's idle timeout is 1.2s —
    // well past it, the phone must still be on the first chunk.
    await page.waitForTimeout(2500);
    expect(await count()).toBeLessThan(200);
    // Scrolling to the end of what's built hands out the rest, 100 rows at a time.
    await expect.poll(async () => {
      await page.evaluate(() => document.getElementById('tbody').lastElementChild.scrollIntoView({ block: 'end' }));
      return count();
    }, { timeout: 20_000 }).toBeGreaterThan(400);
  });
});
