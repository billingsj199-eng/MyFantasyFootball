const {test,expect}=require('@playwright/test');
test('Game room streaks cover consecutive dates, grace days, missed days and older Home records',()=>{
  const r=require('../game-rewards.js');
  const p={xp:30,daily:{trivia:'2026-03-08',cap:'2026-03-09'},featured:{
    '2026-03-07':{id:'guesswho',xp:5},'2026-03-08':{id:'trivia',xp:5}
  }};
  r.restore(p,{rounds:{'2026-03-06':r.entry('trivia',20),'bad':r.entry('cap',5)}});
  expect(r.streak(p,'2026-03-09')).toBe(4);
  expect(r.streak(p,'2026-03-10')).toBe(4);
  expect(r.streak(p,'2026-03-11')).toBe(0);
  expect(r.streak(p,'2026-03-09','trivia')).toBe(1);
  expect(r.streak(p,'2026-03-10','trivia')).toBe(0);
  expect(r.best(p)).toBe(4);
  expect(p.xp).toBe(30);
  expect(r.shift('2024-03-01',-1)).toBe('2024-02-29');
  expect(r.shift('2027-01-01',-1)).toBe('2026-12-31');
});
test('Game room combines split daily sets, handles overlapping guest XP and preserves late finishes',()=>{
  const r=require('../game-rewards.js');
  const date='2026-12-18';
  function build(ids){
    const p={xp:0,perfect:0,wins:0,daily:{},featured:{}};
    r.restore(p,{});
    for(const id of ids){
      p.xp+=5;
      r.merge(p,{rounds:{[date]:r.entry(id,5)}});
    }
    return p;
  }
  const a=build(r.games.slice(0,6)),b=build(r.games.slice(5));
  a.xp+=b.xp;r.merge(a,b);
  expect(a.xp).toBe(100);
  const complete=build(r.games);
  expect(complete.xp).toBe(100);
  a.xp+=complete.xp;r.merge(a,complete);
  expect(a.xp).toBe(100);
  a.xp+=5;r.merge(a,{rounds:{'2026-12-19':r.entry('trivia',5)}});
  a.xp+=5;r.merge(a,{rounds:{[date]:r.entry('trivia',5)}});
  expect(a.xp).toBe(105);
  expect(r.streak(a,'2026-12-19','trivia')).toBe(2);
  expect(r.equipped({...a,jersey:'dynasty'}).key).toBe('home');
});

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
  for(const key of ['sleepers','startsit','cap','trivia','guesswho','elitepull','daily','blindrank','connections','draftbattle','careerpath','clock','higherlower','fantasygame','leaderboard']){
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

test('Game room shuffle respects filters and rules match each game at phone width',async({page})=>{
  await page.goto('/#games');
  await expect(page.locator('#arcCount')).toHaveText('0 / 10');
  const toolbar=page.locator('.arc-tools button:visible');
  expect(await toolbar.evaluateAll(buttons=>new Set(buttons.map(b=>b.offsetTop)).size)).toBe(1);
  await page.tap('[data-category=stats]');
  const games=await page.locator('[data-group=stats]').evaluateAll(items=>items.map(item=>item.dataset.gamesTab));
  let previous;
  for(let i=0;i<3;i++){
    await page.tap('#arcShuffle');
    const picked=await page.locator('#arcRules').getAttribute('data-game');
    expect(games).toContain(picked);
    expect(picked).not.toBe(previous);
    previous=picked;
    await page.tap('#arcBack');
  }
  await page.tap('[data-category=all]');
  const guide=page.locator('dialog.arc-guide');
  for(const id of ['sleepers','startsit','cap','trivia','guesswho','elitepull','daily','blindrank','connections','draftbattle','careerpath','clock','higherlower','fantasygame']){
    const tab=page.locator('[data-games-tab="'+id+'"]');
    await tab.tap();
    await page.tap('#arcRules');
    await expect(guide).toBeVisible();
    await expect(guide).toHaveCSS('opacity','1');
    await expect(guide.locator('h2')).toContainText(await tab.locator('strong').textContent());
    await expect(guide.locator('p')).toHaveCount(3);
    expect(await guide.evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true);
    if(id==='trivia')await page.keyboard.press('Escape');
    else await guide.locator('.arc-guide-play').tap();
    await expect(guide).toBeHidden();
    await page.tap('#arcBack');
  }
  await page.tap('[data-games-tab=daily]');
  await expect(page.locator('#arcDailyList a')).toHaveCount(10);
});
test('Game room groups playable cards and keeps standings and classic records in one place',async({page})=>{
  await page.goto('/#games');
  await expect(page.locator('#arcToday .games-tab:visible')).toHaveCount(2);
  await expect(page.locator('#arcLobby .games-tabs h2')).toHaveText(['Lineup games','Trivia & stats','Player puzzles']);
  await expect(page.locator('#arcLobby .games-tabs button')).toHaveCount(12);
  await expect(page.locator('#arcLobby [data-games-tab=leaderboard]')).toHaveCount(0);
  await page.tap('#arcBoard');
  await expect(page.locator('#gamesLeaderboard .fb-entry')).toHaveCount(2);
  await expect(page.locator('#lbMore .lb-card')).toBeHidden();
  await page.tap('#lbMore summary');
  const records=page.locator('#lbMore [data-record]:visible');
  await expect(records).toHaveCount(1);
  await page.selectOption('#lbPanelGames select',{label:'Beat the Clock · points'});
  await expect(records).toHaveAttribute('data-record','Beat the Clock · points');
  await page.tap('#lbTabDaily');
  await expect(records).toHaveAttribute('data-record',/Draft Day/);
  await page.selectOption('#lbPanelDaily select',{label:'Daily Guess Who'});
  await expect(records).toHaveAttribute('data-record','Daily Guess Who');
  await page.tap('#lbTabGames');
  await expect(records).toHaveAttribute('data-record','Beat the Clock · points');
  await page.reload();
  await expect(page.locator('#gamesLeaderboard')).toBeVisible();
  await page.tap('#arcBack');
  await page.tap('[data-category=players]');
  await expect(page.locator('#arcLobby h2:visible')).toHaveText('Player puzzles');
  await expect(page.locator('#arcToday button:visible')).toHaveCount(0);
});
test('Game room shows badge and level milestones at the last daily finish and preserves XP on practice',async({page})=>{
  await page.clock.install({time:new Date('2026-12-18T16:00:00Z')});
  await page.addInitScript(()=>{
    const daily=Object.fromEntries(['trivia','startsit','cap','draftbattle','blindrank','clock','higherlower','careerpath','connections'].map(k=>[k,'2026-12-18']));
    localStorage.setItem('mff_arc_profile',JSON.stringify({xp:90,daily,wins:9,best:{clock:30,cap:77,blindrank:4,startsit:4}}));
  });
  await page.goto('/#games');
  await expect(page.locator('#arcGoal')).toContainText('10 XP to level 2');
  await expect(page.locator('#arcCount')).toHaveText('9 / 10');
  await page.tap('#sleeperSpot');
  await page.tap('[data-sl=start]');
  await page.check('.sl-captain input');
  for(const [i,name] of ['Andrew Luck','DeAngelo Williams','Calvin Johnson','Dwayne Allen','Darren Waller'].entries()){
    await page.fill('#sl-answer',name);
    await page.tap('#gamesSleepers button[type=submit]');
    if(i!==4)await page.tap('[data-sl=next]');
  }
  const rewards=page.locator('#gamesSleepers .arc-rewards');
  await expect(rewards).toContainText('All daily challenges complete');
  await expect(rewards).toContainText('Versatile · Perfect game · Closer badges unlocked');
  await expect(rewards.locator('progress')).toHaveAttribute('value','80');
  await expect(rewards).toContainText('+50 bonus XP');
  await expect(rewards).toContainText('1 day streak');
  await rewards.locator('.arc-wear').tap();
  await expect(rewards.locator('.arc-wear')).toContainText('Wearing High Tide');
  await expect(page.locator('#gamesSleepers .arc-next-game')).toHaveCount(0);
  await page.tap('[data-sl=practice]');
  for(let i=0;i<5;i++){
    await page.tap('[data-sl=pass]');
    if(i!==4)await page.tap('[data-sl=next]');
  }
  await expect(rewards).toHaveCount(0);
  await page.tap('#arcBack');
  await expect(page.locator('#arcXp')).toHaveText('180 XP');
  await expect(page.locator('#arcCount')).toHaveText('10 / 10');
  await expect(page.locator('#arcGoal')).toContainText('20 XP to level 3');
  await expect(page.locator('#arcDailyBoost')).toContainText('+50 XP earned');
  await page.tap('#arcProfile summary');
  await expect(page.locator('[data-jersey=tide]')).toHaveAttribute('aria-pressed','true');
  await expect(page.locator('[data-jersey=blaze]')).toBeDisabled();
  await expect(page.locator('#arcWeek .filled')).toHaveCount(1);
  await expect(page.locator('#arcKitCount')).toHaveText('2 / 10 unlocked');
  await expect(page.locator('#arcBadges .earned')).toHaveCount(4);
  await expect(page.locator('#sleeperSpot em')).toContainText('Done');
});

test('Trivia close calls grades five rounds, reviews misses and offers another game',async({page})=>{
  await page.goto('/#games-trivia');
  const root=page.locator('#gamesTrivia');
  await root.locator('.tq-difficulty').selectOption('close');
  await expect(root.locator('.tq-goal')).toContainText('3 of 5');
  let misses=0;
  for(let i=0;i<5;i++){
    const choice=root.locator('.tq-standard .tq-card');
    await expect(choice).toHaveCount(4);
    expect(new Set(await choice.locator('strong').allTextContents()).size).toBe(4);
    await choice.first().tap();
    await expect(root.locator('.tq-feedback small')).toContainText('ahead of');
    const values=(await choice.locator('.tq-mark').allTextContents()).map(t=>Number(t.replace(/[^.\d]/g,'')));
    expect(new Set(values).size).toBe(4);
    expect(await root.locator('.tq-card.right').count()).toBe(1);
    const best=Math.max(...values);
    if(values[0]!==best)misses++;
    const compare=values[0]!==best?values[0]:values.sort((a,b)=>b-a)[1];
    const margin=await root.locator('.tq-feedback small').textContent();
    expect(parseFloat(margin.replace(/,/g,''))).toBeCloseTo(best-compare,1);
    await root.locator('[data-answer=next]').tap();
  }
  await expect(root.locator('.tq-summary')).toContainText('Best streak');
  await expect(root.locator('.tq-recap>div')).toHaveCount(5);
  await expect(root.locator('.tq-recap small').filter({hasText:'Your pick'})).toHaveCount(misses);
  await root.locator('.arc-next-game').tap();
  await expect(page.locator('#gamesCareerpath [data-pick]').first()).toBeVisible();
  await page.goto('/?gday=trivia#games-trivia');
  await expect(root.locator('.tq-standard .tq-card')).toHaveCount(4);
  await expect(root.locator('.tq-difficulty')).toHaveCount(0);
  await root.getByRole('button',{name:'Custom categories'}).tap();
  await expect(page.locator('#arcMode')).toBeHidden();
  await page.tap('#arcRules');
  await expect(page.locator('#arcGuideName')).toHaveText('Custom trivia');
});

test('Game room Beat the Clock reports each actual point award and combo reset',async({page})=>{
  await page.goto('/#games-clock');
  const game=page.locator('#gamesClock');
  await game.locator('[data-act=start]').tap();
  const input=game.locator('input');
  const submit=async name=>{await input.fill(name);await input.press('Enter');};
  for(const [i,player] of ['Derrick Henry','Jonathan Taylor','Nick Chubb','Josh Jacobs','Saquon Barkley','Dalvin Cook','Christian McCaffrey'].entries()){
    await submit(player);
    await expect(game.locator('.ag-note')).toContainText('+'+(i<3?10:i<6?20:30)+' pts');
  }
  await expect(game.locator('#arcCombo')).toContainText('120 pts · 3×');
  await submit('Nobody');
  await expect(game.locator('#arcCombo')).toHaveText('120 pts · 1×');
  await game.locator('[data-act=stop]').tap();
  await expect(game.locator('.arc-result')).toContainText('120 pts · 7 names');
});

test('Game room Fantasy Game shows win and grade targets for each scoring period',async({page})=>{
  await page.goto('/#games-fantasygame');
  const target=page.locator('#fgGradeGoal');
  await expect(target).toHaveText('Win at 2040 · A at 2400 · A+ at 2640');
  await expect(page.locator('#fgSubtitle')).toContainText('2040 points to win');
  await page.tap('#fgModeWeek');
  await expect(target).toHaveText('Win at 238 · A at 280 · A+ at 308');
  await expect(page.locator('#fgSubtitle')).toContainText('238 points to win');
  await page.tap('#fgLeagueCollege');
  await expect(target).toHaveText('Win at 273.7 · A at 322 · A+ at 354.2');
  await page.tap('#fgModeSeason');
  await expect(target).toHaveText('Win at 2346 · A at 2760 · A+ at 3036');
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
  await page.click('#lbMore summary');
  await expect(page.locator('#arcBlindList')).toContainText('10.0 PTS');
  await page.click('[data-lbt=today]');
  await expect(page.locator('#arcBlindList')).toContainText('7.0 PTS');
});

test('Game room filter narrows choices and links to the daily games',async({page})=>{
  await page.goto('/#games');
  await expect(page.locator('#arcCount')).toHaveText('0 / 10');
  await page.tap('[data-category=lineups]');
  const visible=page.locator('#arcLobby .games-tab:visible');
  await expect(visible.locator('strong')).toHaveText(['Daily Sleepers','Start or Sit','Cap Challenge','Draft Battles','Fantasy Game']);
  await page.tap('[data-games-tab=cap]');
  await expect(page.locator('#gamesCap [data-salary]')).toHaveCount(12);
  await page.tap('#arcBack');
  await expect(visible).toHaveCount(5);
  await page.tap('[data-category=stats]');
  await expect(visible).toHaveCount(4);
  await page.tap('[data-category=players]');
  await expect(visible).toHaveCount(4);
  await page.tap('[data-category=all]');
  await page.tap('[data-games-tab=daily]');
  for(const id of ['sleepers','startsit','cap','trivia']) {
    await expect(page.locator('#arcDailyList a[href="?gday='+id+'#games-'+id+'"]')).toBeVisible();
    await expect(page.locator('#gameLinks a[href="#games-'+id+'"]')).toHaveCount(1);
  }
});

test('Start or Sit grades five distinct weekly pairs from game logs and guards daily XP',async({page})=>{
  await page.goto('/?gday=startsit#games-startsit');
  const game=page.locator('#gamesStartsit');
  const cards=game.locator('[data-start]');
  await expect(cards).toHaveCount(2);
  await expect(game.locator('.ss-recent small')).toHaveCount(6);
  await expect(game.locator('.ss-recent small').first()).toHaveText(/^W\d+$/);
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
  await expect(page.locator('#arcCount')).toHaveText('1 / 10');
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
  await expect(game.locator('.cap-target')).toContainText('Free up $');
  await expect(lock).toBeDisabled();
  await picks.nth(0).tap();
  const short=[2,3,6,9].reduce((s,i)=>s+values[i].price,0)-100;
  if(short>0)await expect(game.locator('.cap-target')).toContainText('Free up $'+short+' to fill the open slots');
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
  await expect(game.locator('.cap-target progress')).toHaveJSProperty('max',Math.ceil(max*95/100));
  for(const i of best) await picks.nth(i).tap();
  await expect(game.locator('.cap-target')).toContainText('Winning lineup');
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

test('Daily Fantasy Trivia uses the advertised edition, grades each format and shares a spoiler-free score',async({page})=>{
  test.skip(process.env.MFF_SPLIT!=='1','The daily editions are generated by the production build.');
  await page.addInitScript(()=>{
    Object.defineProperty(navigator,'share',{value:async data=>{window.shared=data;}});
  });
  await page.goto('/#games');
  const spot=page.locator('#fiveSpot');
  await expect(spot).toBeVisible();
  const headline=await spot.locator('strong').textContent();
  await spot.tap();
  const root=page.locator('#gamesTrivia');
  await expect(root.locator('.five-title h2')).toHaveText(headline);
  const pack=await page.evaluate(async()=>{
    const day=MffArcade.day;
    return (await fetch('data/fantasy-five/'+day+'.json?v='+_SPLIT_LAZY_DATA.five[day][2])).json();
  });
  const full=[];
  let faces=0;
  for(const q of pack.questions){
    const options=root.locator('.tq-card');
    await expect(options).toHaveCount(4);
    await expect(root.locator('.five-context b')).toHaveText(q.label);
    await expect(root.locator('.five-period')).toContainText(q.period);
    await expect(root.locator('.tq-face img.ready,.tq-face svg.five-shirt')).toHaveCount(4);
    faces+=await root.locator('.tq-face img.ready').count();
    expect(await root.evaluate(el=>el.scrollWidth<=el.clientWidth+1)).toBeTruthy();
    const winner=q.focus?q.players.findIndex(p=>p.name===q.focus):
      q.players.findIndex(p=>p.value===(q.metric==='pick'?Math.min:Math.max)(...q.players.map(p=>p.value)));
    full.push(await options.locator('strong').allTextContents());
    await options.nth(winner).press('Enter');
    await expect(options.nth(winner)).toHaveClass(/right/);
    if(q.source)await expect(root.locator('.tq-feedback a')).toHaveAttribute('href',q.source);
    await root.locator('[data-answer=next]').press('Enter');
  }
  // A jersey only stands in for the rare player nobody has a picture of.
  expect(faces).toBeGreaterThanOrEqual(18);
  await expect(root.locator('.arc-result')).toContainText('+40 XP · 5/5');
  await root.locator('.five-share').tap();
  const shared=await page.evaluate(()=>window.shared);
  expect(shared.text).toContain('5/5');
  expect(shared.url).toContain('?gday=trivia#games-trivia');
  for(const name of full.flat())expect(shared.text).not.toContain(name);
  await page.reload();
  for(const choices of full){
    await expect(root.locator('.tq-card strong')).toHaveText(choices);
    await root.locator('.tq-card').first().tap();
    await root.locator('[data-answer=next]').tap();
  }
  await expect(root.locator('.arc-result')).toContainText('Practice');
  expect(await page.evaluate(()=>MffArcade.profile().xp)).toBe(40);
});

test('Fantasy trivia free play offers five seasonal categories and switches back to Classic',async({page})=>{
  test.skip(process.env.MFF_SPLIT!=='1','Requires generated category packs');
  await page.goto('/#games-trivia');
  const root=page.locator('#gamesTrivia');
  const menu=root.locator('.tq-difficulty');
  for(const id of ['scoring','playoffs','post','draft','sb']){
    await menu.selectOption(id);
    await expect(menu).toBeEnabled();
    await expect(root.locator('.five-context')).toBeVisible();
    await expect(root.locator('.tq-card')).toHaveCount(4);
    expect(await root.evaluate(el=>el.scrollWidth<=el.clientWidth+1)).toBeTruthy();
    if(id==='sb')await expect(root.locator('.five-period')).toContainText('Super Bowl');
  }
  await menu.selectOption('classic');
  await expect(root.locator('.five-context')).toHaveCount(0);
  await menu.selectOption('draft');
  for(let i=0;i<5;i++){
    const draft=(await root.locator('h3').textContent()).includes('drafted');
    await root.locator('.tq-card').first().tap();
    if(draft){
      const values=(await root.locator('.tq-mark').allTextContents()).map(t=>Number(t.replace(/\D/g,'')));
      await expect(root.locator('.tq-card.right .tq-mark')).toContainText('#'+Math.min(...values));
    }
    await root.locator('[data-answer=next]').tap();
  }
  await expect(root.locator('.arc-result')).toContainText('NFL Draft');
  expect(await page.evaluate(()=>MffArcade.profile().daily.trivia)).toBeUndefined();
});
test('Daily Fantasy Trivia on Home and Games has the same Thursday questions and one XP award',async({page})=>{
  test.skip(process.env.MFF_SPLIT!=='1','Generated editions only');
  await page.goto('/#games');
  const date=await page.evaluate(()=>Object.keys(_SPLIT_LAZY_DATA.five).find(d=>new Date(d).getUTCDay()===4));
  await page.clock.setFixedTime(new Date(date+'T17:00Z'));
  await page.goto('/?test=daily#home');
  const home=page.locator('#homeDaily');
  await expect(home).toHaveAttribute('data-game','trivia');
  await expect(async()=>{
    await home.scrollIntoViewIfNeeded();
    await expect(home.locator('.tq-card')).toHaveCount(4,{timeout:2000});
  }).toPass({timeout:15000});
  const choices=[];
  for(let i=0;i<5;i++){
    choices.push(await home.locator('.tq-card strong').allTextContents());
    await home.locator('.tq-card').first().tap();
    await home.locator('[data-answer=next]').tap();
  }
  await expect(home).toContainText('Complete');
  const xp=await page.evaluate(()=>MffArcade.profile().xp);
  expect(xp).toBeGreaterThan(0);
  await page.goto('/?gday=trivia#games-trivia');
  const game=page.locator('#gamesTrivia');
  for(const names of choices){
    await expect(game.locator('.tq-card strong')).toHaveText(names);
    await game.locator('.tq-card').first().tap();
    await game.locator('[data-answer=next]').tap();
  }
  await expect(game.locator('.arc-result')).toContainText('Practice');
  expect(await page.evaluate(()=>MffArcade.profile().xp)).toBe(xp);
});

test('Daily Fantasy Trivia retries a missing edition without using the attempt',async({page})=>{
  test.skip(process.env.MFF_SPLIT!=='1','Requires generated edition');
  await page.route('**/data/fantasy-five/*',r=>r.abort(),{times:1});
  await page.goto('/?gday=trivia#games-trivia');
  await expect(page.locator('#gamesTrivia [role=alert]')).toContainText('still open');
  await page.locator('#gamesTrivia').getByRole('button',{name:'Try again'}).tap();
  await expect(page.locator('.five-play .tq-card')).toHaveCount(4);
  expect(await page.evaluate(()=>MffArcade.profile().xp)).toBe(0);
});

test('A cutout of the wrong man never reaches a visitor',async({page})=>{
  await page.goto('/');
  await page.waitForFunction(()=>window._mffHeadshotChain&&window.CUTOUT_TEAMS);
  const got=await page.evaluate(()=>({
    phipps:window._mffHeadshotChain('Mike Phipps',{team:'CLE'}),
    johnson:window._mffHeadshotChain('Chad Johnson',{team:'NE'}),
    ok:['chad-johnson/NE','mike-phipps/CLE','chad-johnson/CIN'].map(k=>window._mffCutoutOk('img/cutouts/'+k+'.webp')),
  }));
  // The Browns photo shows Greg Pruitt (#34), the Patriots one a hockey goalie of the same name.
  expect(got.phipps.join()).not.toContain('img/cutouts/');
  expect(got.johnson).toContain('img/cutouts/chad-johnson/CIN.webp');
  expect(got.johnson).not.toContain('img/cutouts/chad-johnson/NE.webp');
  expect(got.ok).toEqual([false,false,true]);
});

test('NFL Trivia has photo-backed choices and an accessible, scored daily replay',async({page})=>{
  // Outside the published edition window, exercise the archive fallback.
  await page.clock.setFixedTime(new Date('2026-01-12T17:00:00Z'));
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
