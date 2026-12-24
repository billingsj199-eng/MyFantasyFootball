const { test, expect } = require('@playwright/test');

// These tests play out Sunday of Week 15 (Dec 20, 2026) with made-up scores. Hold the
// date there, keep the live week setting and score feeds out, and drop every real result
// that followed that Thursday's SF-LAC game. A test's own clock or route still wins.
test.beforeEach(async ({page})=>{
  await page.clock.install({time:new Date('2026-12-20T19:20:00Z')});
  await page.route('https://firestore.googleapis.com/**',r=>r.abort());
  await page.route(/\/liveNfl|\/nfl\/scoreboard|api\.sleeper\.com\/stats/,r=>r.abort());
  // Trim each log file as it loads, before the site reads it.
  await page.addInitScript(()=>document.addEventListener('load',({target})=>{
    const file=target.src?.match(/\/(weekly_stats_active|dst_weekly|kicker_weekly)\.js/)?.[1];
    if (!file) return;
    const logs=file==='weekly_stats_active' ? WEEKLY_STATS_ACTIVE : window[file.toUpperCase()];
    for (const p of Object.values(logs)) {
      const years=p.seasons || p;
      if (years[2026]) years[2026]=years[2026].filter(g=>g.wk<15 || g.wk===15 && /^@?(SF|LAC)$/.test(g.opp));
    }
  },true));
});

async function home(page, width=375) {
  await page.setViewportSize({width,height:812});
  await page.addInitScript(()=>localStorage.setItem('mff_seen_intro','1'));
  await page.goto('/');
  await expect(page.locator('#pageHome')).toBeVisible();
  await expect(page.locator('#homeRankPreview .preview-player').first()).toBeVisible();
  await expect(page.locator('#tbody tr[data-idx]')).toHaveCount(0);
  await page.evaluate(()=>{
    document.documentElement.classList.remove('nav-draft-phase');
    window.MffHome.refresh();
  });
}

async function savedLeagues(page) {
  await page.route('https://api.sleeper.app/v1/league/12345/matchups/*',r=>r.fulfill({
    json:[{roster_id:1,matchup_id:1},{roster_id:2,matchup_id:1}]
  }));
  await page.evaluate(async()=>{
    await window._mtEnsureLoaded?.('league fixture');
    window._weeklyActiveWeek=15;
    const players=['Josh Allen','Jahmyr Gibbs','Bijan Robinson',"Ja'Marr Chase",'Brock Bowers'];
    const lg={leagueId:'12345',name:'Sunday Crew',savedAt:Date.now(),
      format:{type:'redraft',rosterPositions:['QB','RB','WR','TE'],starters:4,ppr:1},
      teams:[{id:1,owner:'Home',isMyTeam:true,players,starters:[players[0],'',players[3],players[4]]},
        {id:2,owner:'Road team',players:['Lamar Jackson']}]};
    window._mtSavedLeagues=[lg,{...lg,leagueId:'second',name:'A long name for the other league',
      teams:[{id:1,owner:'Other owner',players:players.slice(1)},{id:2,isMyTeam:true,players:['Lamar Jackson']}]}];
    window.MffHome.leagues();
  });
}

test('Discord stays reachable from Home and Tools alongside the active league', async ({page})=>{
  await home(page,320);
  const join = page.locator('#whTools').getByRole('link',{name:/Join Discord/});
  const invite = await join.getAttribute('href');
  expect(invite).toMatch(/^https:\/\/discord\.gg\/[\w-]+$/);
  await expect(join.getByText('Join Discord')).toBeVisible();
  await savedLeagues(page);
  await page.selectOption('#homeSelect','1');
  for (const width of [320,390,521,768,1440]) {
    await page.setViewportSize({width,height:800});
    const controls = page.locator('#homeTitle, #whTools .discord-link, #whScores, #homeSelect');
    const bounds = await controls.evaluateAll(els=>els.map(e=>e.getBoundingClientRect()));
    for (const [i,box] of bounds.entries()) {
      expect(box.width).toBeGreaterThanOrEqual(40);
      expect(box.x).toBeGreaterThanOrEqual(i ? bounds[i-1].right : 0);
      expect(box.right).toBeLessThanOrEqual(width);
    }
  }
  await page.setViewportSize({width:320,height:568});
  await page.locator('#navMoreBtn').press('End');
  const tools = page.locator('#toolLinks').getByRole('link',{name:/Join Discord/});
  await expect(tools).toBeFocused();
  await expect(tools).toBeInViewport({ratio:1});
  await expect(tools).toHaveAttribute('href',invite);
  for (const link of [join,tools]) {
    await expect(link).toHaveAttribute('target','_blank');
    await expect(link).toHaveAttribute('rel',/noopener/);
  }
});

test('home restores league slot order for legacy imports and preserves Sleeper slots', async ({page})=>{
  await home(page,320);
  await savedLeagues(page);
  const positions=page.locator('#homeTeamPreview .preview-slot');
  await expect(positions).toHaveText(['QB','RB','WR','TE']);
  for (const platform of ['espn','yahoo']) {
    await page.evaluate(platform=>{
      const lg=window._mtSavedLeagues[0];
      lg.leagueId=platform+'_12345';
      lg.teams[0].starters=["Ja'Marr Chase",'Jahmyr Gibbs','Josh Allen','Brock Bowers'];
      window.MffHome.leagues();
    },platform);
    await expect(positions).toHaveText(['QB','RB','WR','TE']);
    await expect(page.locator('#homeTeamPreview .preview-name')).toHaveText(['Josh Allen','Jahmyr Gibbs',"Ja'Marr Chase",'Brock Bowers']);
  }
});

test('roster filter, opponent, ownership and lineup link use the active league', async ({page})=>{
  // Use the full Redraft roster. The in-season Weekly default can exclude QBs.
  await page.addInitScript(()=>localStorage.setItem('mff_board_mode','redraft'));
  await home(page,320);
  await expect(page.locator('#homeRankPreview .preview-player')).toHaveCount(9);
  await expect(page.locator('#homeTeamPreview')).toContainText('Connect a league');
  await savedLeagues(page);
  await expect(page.locator('#homeSelect')).toHaveValue('0');
  await expect(page.locator('#homeTeamPreview .preview-name')).toHaveText(['Josh Allen','Empty slot',"Ja'Marr Chase",'Brock Bowers']);
  await expect(page.locator('#whSummary')).toContainText('1 empty starting spot');
  await expect(page.locator('#homeTeamLabel')).toContainText('vs Road team');
  await page.click('#pageHome [data-tool=rankings]');
  await expect(page.locator('#whSelect')).toBeVisible();
  expect((await page.locator('#whSelect').boundingBox()).width).toBeGreaterThan(150);
  await page.click('#whScope [data-scope=mine]');
  await expect(page.locator('#tbody tr[data-idx]')).toHaveCount(5);
  await page.click('#whScope [data-scope=fa]');
  await expect(page.locator('#tbody .lg-chip-mine')).toHaveCount(0);
  await expect(page.locator('#tbody .lg-chip-fa').first()).toBeVisible();
  await page.evaluate(()=>openPlayerCard(D.find(d=>d.n==='Jahmyr Gibbs')));
  await expect(page.locator('#cardLeagues summary')).toContainText('1 of 2');
  await page.click('#cardLeagues summary');
  await page.evaluate(()=>openPlayerCard(window._cardOpenD));
  await expect(page.locator('#cardLeagues details')).toHaveAttribute('open','');
  await expect(page.locator('#cardLeagues')).toContainText('Other owner');
  await page.click('#cardLeagues [data-hub="league:1"]');
  await expect(page.locator('#whSelect')).toHaveValue('1');
  await page.click('.sidebar [data-page=home]');
  await expect(page.locator('#homeTeamPreview')).toContainText('No current starting lineup');
  await expect(page.locator('#homeTeamPreview .preview-starter')).toHaveCount(0);
  await page.setViewportSize({width:1600,height:900});
  await page.selectOption('#homeSelect','0');
  await expect(page.locator('#homeTeamPreview .preview-starter')).toHaveCount(4);
  await page.click('#whSummary [data-hub=lineup]');
  await expect(page.locator('#pageMyTeams')).toHaveClass(/active/);
  await expect(page.locator('#pageMyTeams')).toContainText(/EMPTY SLOT/i);
});

