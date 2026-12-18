const {test,expect}=require('@playwright/test');

const games=['higherlower','careerpath','blindrank','trivia','connections','guesswho','draftbattle'];
async function open(page,i,width) {
  await page.setViewportSize({width,height:860});
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.clock.setFixedTime(new Date(Date.UTC(2026,11,14+i,18)));
  await page.route('https://**/*',r=>r.abort());
  await page.addInitScript(()=>localStorage.setItem('mff_seen_intro','1'));
  await page.goto('/');
  const card=page.locator('#homeDaily');
  await expect(card).toHaveAttribute('data-game',games[i]);
  await expect(page.locator('#homeBoards + #homeDaily')).toBeAttached();
  await expect(card.locator('[data-do=play]')).toHaveCount(0);
  await bringChallengeIntoView(card);
  return card;
}
async function bringChallengeIntoView(card){
  // The standings above the card can finish rendering after the first scroll.
  // Keep the lazy challenge in view while it loads, as a visitor would.
  await expect(async()=>{
    await card.scrollIntoViewIfNeeded({timeout:2000});
    await expect(card.locator('#hdGame button').first()).toBeVisible({timeout:2000});
  }).toPass({timeout:15000});
}
for (const [i,game] of games.entries()) test('Home round · '+game,async({page})=>{
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  const card=await open(page,i,320);
  for(const width of [320,1440,390]){
    await page.setViewportSize({width,height:860});
    expect(await card.evaluate(c=>c.scrollWidth<=c.clientWidth+1 && [...c.querySelectorAll('button')].every(b=>b.getBoundingClientRect().right<=innerWidth+1))).toBeTruthy();
  }
  await card.locator('[data-do=fold]').click();
  await expect(card.locator('#hdGame')).toBeHidden();
  await card.locator('[data-do=fold]').click();
  const click=sel=>card.locator(sel).first().click({timeout:3000});
  if(game==='connections'){
    for (let n=0;n<9 && await card.locator('[data-tile]').count();n++){
      const tiles=card.locator('[data-tile]');
      while (await card.locator('[data-tile][aria-pressed=true]').count()) await click('[data-tile][aria-pressed=true]');
      const indices=[0,1,2,3+n%(await tiles.count()-3)];
      for(const k of indices) await tiles.nth(k).click();
      await click('[data-act=check]');
    }
  }else if(game==='careerpath'){
    for(let j=0;j<5;j++){await click('[data-pick]');if(j<4) await click('[data-act=next]');}
  }else if(game==='blindrank' || game==='draftbattle'){
    for(let j=0;j<5;j++) await click(game==='blindrank'?'[data-slot]':'[data-pick]');
  }else{
    for(let j=0;j<10 && await card.locator('[data-answer]').count();j++) await click('[data-answer]');
  }
  await expect(card).toContainText('1 day streak');
  await expect(card.locator('[data-do=share]')).toBeVisible();
  await expect(page.locator('#pageHome')).toBeVisible();
  const xp=await page.evaluate(()=>MffArcade.profile().xp);
  expect(xp).toBeGreaterThan(0);
  await page.reload();
  await expect(card.locator('[data-do=share]')).toBeVisible();
  expect(await page.evaluate(()=>MffArcade.profile().xp)).toBe(xp);
  expect(errors).toEqual([]);
});
test('Inline trivia stays on Home without loading Games and survives navigation', async({page})=>{
  test.skip(process.env.MFF_SPLIT!=='1','Unsplit sites use the archive directly');
  const card=await open(page,3,390);
  const picks=card.locator('[data-answer]');
  await expect(picks).toHaveCount(4);
  expect(await page.evaluate(()=>window._chunkLoaded('games'))).toBe(false);
  await expect(page.locator('script[src*="all_players.js"]')).toHaveCount(0);
  await expect(page.locator('#hdGame:focus')).toHaveCount(0);
  await picks.first().press('Enter');
  await expect(picks.first()).toBeFocused();
  await picks.first().press('Enter');
  await expect(card.locator('.hd-prompt')).toContainText('2 of 5');
  await page.evaluate(()=>switchPage('rankings'));
  await page.evaluate(()=>switchPage('home'));
  await card.scrollIntoViewIfNeeded();
  await expect(card.locator('.hd-prompt')).toContainText('2 of 5');
  await expect(page.locator('#hdGame')).toHaveCount(1);
  expect(await page.evaluate(()=>MffArcade.profile().xp)).toBe(0);
  await page.clock.setFixedTime(new Date('2026-12-18T05:01:00Z'));
  await page.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')));
  await expect(card).toHaveAttribute('data-game','connections');
  await expect(card.locator('[data-tile]')).toHaveCount(16);
});

