const {test,expect}=require('@playwright/test');

// The leagues below play a made-up Sunday of Week 15. Hold that date, and keep out the
// live week setting, which moves on each Tuesday, and the score feeds.
test.beforeEach(async({page})=>{
  await page.clock.install({time:new Date('2026-12-20T19:20:00Z')});
  await page.route('https://firestore.googleapis.com/**',r=>r.abort());
  await page.route('**/liveNfl',r=>r.abort());
  await page.route('**/nfl/scoreboard*',r=>r.abort());
});

async function loadBoard(page,points=()=>19.54){
  const league='10001';
  await page.route('https://api.sleeper.app/v1/league/*/matchups/*',r=>r.fulfill({json:[
    {roster_id:1,matchup_id:1,points:points(),players_points:{a:points(),b:0}},
    {roster_id:2,matchup_id:1,points:0,players_points:{c:0}},
    {roster_id:3,matchup_id:2,points:100},{roster_id:4,matchup_id:2,points:89}
  ]}));
  await page.addInitScript(()=>localStorage.setItem('mff_seen_intro','1'));
  await page.goto('/');
  await page.waitForFunction(()=>window.MffHome && document.querySelector('#homeRankPreview .preview-name'));
  await page.evaluate(async id=>{
    await window._mtEnsureLoaded?.('my scores');
    await window._loadWeeklyCore();
    window._weeklyActiveWeek=15;
    const lg={name:'Sunday League',leagueId:id,season:'2026',savedAt:new Date().toISOString(),
      format:{type:'redraft',rosterPositions:['QB','TE','BN'],starters:2,ppr:1},
      teams:[
       {id:1,isMyTeam:true,owner:'My lineup',players:['Josh Allen','Trey McBride','Drake Maye'],starters:['Josh Allen','Trey McBride'],slStarters:['a','b']},
       {id:2,owner:'Week opponent',players:['Lamar Jackson'],starters:['Lamar Jackson',''],slStarters:['c','0']},
       {id:3,owner:'Unrelated',players:[]},{id:4,owner:'Unrelated',players:[]}]};
    const pair=[{week:15,home:2,away:1}];
    const espn={...structuredClone(lg),leagueId:'espn_90001',name:'Six-point pass TD',format:{...lg.format,tep:.5,passTd:6},scoring:{rec:1,pass_td:6,bonus_rec_te:.5,pass_int:-2},schedule:pair};
    const yahoo={...structuredClone(lg),leagueId:'yahoo_90002',name:'Standard league',format:{...lg.format,ppr:0},schedule:pair};
    const hidden={...lg,leagueId:'10004',name:'Hidden',format:{...lg.format,bestBall:true}};
    const old={...lg,leagueId:'10005',season:'2025',name:'Past season'};
    window._mtSavedLeagues=[lg,espn,yahoo,hidden,old];
    window.MffHome.leagues();
  },league);
  await page.click('#pageHome [data-hub=myteams]');
  await page.waitForSelector('#mtPowerRankings .mt-pr-row');
  await page.evaluate(()=>{
    window._liveScorePhase=()=> 'BUF:in';
    window._liveWeekPoke=()=>{};
    window._liveGameFor=d=>d.n==='Josh Allen'?{st:'in',f:.5,tag:'Q3'}:{st:'pre'};
    window._liveActualFor=d=>d.n==='Josh Allen'?10:null;
    window._liveStatLine=d=>d.n==='Josh Allen'?{pts_half_ppr:10,pass_td:2,pass_int:1}:null;
    window._weeklyAdjustPpg=(d,base,out)=>{
      out.src='sim';
      return d.s==='QB'?20:{std:5,half:7,ppr:9}[out.scoringFmt];
    };
    window._weeklyStatProjFor=d=>({ptd:d==='Josh Allen'?2:0,int:d==='Josh Allen'?1:0});
    window._mtSavedLeagues=structuredClone(window._mtSavedLeagues);
  });
  await page.getByRole('tab',{name:'My Scores'}).click();
}

test('one matchup per regular league, isolated formats, live totals and expanded players',async({page})=>{
  await loadBoard(page);
  const board=page.locator('#mtScoreList'),cards=board.locator('details'),sleeper=cards.nth(0),espn=cards.nth(1),yahoo=cards.nth(2);
  await expect(cards).toHaveCount(3);
  await expect(sleeper).toContainText('Sleeper points');
  await expect(board).not.toContainText('Unrelated');
  await expect(board).not.toContainText('Drake Maye');
  await expect(sleeper.locator('summary strong')).toHaveText(['19.54','0.00']);
  await expect(espn.locator('summary strong').first()).toHaveText('13.00');
  await expect(yahoo.locator('summary strong').first()).toHaveText('10.00');
  await expect(espn.locator('summary')).toContainText('Proj 35.5');
  await expect(yahoo.locator('summary')).toContainText('Proj 25.0');
  await espn.locator('summary').click();
  await expect(espn.locator('.mt-duel-row')).toHaveCount(2);
  await expect(espn.locator('.mt-duel-row').last()).toContainText('11.0');
  for(const width of [1440,768,390,320]){
    await page.setViewportSize({width,height:900});
    expect(await board.evaluate(b=>b.scrollWidth<=b.clientWidth+1)).toBe(true);
    expect(await page.locator('#pageMyTeams').evaluate(b=>b.scrollWidth<=b.clientWidth+1)).toBe(true);
  }
  await page.evaluate(()=>{
    window._liveGameFor=()=>({st:'post',tag:'Final',f:1});
    window._liveStatLine=d=>d.s==='TE'?{rec:4,pts_half_ppr:8}:{pts_half_ppr:10,pass_td:2,pass_int:1};
    window._liveActualFor=d=>d.s==='TE'?8:10;
    window._mtLiveRefresh();
  });
  await expect(espn).toHaveAttribute('open','');
  await expect(espn.locator('summary strong').first()).toHaveText('25.00');
  await expect(espn.locator('summary')).toContainText('Final');
  await expect(espn.locator('summary')).not.toContainText('Proj');
  await expect(yahoo.locator('summary strong').first()).toHaveText('16.00');
  await page.getByRole('tab',{name:'Leagues',exact:true}).click();
  await expect(board).toBeHidden();
  await expect(page.locator('#mtLeagueInfo')).toContainText('PPR');
});