test('quick picks restore the Start/Sit format, Compare and recent history can be cleared', async ({page})=>{
  await home(page);
  await page.click('#navMoreBtn');
  // Startup may select a board programmatically while the dropdown is open.
  await page.evaluate(()=>document.querySelector('.mode-tab.active').click());
  await expect(page.locator('#navMoreBtn')).toHaveAttribute('aria-expanded','true');
  await page.click('.sidebar [data-page=startsit]');
  await page.click('#sstFmt [data-fmt=half]');
  await page.click('#sstSuggestions button');
  await expect(page.locator('#sstGrid .sst-card')).toHaveCount(2);
  await page.click('#sstClear');
  await page.click('#sstFmt [data-fmt=std]');
  await page.click('.sidebar [data-page=home]');
  await page.click('#whRecent');
  await page.click('#whPanel [data-hub="resume:0"]');
  await expect(page.locator('#sstFmt .active')).toHaveAttribute('data-fmt','half');
  await expect(page.locator('#sstGrid .sst-card')).toHaveCount(2);
  await page.evaluate(()=>switchPage('compare'));
  await page.locator('.cmp-suggest-btn').first().click();
  await expect(page.locator('#compareGrid .compare-col')).toHaveCount(2);
  await page.reload();
  await page.click('.sidebar [data-page=home]');
  await page.click('#whRecent');
  await expect(page.locator('#whPanel .wh-item').first()).toContainText('Compare');
  await page.click('#whPanel [data-hub="resume:0"]');
  await expect(page.locator('#compareGrid .compare-col')).toHaveCount(2);
  await page.click('.sidebar [data-page=home]');
  await page.click('#whPanel [data-hub=clear]');
  await expect(page.locator('#whPanel .wh-item')).toHaveCount(0);
  expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('mff_recent_v1:guest')))).toEqual([]);
});

test('My Teams scores finished games in the selected league and projects the rest',async({page})=>{
  await page.route('**/liveNfl',r=>r.abort());
  await page.route('**/nfl/scoreboard*',r=>r.abort());
  await page.route('https://firestore.googleapis.com/**',r=>r.abort());
  await home(page,1440);
  await savedLeagues(page);
  await page.evaluate(async()=>{
    await window._loadWeeklyCore();
    window._seasonStripNow=Date.UTC(2026,11,20,19);
    const s=window._liveWeekState;
    Object.assign(s,{sbWeek:15,nextAt:Date.now()+600000,actWeek:14,act:null,games:{
      SF:{st:'post',tag:'FINAL',opp:'LAC'},DET:{st:'pre',opp:'MIN'},CIN:{st:'pre',opp:'CAR'}
    }});
    const players=['Brock Purdy','Jahmyr Gibbs',"Ja'Marr Chase",'George Kittle'];
    const lg={leagueId:'espn_12345',name:'Test PPR',schedule:[{week:15,home:1,away:2}],
      format:{type:'redraft',rosterPositions:['QB','RB','WR','TE'],starters:4,ppr:1,passTd:4},
      teams:[{id:1,owner:'Home',isMyTeam:true,players,starters:players},{id:2,owner:'Visitor',players:[]}]};
    window._mtSavedLeagues=[lg,{...lg,leagueId:'espn_98765',name:'Premium',
      format:{...lg.format,ppr:.5,tep:1,passTd:6},scoring:{pass_int:-1,rec_yd:.15}}];
    window.MffHome.leagues();
  });
  await page.selectOption('#homeSelect','0');
  const rows=page.locator('#homeTeamPreview .preview-starter');
  const total=page.locator('#homeTeamLabel .home-total');
  await expect(rows.locator('.home-line-score small')).toHaveText(['Final','Proj','Proj','Final']);
  // Week 15 box scores, 327 passing yards, 3 TD, 1 INT, 15 rushing yards and a lost fumble.
  await expect(rows.nth(0).locator('strong')).toHaveText('22.6');
  await expect(rows.nth(3).locator('strong')).toHaveText('13.8');
  await expect(total.locator('.scored')).toHaveText('36.4');
  const before=(await rows.locator('strong').allTextContents()).map(Number);
  expect(before[1]).toBeGreaterThan(0);
  expect(before[2]).toBeGreaterThan(0);
  expect(Number(await total.locator('.projected').textContent())).toBeCloseTo(before.reduce((a,b)=>a+b),1);
  await page.selectOption('#homeSelect','1');
  await expect(rows.nth(0).locator('strong')).toHaveText('29.6');
  await expect(rows.nth(3).locator('strong')).toHaveText('17.7');
  await expect(total.locator('.scored')).toHaveText('47.3');
  for (const width of [1440,390,320]) {
    await page.setViewportSize({width,height:850});
    if(width<500) await page.click('[data-hub="view:team"]');
    expect(await rows.evaluateAll(items=>items.every(el=>el.scrollWidth<=el.clientWidth+1))).toBe(true);
  }
});

test('My Teams refreshes actual points, remaining projection and total without a reload',async({page})=>{
  await page.route('https://firestore.googleapis.com/**',r=>r.abort());
  // Don't mix the real week's stat lines into this simulated scoreboard.
  await page.route('https://api.sleeper.com/stats/**',r=>r.fulfill({json:[]}));
  await page.clock.install({time:new Date('2026-12-20T19:20:00Z')});
  let stage=0;
  await page.route('**/liveNfl',async route=>{
    const at=await page.evaluate(()=>Date.now());
    const status={type:{state:stage===3?'post':'in'},period:stage===0?3:4,displayClock:stage===0?'15:00':stage===1?'15:00':'7:30'};
    const competitors=[{homeAway:'home',team:{abbreviation:'MIN'},score:7},{homeAway:'away',team:{abbreviation:'DET'},score:14}];
    const pts=[7.2,12.4,12.4,14.9][stage];
    await route.fulfill({json:{at,year:2026,week:{number:15},pointsAt:at,
      points:[{name:'Jahmyr Gibbs',team:'DET',ppr:pts,half:pts-1,std:pts-2}],
      events:[{date:'2026-12-20T18:00:00Z',competitions:[{status,competitors}]}]}});
  });
  await home(page,1440);
  await savedLeagues(page);
  await page.evaluate(async()=>{
    await window._loadWeeklyCore();
    const lg=window._mtSavedLeagues[0];
    const players=['Brock Purdy','Jahmyr Gibbs',"Ja'Marr Chase"];
    lg.leagueId='test-live';
    lg.format={...lg.format,starters:3,rosterPositions:['QB','RB','WR']};
    lg.teams[0]={...lg.teams[0],players,starters:players};
    const weekly=window._weeklyAdjustPpg;
    window._weeklyAdjustPpg=(d,base,out)=>d.n==='Jahmyr Gibbs'?16.4:d.n==="Ja'Marr Chase"?20:weekly(d,base,out);
    window._mtSavedLeagues=[lg];
    window.MffHome.leagues();
  });
  const rows=page.locator('#homeTeamPreview .preview-starter');
  const pair=rows.nth(1).locator('.home-live-pair');
  const total=page.locator('#homeTeamLabel .home-total');
  const matchup=page.locator('#homeGamePreview [data-hub="player:Jahmyr Gibbs"] .home-game-score');
  const rankings=page.locator('#homeRankPreview [data-hub="player:Jahmyr Gibbs"] .home-rank-score');
  await expect(pair).toHaveText('7.2 (14.7)');
  await expect(matchup).toHaveText('7.2 (14.7)');
  await expect(rankings).toHaveText('7.2 (14.7)');
  await expect(page.locator('#homeGamePreview .home-cols')).toContainText('Pts (Live proj)');
  await expect(page.locator('#homeGamePreview [data-hub="player:Jahmyr Gibbs"]')).toHaveAttribute('title',/Original projection 16.4/);
  await expect(rows.locator('.home-line-score small')).toHaveText(['Final','Live · Q3 15:00','Proj']);
  // Earned 23.6 + 7.2. Projected 23.6 + 14.7 + 20.
  await expect(total.locator('strong')).toHaveText('30.8 (58.3)');
  await expect(total.locator('small')).toHaveText('Scored (proj.)');
  expect(await total.evaluate(el=>getComputedStyle(el.querySelector('.scored')).color!==getComputedStyle(el.querySelector('.projected')).color)).toBe(true);
  for(const width of [1440,390,320]){
    await page.setViewportSize({width,height:844});
    if(width===390) await page.click('[data-hub="view:team"]');
    await expect(pair).toBeVisible();
    expect(await total.evaluate(el=>el.getBoundingClientRect().right<=innerWidth)).toBe(true);
    expect(await rows.evaluateAll(els=>els.every(el=>el.scrollWidth<=el.clientWidth+1))).toBe(true);
    expect(await pair.evaluate(el=>getComputedStyle(el.firstElementChild).color!==getComputedStyle(el.lastElementChild).color)).toBe(true);
  }
  stage=1;
  await page.clock.fastForward(32000);
  await expect(pair).toHaveText('12.4 (16.2)');
  await expect(matchup).toHaveText('12.4 (16.2)');
  await expect(total.locator('strong')).toHaveText('36.0 (59.8)');
  stage=2; // No new points, only less time remaining.
  await page.clock.fastForward(32000);
  await expect(pair).toHaveText('12.4 (14.3)');
  await expect(matchup).toHaveText('12.4 (14.3)');
  await expect(total.locator('strong')).toHaveText('36.0 (57.9)');
  stage=3;
  await page.clock.fastForward(32000);
  await expect(rows.nth(1).locator('.home-line-score small')).toHaveText('Final');
  await expect(rows.nth(1).locator('strong')).toHaveText('14.9');
  await expect(pair).toHaveCount(0);
  await expect(matchup).toHaveText('14.9 (16.4)');
  await expect(rankings).toHaveText('14.9 (16.4)');
  await expect(page.locator('#homeGamePreview .home-cols')).toContainText('Pts (Orig proj)');
  await expect(total.locator('strong')).toHaveText('38.5 (58.5)');
});

