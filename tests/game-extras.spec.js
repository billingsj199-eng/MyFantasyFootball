const {test,expect}=require('@playwright/test');
const league=require('../league-trivia.js');
const rewards=require('../game-rewards.js');
const lg={leagueId:'12345',name:'Sunday crew',season:2026,teams:[
  {id:1,isMyTeam:true,owner:'North',players:['Josh Allen','Jonathan Taylor','Puka Nacua'],wins:7},
  {id:2,owner:'South',players:['Lamar Jackson','Saquon Barkley'],wins:5},
  {id:3,owner:'West',players:['Justin Jefferson','Jahmyr Gibbs'],wins:6}
]};
const rows=[{roster_id:1,matchup_id:7,points:98,starters:['1','4'],players:['1','2','3','4'],players_points:{1:8,2:17,3:12,4:22}},
  {roster_id:2,matchup_id:7,points:102}];
const players={map:{1:'Starter',2:'Hero',3:'Tie',4:'QB'},positions:{1:'RB',2:'RB',3:'RB',4:'QB'}};
const draft={picks:[{name:'Josh Allen',team:lg.teams[0],no:2,round:1},{name:'Lamar Jackson',team:lg.teams[1],no:1,round:1}]};
test.use({viewport:{width:320,height:760},isMobile:true,hasTouch:true,serviceWorkers:'block'});
test.beforeEach(async({page})=>{
  await page.route('**/*',r=>['localhost','127.0.0.1'].includes(new URL(r.request().url()).hostname)?r.continue():r.abort());
  await page.addInitScript(()=>localStorage.setItem('mff_seen_intro','1'));
  await page.clock.install({time:new Date('2026-12-21T18:00:00Z')});
});
test('League quiz uses the historical lineup, league points, pick order and strict winning margins',()=>{
  const build=(args={})=>league.build(lg,{week:7,draft,rows,players,...args});
  const deck=build();
  expect(deck[0].answer).toBe('Hero');
  expect(deck[0].why).toContain('9.00');
  expect(deck.find(q=>q.category==='Your draft').answer).toBe('Josh Allen');
  expect(deck.find(q=>q.prompt.includes('opponent')).answer).toBe('South');
  for(const q of deck)expect(new Set(q.choices).size).toBe(q.choices.length);
  for(const args of [{rows:[{...rows[0],custom_points:96},rows[1]]},{rows:[]},{players:{...players,positions:{1:'RB',2:'QB',3:'RB',4:'QB'}}}]){
    expect(build(args).some(q=>q.category.includes('What if'))).toBe(false);
  }
});
test('League quiz stays private, can switch leagues and clears on disconnect',async({page})=>{
  await page.goto('/?leagueQuiz=1#games-trivia');
  await expect(page.locator('[data-lq-start]')).toHaveText('Try sample quiz');
  await page.click('[data-lq-start]');
  await expect(page.locator('.lq-choices')).toBeVisible();
  await page.click('[data-lq-back]');
  await page.evaluate(({lg,players,draft})=>{
    window._weeklyActiveWeek=15;
    window._mtSavedLeagues=[{...lg,leagueId:'other',name:'West'},lg];
    window._mtQuizPlayers=()=>players;
    window._mtQuizDraft=async()=>draft;
    window.MffLeagueQuiz.refresh();
  },{lg,players,draft});
  await page.route('**/league/12345/matchups/7',r=>r.fulfill({json:rows,headers:{'Access-Control-Allow-Origin':'*'}}));
  await page.selectOption('[data-lq-league]','1');
  await page.selectOption('[data-lq-week]','7');
  await page.click('[data-lq-start]');
  await expect(page.locator('.lq-card h3')).toContainText('turned your loss');
  await page.getByRole('button',{name:'Hero',exact:true}).click();
  await expect(page.locator('.lq-card [role=status]')).toContainText('Correct');
  for(let i=0;i<5;i++){
    if(i)await page.locator('[data-lq-answer]').first().click();
    await page.click('[data-lq-next]');
  }
  await expect(page.locator('.tq-league .arc-result')).toContainText('XP');
  await expect(page.locator('#arcBoard')).toBeHidden();
  expect(await page.evaluate(()=>JSON.stringify(window.MffArcade.profile()))).not.toMatch(/North|Hero|Sunday crew|Josh Allen|12345/);
  await page.evaluate(()=>{window._mtSavedLeagues=[];window.MffLeagueQuiz.refresh();});
  await expect(page.locator('.tq-league')).not.toContainText('Sunday crew');
  await page.getByRole('button',{name:'Quick quiz'}).click();
  await expect(page.locator('.tq-standard')).toBeVisible();
});
test('League quiz reads a Sleeper draft and cached names through My Teams without switching the active roster',async({page})=>{
  await page.goto('/?leagueQuiz=1#games-trivia');
  await page.waitForSelector('[data-lq-start]');
  const pick=(player_id,pick_no,roster_id,first_name,last_name)=>({
    player_id,pick_no,roster_id,round:1,draft_slot:pick_no,metadata:{first_name,last_name,position:'RB'}
  });
  const fake=json=>r=>r.fulfill({json,headers:{'Access-Control-Allow-Origin':'*'}});
  await page.route('**/league/12345/matchups/7',fake(rows));
  await page.route('**/league/12345/drafts',fake([{draft_id:'testgame',status:'complete',type:'snake'}]));
  await page.route('**/draft/testgame/picks',fake([pick('1',1,1,'Jonathan','Taylor'),pick('9',2,2,'Saquon','Barkley')]));
  await page.evaluate(async lg=>{
    await window._mtEnsureLoaded?.('test');
    window._weeklyActiveWeek=15;
    localStorage.setItem('mt_sleeper_players',JSON.stringify({map:{2:'Jahmyr Gibbs',3:'James Cook'}}));
    window._mtTeams=[{id:1,owner:'Different league'}];
    window._mtSavedLeagues=[lg];
    window.MffLeagueQuiz.refresh();
  },lg);
  await page.selectOption('[data-lq-week]','7');
  await page.click('[data-lq-start]');
  await expect(page.locator('.lq-card h3')).toContainText('in place of Jonathan Taylor');
  await page.getByRole('button',{name:'Jahmyr Gibbs',exact:true}).click();
  await expect(page.locator('.lq-card [role=status]')).toContainText('Correct');
  await page.click('[data-lq-next]');
  await expect(page.locator('.lq-card h3')).toContainText('you select at pick 1');
  expect(await page.evaluate(()=>window._mtTeams[0].owner)).toBe('Different league');
});
test('League quiz shares only a fixed set of neutral questions with no import identifiers',()=>{
  const seed={...lg,teams:lg.teams.map(t=>({...t,ownerId:'owner-secret',slIds:['sleeper-secret']}))};
  const questions=league.challengeQuestions(seed,{week:7,rows,draft,players});
  expect(questions).toHaveLength(5);
  expect(questions.find(q=>q.prompt.includes('bench')).prompt).toContain('Week 7 for North');
  for(const q of questions){
    expect(Object.keys(q).sort()).toEqual(['choices','correct','note','prompt']);
    expect(q.choices[q.correct]).toBeTruthy();
    expect(q.note.length).toBeLessThanOrEqual(200);
  }
  expect(JSON.stringify(questions)).not.toMatch(/Sunday crew|12345|owner-secret|sleeper-secret|\byou(r)?\b/i);
  seed.teams[0].owner='hidden@example.com';
  expect(JSON.stringify(league.challengeQuestions(seed,{week:7,rows,players}))).not.toContain('hidden@example.com');
});
test('League quiz confirms sharing, plays identical choices from a link and ranks without importing the league',async({page})=>{
  const id='de'.repeat(20),calls=[];
  let stored;
  await page.route('**/quizChallenge',r=>{
    const headers={'access-control-allow-origin':'*','access-control-allow-headers':'authorization,content-type','access-control-allow-methods':'POST,OPTIONS'};
    if(r.request().method()==='OPTIONS')return r.fulfill({status:204,headers});
    const {data}=r.request().postDataJSON();
    calls.push(data);
    if(data.action==='share')stored=data;
    const board={title:stored.title,count:0,size:stored.questions.length,board:[],mine:null};
    const mine={score:5,name:'Ace',rank:1,me:true};
    const result={share:{id},view:board,start:{questions:stored.questions.map(({prompt,choices})=>({prompt,choices}))},
      submit:{...board,count:1,board:[mine],mine}}[data.action];
    return r.fulfill({headers,json:{result}});
  });
  await page.goto('/?leagueQuiz=1#games-trivia');
  await page.waitForSelector('[data-lq-start]');
  await page.evaluate(lg=>{
    const user={uid:'creator',getIdToken:async()=>'test-only'};
    window.firebase={auth:()=>({currentUser:user,onAuthStateChanged:cb=>{queueMicrotask(()=>cb(user));return ()=>{}}})};
    window._whenFirebaseReady=cb=>cb();
    window._mtSavedOwner='creator';
    window._mtSavedLeagues=[{...lg,leagueId:'espn_12345'}];
    window.MffLeagueQuiz.refresh();
  },lg);
  await page.click('[data-lq-share]');
  await expect(page.locator('[data-publish]')).toBeVisible();
  expect(calls).toEqual([]);
  await page.fill('[data-round]','Playoff week');
  await page.click('[data-publish]');
  await page.waitForSelector('.qf-start');
  const link=await page.locator('.qf-share input').inputValue();
  expect(link).toMatch(/\?leagueChallenge=[a-f0-9]{40}#games-trivia$/);
  expect(JSON.stringify(stored)).not.toMatch(/creator|Sunday crew|espn_12345|leagueId/);
  expect(page.url()).toBe(link);
  await page.route('**/quiz-friends.js*',async r=>{
    const script=await r.fetch();
    const setup='window._whenFirebaseReady=cb=>cb();window.firebase={auth:()=>({onAuthStateChanged:fn=>{queueMicrotask(()=>fn({uid:"guest",getIdToken:async()=>"guest"}));return ()=>{}}})};';
    return r.fulfill({contentType:'application/javascript',body:setup+await script.text()});
  });
  await page.reload();
  await expect(page.locator('.tq-league .qf-start')).toBeVisible();
  await page.fill('.qf-start input','Ace');
  await page.click('.qf-start button');
  for(const q of stored.questions){
    await expect(page.locator('.tq-league .tq-game h3')).toHaveText(q.prompt);
    await expect(page.locator('.qf .tq-card strong')).toHaveText(q.choices);
    await page.locator('.qf .tq-card').nth(q.correct).click();
    await page.click('.qf [data-next]');
  }
  await expect(page.locator('.qf-result')).toContainText('#1 of 1');
  expect(calls.at(-1)).toEqual({action:'submit',id,name:'Ace',answers:stored.questions.map(q=>q.correct)});
  expect(await page.evaluate(()=>MffArcade.profile().xp)).toBe(0);
});
test('Weekly missions use first scores and merge without duplicating XP',()=>{
  const {entry,restore,weekStart,merge,missions,report}=rewards;
  const profile=(rounds,xp)=>{
    const p={xp,wins:0,perfect:0,daily:{},featured:{}};
    restore(p,{rounds});return p;
  };
  const p=profile({'2026-12-15':entry('cap',40),'2026-12-16':entry('trivia',40)},80);
  const incoming=profile({'2026-12-17':entry('startsit',40),'2026-12-18':entry('trivia',20),'2026-12-19':entry('clock',20)},80);
  p.xp+=incoming.xp;merge(p,incoming);
  expect(p.xp).toBe(160+25+25+40);
  expect(report(p,'2026-12-17').weekly).toBe(65);
  expect(missions(p,'2026-12-21').map(t=>t.n)).toEqual([3,5,3]);
  expect(weekStart('2026-12-21')).toBe('2026-12-15');
  expect(missions(p,'2026-12-22').map(t=>t.n)).toEqual([0,0,0]);
  p.xp+=incoming.xp;merge(p,incoming);
  expect(p.xp).toBe(250);
  restore(p,{...p});expect(p.xp).toBe(250);
});
test('Streak freezes protect only a missed day and event jerseys respect their dates',()=>{
  const {entry,shift,trail,streak,eligible,events}=rewards;
  const p={rounds:{}};
  for(let i=0;i<7;i++)p.rounds[shift('2026-12-15',i)]=entry('trivia',5);
  expect(trail(p,'2026-12-22')).toMatchObject({bank:1,run:7});
  expect(trail(p,'2026-12-23')).toMatchObject({bank:0,run:7});
  expect(trail(p,'2026-12-24').run).toBe(0);
  p.rounds['2026-12-23']=entry('trivia',5);
  expect(streak(p,'2026-12-23')).toBe(8);
  expect(streak(p,'2026-12-23','trivia')).toBe(1);
  expect(trail(p,'2026-12-23').frozen.has('2026-12-22')).toBe(true);
  expect(events.map(s=>eligible(p,s))).toEqual([true,false,false]);
  p.rounds['2027-02-14']=entry('cap',20);
  p.rounds['2027-04-30']=entry('cap',20);
  expect(events.every(s=>eligible(p,s))).toBe(true);
});
test('Daily recap, seasonal jersey, private score link, incoming challenge and expiry',async({page})=>{
  await page.goto('/?gday=sleepers#games-sleepers');
  await page.waitForSelector('[data-sl=start]');
  await page.evaluate(()=>{
    Object.defineProperty(navigator,'share',{value:undefined});
    Object.defineProperty(navigator,'clipboard',{value:{writeText:async t=>window.copied=t}});
    window.MffArcade.finish(document.querySelector('#gamesSleepers'),'sleepers',43,'43/60 pts',true);
  });
  await page.click('#gamesSleepers .game-challenge');
  const href=await page.evaluate(()=>window.copied.split('\n')[1]);
  expect(href).toContain('target=43');
  expect(href).not.toMatch(/uid|league|name|answers|picks/);
  await page.click('#arcBack');
  await expect(page.locator('#arcDailyBoost')).toContainText('1 day streak');
  await page.click('#arcProfile summary');
  await expect(page.locator('#arcWeekly')).toContainText('Win five dailies');
  await page.click('#arcEvents summary');
  await expect(page.locator('[data-season=bowl]')).toBeDisabled();
  await page.click('[data-season=playoffs]');
  await expect(page.locator('#arcKitStatus')).toContainText('Playoff Ice');
  await page.click('#arcProfile summary');
  await page.click('#arcDailyBoost [data-open-recap]');
  await expect(page.locator('dialog.arc-recap canvas')).toHaveAttribute('width','1080');
  await page.click('.arc-recap summary');
  await expect(page.locator('.arc-recap details')).toContainText('43/60');
  const [download]=await Promise.all([page.waitForEvent('download'),page.click('[data-save]')]);
  expect(download.suggestedFilename()).toBe('MFF-daily-2026-12-21.png');
  await page.keyboard.press('Escape');
  await page.evaluate(()=>localStorage.removeItem('mff_arc_profile'));
  await page.goto(href);
  await expect(page.locator('#arcDuel')).toContainText('Target 43/60');
  await page.evaluate(()=>window.MffArcade.finish(document.querySelector('#gamesSleepers'),'sleepers',56,'56/60 pts',true));
  await expect(page.locator('#arcDuel')).toContainText('You won!');
  await page.evaluate(()=>Object.defineProperty(navigator,'share',{value:async data=>window.reply=data}));
  await page.click('#arcDuel .game-challenge');
  const result=await page.evaluate(()=>window.reply);
  expect(result.text).toContain('My 56/60 vs your 43/60');
  expect(result.url).toContain('target=56');
  await page.goto(href.replace('2026-12-21','2026-12-20'));
  await expect(page.locator('#arcDuel')).toContainText('challenge ended');
});
