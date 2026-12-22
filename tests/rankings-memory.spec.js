const { test, expect } = require('@playwright/test');

// Isolate all cloud calls, including reads from the shared portfolio.
test.beforeEach(async ({page}) => {
  await page.route('https://**/*', r => r.request().url().includes('/firebasejs/')
    ? r.fulfill({contentType:'application/javascript',body:''}) : r.abort());
  // The settings below publish Week 15; the Weekly board needs a date in the season.
  await page.clock.install({time:new Date('2026-12-16T18:00:00Z')});
  await page.addInitScript(() => {
    localStorage.setItem('mff_seen_intro','1');
    localStorage.setItem('mff_board_mode','weekly');
    const user={uid:'memory-test',email:'test@example.invalid'};
    const auth={currentUser:user,onAuthStateChanged(cb){queueMicrotask(()=>cb(user));return ()=>{};}};
    const portfolio={numDrafts:1,drafts:[{id:'old',tournament:'Test',fee:1,
      picks:[{name:'Josh Allen',pos:'QB',team:'BUF',pick:1}]}]};
    const snap=data=>({exists:true,get:k=>data[k],data:()=>data});
    const audit=window.audit={reads:[],saves:[],mirrors:[]};
    const account='/user_game_data/'+user.uid;
    const ref=path=>({
      collection:k=>ref(path+'/'+k),doc:k=>ref(path+'/'+k),
      where:()=>ref(path),orderBy:()=>ref(path),limit:()=>ref(path),
      settings(){},enablePersistence:async()=>{},
      onSnapshot(opts,cb){
        if (path===account) window.receiveRoster=opts;
        if (path==='/settings/active_week') queueMicrotask(()=>cb(snap({week:15,publishedWeek:15})));
        return ()=>{};
      },
      async get(){
        audit.reads.push(path);
        if (path===account) return snap({underdogPortfolio:portfolio});
        if (path==='/shared/jacks_portfolio') return snap(portfolio);
        return {exists:false,data:()=>undefined,docs:[],empty:true,forEach(){}};
      },
      async set(payload){
        if (path==='/shared/jacks_portfolio') audit.mirrors.push(payload.numDrafts);
        if (path!==account) return;
        if (payload.underdogPortfolio) audit.uploaded=payload.underdogPortfolio.drafts.map(d=>d.id).sort();
        if (!payload.syncedAt) return;
        audit.saves.push(payload.fg_games_played);
        if (audit.failOnce) {audit.failOnce=false;throw Error('offline');}
      }
    });
    const db=ref('');
    window.firebase={apps:[{}],app:()=>({}),auth:()=>auth,firestore:()=>db};
  });
  await page.goto('/#rankings');
  await page.waitForFunction(()=>currentMode==='weekly' && window._mineMetaState==='ready' && !window._personalBoardLoading);
  await page.evaluate(async()=>{
    window.hasPremium=()=>true;
    await window._mtEnsureLoaded?.('test');
    window.checkPremiumStatus?.();
  });
  await page.waitForFunction(()=>!!window.receiveRoster);
});

const reads=page=>page.evaluate(()=>audit.reads.filter(p=>p.includes('/ud_field/') || p==='/shared/jacks_portfolio'));

for (const width of [390,1440]) {
  test('a new position starts with one batch after deep scrolling at '+width+'px',async({page})=>{
    await page.setViewportSize({width,height:860});
    await page.click('#whMine');
    const select=pos=>page.evaluate(p=>document.querySelector('.pos-btn[data-pos="'+p+'"]').click(),pos);
    const rows=page.locator('#tbody tr[data-idx]');
    await select('WR');
    await expect(rows).toHaveCount(48);
    for (const n of [96,144]){
      await page.locator('#pageRankings').evaluate(pane=>{pane.scrollTop=pane.scrollHeight;});
      await expect(rows).toHaveCount(n);
    }
    await rows.nth(110).evaluate(row=>row.scrollIntoView({block:'center'}));
    await select('RB');
    await expect(rows).toHaveCount(48);
    expect(await page.locator('#pageRankings').evaluate(el=>el.scrollTop)).toBe(0);
  });
}