test('Matchups updates both submitted lineups, odds and finals on the shared game clock',async({page})=>{
  await page.clock.install({time:new Date('2026-12-20T19:20:00Z')});
  await page.route('**/liveNfl',r=>r.abort());
  await page.route('**/nfl/scoreboard*',r=>r.abort());
  await page.route('https://firestore.googleapis.com/**',r=>r.abort());
  await page.route('https://api.sleeper.com/stats/**',r=>r.fulfill({json:[]}));
  let visitor=0;
  await page.route('https://api.sleeper.app/v1/league/87654/matchups/*',r=>r.fulfill({json:[
    {roster_id:2,matchup_id:4,starters:['c','d'],players_points:{c:visitor,d:-1.2}},
    {roster_id:1,matchup_id:4,starters:['a','b'],players_points:{a:7.2,b:0,bench:80}}
  ]}));
  await home(page,1440);
  await savedLeagues(page);
  await page.evaluate(async()=>{
    await window._loadWeeklyCore();
    const lg=window._mtSavedLeagues[0];
    localStorage.setItem('mt_sleeper_players',JSON.stringify({map:{c:'Lamar Jackson'}}));
    lg.leagueId='87654';
    lg.format={...lg.format,starters:2,rosterPositions:['QB','RB','BN']};
    lg.teams[0]={...lg.teams[0],starters:['Josh Allen','Jahmyr Gibbs'],slStarters:['a','b']};
    lg.teams[1]={...lg.teams[1],players:['Lamar Jackson','Drake Maye','Bijan Robinson'],
      starters:['Drake Maye','Bijan Robinson'],slStarters:['bench','d']};
    Object.assign(window._liveWeekState,{sbWeek:15,nextAt:Date.now()+600000,actWeek:14,act:null,
      games:Object.fromEntries(['BUF','DET','BAL','ATL'].map(t=>[t,{st:'in',f:.5,tag:'HALF'}]))});
    window._weeklyAdjustPpg=()=>16.4;
    window._mtSavedLeagues=[lg];
    window.MffHome.leagues();
  });
  const homeScore = page.locator('#homeTeamLabel .home-contest');
  await expect(homeScore.locator('.home-total strong')).toHaveText('7.2 (23.6)');
  await expect(homeScore.locator('.home-rival strong')).toHaveText('-1.2 (15.2)');
  const before=await homeScore.locator('.home-odds b').first().innerText();
  visitor=18;
  await page.clock.fastForward(32000);
  await expect(homeScore.locator('.home-rival strong')).toHaveText('16.8 (33.2)');
  await expect(homeScore.locator('.home-odds b').first()).not.toHaveText(before);
  visitor=0;
  await page.clock.fastForward(32000);
  await expect(homeScore.locator('.home-rival strong')).toHaveText('-1.2 (15.2)');
  const homeOdds = await homeScore.locator('.home-odds b').allTextContents();
  await homeScore.click();
  const card=page.locator('#mtMatchups .mt-duel[open]');
  const totals=card.locator('.mt-duel-total');
  const odds=card.locator('.mt-duel-odds b');
  await expect(card.locator('.mt-duel-id b')).toHaveText(['Josh Allen','Lamar Jackson','Jahmyr Gibbs','Bijan Robinson']);
  await expect(totals).toHaveText(['7.2 (23.6)','-1.2 (15.2)']);
  await expect(card.locator('.mt-duel-points')).toHaveText(['7.2 (15.4)','0.0 (8.2)','0.0 (8.2)','-1.2 (7.0)']);
  const pct=async()=>parseInt(await odds.first().innerText());
  const early=await pct();
  expect(early).toBeGreaterThan(50);
  expect(homeOdds).toEqual([early+'% win',(100-early)+'% win']);
  await page.evaluate(()=>Object.values(window._liveWeekState.games).forEach(g=>Object.assign(g,{tag:'Q4 5:00',f:.9})));
  await page.clock.fastForward(32000);
  await expect(totals).toHaveText(['7.2 (10.5)','-1.2 (2.1)']);
  expect(await pct()).toBeGreaterThan(early);
  visitor=21;
  await page.clock.fastForward(32000); // Score correction with a stationary game clock
  await expect(totals).toHaveText(['7.2 (10.5)','19.8 (23.1)']);
  expect(await pct()).toBeLessThan(50);
  await page.evaluate(()=>Object.values(window._liveWeekState.games).forEach(g=>g.st='post'));
  await page.clock.fastForward(32000);
  await expect(totals).toHaveText(['7.2','19.8']);
  await expect(odds).toHaveText(['0%','100%']);
  await expect(card.locator('.home-live-proj')).toHaveCount(0);
  await expect(card.locator('.mt-duel-label')).toHaveText('Final');
  await page.click('.sidebar [data-page=home]');
  await expect(homeScore.locator('.home-odds b')).toHaveText(['0% win','100% win']);
  await expect(homeScore.locator('.home-rival strong')).toHaveText('19.8');
  await expect(homeScore.locator('.home-live-proj')).toHaveCount(0);
});

test('My Teams refreshes official Sleeper scores from kickoff through final, including zero and negatives',async({page})=>{
  await page.clock.install({time:new Date('2026-12-20T19:20:00Z')});
  await page.route('**/liveNfl',r=>r.abort());
  await page.route('**/nfl/scoreboard*',r=>r.abort());
  await page.route('https://firestore.googleapis.com/**',r=>r.abort());
  await page.route('https://api.sleeper.com/stats/**',r=>r.fulfill({json:[]}));
  let phase='pre', qb=7.2;
  await page.route('https://api.sleeper.app/v1/league/987654/matchups/*',r=>r.fulfill({json:[
    {roster_id:1,matchup_id:3,players_points:phase==='post'?{a:25.7,b:0,c:-1.2,d:7.8,bench:80}:
      phase==='in'?{a:qb,b:0,c:-1.2,d:5.4,bench:30}:{a:0,b:0,c:0,d:0}},
    {roster_id:2,matchup_id:3}
  ]}));
  await home(page,1440);
  await savedLeagues(page);
  await page.evaluate(()=>{
    window._seasonStripNow=Date.UTC(2026,11,20,19);
    Object.assign(window._liveWeekState,{sbWeek:15,nextAt:Date.now()+600000,actWeek:14,act:null,
      games:Object.fromEntries(['BUF','DET','CIN','LV'].map(t=>[t,{st:'pre'}]))});
    const lg=window._mtSavedLeagues[0];
    lg.leagueId='987654';
    lg.teams[0].starters=['Josh Allen','Jahmyr Gibbs',"Ja'Marr Chase",'Brock Bowers'];
    lg.teams[0].slStarters=['a','b','c','d'];
    window._mtSavedLeagues=[lg];
    window.MffHome.leagues();
  });
  await expect(page.locator('#homeTeamLabel')).toContainText('vs Road team');
  const total=page.locator('#homeTeamLabel .home-total');
  await expect(total.locator('strong')).toHaveText(/^0\.0 \(\d+\.\d\)$/);
  phase='in';
  await page.evaluate(()=>{
    Object.values(window._liveWeekState.games).forEach(g=>Object.assign(g,{st:'in',f:.5,tag:'HALF'}));
    window.MffHome.refresh();
  });
  await expect(page.locator('#homeTeamPreview .home-live-pair strong')).toHaveText(['7.2','0.0','-1.2','5.4']);
  await expect(total.locator('.scored')).toHaveText('11.4');
  qb=13.2;
  await page.clock.fastForward(32000);
  await expect(page.locator('#homeTeamPreview .home-live-pair strong')).toHaveText(['13.2','0.0','-1.2','5.4']);
  await expect(total.locator('.scored')).toHaveText('17.4');
  phase='post';
  await page.evaluate(()=>{
    Object.values(window._liveWeekState.games).forEach(g=>g.st='post');
    window.MffHome.refresh();
  });
  await expect(page.locator('#homeTeamPreview .preview-starter strong')).toHaveText(['25.7','0.0','-1.2','7.8']);
  await expect(page.locator('#homeTeamLabel .home-total strong')).toHaveText('32.3');
  await expect(page.locator('#homeTeamLabel .home-total small')).toHaveText('Final');
  await expect(total.locator('.projected')).toHaveCount(0);
  await expect(page.locator('#homeRankPreview .home-cols')).toContainText('Proj');
});

