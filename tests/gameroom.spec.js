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
  for(const key of ['startsit','cap','trivia','guesswho','elitepull','daily','blindrank','connections','draftbattle','careerpath','clock','higherlower','fantasygame','leaderboard']){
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

test('Game room filter narrows choices and links to both new daily games',async({page})=>{
  await page.goto('/#games');
  await expect(page.locator('#arcCount')).toHaveText('0 / 9');
  await page.tap('[data-category=lineups]');
  const visible=page.locator('#arcLobby .games-tab:visible');
  await expect(visible.locator('strong')).toHaveText(['Start or Sit','Cap Challenge','Draft Battles','Fantasy Game']);
  await page.tap('[data-games-tab=cap]');
  await expect(page.locator('#gamesCap [data-salary]')).toHaveCount(12);
  await page.tap('#arcBack');
  await expect(visible).toHaveCount(4);
  await page.tap('[data-category=stats]');
  await expect(visible).toHaveCount(4);
  await page.tap('[data-category=players]');
  await expect(visible).toHaveCount(4);
  await page.tap('[data-category=all]');
  await page.tap('[data-games-tab=daily]');
  for(const id of ['startsit','cap','trivia']) {
    await expect(page.locator('#arcDailyList a[href="?gday='+id+'#games-'+id+'"]')).toBeVisible();
    await expect(page.locator('#gameLinks a[href="#games-'+id+'"]')).toHaveCount(1);
  }
});

test('Start or Sit grades five distinct weekly pairs from game logs and guards daily XP',async({page})=>{
  await page.goto('/?gday=startsit#games-startsit');
  const game=page.locator('#gamesStartsit');
  const cards=game.locator('[data-start]');
  await expect(cards).toHaveCount(2);
  const [year,week]=(await game.locator('.br-title span').textContent()).match(/\d+/g).map(Number);
  const players=new Set();
  const totals=[0,0];
  for(let n=0;n<5;n++) {
    const names=await cards.locator('strong').allTextContents();
    names.forEach(name=>players.add(name));
    const scores=await page.evaluate(({names,year,week})=>names.map(name=>{
      const log=WEEKLY_STATS_ACTIVE[name] || Object.entries(WEEKLY_STATS_ACTIVE).find(([key])=>key.startsWith(name+' ('))[1];
      const g=log.seasons[year].find(row=>row.wk===week);
      return Math.round(10*g.fpts+5*(g.rec||0));
    }),{names,year,week});
    expect(scores[0]).not.toEqual(scores[1]);
    const pick=Number(scores[1]>scores[0]);
    totals[0]+=scores[pick];
    totals[1]+=scores[1-pick];
    await cards.nth(pick).tap();
    await expect(cards.nth(pick)).toBeDisabled();
    await expect(game.locator('.ss-winner b')).toContainText((scores[pick]/10).toFixed(1));
    if(n<4) await game.locator('[data-act=next]').tap();
  }
  expect(players.size).toBe(10);
  await expect(game.locator('.lineup-review>div').first().locator('b')).toHaveText([
    '5/5','Starters · '+(totals[0]/10).toFixed(1),'Bench · '+(totals[1]/10).toFixed(1)
  ]);
  await expect(game.locator('.arc-result')).toContainText('+40 XP');
  await game.locator('[data-act=again]').tap();
  for(let n=0;n<5;n++) {
    expect(await cards.locator('strong').allTextContents()).toEqual([...players].slice(2*n,2*n+2));
    await cards.first().tap();
    if(n<4) await game.locator('[data-act=next]').tap();
  }
  await expect(game.locator('.arc-result')).toContainText('Practice');
  await page.tap('#arcBack');
  await expect(page.locator('#arcXp')).toHaveText('40 XP');
  await expect(page.locator('#arcCount')).toHaveText('1 / 9');
  await expect(page.locator('[data-games-tab=startsit] em')).toHaveText('Best 5/5');
});

test('Cap Challenge enforces the budget and rewards the actual optimal roster',async({page})=>{
  await page.goto('/?gday=cap#games-cap');
  const game=page.locator('#gamesCap');
  const picks=game.locator('[data-salary]');
  await expect(picks).toHaveCount(12);
  const lock=game.locator('[data-act=lock]');
  const values=await picks.evaluateAll(els=>els.map(el=>({
    price:Number(el.querySelector('b').textContent.slice(1)),
    points:Math.round(10*parseFloat(el.lastElementChild.textContent))
  })));
  await expect(lock).toBeDisabled();
  for(const i of [0,3,6,9]) await picks.nth(i).tap();
  await expect(game.locator('.cap-bar')).toContainText('over');
  await expect(lock).toBeDisabled();
  await picks.nth(0).tap();
  await expect(picks.nth(0)).toHaveAttribute('aria-pressed','false');
  await game.locator('[data-act=clear]').tap();
  await expect(game.locator('.cap-bar')).toContainText('$100 left');
  let max=0,best;
  for(let j=0;j<81;j++) {
    const indices=[0,1,2,3].map(i=>3*i+Math.floor(j/3**i)%3);
    const cost=indices.reduce((s,i)=>s+values[i].price,0);
    const points=indices.reduce((s,i)=>s+values[i].points,0);
    if(cost<=100 && points>max) { max=points; best=indices; }
  }
  await expect(game.locator('.cap-bar b').last()).toHaveText((max/10).toFixed(1));
  for(const i of best) await picks.nth(i).tap();
  await lock.tap();
  await expect(game.locator('.arc-result')).toContainText('+40 XP · 100%');
  await expect(game.locator('.lineup-review')).toContainText((max/10).toFixed(1)+' pts');
  await page.reload();
  for(const i of best) await picks.nth(i).tap();
  await lock.tap();
  await expect(game.locator('.arc-result')).toContainText('Practice');
  await page.tap('#arcBack');
  await expect(page.locator('#arcXp')).toHaveText('40 XP');
  await expect(page.locator('[data-games-tab=cap] em')).toHaveText('Best 100%');
});

test('NFL Trivia has photo-backed choices and an accessible, scored daily replay',async({page})=>{
  await page.emulateMedia({reducedMotion:'reduce'});
  // Losing both remote headshot providers must still leave a real local portrait.
  await page.route(/^https?:\/\/(a\.espncdn\.com|static\.www\.nfl\.com)\//,route=>route.abort());
  await page.goto('/?gday=trivia#games-trivia');
  const game=page.locator('#gamesTrivia');
  const cards=game.locator('.tq-card');
  await expect(cards).toHaveCount(4);
  // The Minnesota action shot centers a defender. Use the Jets portrait on a CDN miss.
  const backups=await page.evaluate(()=>window._mffHeadshotChain('Sam Darnold',{team:'MIN',portrait:true}));
  expect(backups).toContain('img/cutouts/sam-darnold/NYJ.webp');
  expect(backups).not.toContain('img/cutouts/sam-darnold/MIN.webp');
  const round=async()=>{
    const names=[];
    let hits=0;
    for(let j=0;j<5;j++){
      await expect(cards).toHaveCount(4);
      await expect(game.locator('.tq-face img.ready')).toHaveCount(4);
      expect(await cards.evaluateAll(buttons=>buttons.every(el=>{
        const img=el.querySelector('img');
        return img.naturalWidth>0 && el.getBoundingClientRect().right<=innerWidth+1 &&
          getComputedStyle(el).animationName==='none';
      }))).toBe(true);
      const players=await cards.locator('strong').allTextContents();
      expect(new Set(players).size).toBe(4);
      names.push(players);
      await cards.first().press('Enter');
      const next=game.locator('[data-answer=next]');
      await expect(next).toBeFocused();
      await expect(game.locator('.tq-card:disabled')).toHaveCount(4);
      const values=await cards.locator('.tq-mark').allTextContents();
      const stats=values.map(text=>Number(text.replace(/[^0-9.]/g,'')));
      expect(stats[values.findIndex(t=>t.startsWith('✓'))]).toEqual(Math.max(...stats));
      hits+=Number(values[0].startsWith('✓'));
      await next.press('Enter');
    }
    await expect(game.locator('.tq-recap>div')).toHaveCount(5);
    await expect(game.locator('.arc-result')).toContainText(hits+'/5 correct');
    return names;
  };
  const first=await round();
  const xp=await page.evaluate(()=>MffArcade.profile().xp);
  await game.locator('button.ag-main').click();
  expect(await round()).toEqual(first);
  await expect(game.locator('.arc-result')).toContainText('Practice');
  expect(await page.evaluate(()=>MffArcade.profile().xp)).toBe(xp);
  expect(xp).toBeGreaterThan(0);
});

test('Trivia library reveals portraits on misses, respects namesakes and resets cleanly',async({page})=>{
  await page.goto('/#games');
  await page.waitForFunction(()=>window.MffArcade);
  await page.evaluate(async()=>{
    window.isAdmin=()=>true;
    document.body.classList.add('mff-admin');
    window.switchPage('trivia');
    await Promise.all([window._ensureChunk('trivia'),window._loadLegendHeadshots(),window._loadTriviaLibrary()]);
    window._triviaEntryPick('library');
    window._triviaPlayLibraryBoard('s1984-fpts-all');
  });
  const board=page.locator('#triviaBoardArea');
  await expect(board.locator('.trivia-cell[data-idx]')).toHaveCount(20);
  await page.evaluate(()=>window._triviaGiveUp());
  await expect(board.locator('.trivia-cell.wrong .reveal-name')).toHaveCount(20);
  await expect(board.locator('img[src*="headshots/384/dan-marino"]')).toHaveCount(1);
  // The 1980s Miami player must never show the photo of Baltimore's 2005 rookie.
  await expect(board.locator('img[src*="/8437.png"]')).toHaveCount(0);
  await expect.poll(()=>board.locator('.trivia-cell-reveal img[hidden]').count()).toBe(0);
  expect(await board.locator('.trivia-cell-reveal').evaluateAll(reveals=>reveals.every(el=>
    el.querySelector('img')?.naturalWidth || el.querySelector('.trivia-initials svg')))).toBe(true);
  await page.evaluate(()=>{window._triviaResetReveals();window._triviaRevealAll();window._triviaResetReveals();});
  await expect(board.locator('.trivia-cell-reveal')).toHaveCount(0);
  await page.evaluate(()=>window._triviaRevealAll());
  await expect(board.locator('.trivia-cell.revealed .trivia-cell-reveal')).toHaveCount(20);
});
