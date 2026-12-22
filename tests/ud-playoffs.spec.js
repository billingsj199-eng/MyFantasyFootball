const {test,expect}=require('@playwright/test');

// Tuesday after Week 15: Round 2 is over, Round 3 (Week 16) has not kicked off.
test.beforeEach(async({page})=>{
  await page.clock.install({time:new Date('2026-12-22T15:00:00Z')});
  await page.route('https://firestore.googleapis.com/**',r=>r.abort());
  await page.route('**/liveNfl',r=>r.abort());
  await page.route('**/nfl/scoreboard*',r=>r.abort());
  await page.addInitScript(()=>localStorage.setItem('mff_seen_intro','1'));
  await page.goto('/');
  await page.waitForFunction(()=>window.MffHome && document.querySelector('#homeRankPreview .preview-name'));
  await page.evaluate(async()=>{
    await window._mtEnsureLoaded?.('test');
    await window._loadWeeklyCore();
    // One scorer per roster decides every pool: 30, 20, 10 or 5 points a week.
    const set=(n,v)=>{WEEKLY_STATS[n]={seasons:{2026:Array.from({length:15},(_,i)=>({wk:i+1,fpts:v}))}};};
    set('Josh Allen',30);set('Lamar Jackson',20);set('Drake Maye',10);set('Joe Burrow',5);
    // Ten quiet backs make each roster its own fingerprint.
    const backs=D.filter(d=>d.s==='RB'&&!d._retired).slice(0,40).map(d=>d.n);
    backs.forEach(n=>set(n,0));
    const roster=(qb,k)=>[qb,...backs.slice(k,k+10)];
    window.T={roster,
      draft:(id,tournament,k,qb='Lamar Jackson',foes=['Drake Maye','Drake Maye','Drake Maye'])=>{
        const picks=roster(qb,k).map((name,i)=>({name,pos:i?'RB':'QB',pick:i+1}));
        const allTeams={me:{entryId:'me',isMine:true,picks}};
        foes.concat(Array(8).fill('Joe Burrow')).forEach((q,i)=>{allTeams['o'+i]={entryId:'o'+i,picks:[{name:q,pos:'QB',pick:1}]};});
        return {id,tournament,teamName:'Team '+id,entry_fee:25,phase:'nfl',picks,allTeams,myEntryId:'round1-'+id};
      },
      file:(round,pods,count)=>{
        const apps=[],ix=n=>{let i=apps.findIndex(a=>a[0]===n);if(i<0)i=apps.push([n,/Allen|Jackson|Maye|Burrow/.test(n)?'QB':'RB',null])-1;return i;};
        const by={};
        const groups=pods.map(([id,tournament,k,foe])=>{
          by[tournament]=(by[tournament]||0)+1;
          return {tournament,round:{id:tournament+round,number:round,title:'QF'},draftId:id,myEntryId:'new-'+id,
            entries:[['new-'+id,roster('Lamar Jackson',k).map(ix),'me'],['foe-'+id,[ix(foe)],'foe']]};});
        return {kind:'mff_ud_groups',v:1,apps,groups,failed:0,structure:{rounds:Object.keys(by).map(t=>({id:t+round,user_tournament_entry_count:count||by[t]}))}};
      }};
  });
});