test('a missing final stays pending until the league can score the stat line',async({page})=>{
  await page.route('**/liveNfl',r=>r.abort());
  await page.route('**/nfl/scoreboard*',r=>r.abort());
  await page.route('https://firestore.googleapis.com/**',r=>r.abort());
  let release;
  const ready=new Promise(resolve=>{release=resolve;});
  await page.route('https://api.sleeper.com/stats/**',async r=>{
    await ready;
    await r.fulfill({json:[{player:{first_name:'Josh',last_name:'Allen',position:'QB',team:'BUF'},
      stats:{gp:1,pts_half_ppr:17,pass_td:2,pass_int:1,pass_yd:250}}]});
  });
  await home(page,1440);
  await savedLeagues(page);
  await page.evaluate(async()=>{
    await window._loadWeeklyCore();
    window._seasonStripNow=Date.UTC(2026,11,20,19);
    const s=window._liveWeekState;
    Object.assign(s,{sbWeek:15,nextAt:Date.now()+600000,actWeek:14,
      act:{[_campNewsNorm('Josh Allen')]:{ppr:50,half:50,std:50}},games:{BUF:{st:'post'}}});
    WEEKLY_STATS['Josh Allen'].seasons[2026]=WEEKLY_STATS['Josh Allen'].seasons[2026].filter(r=>r.wk!==15);
    window._mtSavedLeagues=[window._mtSavedLeagues[0]];
    window.MffHome.leagues();
    await new Promise(requestAnimationFrame); // Home has repainted
  });
  const qb=page.locator('#homeTeamPreview .preview-starter').first();
  // Last week's points never stand in for this week's.
  await expect(qb.locator('strong')).toHaveText('—');
  await expect(page.locator('#homeTeamLabel')).toContainText('Updating');
  await expect(page.locator('#homeTeamLabel .home-total strong')).toHaveText('—');
  // This week's plain points can beat the stat line in, but they don't fit 6-point passing TDs.
  await page.evaluate(async()=>{
    Object.assign(window._liveWeekState,{actWeek:15,act:{[_campNewsNorm('Josh Allen')]:{ppr:17,half:17,std:17}}});
    const lg=window._mtSavedLeagues[0];
    lg.leagueId='espn_54321';
    lg.format.passTd=6;
    lg.schedule=[{week:15,home:1,away:2}];
    window.MffHome.leagues();
    await new Promise(requestAnimationFrame);
  });
  await expect(page.locator('#homeTeamLabel')).toContainText('6 pt pass TD');
  await expect(qb.locator('strong')).toHaveText('—');
  await expect(page.locator('#homeTeamLabel')).toContainText('Updating');
  release();
  await expect(qb.locator('strong')).toHaveText('20.0');
  await expect(page.locator('#homeTeamLabel .scored')).toHaveText('20.0');
});

test('a fumble won on kick coverage adds a live point only in a Sleeper league',async({page})=>{
  // The shared feed is down (see beforeEach), so the page reads ESPN and Sleeper itself.
  await page.route('**/nfl/scoreboard*',r=>r.fulfill({json:{season:{year:2026,type:2},week:{number:15},events:[
    {date:'2026-12-20T18:00:00Z',competitions:[{status:{type:{state:'in'},period:3,displayClock:'15:00'},competitors:[
      {homeAway:'home',team:{abbreviation:'MIN'},score:7},{homeAway:'away',team:{abbreviation:'DET'},score:14}]}]}]}}));
  await page.route('https://api.sleeper.com/stats/**',r=>r.fulfill({json:[
    {team:'DET',player:{first_name:'Jahmyr',last_name:'Gibbs',position:'RB'},
      stats:{gp:1,pts_ppr:13.4,pts_half_ppr:12.4,pts_std:11.4,rec:2,st_ff:1}},
    {team:'MIN',player:{first_name:'Justin',last_name:'Jefferson',position:'WR'},
      stats:{gp:1,pts_ppr:9.7,pts_half_ppr:7.7,pts_std:5.7,rec:4}},
    {player_id:'DET',player:{position:'DEF'},stats:{pts_ppr:7,pts_half_ppr:7,pts_std:7,st_ff:1}}]}));
  await home(page,1440);
  await savedLeagues(page);
  await page.evaluate(()=>{
    const lg=window._mtSavedLeagues[0],players=['Josh Allen','Jahmyr Gibbs','Justin Jefferson'];
    lg.format={...lg.format,starters:3,rosterPositions:['QB','RB','WR']};
    lg.teams[0]={...lg.teams[0],players,starters:players};
    window._mtSavedLeagues=[lg,{...lg,leagueId:'espn_12345',name:'ESPN crew',schedule:[{week:15,home:1,away:2}]}];
    window.MffHome.leagues();
  });
  const scored=page.locator('#homeTeamPreview .preview-starter .home-live-pair');
  const board=page.locator('#homeRankPreview [data-hub="player:Jahmyr Gibbs"] .home-rank-score');
  // Sleeper pays for it, and until its own league score arrives its raw total stands in.
  await expect(scored).toHaveText([/^13\.4 /,/^9\.7 /]);
  await expect(board).toContainText('12.4 (');
  await page.selectOption('#homeSelect','1');
  await expect(scored).toHaveText([/^12\.4 /,/^9\.7 /]);
  await expect(board).toContainText('12.4 (');
  // Each scoring format, and a D/ST keeps every point it was given.
  expect(await page.evaluate(()=>['ppr','half','std'].map(f=>[
    window._liveActualFor(D.find(d=>d.n==='Jahmyr Gibbs'),f),
    window._liveActualFor(D.find(d=>d.s==='DST' && /Lions/.test(d.n)),f)
  ]))).toEqual([[12.4,7],[11.4,7],[10.4,7]]);
});

test('ROS sums the same weekly numbers as the player card across scoring formats',async({page})=>{
  await home(page,1440);
  const result=await page.evaluate(()=>{
    const d=D.find(p=>p.n==='Jahmyr Gibbs');
    const table=document.createElement('table');
    return ['ppr','half','std'].map((fmt,i)=>{
      rankingScoringFmt=fmt;
      const r=_simRosTotRow(d);
      table.innerHTML='<tr>'+_rosPtsCellHtml(d)+'</tr><tr>'+r.wks.map(([w])=>_simProjCells(d,w,fmt,false)).join('')+'</tr>';
      return {ros:[...table.querySelectorAll('.ros-wks span')].map(x=>x.textContent),
        card:[...table.rows[1].cells].map(x=>x.textContent),
        total:Number(table.rows[0].cells[0].firstChild.textContent),avg:parseFloat(table.querySelector('.ros-sub').textContent)};
    });
  });
  for(const r of result) {
    expect(r.ros).toEqual(r.card);
    const sum=r.card.reduce((a,n)=>a+Number(n),0);
    expect(r.total).toBeCloseTo(sum,1);
    expect(r.avg).toBe(Math.round(sum*10/r.card.length)/10);
  }
});

test('kicker and D/ST weeks under the ROS total show one decimal, like every other position',async({page})=>{
  await home(page,390);
  const rows=await page.evaluate(()=>['K','DST','RB'].map(pos=>{
    // Extra decimals in the export keep close kicker ranks apart. They must never reach the screen.
    const table=document.createElement('table'),bad=[];
    let shown=0;
    for(const d of D.filter(p=>p.s===pos && !p._retired)) {
      const html=_rosPtsCellHtml(d);
      if(!html) continue;
      table.innerHTML='<tr>'+html+'</tr>';
      const cell=table.rows[0].cells[0];
      shown++;
      const text=[cell.title],walk=document.createTreeWalker(cell,NodeFilter.SHOW_TEXT);
      while(walk.nextNode()) text.push(walk.currentNode.data);
      const long=text.find(t=>/\d\.\d{2,}/.test(t));
      if(long) bad.push(d.n+': '+long);
    }
    return {pos,shown,bad};
  }));
  for(const r of rows) {
    expect(r.shown,r.pos).toBeGreaterThan(20);
    expect(r.bad).toEqual([]);
  }
});

