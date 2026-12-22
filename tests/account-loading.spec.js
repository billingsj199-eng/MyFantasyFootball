const {test,expect}=require('@playwright/test');

// Hold each server response separately. No access to production accounts.
test.beforeEach(async ({page})=>{
  await page.route('https://**/*',r=>r.request().url().includes('/firebasejs/')
    ? r.fulfill({contentType:'application/javascript',body:''}) : r.abort());
  // Week 14: from Week 15 on the site hides Redraft and moves its visitors to Weekly.
  await page.clock.setFixedTime(new Date('2026-12-09T18:00:00Z'));
  await page.addInitScript(()=>{
    localStorage.setItem('mff_seen_intro','1');
    localStorage.setItem('mff_board_mode','weekly');
    localStorage.setItem('hl_best_streak','10');
    const user={uid:'loading-test',email:'loading@example.invalid'};
    const callbacks=new Set();
    const auth={currentUser:null,onAuthStateChanged(cb){
      callbacks.add(cb);
      if(auth.currentUser) queueMicrotask(()=>cb(user));
      return ()=>callbacks.delete(cb);
    }};
    window.resolveAccount=()=>{auth.currentUser=user; for(const cb of [...callbacks]) cb(user);};
    const ref=path=>({
      doc:n=>ref(path+'/'+n),collection:n=>ref(path+'/'+n),settings(){},enablePersistence:async()=>{},
      get:async()=>({exists:false,data:()=>undefined}),set:async()=>{},
      onSnapshot(opts,cb){
        const deliver=data=>cb({exists:true,data:()=>data,metadata:{fromCache:false,hasPendingWrites:false}});
        if(path==='/settings/active_week') window.resolveWeek=()=>deliver({week:14,publishedWeek:14});
        if(path==='/users/loading-test/data/arcade') window.resolveGames=()=>deliver({rev:1,xp:125,best:{higherlower:7}});
        return ()=>{};
      }
    });
    const db=ref('');
    window.firebase={apps:[{}],app:()=>({}),auth:()=>auth,firestore:()=>db};
  });
});

test('a slow week response never paints Redraft over a saved Weekly preference',async({page})=>{
  await page.setViewportSize({width:390,height:844});
  await page.goto('/#rankings');
  await page.waitForFunction(()=>!!window.resolveWeek);
  await page.evaluate(()=>window.resolveAccount());
  // The Home snapshot timeout can fire before the live week is known.
  await page.waitForFunction(()=>window._weekUsingSnapshot);
  expect(await page.locator('#tbody tr[data-idx]').count()).toBe(0);
  await expect(page.locator('#whHeading')).toHaveText('Rankings');
  await expect(page.locator('#rnkMobCtlSummary')).toBeHidden();
  await expect(page.getByRole('button',{name:'Open Redraft'})).toBeVisible();
  await page.evaluate(()=>window.resolveWeek());
  await expect(page.locator('#whHeading')).toHaveText('Weekly rankings');
  await expect(page.locator('#rnkMobCtlSummary')).toBeVisible();
  await expect(page.locator('#rnkMobCtlSummary')).toContainText('WEEKLY');
  await expect(page.locator('#tbody tr[data-idx]').first()).toBeVisible();
});

test('a deliberate format choice remains usable even when settings are late',async({page})=>{
  await page.goto('/#rankings');
  await page.waitForFunction(()=>!!window.resolveWeek);
  await page.getByRole('button',{name:'Open Redraft'}).click();
  await expect(page.locator('#tbody tr[data-idx]').first()).toBeVisible();
  // The heading updates a moment later, so check the board itself first.
  expect(await page.evaluate(()=>{window.resolveWeek();return currentMode;})).toBe('redraft');
  await expect(page.locator('#whHeading')).toHaveText('Redraft rankings');
  expect(await page.evaluate(()=>localStorage.getItem('mff_board_mode'))).toBe('redraft');
});

test('Games waits for account progress before showing XP or local guest records',async({page})=>{
  await page.goto('/#games');
  await expect(page.locator('#arcLobby')).toBeVisible();
  await expect(page.locator('#arcSync')).toHaveText('Checking account…',{timeout:3000});
  await expect(page.locator('#arcXp')).not.toHaveText('0 XP');
  const best=page.locator('[data-games-tab="higherlower"] em');
  await expect(best).not.toHaveText('Best 10');
  await page.evaluate(()=>window.resolveAccount());
  await page.waitForFunction(()=>!!window.resolveGames);
  await expect(page.locator('#arcXp')).not.toHaveText('0 XP');
  await page.evaluate(()=>window.resolveGames());
  await expect(page.locator('#arcXp')).toHaveText('125 XP');
  await expect(best).toHaveText('Best 7');
  await expect(page.locator('#arcSync')).toHaveText('Synced to account');
});
