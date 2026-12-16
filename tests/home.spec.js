const { test, expect } = require('@playwright/test');

async function home(page, width=375) {
  await page.setViewportSize({width,height:812});
  await page.addInitScript(()=>localStorage.setItem('mff_seen_intro','1'));
  await page.goto('/');
  await expect(page.locator('#pageHome')).toBeVisible();
  await expect(page.locator('#tbody tr[data-idx]').first()).toBeAttached();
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

test('roster filter, opponent, ownership and lineup link use the active league', async ({page})=>{
  // Use the full Redraft roster. The in-season Weekly default can exclude QBs.
  await page.addInitScript(()=>localStorage.setItem('mff_board_mode','redraft'));
  await home(page,320);
  await expect(page.locator('#homeRankPreview .preview-player')).toHaveCount(5);
  await expect(page.locator('#homeTeamPreview')).toContainText('Connect a league');
  await savedLeagues(page);
  await expect(page.locator('#homeSelect')).toHaveValue('0');
  await expect(page.locator('#homeTeamPreview .preview-name')).toHaveText(['J. Allen','Empty slot','J. Chase','B. Bowers']);
  await expect(page.locator('#whSummary')).toContainText('1 empty starting spot');
  await expect(page.locator('#whSummary')).toContainText('vs Road team');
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
  await expect(page.locator('#whSummary')).toContainText('No current starting lineup');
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