test('finished weeks count exactly once in ROS and weekly points keep the original projection',async({page})=>{
  await page.route('**/liveNfl',r=>r.abort());
  await page.route('**/nfl/scoreboard*',r=>r.abort());
  await home(page,1440);
  const result=await page.evaluate(async()=>{
    await window._loadWeeklyCore();
    window._weeklyActiveWeek=15;
    window._weeklyScheduleWeek=()=>15;
    const cmc=D.find(p=>p.n==='Christian McCaffrey');
    const fields=document.createElement('table');
    const read=(d,fmt)=>{
      rankingScoringFmt=fmt;
      fields.innerHTML='<tr>'+_rosPtsCellHtml(d)+_weeklyPointsCell(d,23,()=>null)+'</tr>';
      const cell=fields.querySelector('.ros-points');
      return {sum:Number(cell.firstChild.textContent),weeks:[...cell.querySelectorAll('.ros-wks span')].map(el=>Number(el.textContent)),
        final:cell.querySelector('.ros-final')?.textContent,weekly:fields.querySelector('.wk-scored')?.textContent};
    };
    const all=['ppr','half','std'].map(fmt=>read(cmc,fmt));
    const more=['Brock Purdy','George Kittle','Keenan Allen'].map(name=>read(D.find(p=>p.n===name),'ppr'));
    window._weeklyScheduleWeek=()=>16;
    const next=read(cmc,'ppr');
    return {all,next,more};
  });
  for(const [i,r] of result.all.entries()){
    const actual=[28.2,24.7,21.2][i];
    expect(r.final).toBe(String(actual));
    expect(r.weekly).toBe(actual+' (23)');
    expect(r.weeks).toHaveLength(3);
    expect(r.sum).toBeCloseTo(actual+r.weeks[1]+r.weeks[2],1);
  }
  expect(result.more.map(r=>r.weeks[0])).toEqual([23.6,13.8,3.3]);
  expect(result.next.weeks).toEqual(result.all[0].weeks.slice(1));
  expect(result.next.sum).toBeCloseTo(result.all[0].sum-28.2,1);
});

test('shared scoring increases uncertainty for a stack and reduces it across opponents',async({page})=>{
  await home(page,1440);
  const result=await page.evaluate(()=>{
    const make=(team,pos,opp)=>_matchupRisk(team,opp,pos,.65,5);
    const qb=make('DET','QB','MIN'), other=make('BUF','RB','CHI');
    const receiver=make('DET','WR','MIN'), unrelated=make('SF','WR','LAC');
    const spread=(a,b,edge)=>_matchupProbability(_matchupInputs(a,b,edge));
    const risk=[qb,other], opponents=[receiver,unrelated];
    return {
      stack:spread([qb,receiver],[other,unrelated],4),
      independent:spread([qb,unrelated],[other,make('NYG','WR','DAL')],4),
      cross:spread(risk,opponents,4),reverse:spread(opponents,risk,-4),
      missing:_matchupInputs([qb],[null],3),
      special:spread([make('BUF','K','CHI'),make('CHI','DST','BUF')],[qb,receiver],0)
    };
  });
  expect(result.stack).toBeLessThan(result.independent);
  expect(result.independent).toBeLessThan(result.cross);
  expect(result.cross+result.reverse).toBeCloseTo(1,8);
  expect(result.missing).toBeNull();
  expect(result.special).toBe(.5);
});

test('close comeback probabilities are complementary and cannot rise as the deficit grows',async({page})=>{
  await home(page,1440);
  await page.addScriptTag({url:'/data/live_situations.js'});
  const result=await page.evaluate(()=>{
    const make=(team,pos,time,ball,pre,usage)=>{
      const sec=time/3600;
      const f=['QB','RB','WR','TE'].map(k=>+(k===pos)).concat([
        time,pre,10,pre*sec,1,ball?-4:4,ball,ball?-4:0,2,6,0,2,1,usage,0,0,usage,58,.9,usage/58,0
      ]);
      return _matchupRisk(team,team==='MIN'?'DET':'MIN',pos,1-sec,pre*sec,f);
    };
    let maxDifference=0, changed=0;
    const model=window.MFF_SITUATIONS.comeback;
    for(const time of [30,90,210,450,840]){
      const a=[make('MIN','QB',time,1,19,0),make('MIN','WR',time,1,18,9)];
      const b=[make('DET','RB',time,0,17,3),make('DET','WR',time,0,16,6)];
      let last=1,lastSingle=1;
      for(let i=-120;i<=120;i++){
        const deficit=i/10;
        const single=_singleWinProbability(a[1].features,deficit);
        if(!Number.isFinite(single) || single>lastSingle+1e-10 || single<0 || single>1)
          return {time,deficit,lastSingle,single};
        lastSingle=single;
        const input=_matchupInputs(a,b,-deficit);
        const p=_matchupProbability(input);
        const reverse=_matchupProbability(_matchupInputs(b,a,deficit));
        maxDifference=Math.max(maxDifference,Math.abs(1-p-reverse));
        if(!Number.isFinite(p) || p>last+1e-10 || p<0 || p>1) return {time,deficit,last,p};
        last=p;
        const baseline=_matchupProbability({z:input.z,x:input.x});
        if(Math.abs(deficit)>=10 && p!==baseline) return {time,deficit,p,baseline};
        if(Math.abs(p-baseline)>.005) changed++;
      }
    }
    const a=[make('MIN','WR',90,1,19,9)], b=[make('DET','RB',90,0,18,4)];
    const input=_matchupInputs(a,b,-2);
    delete window.MFF_SITUATIONS.comeback;
    const restored=_matchupProbability(input)===_matchupProbability({z:input.z,x:input.x});
    window.MFF_SITUATIONS.comeback=model;
    return {maxDifference,changed,restored,single:!!window.MFF_SITUATIONS.single};
  });
  expect(result).toMatchObject({restored:true,single:true});
  expect(result.maxDifference).toBeLessThan(1e-9);
  expect(result.changed).toBeGreaterThan(100);
});

test('late game opportunities respond to field position, QB usage and overtime risk',async({page})=>{
  await home(page,1440);
  await page.addScriptTag({url:'/data/live_situations.js'});
  const result=await page.evaluate(()=>{
    const d={s:'WR',n:'Justin Jefferson'};
    window._liveUsageFor=()=>({rec_tgt:8,off_snp:53,tm_off_snp:59,teamPass:27,qb:'J.J. McCarthy'});
    function snapshot(margin,field){
      const state={};
      _liveProjectedPoints(d,{st:'in',f:.975,secs:90,margin,pts:21+margin,oppPts:21,ball:1,
        down:1,dist:10,goal:0,otos:1,dtos:1,field},12,18,{format:{ppr:1}},state);
      const x=state.features;
      const odds=Array.from({length:101},(_,i)=>_singleWinProbability(x,i/10));
      return {plays:x.drive[30],drives:x.drive[31],ot:x.drive[32],usage:x.drive[28],odds:odds[20],
        monotone:odds.every((p,i)=>Number.isFinite(p) && (!i||p<=odds[i-1]+1e-9))};
    }
    return [snapshot(-4,80),snapshot(-4,10),snapshot(0,80),snapshot(-14,80)];
  });
  const [own,red,tied,down]=result;
  expect(own.usage).toBeGreaterThan(0);
  expect(own.drives).toBeGreaterThan(0);
  expect(own.plays).not.toEqual(red.plays);
  expect(tied.ot).toBeGreaterThan(down.ot);
  expect(result.every(r=>r.monotone)).toBe(true);
});

