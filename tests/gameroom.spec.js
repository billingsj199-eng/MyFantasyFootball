const {test,expect}=require('@playwright/test');

test.use({viewport:{width:320,height:640},hasTouch:true,isMobile:true,serviceWorkers:'block'});
test.beforeEach(async({page})=>{
  await page.addInitScript(()=>localStorage.setItem('mff_seen_intro','1'));
  await page.route('**/*',route=>{
    const url=new URL(route.request().url());
    if(['127.0.0.1','localhost'].includes(url.hostname)) return route.continue();
    if(route.request().resourceType()==='image') return route.fulfill({
      contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200"><circle cx="100" cy="100" r="75"/></svg>'
    });
    return route.abort();
  });
});

test('Game room and guesses fit a narrow screen and link back to fantasy tools',async({page})=>{
  await page.goto('/#games');
  await page.waitForFunction(()=>window.MffArcade);
  await expect(page.locator('#arcLobby')).toBeVisible();
  for(const key of ['guesswho','elitepull','daily','blindrank','connections','draftbattle','careerpath','clock','higherlower','fantasygame','leaderboard']){
    await page.tap('[data-games-tab="'+key+'"]');
    await expect(page.locator('.games-subpage.active')).toBeVisible();
    await page.waitForTimeout(300);
    expect(await page.locator('.games-subpage.active').evaluate(panel=>{
      return [...panel.querySelectorAll('button,input,select')].filter(el=>{
        const r=el.getBoundingClientRect();
        return r.height && (r.left< -1 || r.right>innerWidth+1);
      }).map(el=>el.id||el.textContent);
    })).toEqual([]);
    await page.tap('#arcBack');
  }
  await page.tap('#arcLobby [data-tool=myteams]');
  await expect(page.locator('#pageMyTeams')).toBeVisible();
});

test('A daily replay has the same five cards and no extra XP',async({page})=>{
  await page.goto('/?gday=blindrank#games-blindrank');
  const round=async()=>{
    const names=[];
    for(let i=0;i<5;i++){
      await page.waitForSelector('#gamesBlindrank [data-slot]');
      names.push(await page.locator('.br-hero strong').innerText());
      await page.locator('#gamesBlindrank [data-slot]').first().click();
    }
    return names;
  };
  const first=await round();
  const xp=await page.locator('#arcXp').textContent();
  await page.reload();
  expect(await round()).toEqual(first);
  await expect(page.locator('#gamesBlindrank .arc-result')).toContainText('Practice');
  await expect(page.locator('#arcXp')).toHaveText(xp);
});

test('Focus mode uses a blurred photo and leaves the classic streak alone',async({page})=>{
  await page.goto('/#games-elitepull');
  await page.waitForFunction(()=>window.MffArcade);
  await page.selectOption('#photoMode','focus');
  await expect(page.locator('#epuImage')).toBeVisible();
  await expect(page.locator('#epuImage')).toHaveCSS('filter',/blur\(12px\)/);
  await page.selectOption('#photoMode','classic');
  await expect(page.locator('#epuImage')).toHaveCSS('filter',/blur\(0px\)|brightness\(1.05\)$/);
  expect(await page.evaluate(()=>localStorage.getItem('epu_played'))).toBeNull();
});

test('Mock account retains high score and records new daily and weekly bests',async({page})=>{
  await page.goto('/#games');
  await page.waitForFunction(()=>window.MffArcade);
  const scores=await page.evaluate(async()=>{
    const old={arcBlind:{highScore:10,dayKey:'2020-01-01',dayBest:10,wkKey:'2020-01-01',wkBest:10}};
    window._authCurrentUser={uid:'fixture',displayName:'Test player'};
    const ref={get:async()=>({exists:true,data:()=>old}),set:async value=>Object.assign(old,value)};
    const firestore=()=>({collection:()=>({doc:()=>ref,get:async()=>[{id:'fixture',data:()=>old}]})});
    firestore.FieldValue={delete:()=>undefined};
    window.firebase={firestore};
    window._mffArcSave('arcBlind',7);
    await new Promise(resolve=>setTimeout(resolve,30));
    return old.arcBlind;
  });
  expect(scores).toMatchObject({highScore:10,dayBest:7,wkBest:7});
  await page.click('#arcBoard');
  await expect(page.locator('#arcBlindList')).toContainText('10.0 PTS');
  await page.click('[data-lbt=today]');
  await expect(page.locator('#arcBlindList')).toContainText('7.0 PTS');
});