test('Unavailable quiz file falls back to the same daily question and options', async({page})=>{
  test.skip(process.env.MFF_SPLIT!=='1','Unsplit sites use the archive directly');
  const card=await open(page,3,390);
  const prompt=card.locator('#hdGame');
  const original=await prompt.innerText();
  await page.route('**/data/home_quiz.json*',r=>r.abort());
  await page.reload();
  await bringChallengeIntoView(card);
  await expect(card.locator('[data-answer]')).toHaveCount(4);
  expect(await prompt.innerText()).toBe(original);
  expect(await page.evaluate(()=>window._chunkLoaded('games'))).toBe(true);
});

test('Home waits for the route and skips the archive and hidden player table', async({page})=>{
  await page.route('https://**/*',r=>r.abort());
  await page.clock.setFixedTime(new Date('2026-12-16T18:00:00Z'));
  await page.addInitScript(()=>{localStorage.setItem('mff_active_week','1');localStorage.setItem('mff_seen_intro','1');});
  let unblock;
  const delayed=new Promise(resolve=>unblock=resolve);
  await page.route('**/app.js*',async r=>{await delayed;r.continue();});
  const loaded=page.goto('/');
  await page.locator('#pageRankings').waitFor({state:'attached'});
  await expect(page.locator('#pageRankings')).toBeHidden();
  unblock();
  await loaded;
  await expect(page.locator('#homeTitle')).toHaveText('Week 15');
  await expect(page.locator('#tbody [data-idx]')).toHaveCount(0);
  await expect(page.locator('#homeRankPreview .preview-player').first()).toBeVisible();
  expect(await page.evaluate(()=>performance.getEntriesByType('resource').some(t=>/all_players\.js|legend_careers\.js|weekly_stats_19/.test(t.name)))).toBeFalsy();
});


