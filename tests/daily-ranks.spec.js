const {test,expect}=require('@playwright/test');
const {todayET,addDays}=require('../scripts/trivia_daily/calendar');
test.use({viewport:{width:320,height:700},hasTouch:true,isMobile:true,serviceWorkers:'block'});
const room='ab'.repeat(16);
// The build only publishes editions from its own day on.
const today=todayET(),yesterday=addDays(today,-1);
const empty={count:0,rows:[],mine:null};
const base={today,yesterday,day:today,name:'',groups:[],pending:null,overall:empty};
const row={name:'<b>Champ</b>',rank:1,me:false,score:5};
const me={name:'Kickoff',rank:2,me:true,score:4};
const start='/?gday=trivia#games-trivia';
test.beforeEach(async({page})=>{
  await page.addInitScript(()=>localStorage.setItem('mff_seen_intro','1'));
  await page.route('**/*',r=>['localhost','127.0.0.1'].includes(new URL(r.request().url()).hostname)?r.continue():r.abort());
});
async function service(page,handler){
  await page.route('**/dailyTrivia',r=>{
    const headers={'access-control-allow-origin':'*','access-control-allow-methods':'POST,OPTIONS','access-control-allow-headers':'authorization,content-type'};
    if(r.request().method()==='OPTIONS')return r.fulfill({status:204,headers});
    return r.fulfill({headers,json:{result:handler(r.request().postDataJSON().data)}});
  });
}
test('Daily Trivia leaderboard lets guests see standings, refresh and check yesterday without sharing a name',async({page})=>{
  await page.clock.setFixedTime(new Date(today+'T17:00Z'));
  const reqs=[];
  await service(page,d=>{
    reqs.push(d);
    return {...base,day:d.day,overall:d.day===today?{...empty,count:1,rows:[row]}:empty};
  });
  await page.goto(start);
  await page.click('#arcBoard');
  await expect(page.locator('dialog.five-board')).toBeVisible();
  await expect(page.locator('.fb-list li span')).toHaveText(row.name);
  await expect(page.locator('.fb-list li span b')).toHaveCount(0);
  await expect(page.locator('[data-fb=signin]')).toBeVisible();
  expect(await page.locator('.five-board').evaluate(e=>e.scrollWidth<=e.clientWidth)).toBe(true);
  await page.selectOption('[data-date]',yesterday);
  await expect(page.locator('.fb-empty')).toContainText('No scores for this day');
  await page.click('[data-fb=refresh]');
  await expect.poll(()=>reqs.length).toBe(3);
  expect(reqs.map(r=>r.action)).toEqual(['view','view','view']);
  await page.keyboard.press('Escape');
  await expect(page.locator('dialog.five-board')).toBeHidden();
});
test('Daily Trivia group links are opt-in and show only the invite before sign-in',async({page})=>{
  await service(page,d=>({...base,group:{id:d.room,name:'Our league',size:1,joined:false}}));
  await page.goto('/?gday=trivia&fiveGroup='+room+'#games-trivia');
  await expect(page.locator('.fb-invite h3')).toHaveText('Our league');
  await expect(page.locator('.fb-list')).toHaveCount(0);
  await expect(page.locator('[data-fb=join]')).toHaveCount(0);
  await expect(page.locator('[data-fb=signin]')).toBeVisible();
});
test('Daily Trivia keeps the first guest answers through sign-in and displays personal rank outside the top 50',async({page})=>{
  test.skip(process.env.MFF_SPLIT!=='1','Needs generated editions');
  let saved=false,registered=false;
  const requests=[];
  await service(page,d=>{
    requests.push(d);
    if(d.action==='submit')saved=true;
    if(d.action==='register')registered=true;
    return {...base,day:d.day,today:d.day,name:registered?'Kickoff':'',pending:saved&&!registered?4:null,
      overall:{count:101,rows:[row],mine:registered?{...me,rank:77}:null}};
  });
  await page.goto(start);
  await page.waitForSelector('.five-play .tq-card');
  await page.evaluate(()=>{
    window._whenFirebaseReady=fn=>fn();
    window.firebase={auth:()=>({onAuthStateChanged:cb=>{window.authChange=cb;cb(null);}})};
    window.openAuthModal=()=>window.authChange({uid:'demo',getIdToken:async()=>'test-only'});
  });
  const root=page.locator('#gamesTrivia');
  for(let i=0;i<5;i++){
    await root.locator('.tq-card').nth(i%4).click();
    await root.locator('[data-answer=next]').click();
  }
  expect(requests).toHaveLength(0);
  await root.locator('[data-five-result]').click();
  await page.click('[data-fb=signin]');
  await page.click('[data-fb=claim]');
  await page.fill('[data-rank-form=register] input','Kickoff');
  await page.click('[data-rank-form=register] button');
  await expect(page.locator('.fb-summary strong').first()).toHaveText('#77');
  await expect(page.locator('.fb-summary strong').last()).toHaveText('101');
  const attempt=requests.find(d=>d.action==='submit');
  expect(attempt.answers).toEqual([0,1,2,3,0]);
  expect(attempt.score).toBeUndefined();
  await page.click('[data-fb=close]');
  await expect(root.locator('[data-five-result]')).toContainText('rank #77');
});
test('Trivia weekly and season standings keep the audience, show the points gap and never replace daily rank',async({page})=>{
  test.skip(process.env.MFF_SPLIT!=='1','Needs generated editions');
  await page.clock.setFixedTime(new Date(today+'T17:00Z'));
  const groups=[{id:room,name:'Our league',owner:true}];
  const group={...groups[0],joined:true,size:2};
  const champ={name:'LongNameWithNoBreaksHere',score:14,rank:1,days:3};
  const viewer={...me,score:12,days:3};
  await service(page,d=>{
    const season=d.period==='season';
    const period=d.period==='day'?null:{unit:d.period,previous:d.previous,
      start:season?'2026-03-01':d.previous?'2026-12-08':'2026-12-15',
      end:season?'2027-02-28':d.previous?'2026-12-14':'2026-12-21'};
    const overall=!period?{count:2,rows:[row,me],mine:me}:d.previous?empty:{
      count:190,rows:[champ],mine:{...viewer,rank:85}};
    return {...base,day:d.day,period,name:'Kickoff',groups,posted:true,overall,
      ...(d.room===room?{group,friends:d.previous?empty:{count:2,rows:[champ,viewer],mine:viewer}}:{})};
  });
  await page.goto(start);
  await page.waitForSelector('.five-play .tq-card');
  await page.evaluate(()=>{
    window._whenFirebaseReady=fn=>fn();
    window.firebase={auth:()=>({onAuthStateChanged:cb=>cb({uid:'demo',getIdToken:async()=>'test-only'})})};
  });
  const root=page.locator('#gamesTrivia');
  for(let i=0;i<5;i++){
    await root.locator('.tq-card').first().click();
    await root.locator('[data-answer=next]').click();
  }
  await root.locator('[data-five-result]').click();
  await page.click('[data-period=week]');
  await expect(page.locator('.fb-line span')).toHaveText('Dec 15 – Dec 21 ET');
  await expect(page.locator('.fb-summary strong')).toHaveText(['#85','12','190']);
  await expect(page.locator('.fb-pace')).toContainText('3 days · 80% correct');
  await expect(page.locator('.fb-pace')).toContainText('2 pts behind first');
  await expect(page.locator('.fb-record')).toHaveText('3 days · 93% correct');
  await expect(page.locator('[data-fb=play]')).toHaveCount(0);
  await page.click('[data-fb=friends]');
  await expect(page.locator('.fb-summary strong')).toHaveText(['#2','12','2']);
  await page.selectOption('[data-date]','previous');
  await expect(page.locator('.fb-line span')).toHaveText('Dec 8 – Dec 14 ET');
  await expect(page.locator('.fb-empty')).toHaveText('No scores for this week.');
  await page.click('[data-period=season]');
  await expect(page.locator('.fb-line span')).toHaveText('Mar 2026 – Feb 2027 ET');
  await expect(page.locator('[data-fb=friends]')).toHaveAttribute('aria-pressed','true');
  await expect(page.locator('.fb-list .fb-me strong')).toHaveText('12 pts');
  await expect(page.locator('.fb-list .fb-me .fb-record')).toHaveText('3 days · 80% correct');
  await expect(page.locator('.fb-list .fb-me .fb-record')).toHaveCSS('display','block');
  expect(await page.locator('.five-board').evaluate(el=>el.scrollWidth<=el.clientWidth&&
    [...el.querySelectorAll('li,select')].every(n=>n.scrollWidth<=n.clientWidth+1))).toBe(true);
  await page.click('[data-fb=close]');
  await expect(root.locator('[data-five-result]')).toContainText('rank #2 of 2 · 4/5');
});
test('Trivia stats opens as a bookmark or from Games without requesting private scores for guests',async({page})=>{
  const reqs=[];
  await service(page,d=>{reqs.push(d);return base;});
  await page.goto('/#games-triviastats');
  await expect(page.locator('#gamesTriviastats')).toBeVisible();
  await expect(page.locator('[data-ts=signin]')).toBeVisible();
  await expect(page.locator('#arcRules')).toBeHidden();
  await page.click('#arcBack');
  await expect(page.locator('#arcLobby')).toBeVisible();
  await page.click('#navGamesBtn');
  await page.click('#gameLinks a[href="#games-triviastats"]');
  await expect(page.locator('[data-ts=signin]')).toBeVisible();
  expect(reqs).toEqual([]);
  await page.click('#arcBoard');
  await expect(page.locator('dialog.five-board')).toBeVisible();
  await page.click('dialog .ts-link');
  await expect(page.locator('dialog.five-board')).toBeHidden();
  await expect(page.locator('#gamesTriviastats')).toBeVisible();
});
async function fakeStatsAuth(page,signedIn=true){
  await page.evaluate(signedIn=>{
    // Other lazily loaded screens can subscribe after the leaderboard.
    // Model Firebase's observer list so sign-out always reaches every screen.
    const listeners=new Set();
    const person={uid:'test-person',getIdToken:async()=>'token'};
    let current=signedIn?person:null;
    window.authChange=user=>{
      current=user;
      for(const notify of listeners)queueMicrotask(()=>notify(user));
    };
    window.openAuthModal=()=>window.authChange(person);
    window._whenFirebaseReady=fn=>fn();
    window.firebase={auth:()=>({onAuthStateChanged:cb=>{
      listeners.add(cb);
      cb(current);
      return ()=>listeners.delete(cb);
    }})};
  },signedIn);
}
test('Trivia stats charts signed-in rank changes, filters friends, pages back and clears on sign-out',async({page})=>{
  await page.clock.setFixedTime(new Date(today+'T17:00Z'));
  const room2='12'.repeat(16);
  const groups=[{id:room,name:'League One'},{id:room2,name:'<b>League Two</b>'}];
  const summary={days:22,current:3,best:8,points:79,perfect:4,last:today};
  const date1={start:today,end:today,score:5,days:1,ranked:true,overall:{rank:1,count:52,change:8},friends:{rank:1,count:6,change:1}};
  const date2={start:yesterday,end:yesterday,score:3,days:1,ranked:true,overall:{rank:9,count:50,change:-2},friends:{rank:2,count:5,change:-1}};
  await service(page,d=>{
    if(d.action==='view')return {...base,groups};
    const current=d.room||room;
    const rows=d.before?[{start:'2026-12-16',end:'2026-12-16',score:0,days:1,ranked:false}]:
      d.period==='day'?[date1,{...date2,friends:current===room2?{rank:3,count:9,change:-2}:date2.friends}]:
      [{...date1,start:d.period==='week'?'2026-12-15':'2026-03-01',end:d.period==='week'?'2026-12-21':'2027-02-28',days:4,score:16}];
    return {today,groups,room:current,summary,rows,more:d.before?null:yesterday};
  });
  await page.goto(start);
  await page.waitForSelector('#gamesTrivia');
  await fakeStatsAuth(page);
  await page.click('#arcBoard');
  await expect(page.locator('.five-board .fb-summary')).toBeVisible();
  await page.click('.five-board .ts-link');
  const root=page.locator('#gamesTriviastats');
  await expect(root.locator('dd')).toHaveText(['22','72%','3 days','4']);
  await expect(root.locator('.ts-readout')).toContainText('#1 of 52↑8');
  await expect(root.locator('.ts-log .ts-perfect')).toHaveText('Perfect');
  await expect(root.locator('.ts-plot polyline')).toHaveCount(2);
  await page.click('[data-point="1"]');
  await expect(root.locator('.ts-readout')).toContainText('#9 of 50↓2');
  expect(await root.evaluate(el=>el.scrollWidth<=el.clientWidth+1)).toBe(true);
  await page.selectOption('[data-ts-room]',room2);
  await expect(root.locator('tbody tr').nth(1)).toContainText('#3 of 9');
  await page.click('[data-ts=older]');
  await expect(root.locator('tbody tr')).toHaveCount(1);
  await expect(root.locator('tbody tr')).toContainText('Private');
  await page.click('[data-ts=newer]');
  await expect(root.locator('tbody tr')).toHaveCount(2);
  await page.click('[data-unit=week]');
  await expect(root.locator('tbody')).toContainText('16 pts');
  await expect(root.locator('tbody')).toContainText('Dec 15 – Dec 21');
  await page.click('[data-unit=season]');
  await expect(root.locator('tbody')).toContainText('2026–27');
  await page.evaluate(()=>window.authChange(null));
  await expect(root.locator('[data-ts=signin]')).toBeVisible();
  await expect(root.locator('table,dd')).toHaveCount(0);
});
test('Trivia stats can save a guest result privately after sign-in without posting it',async({page})=>{
  test.skip(process.env.MFF_SPLIT!=='1','Needs generated editions');
  const actions=[];
  let saved=false;
  await service(page,d=>{
    actions.push(d.action);
    if(d.action==='submit'){saved=true;return {...base,pending:3};}
    return {today,room:'',groups:[],summary:{days:+saved,points:saved?3:0,current:+saved,best:+saved,perfect:0,last:saved?today:null},
      rows:saved?[{start:today,end:today,ranked:false,days:1,score:3}]:[],more:null};
  });
  await page.clock.setFixedTime(new Date(today+'T17:00Z'));
  await page.goto(start);
  await page.waitForSelector('.five-play .tq-card');
  await fakeStatsAuth(page,false);
  for(let i=0;i<5;i++){
    await page.locator('.five-play .tq-card').first().click();
    await page.click('.five-play [data-answer=next]');
  }
  await page.click('#gamesTrivia .ts-link');
  await expect(page.locator('.ts-welcome')).toContainText('guest round');
  await page.click('[data-ts=signin]');
  await page.click('[data-ts=claim]');
  await expect(page.locator('.ts-log tbody')).toContainText('Private');
  expect(actions).toEqual(['stats','submit','stats']);
});
