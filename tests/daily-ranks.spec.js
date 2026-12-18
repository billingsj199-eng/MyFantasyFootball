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