test('two starters per side update win odds on possession alone across Home and My Teams',async({page})=>{
  await page.clock.install({time:new Date('2026-12-20T21:03:00Z')});
  await page.route('https://firestore.googleapis.com/**',r=>r.abort());
  await page.route('https://api.sleeper.com/stats/**',r=>r.fulfill({json:[]}));
  const players=['Justin Jefferson','Jordan Addison','Amon-Ra St. Brown','Jahmyr Gibbs'];
  let ball='MIN', ahead=false, final=false;
  await page.route('**/liveNfl',async route=>{
    const at=await page.evaluate(()=>Date.now());
    const points=players.map((name,i)=>{
      const ppr=[14,5,9,12][i];
      return {name,team:i<2?'MIN':'DET',ppr,half:ppr-1,std:ppr-2,
        usage:{rec_tgt:[9,4,6,3][i],rush_att:i===3?12:0,off_snp:[51,42,50,40][i],tm_off_snp:56}};
    });
    const situation={possession:ball,down:1,distance:10,isGoalToGo:false,awayTimeouts:1,homeTimeouts:1};
    const status={type:{state:final?'post':'in'},period:4,displayClock:final?'0:00':'4:00'};
    const competitors=[{homeAway:'home',team:{abbreviation:'MIN'},score:ahead?24:20},
      {homeAway:'away',team:{abbreviation:'DET'},score:ahead?20:24}];
    await route.fulfill({json:{at,year:2026,week:{number:15},pointsAt:at,
      events:[{competitions:[{competitors,status,situation}]}],points}});
  });
  await home(page,1440);
  await savedLeagues(page);
  await page.evaluate(async players=>{
    await window._loadWeeklyCore();
    const lg=window._mtSavedLeagues[0];
    lg.format={...lg.format,starters:2,rosterPositions:['WR','FLEX']};
    lg.teams.forEach((t,i)=>{t.players=t.starters=players.slice(2*i,2*i+2);});
    window._weeklyAdjustPpg=d=>[19,12,16,18][players.indexOf(d.n)]??10;
    window._mtSavedLeagues=[lg];
    window.MffHome.leagues();
  },players);
  await page.waitForFunction(()=>!!window.MFF_SITUATIONS?.comeback);
  const score=page.locator('#homeTeamLabel .home-contest');
  const odds=score.locator('.home-odds b');
  const pct=async()=>parseInt(await odds.first().innerText());
  await expect(score.locator('.home-total .scored')).toHaveText('19.0');
  await expect(score.locator('.home-rival strong')).toContainText('21.0');
  const driving=await pct();
  expect(driving).toBeGreaterThan(0);
  expect(driving).toBeLessThan(100);
  ball='DET';
  await page.clock.fastForward(32000);
  await expect.poll(pct).toBeLessThan(driving);
  const defending=await pct();
  await expect(odds).toHaveText([defending+'% win',100-defending+'% win']);
  await score.click();
  const duel=page.locator('#mtMatchups .mt-duel[open]');
  const duelOdds=duel.locator('.mt-duel-odds b');
  await expect(duelOdds).toHaveText([defending+'%',100-defending+'%']);
  const chart=duel.locator('.mt-curve');
  await expect(chart.locator('svg')).toBeVisible();
  await chart.locator('input').press('Home');
  await expect(chart.locator('output')).toContainText(driving+'%');
  await chart.locator('input').press('End');
  await expect(chart.locator('output')).toContainText(defending+'%');
  await expect(duel.locator('.mt-duel-points .home-live-proj')).toHaveCount(4);
  ahead=true;ball='MIN';
  await page.clock.fastForward(32000);
  await expect(duelOdds.first()).not.toHaveText(defending+'%');
  final=true;
  await page.clock.fastForward(32000);
  await expect(duelOdds).toHaveText(['0%','100%']);
  await expect(chart.locator('b')).toHaveText('0%');
});

test('last receiver down two in PPR responds to possession, usage and a late lead',async({page})=>{
  await page.clock.install({time:new Date('2026-12-20T21:03:00Z')});
  await page.route('https://firestore.googleapis.com/**',r=>r.abort());
  await page.route('https://api.sleeper.com/stats/**',r=>r.fulfill({json:[]}));
  let ball='MIN', lead=false, targets=9, snaps=51, final=false, injured=false;
  await page.route('**/liveNfl',async route=>{
    const at=await page.evaluate(()=>Date.now());
    const game=(home,away,state)=>({competitions:[{
      competitors:[{homeAway:'home',team:{abbreviation:home},score:lead?24:20},
        {homeAway:'away',team:{abbreviation:away},score:lead?20:24}],
      situation:{possession:ball,down:1,distance:10,isGoalToGo:false,awayTimeouts:1,homeTimeouts:1,yardsToGoal:72},
      status:{type:{state},period:4,displayClock:state==='post'?'0:00':'4:00'}
    }]});
    await route.fulfill({json:{at,year:2026,week:{number:15},pointsAt:at,
      events:[game('MIN','DET',final?'post':'in'),game('CAR','CIN','post')],
      points:[{name:'Justin Jefferson',team:'MIN',ppr:14,half:11,std:8,
        out:injured,usage:{rec_tgt:targets,off_snp:snaps,tm_off_snp:56,teamPass:34}},
        {name:"Ja'Marr Chase",team:'CIN',ppr:16,half:14,std:12}]}});
  });
  await home(page,1440);
  await savedLeagues(page);
  await page.evaluate(async()=>{
    await window._loadWeeklyCore();
    const lg=window._mtSavedLeagues[0];
    lg.format={...lg.format,starters:1,rosterPositions:['WR']};
    lg.teams.forEach((t,i)=>{t.players=t.starters=[i?"Ja'Marr Chase":'Justin Jefferson'];});
    window._weeklyAdjustPpg=d=>d.n==='Justin Jefferson'?19:10;
    window._mtSavedLeagues=[lg];
    window.MffHome.leagues();
  });
  await page.waitForFunction(()=>window.MFF_SITUATIONS?.win);
  const homeScore=page.locator('#homeTeamLabel .home-contest');
  const pct=async()=>parseInt(await homeScore.locator('.home-odds b').first().innerText());
  const score=page.locator('#homeGamePreview [data-hub="player:Justin Jefferson"] .home-game-score');
  await expect(homeScore.locator('.home-total .scored')).toHaveText('14.0');
  await expect(homeScore.locator('.home-rival strong')).toHaveText('16.0');
  await expect(score.locator('.home-actual')).toHaveText('14.0');
  const trailing=await pct(), forecast=await score.innerText();
  expect(trailing).toBeGreaterThan(20);
  expect(trailing).toBeLessThan(80);
  ball='DET';
  await page.clock.fastForward(32000);
  await expect.poll(pct).toBeLessThan(trailing);
  expect(await score.innerText()).not.toBe(forecast);
  ball='MIN'; lead=true;
  await page.clock.fastForward(32000);
  await expect.poll(()=>page.evaluate(()=>window._liveWeekState.games.MIN.margin)).toBe(4);
  await expect.poll(pct).toBeLessThan(trailing-10);
  const leading=await pct();
  expect(leading).toBeLessThan(trailing);
  lead=false; targets=2; snaps=16;
  await page.clock.fastForward(32000);
  await expect.poll(()=>page.evaluate(()=>window._liveWeekState.games.MIN.margin)).toBe(-4);
  await expect.poll(pct).not.toBe(leading);
  expect(await pct()).toBeLessThan(trailing);
  expect(await score.innerText()).not.toBe(forecast);
  const latest=await pct();
  await homeScore.click();
  const odds=page.locator('#mtMatchups .mt-duel[open] .mt-duel-odds');
  await expect(odds).toHaveAttribute('title',/Last player/);
  await expect(odds.locator('b')).toHaveText([latest+'%',100-latest+'%']);
  expect(await page.evaluate(()=>window._liveWeekState.games.MIN.field)).toBe(72);
  injured=true;
  await page.clock.fastForward(32000);
  await expect(page.locator('#mtMatchups .mt-duel[open] .mt-duel-id em').first()).toHaveText('Out');
  await expect(odds.locator('b')).toHaveText(['1%','99%']);
  await expect(page.locator('#mtMatchups .mt-duel[open] .mt-duel-points strong').first()).toHaveText('14.0');
  injured=false;
  await page.clock.fastForward(32000);
  await expect(odds.locator('b')).toHaveText([latest+'%',100-latest+'%']);
  final=true;
  await page.clock.fastForward(32000);
  await expect(odds.locator('b')).toHaveText(['0%','100%']);
});

test('live projected finishes respond to team margin and keep the correct scoring baseline',async({page})=>{
  await home(page,1440);
  const values=await page.evaluate(()=>{
    const game={st:'in',f:.5,pts:7,oppPts:21};
    const project=(s,actual,pregame,changes,league)=>_liveProjectedPoints({s},{...game,...changes},actual,pregame,league);
    return {
      trailing:project('QB',7,20),leading:project('QB',7,20,{pts:21,oppPts:7}),
      slow:project('RB',0,18),fast:project('RB',10,18),
      defense:project('DST',10,6,{f:0,pts:0,oppPts:0}),
      espn:project('DST',5,6,{f:0,pts:0,oppPts:0},{leagueId:'espn_123'}),
      kicker:project('K',4,8),negative:project('QB',-1,20,{f:1}),
      noMargin:project('RB',0,18,{pts:null}),noScore:project('QB',null,20)
    };
  });
  expect(values.trailing).toBeGreaterThan(values.leading);
  expect(values.fast-10).toBeGreaterThan(values.slow);
  expect(values).toMatchObject({defense:6,espn:6,kicker:8,negative:-1,noMargin:9,noScore:20});
});

