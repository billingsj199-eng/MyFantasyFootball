const {test,expect}=require('@playwright/test');

// Only supply an in-memory roster. Exercise the actual team scoring and rendering.
async function sampleLeague(page) {
 await page.route('https://api.sleeper.app/v1/league/12345/matchups/*',r=>r.fulfill({json:[{roster_id:1,matchup_id:1},{roster_id:2,matchup_id:1}]}));
 await page.evaluate(async()=>{
   await window._mtEnsureLoaded?.('test league');
   window._weeklyActiveWeek=15;
   const players=['Josh Allen','Drake Maye','Christian McCaffrey','James Cook','Jahmyr Gibbs','Kenneth Walker III','Jaxon Smith-Njigba',"Ja'Marr Chase",'Amon-Ra St. Brown','Justin Jefferson','Marvin Harrison Jr.','TreVeyon Henderson','Brock Bowers','Trey McBride','Cameron Dicker','Denver Broncos'];
   const lg={leagueId:'12345',name:'Sunday Fantasy Football League',savedAt:Date.now(),
    format:{type:'redraft',rosterPositions:['QB','RB','RB','WR','WR','TE','FLEX','K','DEF','BN','BN','BN','BN','BN','BN','BN'],starters:9,ppr:1},
    teams:[{id:1,owner:'Sunday Morning Crew',isMyTeam:true,players,starters:[players[1],players[2],players[4],players[9],players[10],players[13],'',players[14],players[15]]},
    {id:2,owner:'The Longest Yard Fantasy Football Club',players:['Lamar Jackson','Bijan Robinson','Blake Corum','Puka Nacua','Sam LaPorta','Tony Pollard','A.J. Brown','CeeDee Lamb','Josh Jacobs','Joe Burrow','George Pickens','Garrett Wilson','Breece Hall'],starters:['Lamar Jackson','Bijan Robinson','Blake Corum','Puka Nacua','A.J. Brown','Sam LaPorta','Tony Pollard']},
    {id:3,owner:'Big Blue',players:['Saquon Barkley','George Kittle','Jalen Hurts','DeVonta Smith']}]};
   window._mtSavedLeagues=[lg,{...lg,leagueId:'second',name:'Other league'}];
   window.MffHome.leagues();
 });
 await page.click('#pageHome [data-hub=myteams]');
 await page.waitForSelector('#mtPowerRankings .mt-pr-row');
}

test.beforeEach(async({page})=>{
  // The sample matchups are Week 15. Hold that date and keep the live week and scores out.
  await page.clock.install({time:new Date('2026-12-20T19:20:00Z')});
  await page.route('https://firestore.googleapis.com/**',r=>r.abort());
  await page.route('**/liveNfl',r=>r.abort());
  await page.route('**/nfl/scoreboard*',r=>r.abort());
  await page.addInitScript(()=>localStorage.setItem('mff_seen_intro','1'));
  await page.goto('/');
  await page.waitForFunction(()=>window.MffHome && document.querySelector('#homeRankPreview .preview-name'));
  await sampleLeague(page);
});

const sizes=[1440,1024,768,600,390,320];

test('League and Roster share one navigation row and keep team expansion separate',async({page})=>{
  const tab=k=>page.locator('[data-league-tab='+k+']');
  const own=page.locator('.mt-pr-own');
  await own.press('Enter');
  await expect(own).toHaveAttribute('aria-expanded','true');
  const sort=page.getByLabel('Sort power rankings');
  await sort.selectOption('ppg');
  await expect(own).toHaveAttribute('aria-expanded','true');
  await tab('roster').click();
  await expect(tab('roster')).toHaveAttribute('aria-pressed','true');
  await expect(page.locator('.mt-roster-focus .mt-roster-name').first()).toBeVisible();
  await expect(page.locator('.mt-pr-row')).toHaveCount(0);
  for (const width of [...sizes,801,1041]){
    await page.setViewportSize({width,height:780});
    await fits(page);
    const tops=await page.locator('.mt-nav-item:visible').evaluateAll(bs=>bs.map(b=>b.getBoundingClientRect().top));
    expect(new Set(tops).size).toBe(1);
  }
  await page.locator('.mt-roster-breakdown summary').click();
  await expect(page.locator('.mt-strengths')).toBeVisible();
  await page.locator('.mt-roster-focus [data-mtview=lineup]').click();
  await expect(page.locator('.mt-starters')).toBeVisible();
  await tab('lineup').click();
  await expect(page.locator('.mt-check-overview')).toContainText('Potential gain');
  await expect(page.locator('#mtPowerRankings')).toBeHidden();
  await tab('league').click();
  await expect(own).toHaveAttribute('aria-expanded','true');
  await expect(sort).toHaveValue('ppg');
  await expect(page.locator('#mtLineupCheck')).toBeHidden();
});