function pairedDevices(browser,profile){
  const create=async width=>{
    const page=await browser.newPage({viewport:{width,height:860}});
    await page.route('https://**/*',route=>route.request().url().includes('/firebasejs/')
      ? route.fulfill({contentType:'application/javascript',body:''}) : route.abort());
    await page.clock.setFixedTime(new Date('2026-12-16T18:00:00Z'));
    await page.exposeFunction('writeRound',value=>{profile=value;});
    await page.exposeFunction('readRound',()=>profile);
    await page.addInitScript(saved=>{
      localStorage.setItem('mff_seen_intro','1');
      const user={uid:'challenge-fixture',email:'challenge@example.invalid'};
      const auth={currentUser:user,onAuthStateChanged(cb){queueMicrotask(()=>cb(user));return ()=>{};}};
      const path='/users/challenge-fixture/data/arcade';
      const snap=()=>({exists:!!saved,data:()=>saved,metadata:{fromCache:false,hasPendingWrites:false}});
      const ref=id=>({id,collection:n=>ref(id+'/'+n),doc:n=>ref(id+'/'+n),
        settings(){},enablePersistence:async()=>{},get:async()=>({exists:false,data:()=>undefined}),set:async()=>{},
        onSnapshot(options,cb){
          if(id===path) {
            window.receiveRound=data=>{saved=data;cb(snap());};
            queueMicrotask(()=>cb(snap()));
          }
          if(id==='/settings/active_week') queueMicrotask(()=>cb({exists:true,data:()=>({week:15,publishedWeek:15})}));
          return ()=>{};
        }});
      const db=ref('');
      db.runTransaction=async fn=>fn({get:async()=>{
        const latest=await window.readRound();
        if(latest&&latest.rev>=(saved?.rev||0))saved=latest;
        return snap();
      },set:(target,data)=>{
        if(target.id===path){saved=data;window.writeRound(data);}
      }});
      window.firebase={apps:[{}],app:()=>({}),auth:()=>auth,firestore:()=>db};
    },profile);
    await page.goto('/');
    await page.locator('#homeDaily').scrollIntoViewIfNeeded();
    await expect(page.locator('#arcSync')).toHaveText('Synced to account');
    return page;
  };
  return {create,stored:()=>profile};
}
test('account challenge result reaches another device and cannot award XP twice',async({browser})=>{
  const {create,stored}=pairedDevices(browser);
  const desktop=await create(1440);
  const phone=await create(390);
  await expect(desktop.locator('#hdGame [data-slot]').first()).toBeVisible();
  await desktop.locator('#hdGame [data-slot]').first().click();
  await expect(desktop.locator('#hdGame [data-slot]')).toHaveCount(4);
  // Yesterday's result can reach Home after today's first pick.
  const previous={xp:75,last:'2026-12-15',rev:1,featured:{
    '2026-12-15':{id:'careerpath',score:4,xp:20,detail:'4/5 correct'}
  }};
  for(const page of [desktop,phone]){
    await page.evaluate(data=>window.receiveRound(data),previous);
    await expect(page.locator('#homeDaily small').first()).toContainText('1 day streak');
    await expect(page.locator('#arcXp')).toHaveText('75 XP');
  }
  await expect(desktop.locator('#hdGame [data-slot]')).toHaveCount(4);
  for(let i=0;i<4;i++) await desktop.locator('#hdGame [data-slot]').first().click();
  await expect.poll(()=>stored()?.xp||0).toBeGreaterThan(previous.xp);
  const profile=stored();
  const xp=profile.xp;
  await phone.evaluate(data=>window.receiveRound(data),profile);
  for(const page of [desktop,phone]){
    await expect(page.locator('#homeDaily')).toContainText('2 day streak');
    await expect(page.locator('#arcXp')).toHaveText(xp+' XP');
    await expect(page.locator('#homeDaily [data-do=share]')).toBeVisible();
  }
  await phone.close();
  await desktop.close();
  const mobile=await create(390);
  await expect(mobile.locator('#homeDaily [data-do=share]')).toBeVisible();
  await expect(mobile.locator('#homeDaily')).toContainText('+'+(xp-previous.xp)+' XP');
  await expect(mobile.locator('#homeDaily')).toContainText('2 day streak');
  await mobile.evaluate(()=>{
    const root=document.createElement('div');
    root.dataset.challengeDay='2026-12-16';
    window.MffArcade.finish(root,'blindrank',10,'Replay',true,true);
  });
  await expect(mobile.locator('#arcSync')).toHaveText('Synced to account');
  expect(await mobile.evaluate(()=>window.MffArcade.profile().xp)).toBe(xp);
  await mobile.close();
});

test('Game room gives one daily bonus across stale devices and syncs the equipped jersey',async({browser})=>{
  const {games}=require('../game-rewards.js');
  const daily=Object.fromEntries(games.filter(k=>k!=='sleepers').map(k=>[k,'2026-12-16']));
  const {create,stored}=pairedDevices(browser,{rev:1,xp:90,daily,featured:{
    '2026-12-15':{id:'careerpath',score:3,xp:20,detail:'3/5 correct'}
  }});
  const desktop=await create(1280),phone=await create(390);
  for(const p of [desktop,phone]){
    await p.goto('/#games');
    await expect(p.locator('#arcXp')).toHaveText('90 XP');
    await expect(p.locator('#arcCount')).toHaveText('9 / 10');
  }
  const finish=p=>p.evaluate(()=>window.MffArcade.finish(document.createElement('div'),'sleepers',40,'Round',true));
  await finish(desktop);
  await expect.poll(()=>stored()?.xp).toBe(160);
  await expect(phone.locator('#arcXp')).toHaveText('90 XP');
  await finish(phone);
  await expect.poll(()=>stored()?.rev).toBe(3);
  expect(stored().xp).toBe(160);
  expect(stored().wins).toBe(1);
  await phone.click('#arcProfile summary');
  await phone.click('[data-jersey=tide]');
  await expect.poll(()=>stored()?.jersey).toBe('tide');
  await desktop.evaluate(data=>window.receiveRound(data),stored());
  await desktop.click('#arcProfile summary');
  await expect(desktop.locator('#arcKitStatus')).toContainText('Wearing High Tide');
  await expect(desktop.locator('#arcDailyBoost')).toContainText('2 day streak');
  await expect(desktop.locator('#arcDailyBoost')).toContainText('50 XP earned');
  await expect(desktop.locator('#arcXp')).toHaveText('160 XP');
  await desktop.close();await phone.close();
});