test('matchup pairs the box score with the original projection even without a scoreboard',async({page})=>{
  await page.route('**/liveNfl',r=>r.abort());
  await page.route('**/nfl/scoreboard*',r=>r.abort());
  await home(page,320);
  await page.evaluate(async()=>{
    await window._loadWeeklyCore();
    window._weeklyActiveWeek=15;
    rankingScoringFmt='ppr';
    window.MffHome.refresh();
  });
  await page.click('[data-hub="view:game"]');
  await page.selectOption('#homeGame','LAC');
  const pair=page.locator('#homeGamePreview [data-hub="player:Christian McCaffrey"] .home-game-score');
  await expect(page.locator('#homeGameTime')).toHaveText('FINAL');
  await expect(pair).toHaveText('28.2 (23.0)');
  for(const width of [320,390,1440]){
    await page.setViewportSize({width,height:890});
    await expect(pair).toBeVisible();
    expect(await pair.evaluate(el=>{
      const actual=el.querySelector('.home-points'), projection=el.querySelector('.home-live-proj');
      const a=actual.getBoundingClientRect(),p=projection.getBoundingClientRect();
      return a.right<=p.left && a.top<p.top && a.bottom>p.bottom &&
        getComputedStyle(actual).color!==getComputedStyle(projection).color;
    })).toBe(true);
    expect(await page.locator('#homeGamePreview .home-player').evaluateAll(els=>els.every(el=>el.scrollWidth<=el.clientWidth+1))).toBe(true);
  }
  await page.evaluate(()=>{rankingScoringFmt='std';window.MffHome.refresh();});
  await expect(pair.locator('.home-actual')).toHaveText('21.2');
});

test('game day pairs teams once, preserves zero points and handles a stale week', async ({page})=>{
  await home(page);
  await savedLeagues(page);
  await page.evaluate(()=>{
    window._seasonStripNow=Date.UTC(2026,11,20,19);
    const s=window._liveWeekState;
    s.sbWeek=15; s.at=Date.now(); s.attemptAt=s.at; s.nextAt=s.at+60000;
    s.actWeek=15; s.actAttemptWeek=15; s.actAt=s.at; s.actNextAt=s.at+60000;
    s.act={[_campNewsNorm('Jahmyr Gibbs')]:{ppr:0,half:0,std:0}};
    const g={st:'in',f:0.5,tag:'Q3 14:50',pts:14,oppPts:7,home:true,opp:'CHI'};
    s.games={DET:g,CHI:{...g,pts:7,oppPts:14,home:false,opp:'DET'}};
  });
  await page.click('#whScores');
  await expect(page.locator('.wh-game')).toHaveCount(1);
  await expect(page.locator('#homeGamePreview [data-hub="player:Jahmyr Gibbs"] .home-actual .home-points')).toHaveText('0.0');
  await expect(page.locator('#homeGamePreview [data-hub="player:Jahmyr Gibbs"] .home-live-proj')).toHaveText(/^\([1-9]\d?\.\d\)$/);
  await expect(page.locator('#homeGamePreview [data-hub="player:Amon-Ra St. Brown"] .home-game-score')).toHaveText('—');
  await expect(page.locator('.wh-game')).toContainText('CHI 7 @ DET 14');
  await page.click('#whPanel [data-hub="game:DET"]');
  await expect(page.locator('#whPanel [data-hub="player:Jahmyr Gibbs"]')).toContainText('0.0 pts');
  await page.click('#whPanel [data-hub=tab]');
  await expect(page.locator('#whPanel')).toContainText('Josh Allen');
  await page.click('#whPanel [data-hub=tab]');
  await page.evaluate(()=>{window._liveWeekState.sbWeek=14;window.MffHome.refresh();});
  await expect(page.locator('#whPanel')).toContainText('Schedule only');
  await expect(page.locator('#whPanel')).not.toContainText('CHI 7 @ DET 14');
});

test('draft and in-season tools share the same dropdown on phones', async({page})=>{
  await home(page,320);
  await page.evaluate(()=>{document.documentElement.classList.add('nav-draft-phase');window.MffHome.refresh();});
  await expect(page.locator('.sidebar .nav-btn:visible')).toHaveCount(5);
  await page.click('#navMoreBtn');
  await expect(page.locator('.sidebar [data-page=mockdraft]')).toBeVisible();
  await expect(page.locator('.sidebar [data-page=draftstrategy]')).toBeVisible();
  await expect(page.locator('#whScores')).toBeHidden();
  await page.click('.sidebar [data-page=startsit]');
  await expect(page.locator('#sstSearch')).toBeVisible();
});

test('Game day refreshes scores and points automatically on the same page', async ({page})=>{
  let calls=0;
  // Keep a live settings read from changing the simulated week mid-test.
  await page.route('https://firestore.googleapis.com/**', route=>route.abort());
  await page.clock.install({time:new Date('2026-12-20T19:20:00Z')});
  await page.route('**/liveNfl',async route=>{
    const at=await page.evaluate(()=>Date.now());
    const score=++calls===1?7:14;
    const competitors=[
      {homeAway:'home',team:{abbreviation:'DET'},score},
      {homeAway:'away',team:{abbreviation:'CHI'},score:3}
    ];
    const status={type:{state:'in'},period:2,displayClock:'8:31'};
    await route.fulfill({headers:{'Access-Control-Allow-Origin':'*'},json:{
      at,year:2026,week:{number:15},pointsAt:at,
      points:[{name:'Jahmyr Gibbs',ppr:score,half:score,std:score}],
      events:[{date:'2026-12-20T18:00:00Z',competitions:[{competitors,status}]}]
    }});
  });
  await home(page);
  await page.evaluate(()=>{window._weeklyActiveWeek=15;});
  await page.click('#whScores');
  await expect(page.locator('#whPanel')).toContainText('CHI 3 @ DET 7');
  await page.click('#whPanel [data-hub="game:DET"]');
  await expect(page.locator('#whPanel [data-hub="player:Jahmyr Gibbs"]')).toContainText('7.0 pts');
  await page.clock.fastForward(32000);
  await expect(page.locator('#whPanel')).toContainText('CHI 3 @ DET 14');
  await expect(page.locator('#whPanel [data-hub="player:Jahmyr Gibbs"]')).toContainText('14.0 pts');
  expect(calls).toBe(2);
});

test('matchup lists both rosters by projection across ranking filters and phone tabs', async ({page})=>{
  // Start in Week 14, the last week Home still offers Rest of season.
  await page.clock.install({time:new Date('2026-12-14T18:00:00Z')});
  await page.addInitScript(()=>localStorage.setItem('mff_board_mode','redraft'));
  await page.route('**/liveNfl',r=>r.abort());
  await page.route('**/nfl/scoreboard*',r=>r.abort());
  await home(page,390);
  await page.evaluate(()=>{
    window._weeklyActiveWeek=15;
    window.MffHome.refresh();
  });
  await expect(page.locator('#homeGame')).toHaveValue('LAC');
  await expect(page.locator('#homeKick')).toContainText('SF');
  const order = await page.evaluate(()=>JSON.stringify([currentMode,currentVersion,filter]));
  await page.click('[data-hub="period:redraft"]');
  await page.click('[data-hub="position:QB"]');
  await expect(page.locator('#homeRankPreview .home-cols')).toContainText('PPG');
  await page.click('[data-hub=more]');
  await expect(page.locator('#homeRankPreview .preview-player')).toHaveCount(24);
  expect(await page.evaluate(()=>JSON.stringify([currentMode,currentVersion,filter]))).toBe(order);
  await page.click('[data-hub="poster:homeKick"]');
  await page.click('#homeKick button');
  await expect(page.locator('#homeMatch')).toBeVisible();
  await page.selectOption('#homeGame','MIN');
  await expect(page.locator('#homeGamePreview .home-cols span').last()).toHaveText('Proj');
  await expect(page.locator('#homeGamePreview .home-game-score')).toHaveCount(0);
  await page.click('[data-hub=gameMore]');
  const rows=page.locator('#homeGamePreview button');
  await expect(rows.nth(10)).toBeVisible();
  const expected=await page.evaluate(()=>D.filter(d=>d.n && d.t && !d._retired && !d.rm && !d.devy &&
    ['DET','MIN'].includes(teamAbbr(d.t)) && ['QB','TE','WR','RB','K','DST'].includes(d.s)).length);
  await expect(rows).toHaveCount(expected);
  const values=await rows.locator('strong').allTextContents();
  const nums=values.map(v=>v==='—'?-Infinity:Number(v));
  expect(nums).toEqual([...nums].sort((a,b)=>b-a));
  expect(await rows.locator('.home-points').evaluateAll(els=>new Set(els.map(el=>el.style.getPropertyValue('--points'))).size)).toBeGreaterThan(2);
  await expect(page.locator('#homeGamePreview')).toContainText('DST');
  await page.selectOption('#homeGame',{index:1});
  await expect(rows).toHaveCount(9);
  await expect(page.locator('#homeKick')).not.toContainText('SF at LAC');
  await page.click('[data-hub="view:rank"]');
  await expect(page.locator('#homeRanks .preview-player')).toHaveCount(24);
  await page.click('[data-hub=less]');
  await page.click('[data-hub="period:weekly"]');
  await expect(page.locator('#homeRankPreview .home-cols')).toContainText('Proj');
  await page.setViewportSize({width:1400,height:900});
  for(const id of ['homeRanks','homeTeam','homeMatch']) await expect(page.locator('#'+id)).toBeVisible();
  await expect(page.locator('[data-hub="period:redraft"]')).toBeVisible();
  await page.clock.setSystemTime(new Date('2026-12-15T18:00:00Z'));
  await page.evaluate(()=>window.MffHome.refresh());
  await expect(page.locator('[data-hub="period:redraft"]')).toBeHidden();
});