const open=async(page,drafts)=>{
  await page.evaluate(fn=>window._mffSetPortfolio({drafts:eval(fn)}),drafts);
  await page.evaluate(()=>switchPage('myteams'));
  await page.click('#mtSrcUnderdog');
  await page.click('[data-udtab=playoffs]');
};
const load=(page,file)=>page.setInputFiles('#udPoFile',{name:'mff_ud_groups_test.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(file))});
// Signed in as a premium user, with Firestore kept in window.cloudDocs.
const signIn=async page=>{
  await page.evaluate(()=>{
    const store=window.cloudDocs=window.cloudDocs||{};window.cloudWrites=[];
    const ref=path=>({path,collection:c=>({doc:d=>ref(path+'/'+c+'/'+d)}),
      get:async()=>({exists:path in store,data:()=>store[path],get:k=>(store[path]||{})[k]}),
      set:async(v,o)=>{window.cloudWrites.push(path);store[path]=o&&o.merge?{...(store[path]||{}),...JSON.parse(JSON.stringify(v))}:JSON.parse(JSON.stringify(v));},
      delete:async()=>{delete store[path];}});
    const db={collection:c=>({doc:d=>ref(c+'/'+d)})},auth={currentUser:{uid:'u1'},onAuthStateChanged(){}};
    window.firebase={firestore:()=>db,auth:()=>auth,apps:[1]};
    window.hasPremium=()=>true;window.isAdmin=()=>false;
    window._udExtensionAwaitingCloudSave=false;
  });
};
const states=page=>page.evaluate(()=>Object.fromEntries(Object.values(window._udPortfolio.drafts).map(d=>{const s=window._udPlayoffState(d);return [d.id,s&&s.st+(s.st==='out'?s.H.elim:'')];})));

test('pods decide who is left: won, lost, missing, and a re-run saved under its sibling name',async({page})=>{
  await open(page,`[T.draft('won','Best Ball Mania Vii',0),T.draft('lost','Best Ball Mania Vii',1),T.draft('r1out','Best Ball Mania Vii',2,'Joe Burrow'),
    T.draft('sibling','The Little Dalmatian 2',3),T.draft('third','The Little Dalmatian 2',4,'Lamar Jackson',['Josh Allen','Josh Allen','Drake Maye'])]`);
  const tab=page.locator('#udTab_playoffs');
  await expect(tab).toContainText('No pods loaded yet');
  expect(await states(page)).toEqual({won:'wait',lost:'wait',r1out:null,sibling:'wait',third:'wait'});

  await load(page,await page.evaluate(()=>T.file(2,[['g1','Best Ball Mania VII',0,'Drake Maye'],['g2','Best Ball Mania VII',1,'Josh Allen'],
    ['g3','The Little Dalmatian 4',3,'Drake Maye'],['g4','The Little Dalmatian 2',4,'Josh Allen']])));
  await expect(tab).toContainText('Loaded 4 pods.');
  expect(await states(page)).toEqual({won:'alive',lost:'out2',r1out:null,sibling:'alive',third:'out2'});
  await expect(tab).toContainText('of 4 that made the playoffs');
  await expect(tab.locator('[data-udpo=won]')).toContainText('Won the Week 15 pod with 20.0 (by 10.0) · next: Week 16, 12-team pod');
  await expect(tab.locator('[data-udpo=lost]')).toBeHidden();
  await tab.locator('summary').click();
  await expect(tab.locator('[data-udpo=lost]')).toContainText('missed by 10.0');
  await tab.locator('[data-udpo=won]').click();
  await expect(tab.locator('#udPo_0')).toContainText('YOUR TEAM');
  await expect(tab.locator('#udPo_0')).toContainText('Lamar Jackson');
});

test('a later Underdog pod overrules our math, and a full round knocks out teams without one',async({page})=>{
  // By our totals "kept" lost its Week 15 pod and "cut" won it; Underdog's Round 3 says otherwise.
  await open(page,`[T.draft('kept','Best Ball Mania Vii',0),T.draft('cut','Best Ball Mania Vii',1)]`);
  const r2=()=>T.file(2,[['g1','Best Ball Mania VII',0,'Josh Allen'],['g2','Best Ball Mania VII',1,'Drake Maye']]);
  await load(page,await page.evaluate(r2));
  await expect.poll(()=>states(page)).toEqual({kept:'out2',cut:'alive'});
  // Underdog lists two Round 3 entries but the file holds one: not enough to rule anyone out.
  await load(page,await page.evaluate(()=>T.file(3,[['h1','Best Ball Mania VII',0,'Drake Maye']],2)));
  await expect.poll(()=>states(page)).toEqual({kept:'alive',cut:'alive'});
  await load(page,await page.evaluate(()=>T.file(3,[['h1','Best Ball Mania VII',0,'Drake Maye']])));
  await expect.poll(()=>states(page)).toEqual({kept:'alive',cut:'out2'});
  await expect(page.locator('[data-udpo=kept]')).toContainText('Playing Round 3 in Week 16');
});

test('a wrong file is refused and changes nothing',async({page})=>{
  await open(page,`[T.draft('a','Best Ball Mania Vii',0)]`);
  await load(page,{hello:1});
  await expect(page.locator('#udTab_playoffs')).toContainText('that is not a playoff groups file');
  expect(await page.evaluate(()=>Object.keys(window._udRoundGroups||{}).length)).toBe(0);
});

test('pod rosters are saved in the field chunks, not the portfolio doc, and come back on load',async({page})=>{
  await open(page,`[T.draft('won','Best Ball Mania Vii',0),T.draft('lost','Best Ball Mania Vii',1)]`);
  await signIn(page);
  await load(page,await page.evaluate(()=>T.file(2,[['g1','Best Ball Mania VII',0,'Drake Maye'],['g2','Best Ball Mania VII',1,'Josh Allen']])));
  await expect.poll(()=>page.evaluate(()=>Object.keys(window.cloudDocs).filter(k=>k.includes('ud_field')).length)).toBeGreaterThan(0);
  const doc=await page.evaluate(()=>window.cloudDocs['user_game_data/u1'].underdogPortfolio.roundGroups);
  expect(doc.map(g=>[g.id,g.teams.length,g.full])).toEqual([['g1',0,true],['g2',0,true]]);
  await page.evaluate(()=>{window._udPortfolio=null;window._udData=null;window._udRoundGroups={};window._udExtensionAppliedAt=0;window._udEnsurePortfolio();});
  await expect.poll(()=>page.evaluate(()=>window._udPortfolio?.numDrafts)).toBe(2);
  expect(await states(page)).toEqual({won:'alive',lost:'out2'});
});

test('pods pushed by the Draft Helper wait for the portfolio, load with no file, and save once per pull',async({page})=>{
  const push=f=>page.evaluate(f=>window._mffSetPlayoffPods(f),f);
  const portfolioSaves=()=>page.evaluate(()=>window.cloudWrites.filter(p=>p==='user_game_data/u1').length);
  const pull=async(at,foe)=>({...await page.evaluate(foe=>T.file(2,[['g1','Best Ball Mania VII',0,foe],['g2','Best Ball Mania VII',1,'Josh Allen']]),foe),pulledAt:at});
  await signIn(page);
  const first=await pull('2026-12-22T14:00:00.000Z','Drake Maye');

  // The bridge sends on page load: nothing is loaded yet, then only the drafts of a fresh sync are.
  await push(first);
  expect(await page.evaluate(()=>Object.keys(window._udRoundGroups||{}).length)).toBe(0);
  await page.evaluate(()=>{
    const slim=d=>({...d,fee:25,size:12,allTeams:undefined});
    window.cloudDocs['user_game_data/u1']={underdogPortfolio:{drafts:[slim(T.draft('won','Best Ball Mania Vii',0)),slim(T.draft('lost','Best Ball Mania Vii',1))],numDrafts:2}};
    window._mffSetPortfolio({drafts:[T.draft('new','Best Ball Mania Vii',5)]});
  });
  await expect.poll(()=>page.evaluate(()=>window._udPortfolio?.numDrafts)).toBe(3);
  await expect.poll(()=>states(page)).toMatchObject({won:'alive',lost:'out2'});
  await page.evaluate(()=>switchPage('myteams'));
  await page.click('#mtSrcUnderdog');
  await page.click('[data-udtab=playoffs]');
  const tab=page.locator('#udTab_playoffs');
  await expect(tab).toContainText('Loaded 2 pods from the Draft Helper.');
  await expect(tab.locator('[data-udpo=won]')).toBeVisible();
  expect(await page.evaluate(()=>window.cloudDocs['user_game_data/u1'].underdogPortfolio.podsPull)).toEqual({at:first.pulledAt,unmatched:0});
  expect(await page.evaluate(()=>window.cloudDocs['user_game_data/u1'].underdogPortfolio.roundGroups.map(g=>g.teams.length))).toEqual([0,0]);

  // The same pull again changes nothing, in this visit and after a reload of the cloud copy; an older one neither.
  let n=await portfolioSaves();
  await push(first);
  await page.evaluate(()=>{window._udPortfolio=null;window._udRoundGroups={};window._udPodsPull=null;window._udExtensionAppliedAt=0;window._udEnsurePortfolio();});
  await expect.poll(()=>page.evaluate(()=>window._udPortfolio?.numDrafts)).toBe(3);
  await push(first);
  await push(await pull('2026-12-15T14:00:00.000Z','Josh Allen'));
  expect(await states(page)).toMatchObject({won:'alive',lost:'out2'});
  expect(await portfolioSaves()).toBe(n);

  // Viewing Jack's read-only portfolio: ignored. Back on their own: a newer pull goes in.
  const newer=await pull('2026-12-22T15:00:00.000Z','Josh Allen');
  await page.evaluate(()=>{window._udReadOnly=true;});
  await push(newer);
  expect(await states(page)).toMatchObject({won:'alive'});
  expect(await portfolioSaves()).toBe(n);
  await page.evaluate(()=>{window._udReadOnly=false;});
  await push(newer);
  expect(await states(page)).toMatchObject({won:'out2',lost:'out2'});
  expect(await portfolioSaves()).toBe(n+1);

  // Somebody else's pods (no draft matches) are left out.
  await push({...await page.evaluate(()=>T.file(3,[['x1','Best Ball Mania VII',20,'Drake Maye']])),pulledAt:'2026-12-22T16:00:00.000Z'});
  expect(await page.evaluate(()=>Object.keys(window._udRoundGroups).sort())).toEqual(['g1','g2']);
  expect(await portfolioSaves()).toBe(n+1);
});

test('an opened team shows the same roster table as the TEAMS tab, and pod rows open theirs',async({page})=>{
  await open(page,`[T.draft('won','Best Ball Mania Vii',0)]`);
  await load(page,await page.evaluate(()=>{
    const f=T.file(2,[['g1','Best Ball Mania VII',0,'Drake Maye']]);
    f.groups[0].entries.push(['foe2-g1',f.groups[0].entries[1][1],'foe2']);   // 3 teams, so the pod gets a standings list
    return f;}));
  const tab=page.locator('#udTab_playoffs');
  await tab.locator('[data-udpo=won]').click();
  const heads=t=>t.locator('thead th').allTextContents().then(a=>a.map(x=>x.trim()));
  const mine=tab.locator('table').first();
  await expect(mine.locator('tbody')).toContainText('Lamar Jackson');
  expect(await heads(mine)).toEqual(['RD','PICK','PLAYER','POS','TEAM','SZN PTS','W15','PROJ PPG','PROJ SZN','VOR','vs ADP']);
  const row=mine.locator('tbody tr',{hasText:'Lamar Jackson'});
  await expect(row.locator('td').nth(5)).toHaveText('300.0');
  await expect(row.locator('td').nth(6)).toHaveText('20.0');

  const foe=tab.locator('[data-entry=foe-g1]'),foeBox=tab.locator('[data-entry=foe-g1] + div');
  await foe.click();
  await expect(foeBox).toContainText('Drake Maye');
  // Pods carry no pick numbers: dashes, never pick 0 or a made-up vs ADP.
  const foeRow=foeBox.locator('tbody tr',{hasText:'Drake Maye'}).locator('td');
  for(const i of [0,1,10]) await expect(foeRow.nth(i)).toHaveText('—');
  await page.evaluate(()=>window._udSwitchTab('playoffs'));   // live refresh rebuilds the tab
  await expect(foeBox).toContainText('Drake Maye');
  await foe.click();
  await expect(foeBox).toBeHidden();

  await tab.locator('[data-entry=new-g1]').click();
  await expect(tab.locator('[data-entry=new-g1] + div')).toContainText('Lamar Jackson');
  await page.click('[data-udtab=teams]');
  await page.locator('[data-udteamsdraft=won]').click();
  await page.locator('[id^=udTeamsDraft_] [onclick*=_udToggleTeamsRoster]').first().click();
  const teams=page.locator('[id^=udTeamsRoster_] table').first();
  await expect(teams).toContainText('Lamar Jackson');
  expect((await heads(teams)).filter(h=>!/^W/.test(h))).toEqual(['RD','PICK','PLAYER','POS','TEAM','SZN PTS','PROJ PPG','PROJ SZN','VOR','vs ADP']);
});

test('rosters and exposure show the team a player is on now, not the draft-day team',async({page})=>{
  await open(page,`(()=>{const d=T.draft('won','Best Ball Mania Vii',0);
    // Drafted on another team; an unknown player keeps what the draft said.
    const old=[{name:'Lamar Jackson',pos:'QB',team:'WAS',pick:1},{name:'Nobody Atall',pos:'WR',team:'NYJ',pick:24},{name:'Hollywood Brown',pos:'',team:'XYZ',pick:48}];
    d.picks=old.concat(d.picks.slice(1));d.allTeams.me.picks=d.picks;return [d];})()`);
  const now=await page.evaluate(()=>TEAM_ABBR_MAP[D.find(d=>d.n==='Lamar Jackson').t]);
  expect(now).not.toBe('WAS');
  await load(page,await page.evaluate(()=>T.file(2,[['g1','Best Ball Mania VII',0,'Drake Maye']])));
  await page.evaluate(()=>window._udSwitchTab('teams'));
  await page.locator('[data-udteamsdraft=won]').click();
  await page.locator('[id^=udTeamsDraft_] [onclick*=_udToggleTeamsRoster]').first().click();
  const team=(root,name)=>root.locator('tbody tr',{hasText:name}).locator('td').nth(4);
  const teams=page.locator('[id^=udTeamsRoster_] table').first();
  await expect(team(teams,'Lamar Jackson')).toHaveText(now);
  await expect(team(teams,'Nobody Atall')).toHaveText('NYJ');
  await expect(team(teams,'Hollywood Brown')).toHaveText(await page.evaluate(()=>teamAbbr(D.find(d=>d.n==='Marquise Brown').t)));
  await page.evaluate(()=>window._udSwitchTab('exposure'));
  await expect(page.locator('[data-udexp-row="Lamar Jackson"]')).toContainText(now);
  await expect(page.locator('[data-udexp-row="Lamar Jackson"]')).not.toContainText('WAS');
});
