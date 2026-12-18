const {test,expect}=require('@playwright/test');
const id='aa'.repeat(20);
const quiz={id:'a-test-category',title:'League history',questions:[
  {prompt:'Who won in 2024?',choices:['Chris','Jordan'],correct:1,note:'Won the final.'}
]};
const link='/?challenge='+id+'#games-trivia';
const first={name:'Ace <b>',score:1,rank:1,host:false,me:false};
const base={title:quiz.title,count:1,size:1,host:false,closed:false,mine:null,board:[first]};

test.use({viewport:{width:360,height:820},hasTouch:true,isMobile:true,serviceWorkers:'block'});
test.beforeEach(async({page})=>{
  await page.addInitScript(()=>localStorage.setItem('mff_seen_intro','1'));
  await page.route('**/*',r=>['localhost','127.0.0.1'].includes(new URL(r.request().url()).hostname)?r.continue():r.abort());
});
async function mockService(page,handler){
  await page.route('**/quizChallenge',r=>{
    const headers={'access-control-allow-origin':'*','access-control-allow-headers':'authorization,content-type','access-control-allow-methods':'POST,OPTIONS'};
    if(r.request().method()==='OPTIONS')return r.fulfill({headers,status:204});
    return r.fulfill({headers,json:{result:handler(r.request().postDataJSON().data)}});
  });
}
test('Trivia invitation opens straight to its own leaderboard and leaves guest scores read-only',async({page})=>{
  const seen=[];
  await mockService(page,req=>{seen.push(req);return base});
  await page.goto(link);
  await expect(page.locator('.qf [data-signin]')).toBeVisible();
  await expect(page.locator('.qf-ranks li span')).toHaveText('Ace <b>');
  await expect(page.locator('.qf-ranks li span b')).toHaveCount(0);
  await expect(page.locator('.qf-start')).toHaveCount(0);
  expect(seen).toEqual([{action:'view',id}]);
  await page.locator('.qf [data-refresh]').click();
  await expect.poll(()=>seen.length).toBe(2);
  await page.locator('[data-out]').click();
  await expect(page.locator('[data-history]')).toBeVisible();
  expect(page.url()).not.toContain('challenge=');
});
test('Custom trivia shares only the chosen quiz and submits selections without a score',async({page})=>{
  const requests=[];
  const mine={name:'Jets',score:1,rank:1,host:true,me:true};
  await mockService(page,req=>{
    requests.push(req);
    switch(req.action){
      case 'share':return {id};
      case 'view':return {...base,host:true};
      case 'start':return {questions:[{prompt:quiz.questions[0].prompt,choices:quiz.questions[0].choices}]};
      case 'submit':return {...base,host:true,mine,count:2,board:[first,mine]};
      case 'review':return {questions:quiz.questions,answers:[1]};
    }
  });
  await page.addInitScript(q=>localStorage.setItem('mff_custom_trivia_v1',JSON.stringify([q])),quiz);
  await page.goto('/?categories=1#games-trivia');
  await page.waitForSelector('[data-share-quiz]');
  await page.evaluate(()=>{
    const user={uid:'player',getIdToken:async()=>'emulator-only'};
    window.firebase={auth:()=>({onAuthStateChanged:cb=>{queueMicrotask(()=>cb(user));return ()=>{}}})};
    window._whenFirebaseReady=cb=>cb();
  });
  await page.locator('[data-share-quiz]').click();
  await page.locator('[data-publish]').click();
  await page.waitForSelector('.qf-start');
  expect(requests[0]).toEqual({action:'share',category:quiz.id,title:quiz.title,questions:quiz.questions});
  expect(page.url().endsWith(link)).toBe(true);
  await page.fill('.qf-start input','Jets');
  await page.locator('.qf-start button').click();
  await expect(page.locator('[data-next]')).toBeDisabled();
  await page.locator('.qf .tq-card').filter({hasText:'Jordan'}).click();
  await expect(page.locator('.qf')).not.toContainText('Won the final.');
  await page.locator('[data-next]').click();
  await expect(page.locator('.qf-ranks li>b')).toHaveText(['#1','#1']);
  expect(requests.at(-1)).toEqual({action:'submit',id,answers:[1],name:'Jets'});
  await page.locator('[data-review]').click();
  await expect(page.locator('.qf .tc-review')).toContainText('Won the final.');
  expect(await page.evaluate(()=>MffArcade.profile().xp)).toBe(0);
});
test('Invalid trivia invitation returns to custom categories',async({page})=>{
  await page.goto('/?challenge=invalid#games-trivia');
  await expect(page.locator('.qf')).toContainText('Link unavailable');
  await page.locator('[data-out]').click();
  await expect(page.locator('[data-new=write]')).toBeVisible();
  expect(page.url()).not.toContain('challenge=');
});