test('mobile menu, player lookup and sticky navigation switch between views',async({page})=>{
  await page.setViewportSize({width:390,height:740});
  const more=page.locator('#mtToolMoreWrap>button');
  await more.click();
  await expect(page.locator('#mtToolMore button:has-text("Trades")')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(more).toBeFocused();
  await expect(more).toHaveAttribute('aria-expanded','false');
  await more.click();
  await page.locator('#mtToolMore button:has-text("Activity")').click();
  await expect(page.locator('#mtActivity')).toBeVisible();
  await expect(page.locator('#mtPowerRankings')).toBeHidden();
  await page.locator('#mtOwnerSearch').fill('Lamar');
  await page.locator('#mtOwnerSearchResults').getByText('Lamar Jackson').click();
  await expect(page.locator('#mtActivity')).toBeHidden();
  await expect(page.locator('#mtTeamDetailInline-1')).toBeVisible();
  await page.locator('[data-league-tab=waivers]').click();
  await page.locator('#pageMyTeams').evaluate(el=>el.scrollTop=800);
  await expect(page.locator('#mtToolbar')).toBeInViewport();
  await page.locator('[data-league-tab=league]').click();
  await expect(page.locator('#mtLeagueSwitch')).toBeInViewport();
  await more.click();
  await page.locator('#mtToolMore button:has-text("Add a league")').click();
  await expect(page.locator('#mtQuickInput')).toBeVisible();
});

test('ESPN matchups align starters and empty slots on mobile and desktop, with no bench substitutions',async({page})=>{
  await page.evaluate(async()=>{
    await window._loadWeeklyCore();
    const lg=structuredClone(window._mtSavedLeagues[0]);
    lg.leagueId='espn_123456789';
    lg.schedule=[{week:15,home:3,away:4},{week:15,home:2,away:1}];
    lg.teams.push({id:4,owner:'Other team',players:[]});
    window._mtSavedLeagues=[lg];
    window._mtLoadSavedLeague(0);
  });
  await page.setViewportSize({width:390,height:800});
  await page.click('#mtToolMoreWrap>button');
  await page.click('#mtToolMore button:has-text("Matchups")');
  const games=page.locator('#mtMatchups details');
  const game=games.first();
  const rows=game.locator('.mt-duel-row');
  await expect(games).toHaveCount(2);
  await expect(game.locator('summary')).toContainText('Sunday Morning Crew');
  await expect(rows.first().locator('.mt-duel-id b')).toHaveText(['Drake Maye','Lamar Jackson']);
  await expect(rows.nth(6)).toContainText('Empty slot');
  await expect(game).not.toContainText('Josh Allen');
  await expect(game).not.toContainText('Joe Burrow');
  await expect(game.locator('.mt-duel-slot')).toHaveText(['QB','RB','RB','WR','WR','TE','FLEX','K','D/ST']);
  await expect(game.locator('.mt-duel-odds b')).toHaveCount(2);
  const mine=await game.locator('.mt-duel-total').first().innerText();
  for(const width of sizes){
    await page.setViewportSize({width,height:844});
    await fits(page);
    expect(await rows.evaluateAll(items=>items.every(el=>{
      const [a,slot,b]=Array.from(el.children,x=>x.getBoundingClientRect());
      return a.right<=slot.left+1 && b.left>=slot.right-1 && a.bottom>b.top && b.bottom>a.top;
    }))).toBeTruthy();
  }
  await games.last().locator('summary').click();
  await expect(games.last().locator('p')).toContainText('Sync this league');
  await expect(games.last().locator('.mt-duel-odds')).toHaveCount(0);
  await page.evaluate(()=>window._mtRefreshMatchups());
  await expect(games.locator('summary:visible')).toHaveCount(2);
  await expect(games.last().locator('p')).toBeVisible();
  await rows.first().locator('button').last().click();
  await expect(page.locator('#cardClose')).toBeVisible();
  await page.click('#cardClose');
  await page.click('[data-league-tab=lineup]');
  await expect(page.locator('.mt-starter-total strong')).toHaveText(mine.replace(/\s+/g,' '));
});

test('league switch updates the toolbar from the selected format',async({page})=>{
  await page.evaluate(()=>{
    const other=window._mtSavedLeagues[1];
    other.format={...other.format,type:'dynasty',sf:true,starters:10,
      rosterPositions:['SUPER_FLEX',...other.format.rosterPositions]};
    window._mtLoadSavedLeague(1);
  });
  await expect(page.locator('#mtLeagueInfo')).toContainText('Dynasty');
  await expect(page.locator('#mtFormatDisplay')).toHaveText('10 starters · Dynasty SF rankings');
  await page.evaluate(()=>window._mtLoadSavedLeague(0));
  await expect(page.locator('#mtLeagueInfo')).toContainText('Redraft');
  await expect(page.locator('#mtFormatDisplay')).toHaveText('9 starters · Redraft rankings');
});

async function flush(page,selector) {
  const list=page.locator(selector);
  await expect(list.first()).toBeVisible();
  const gaps=await list.evaluateAll(items=>items.slice(1).map((r,i)=>
    r.getBoundingClientRect().top-items[i].getBoundingClientRect().bottom
  ));
  expect(gaps.length).toBeGreaterThan(0);
  expect(gaps.every(g=>Math.abs(g)<1)).toBeTruthy();
}

async function fits(page) {
  expect(await page.locator('#pageMyTeams').evaluate(pg=>{
    const issues=[];
    if(pg.scrollWidth>pg.clientWidth+1) issues.push('page');
    const cells='.mt-pr-row,.mt-pr-stats,.mt-lineup-row,.mt-roster-name,.mt-ww-row,.mt-ww-name,.mt-check-name,.mt-suggestion-side,.mt-pos-header,.mt-lineup-name button,#mtToolMore,.mt-duel-player,.mt-duel-odds,.mt-duel-total,.mt-duel-points,.mt-duel-sides';
    for(const el of pg.querySelectorAll(cells)){
      const box=el.getBoundingClientRect();
      if(box.height && (box.left< -1 || box.right>innerWidth+1 || el.scrollWidth>el.clientWidth+1)) issues.push(el.className||el.id);
    }
    return issues;
  })).toEqual([]);
}

test('team standings, position groups and optimal lineups fit without blank rows', async({page})=>{
  const detail='#mtTeamDetailInline-0';
  await flush(page,'.mt-pr-row');
  await page.locator('.mt-pr-own').click();
  await expect(page.locator(detail+' .mt-roster-name').first()).toBeVisible();
  for(const width of sizes){
    await page.setViewportSize({width,height:844});
    await fits(page);
    await flush(page,detail+' .mt-pos-section:first-child .mt-roster-row');
    const tops=await page.locator(detail+' .mt-strengths>div').evaluateAll(nodes=>nodes.map(n=>n.offsetTop));
    expect(new Set(tops).size).toBe(1);
  }
  await page.locator(detail+' [data-mtview=lineup]').click();
  await page.locator(detail+' .mt-lineup-basis button').last().click();
  await expect(page.locator(detail+' .mt-week-rank').first()).toBeVisible();
  for (const width of sizes){
    await page.setViewportSize({width,height:844});
    await flush(page,detail+' .mt-starters .mt-lineup-row');
    await flush(page,detail+' .mt-bench .mt-lineup-row');
    await fits(page);
  }
  const one=page.locator(detail+' .mt-bench');
  const two=page.locator('#mtTeamDetailInline-1 .mt-bench');
  await page.locator('.mt-pr-row:has-text("The Longest Yard")').click();
  await page.locator('#mtTeamDetailInline-1 [data-mtview=lineup]').click();
  await two.locator('summary').click();
  await expect(two.locator('.mt-lineup-row').first()).toBeHidden();
  await expect(one.locator('.mt-lineup-row').first()).toBeVisible();
  await one.locator('.mt-lineup-name button').first().click();
  await expect(page.locator('#cardClose')).toBeVisible();
});

test('lineup check and waivers keep names, controls and projections together',async({page})=>{
  await page.setViewportSize({width:320,height:740});
  await page.click('#mtToolMoreWrap>button');
  await expect(page.locator('#mtToolMore')).toBeVisible();
  await fits(page);
  await page.click('#mtToolMoreWrap>button');
  await page.getByRole('button',{name:/^LINEUP/}).first().click();
  await expect(page.locator('#mtLineupCheck')).toContainText(/empty slot/i);
  for(const width of sizes){
    await page.setViewportSize({width,height:844});
    await flush(page,'.mt-check-lists>div:first-child .mt-check-row');
    await flush(page,'.mt-check-lists>div:last-child .mt-check-row');
    await fits(page);
  }
  await page.locator('#mtToolbar>button:has-text("Waivers")').click();
  for(const width of sizes){
    await page.setViewportSize({width,height:844});
    await flush(page,'.mt-ww-row');
    await fits(page);
  }
  await page.locator('#mtWaiverWire .mt-ww-pos:has-text("WR")').click();
  await expect(page.locator('.mt-ww-row').first()).toContainText('WR');
});
