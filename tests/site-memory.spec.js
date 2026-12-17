const {test,expect}=require('@playwright/test');

const visit=(page,key)=>page.evaluate(k=>switchPage(k),key);
const archive=page=>page.locator('script[src*="weekly_stats_retired_"],script[src*="all_players_weekly_"]');

test.beforeEach(async ({page})=>{
  await page.route('https://**/*',r=>r.abort());
  await page.addInitScript(()=>{
    localStorage.setItem('mff_seen_intro','1');
    localStorage.setItem('mff_board_mode','redraft');
  });
  await page.goto('/');
  await expect(page.locator('#pageHome')).toHaveClass(/active/);
});

for (const width of [390,1440]) {
  test('replacing and closing player cards releases their data listeners at '+width+'px',async({page})=>{
    await page.setViewportSize({width,height:840});
    const open=name=>page.evaluate(n=>openPlayerCard(D.find(d=>d.n===n)),name);
    await open('Justin Jefferson');
    await page.evaluate(()=>Promise.all([window._weeklyDataPromise,window._retiredDataPromise,window._ensureChunk('prospect')]));
    await expect(page.locator('#cardClose')).toBeVisible();
    await page.click('#cardClose');
    await expect(page.locator('#playerCard *')).toHaveCount(0);
    // Observe registrations without storing references to any card elements.
    await page.evaluate(()=>{
      const original=document.addEventListener;
      window.cardHooks={added:0,removed:0};
      document.addEventListener=function(type,fn,opts) {
        if (type==='mff:weeklydata'||type==='mff:retireddata') {
          window.cardHooks.added++;
          opts?.signal?.addEventListener('abort',()=>window.cardHooks.removed++,{once:true});
        }
        return original.call(this,type,fn,opts);
      };
    });
    await open('Justin Jefferson');
    await page.click('#cnHead');
    await page.fill('#cnText','Keep this note');
    await page.keyboard.press('Escape');
    await expect.poll(()=>page.evaluate(()=>window._noteFor('Justin Jefferson'))).toBe('Keep this note');
    for (const name of ['Josh Allen','Justin Jefferson','Josh Allen','Justin Jefferson']) await open(name);
    await expect(page.locator('#cnText')).toHaveValue('Keep this note');
    await page.locator('#playerCard [data-cardview="team"]').click();
    await expect(page.locator('#cardTeamView')).toBeVisible();
    await page.evaluate(()=>window.dispatchEvent(new PopStateEvent('popstate')));
    await expect(page.locator('#playerCard *,#modal .card-close-float')).toHaveCount(0);
    const hooks=await page.evaluate(()=>window.cardHooks);
    expect(hooks.added).toBeGreaterThan(0);
    expect(hooks.removed).toBe(hooks.added);
  });

  test('prospect and strategy tables release rows and restore their position at '+width+'px',async({page})=>{
    await page.setViewportSize({width,height:840});
    await visit(page,'prospect');
    const rows=page.locator('#pmTbody tr');
    await expect.poll(()=>rows.count(),{timeout:25000}).toBeGreaterThan(10);
    const count=await rows.count();
    const positions=()=>page.evaluate(()=>['#pageProspect','.pm-table-wrap'].map(s=>document.querySelector(s).scrollTop));
    await rows.nth(count-2).evaluate(el=>el.scrollIntoView({block:'center'}));
    const y=await positions();
    expect(Math.max(...y)).toBeGreaterThan(0);
    await visit(page,'draftstrategy');
    await expect(rows).toHaveCount(0);
    await expect(page.locator('#dsBody .ds-section').first()).toBeVisible();
    const pane=page.locator('#pageDraftStrategy');
    await pane.evaluate(el=>{el.scrollTop=400;});
    await visit(page,'prospect');
    await expect(page.locator('#dsBody *')).toHaveCount(0);
    await expect(rows).toHaveCount(count);
    expect(await positions()).toEqual(y);
    await visit(page,'draftstrategy');
    await expect.poll(()=>pane.evaluate(el=>el.scrollTop)).toBe(400);
  });
}

test('lineup tools, default mock and arcade skip archives until requested',async({page})=>{
  for (const key of ['startsit','trade','account','myteams','askjack','mockdraft']) await visit(page,key);
  await page.waitForFunction(()=>window._chunkLoaded('mock') && window._chunkLoaded('myteams'));
  await expect(page.locator('script[src*="legend_careers.js"],script[src*="pff_grades.js"]')).toHaveCount(0);
  await page.click('#mdModeTabs [data-mdmode="rookie"]');
  await expect(page.locator('#mdRookieSetup')).toBeVisible();
  await expect(page.locator('script[src*="pff_grades.js"]')).toHaveCount(1);
  await visit(page,'games');
  await page.waitForFunction(()=>window.MffArcade);
  await page.click('[data-games-tab="blindrank"]');
  await expect(archive(page)).toHaveCount(0);
  await page.click('#arcBack');
  await page.click('[data-games-tab="guesswho"]');
  await expect(archive(page)).toHaveCount(8);
  await page.evaluate(()=>window._weeklyDataPromise);
  await expect(page.locator('#gamesGuesswho')).toBeVisible();
});
