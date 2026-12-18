const {test,expect}=require('@playwright/test');
test.use({viewport:{width:320,height:700},hasTouch:true,isMobile:true,serviceWorkers:'block'});
const room='ab'.repeat(16);
const today='2026-12-18',yesterday='2026-12-17';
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