// Real lineup optimizer, saved-league listener and refresh logic. Only the
// network and Firebase boundaries are replaced with isolated test data.
test('selected rosters recheck without redundant writes, follow account updates and keep the last good lineup',async({page})=>{
  await page.route('https://**/*',r=>r.request().url().includes('/firebasejs/') ?
    r.fulfill({contentType:'application/javascript',body:''}):r.abort());
  let requests=0, starter='Samaje Perine', failure=0;
  await page.route('https://lm-api-reads.fantasy.espn.com/**',r=>{
    if (!r.request().url().includes('view=mRoster')) return r.abort();
    requests++;
    if (failure) return r.fulfill({status:failure,json:{}});
    return r.fulfill({json:{leagueId:7123456,name:'First',pprValue:1,rosterPositions:['RB','BN'],
      teams:[{teamId:1,owner:'One',roster:['Samaje Perine','Blake Corum'].map(name=>({name,slot:name===starter?'RB':'BN'}))}]}});
  });
  await page.addInitScript(()=>{
    localStorage.setItem('mff_seen_intro','1');
    const user={uid:'roster-test',email:'test@example.invalid'};
    const listeners=[];
    const auth={currentUser:user,onAuthStateChanged(cb){listeners.push(cb);queueMicrotask(()=>cb(user));return ()=>{};}};
    const league={leagueId:'espn_7123456',name:'First',savedAt:new Date(Date.now()-86400000).toISOString(),
      format:{type:'redraft',rosterPositions:['RB','BN'],starters:1,ppr:1},
      teams:[{id:1,isMyTeam:true,owner:'One',players:['Samaje Perine','Blake Corum'],starters:['Samaje Perine']}]};
    let saved={savedLeagues:{[league.leagueId]:league}};
    const snap=()=>({exists:true,data:()=>structuredClone(saved)});
    window.rosterWrites=0;
    window.MFF_ESPN={normalizeEspnLeague:raw=>raw};
    const ref=path=>({
      path,doc:id=>ref(path+'/'+id),collection:id=>ref(path+'/'+id),where:()=>ref(path),orderBy:()=>ref(path),limit:()=>ref(path),
      get:async()=>({exists:false,data:()=>undefined,forEach(){},docs:[]}),set:async()=>{},settings(){},enablePersistence:async()=>{},
      onSnapshot(cb){
        if(path==='/user_game_data/roster-test'){
          window.deliverRoster=()=>cb(snap());
          queueMicrotask(window.deliverRoster);
        }
        return ()=>{};
      }
    });
    const db=ref('');
    db.runTransaction=async fn=>fn({get:async()=>snap(),set:(target,data)=>{
      if (target.path!=='/user_game_data/roster-test') return;
      window.rosterWrites++;
      saved=data;
      queueMicrotask(window.deliverRoster);
    }});
    window.firebase={apps:[{}],app:()=>({}),auth:()=>auth,firestore:()=>db};
    window.otherDevice=()=>{
      saved.savedLeagues[league.leagueId]={...league,savedAt:new Date(Date.now()-2000).toISOString()};
      window.deliverRoster();
    };
    window.logoutFixture=()=>{auth.currentUser=null;listeners.forEach(f=>f(null));};
  });
  await page.goto('/');
  await page.evaluate(async()=>{
    await window._mtEnsureLoaded?.('roster test');
    document.documentElement.classList.remove('nav-draft-phase');
    window._weeklyActiveWeek=15;
    window.MffHome.refresh();
  });
  const roster=page.locator('#homeTeamPreview');
  await expect(page.locator('#homeTeamDate')).toContainText('Checked');
  await expect(page.locator('#whSummary')).toContainText('Corum');
  await page.evaluate(()=>{window._mtCheckVisible(); window.dispatchEvent(new Event('focus'));});
  expect(requests).toBe(1);
  expect(await page.evaluate(()=>window.rosterWrites)).toBe(0);
  // The foreground refresh catches a starter-only swap without a manual save.
  starter='Blake Corum';
  await page.evaluate(()=>{
    const now=Date.now;
    Date.now=()=>now()+301000;
    window._mtCheckVisible();
  });
  await expect(roster).toContainText('Blake Corum');
  await expect(page.locator('#whSummary')).toContainText('looks good');
  expect(await page.evaluate(()=>window.rosterWrites)).toBe(1);
  await page.evaluate(()=>window.otherDevice());
  await expect(roster).toContainText('Samaje Perine');
  await expect(page.locator('#whSummary')).toContainText('Corum');
  failure=403;
  await page.click('#homeTeamDate button');
  await expect(page.locator('#homeTeamDate a')).toHaveAttribute('href','https://fantasy.espn.com/football/league?leagueId=7123456');
  await expect(page.locator('#homeSyncNotice')).toBeEmpty();
  await expect(roster).toContainText('Samaje Perine');
  expect(await page.evaluate(()=>window.rosterWrites)).toBe(1);
  await page.evaluate(()=>{
    const now=Date.now;
    Date.now=()=>now()+7*3600000;
    window.MffHome.refresh();
  });
  await expect(page.locator('#whSummary')).not.toContainText('Corum');
  await expect(roster).toContainText('Samaje Perine');
  await page.setViewportSize({width:320,height:720});
  await page.click('#whSummary button');
  await expect(page.locator('#homeSyncNotice')).toContainText('extension');
  await expect(page.locator('#homeTeamDate a')).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  // The extension sends its last export on load and a new one when ESPN syncs.
  // The old export and the duplicate event must not overwrite the current roster.
  await page.evaluate(()=>{
    const send=syncedAt=>document.dispatchEvent(new CustomEvent('mff-espn-league-from-extension',{detail:{leagues:{
      '7123456':{leagueId:'7123456',syncedAt,name:'First',pprValue:1,rosterPositions:['RB','BN'],
        teams:[{teamId:1,name:'One',roster:[{name:'Blake Corum',slot:'RB'},{name:'Samaje Perine',slot:'BN'}]}]}
    }}}));
    send(Date.now()-86400000);
    send(Date.now()-125000);
    send(Date.now()-125000);
  });
  await expect(roster).toContainText('Blake Corum');
  await expect(page.locator('#homeTeamDate')).toContainText('Saved 2m ago');
  await expect(page.locator('#homeSyncNotice')).toBeEmpty();
  await expect(page.locator('#whSummary')).toContainText('looks good');
  expect(await page.evaluate(()=>window.rosterWrites)).toBe(2);
  await page.evaluate(()=>window.logoutFixture());
  await expect(roster).toContainText('Connect a league');
  await expect(page.locator('#whSummary')).not.toContainText('Corum');
});


test('a late injury override invalidates the same saved lineup and its projected total',async({page})=>{
  await home(page,390);
  await savedLeagues(page);
  await page.evaluate(()=>{
    const d=D.find(p=>p.n==='Jahmyr Gibbs');
    d.inj='Ankle, IR';
    const lg=window._mtSavedLeagues[0];
    lg.teams[0].starters=['Josh Allen','Jahmyr Gibbs',"Ja'Marr Chase",'Brock Bowers'];
    lg.format={...lg.format,type:'keeper',ppr:.75,tep:.5,passTd:6,rosterPositions:['QB','FLEX','WR','TE','BN']};
    window.MffHome.leagues();
  });
  const rows=page.locator('#homeTeamPreview .preview-starter');
  await expect(rows.nth(1).locator('.preview-slot')).toHaveText('FLEX');
  await expect(page.locator('#homeTeamLabel')).toContainText('0.75 PPR · TE +0.5 · 6 pt pass TD · Keeper');
  const total=page.locator('#homeTeamLabel .projected');
  await expect(rows.nth(1).locator('strong')).toHaveText('0.0');
  const before=Number(await total.textContent());
  await page.evaluate(()=>{
    window._weeklyActivatedApply({15:['Jahmyr Gibbs']});
    window._weeklyActivatedSync();
    window.MffHome.refresh();
  });
  await expect.poll(async()=>Number(await total.textContent())).toBeGreaterThan(before);
  // The total adds exact points and rounds once. The row and both totals are each off by up to 0.05,
  // so they can disagree by 0.1 on screen, never more.
  const gained=Number(await total.textContent())-before;
  const points=Number(await rows.nth(1).locator('strong').textContent());
  expect(points).toBeGreaterThan(0);
  expect(Math.abs(points-gained)).toBeLessThan(.15);
  await page.setViewportSize({width:1440,height:900});
  await expect(rows.nth(1).locator('.preview-name')).toHaveText('Jahmyr Gibbs');
});