test('Rankings defers portfolio and Ask Jack until navigation, even after premium resolves',async({page})=>{
  await page.evaluate(()=>{window._udEnsurePortfolio();window._renderJacksTeams();window._qaRenderPanel();});
  expect(await reads(page)).toEqual([]);
  const panel=page.locator('#mtAskJack');
  await expect(panel.locator('.aj-card')).toHaveCount(0);
  await page.evaluate(()=>{
    switchPage('myteams');
    // Simulate simultaneous entry and a premium refresh.
    window._udEnsurePortfolio();
    window._renderJacksTeams();
  });
  await page.waitForFunction(()=>window._udPortfolio?.numDrafts===1 && window._jtSharedCache?.count===1);
  expect(await reads(page)).toHaveLength(9);
  expect(await page.evaluate(()=>window._jtSharedCache)).not.toHaveProperty('payload');
  await page.click('#mtSrcUnderdog');
  await expect(page.locator('#mtUnderdogDashboard')).toBeVisible();
  await page.waitForFunction(()=>window._udWeeklyStamp && window.BBM_FIELD_ADV?.teams &&
    WEEKLY_STATS['Josh Allen']?.seasons?.['2026']?.length);
  const archive=page.locator('script[src*="weekly_stats_retired_"],script[src*="all_players_weekly_"]');
  await expect(archive).toHaveCount(0);
  await page.evaluate(()=>switchPage('askjack'));
  await expect(panel.locator('.aj-card').first()).toBeAttached();
  await page.evaluate(()=>{switchPage('rankings');switchPage('myteams');});
  expect(await reads(page)).toHaveLength(9);
  await expect(page.locator('script[src*="bbm_field_adv.js"]')).toHaveCount(1);
  await page.evaluate(()=>switchPage('compare'));
  await expect(archive).toHaveCount(0);
  await page.locator('#compareGrid .cmp-suggest-btn').first().click();
  await page.waitForFunction(()=>typeof WEEKLY_STATS_RETIRED!=='undefined' && typeof ALL_PLAYERS_WEEKLY!=='undefined');
  await expect(archive).toHaveCount(8);
});

test('extension updates on Rankings merge with existing drafts before mirroring',async({page})=>{
  await page.evaluate(()=>{
    window.isAdmin=()=>true;
    window._mffSetPortfolio({drafts:[{id:'new',tournament:'Test',phase:'nfl',
      picks:[{name:'Justin Jefferson',pos:'WR',team:'MIN',pick:1}]}]});
  });
  await expect.poll(()=>page.evaluate(()=>audit.uploaded)).toEqual(['new','old']);
  expect(await page.evaluate(()=>audit.mirrors)).toEqual([2]);
  await expect(page.locator('#mtUnderdogDashboard *')).toHaveCount(0);
});

test('Ask Jack releases suggestions on exit without losing an unsent question',async({page})=>{
  await page.setViewportSize({width:390,height:840});
  await page.evaluate(()=>{
    window._qaMineCache={uid:'memory-test',at:Date.now(),list:[]};
    window._qaPicked='startsit';
    switchPage('askjack');
  });
  const input=page.locator('#qaOpt-startsit-0');
  const options=page.locator('#qaPlayerList option');
  await expect(options.first()).toBeAttached();
  await input.fill('Josh Allen');
  await page.evaluate(()=>switchPage('home'));
  await expect(page.locator('datalist[data-qa-options]')).toHaveCount(0);
  await page.evaluate(()=>switchPage('askjack'));
  await expect(input).toHaveValue('Josh Allen');
  await expect(options.first()).toBeAttached();
});

test('roster updates read only league fields and unchanged game saves stay quiet',async({page})=>{
  const fields=await page.evaluate(()=>{
    const keys=[];
    window.receiveRoster({exists:true,get(k){keys.push(k);},data(){throw Error('full decode');}});
    audit.saves=[];
    localStorage.setItem('fg_games_played','20');
    window._saveGameDataToCloud();
    window._saveGameDataToCloud();
    localStorage.setItem('fg_games_played','21');
    audit.failOnce=true;
    window._saveGameDataToCloud();
    return keys;
  });
  expect(fields.sort()).toEqual(['leagueSeenAt','savedLeagueOrder','savedLeagues']);
  await page.evaluate(()=>{window._saveGameDataToCloud();window._saveGameDataToCloud();});
  expect(await page.evaluate(()=>audit.saves)).toEqual([20,21,21]);
});