test('missing matchups and stale identity never substitute a guessed opponent',async({page})=>{
  await loadBoard(page);
  await page.evaluate(()=>{
    const lg=window._mtSavedLeagues[2];
    const copy=structuredClone(lg);
    copy.schedule=null;copy.name='No schedule';
    window._mtSavedLeagues=[copy];
    window._mtLiveRefresh();
  });
  const board=page.locator('#mtScoreList');
  await expect(board.locator('details')).toHaveCount(1);
  await expect(board).toContainText('No opponent available');
  await expect(board).not.toContainText('Week opponent');
  await page.evaluate(()=>{window._mtSavedLeagues=[];window._mtLiveRefresh()});
  await expect(board).toContainText('Connect a regular league');
  await expect(board).not.toContainText('My lineup');
});

test('bookmark opens only My Scores and can be exited',async({page})=>{
  await page.addInitScript(()=>localStorage.setItem('mff_seen_intro','1'));
  await page.goto('/?scores=1#myteams');
  await expect(page.locator('#mtSectionScores')).toBeVisible({timeout:18000});
  await expect(page.locator('#mtSectionSleeper')).toBeHidden();
  await expect(page.locator('#mtSectionUnderdog')).toBeHidden();
  await page.getByRole('tab',{name:'Leagues',exact:true}).click();
  await expect(page.locator('#mtSectionSleeper')).toBeVisible();
});

test('honor official totals even when starters are missing',async({page})=>{
  await loadBoard(page);
  await page.evaluate(()=>{
    const lg=structuredClone(window._mtSavedLeagues[0]);
    for (const t of lg.teams) delete t.starters;
    window._mtSavedLeagues=[lg];
    window._mtLiveRefresh();
  });
  const summary=page.locator('#mtScoreList details summary');
  await expect(summary.locator('strong')).toHaveText(['19.54','0.00']);
  await expect(summary).toContainText('Lineup unavailable');
  await expect(summary).not.toContainText('Proj');
});

test('automatic refresh picks up stat corrections with a stationary clock',async({page})=>{
  let points=19.54;
  await loadBoard(page,()=>points);
  const matchup=page.locator('#mtScoreList details').first();
  await expect(matchup.locator('summary strong').first()).toHaveText('19.54');
  await matchup.locator('summary').click();
  points=-1.25;
  await page.clock.fastForward(32000);
  await expect(matchup.locator('summary strong').first()).toHaveText('-1.25');
  await expect(matchup.locator('.mt-duel-points strong').first()).toHaveText('-1.25');
  await expect(matchup).toHaveAttribute('open','');
});

test('IDP slot scores by Sleeper ID and league rules without double counting finished players',async({page})=>{
  await loadBoard(page);
  await page.route('https://api.sleeper.com/projections/nfl/**',r=>r.fulfill({json:[
    {player_id:'x',season:'2026',week:15,team:'LV',player:{first_name:'Nakobe',last_name:'Dean',position:'LB'},stats:{idp_tkl_solo:3,idp_tkl_ast:4}},
    {player_id:'y',season:'2026',week:15,team:'SF',player:{first_name:'Fred',last_name:'Warner',position:'LB'},stats:{idp_tkl_solo:7}}
  ]}));
  await page.route('https://api.sleeper.app/v1/league/10001',r=>r.fulfill({json:{scoring_settings:{idp_tkl_solo:2,idp_tkl_ast:.5}}}));
  await page.route('https://api.sleeper.app/v1/league/10001/matchups/15',r=>r.fulfill({json:[
    {roster_id:1,matchup_id:1,points:12.25,starters:['a','x'],players_points:{a:10,x:2.25}},
    {roster_id:2,matchup_id:1,points:9,starters:['c','y'],players_points:{c:0,y:9}}
  ]}));
  await page.evaluate(()=>{
    const lg=structuredClone(window._mtSavedLeagues[0]);
    lg.format.rosterPositions=['QB','IDP_FLEX'];
    lg.teams.slice(0,2).forEach((t,i)=>{
      t.starters[1]=i?'Fred Warner':'Nakobe Dean';
      t.slStarters[1]=i?'y':'x';
    });
    window._liveGameFor=d=>d.t==='SF'?{st:'post',f:1,tag:'Final'}:d.t==='LV'||d.n==='Josh Allen'?{st:'in',f:.5,tag:'HALF'}:{st:'pre'};
    window._mtSavedLeagues=[lg];
    window._mtLiveRefresh();
  });
  const card=page.locator('#mtScoreList details');
  await expect(card.locator('summary strong')).toHaveText(['12.25','9.00']);
  await expect(card.locator('summary')).toContainText('Proj 26.3');
  await expect(card.locator('summary')).toContainText('Proj 29.0');
  await card.locator('summary').click();
  await expect(card.locator('.mt-duel-row').last().locator('strong')).toHaveText(['2.25','9.00']);
  await expect(card.locator('.mt-duel-row').last()).toContainText('6.3');
  await expect(card.locator('.mt-duel-row').last()).not.toContainText('14.0');
});
