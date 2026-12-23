const {test, expect} = require('@playwright/test');

// Run entirely against a disposable in-memory account. Capture transactions
// at the Firebase boundary so these tests exercise the real board edit paths.
async function setupBoard(page) {
  await page.route('https://**/*', route => route.request().url().includes('/firebasejs/')
    ? route.fulfill({contentType:'application/javascript',body:''}) : route.abort());
  await page.addInitScript(() => {
    localStorage.setItem('mff_seen_intro','1');
    localStorage.setItem('mff_board_mode','redraft');
    const user = {uid:'board-test',email:'test@example.invalid'};
    const auth = {currentUser:user,onAuthStateChanged(cb){queueMicrotask(()=>cb(user));return ()=>{};}};
    const writes = window.boardWrites = [];
    const ref = path => ({
      path, doc:id=>ref(path+'/'+id), collection:id=>ref(path+'/'+id),
      get:async()=>({exists:false,data:()=>undefined}),
      onSnapshot(options, callback) {
        if (path === '/rankings/board-test') window.receiveRankings = callback;
        if (path === '/settings/active_week') window.receiveWeek = callback;
        return ()=>{};
      },
      set:async()=>{}, settings:()=>{}, enablePersistence:async()=>{}
    });
    const db = ref('');
    db.runTransaction = async fn => {
      const tx = {
        get:async()=>({data:()=>window.savedBoard}),
        set:(target,doc)=>{writes.push(target.path);window.savedBoard=doc;}
      };
      await fn(tx);
      if (window.holdWrite) await new Promise(resolve=>window.releaseWrite=resolve);
    };
    window.firebase = {apps:[{}],app:()=>({}),auth:()=>auth,firestore:()=>db};
  });
  await page.goto('/#rankings');
  await page.waitForFunction(()=>window._mineMetaState==='ready' && !window._personalBoardLoading);
  // These edits are to this season's Redraft, which shows where 2027 Redraft can't be read. This database
  // never answers, so say so now instead of letting the page find out after 3 seconds.
  await page.evaluate(()=>{_s27.down=true;window._weeklyAdminCheck();});
  await page.click('#whMine');
  await expect(page.locator('#btnSave')).toHaveText(/Autosave/);
}

test.beforeEach(async ({page}) => setupBoard(page));

// Publish Week 15 as the settings listener does. From that week on the site hides
// Redraft and moves this Redraft visitor to Weekly without a click.
async function openWeekly(page) {
  await page.evaluate(()=>{
    window._weeklyScheduleWeek = ()=>15;
    window.receiveWeek({exists:true,metadata:{fromCache:false},data:()=>({week:15,publishedWeek:15})});
  });
  await expect(page.locator('#weeklyModeTab')).toHaveClass(/active/);
  // The Format panel starts folded, so check the tab's own style.
  await expect(page.locator('.mode-tab[data-mode=redraft]')).toHaveCSS('display','none');
}

const rows = page => page.locator('#tbody tr[data-idx]');
const move = page => page.evaluate(()=>movePlayer(board[0],2));
const writes = page => page.evaluate(()=>window.boardWrites);
const saved = page => expect(page.locator('#btnSave')).toHaveText(/Saved/);

test('weekly K and D/ST round projections, keep the K1s, and omit xFP', async ({page})=>{
  const click = sel => page.locator(sel).first().evaluate(el=>el.click());
  const position = pos => click('.pos-btn[data-pos="'+pos+'"]');
  await page.waitForFunction(()=>window.SIM_PROJ_2026 && window.receiveWeek);
  await page.evaluate(()=>{
    window._weeklyScheduleWeek = ()=>16;
    window.receiveWeek({exists:true,metadata:{fromCache:false},data:()=>({week:16,publishedWeek:16,assumeOutFrozenWeek:16})});
    window.isAdmin = ()=>true;
  });
  await expect(page.locator('#weeklyModeTab')).toHaveClass(/active/);
  await click('.version-tab[data-version="jacks"]');
  await click('.rnk-statmode-btn[data-rnkstatmode="fantasy"]');
  await position('QB');
  await expect(page.locator('#xfpGHeader')).toBeVisible();
  await click('#xfpGHeader');
  const chart = require('../data/depth_charts_2026.json').teams;
  const expectedK = Object.fromEntries(Object.entries(chart).map(([team,depth])=>[team,depth.K[0]]));
  const changes = await page.evaluate(()=>window.SIM_PROJ_2026.weeklyKickers);
  if (changes?.week===16) for (const [team,change] of Object.entries(changes.teams)) {
    if (change.out!==expectedK[team]) continue;
    if (change.name) expectedK[team]=change.name;
    else delete expectedK[team];
  }
  for (const pos of ['K','DST']) {
    await position(pos);
    await expect(rows(page)).toHaveCount(pos==='K'?Object.keys(expectedK).length:32);
    await expect(page.locator('#xfpGHeader')).toBeHidden();
    await expect(page.locator('#tbody .xfpg-cell:visible')).toHaveCount(0);
    const result = await rows(page).evaluateAll(list=>({
      version:currentVersion, week:window._weeklyActiveWeek, sort:sortKey,
      teams:Object.fromEntries(list.map(r=>{const d=D[+r.dataset.idx];return [teamAbbr(d.t),d.n];})),
      invalid:list.filter(r=>{
        const d=D[+r.dataset.idx], v=_displayProjPpg(d);
        const text=r.querySelector('.ppg-proj-cell').innerText;
        const rounded=(Math.round(v*10)/10).toFixed(1);
        return v!=null && (text!==rounded || _tcvCardStats(d).slots[0].v!==rounded);
      }).map(r=>D[+r.dataset.idx].n)
    }));
    expect(result.version).toBe('jacks');
    expect(result.week).toBe(16);
    expect(result.sort).toBe('myrank');
    expect(result.invalid).toEqual([]);
    const card = await rows(page).first().evaluate(r=>buildWeeklyCardView(D[+r.dataset.idx]));
    expect(card).toContain('Weekly Projection');
    expect(card).not.toContain('xFP /GM');
    if (pos==='K') expect(result.teams).toEqual(expectedK);
    await page.setViewportSize({width:390,height:844});
    await expect(page.locator('#tbody .xfpg-cell:visible')).toHaveCount(0);
    await page.setViewportSize({width:1440,height:900});
  }
  await position('QB');
  await expect(page.locator('#xfpGHeader')).toBeVisible();
  await expect(rows(page).first().locator('.xfpg-cell')).toBeVisible();
});

test('a one-week kicker elevation updates saved rankings and leaves the season board intact', async ({page})=>{
  const chart=require('../data/depth_charts_2026.json').teams;
  const out=chart.PIT.K[0], name='Test Replacement';
  await page.route('**/data/sim_proj_2026.js*',async route=>{
    const res=await route.fetch();
    const body=(await res.text())+'\n'+
      '(()=>{const s=window.SIM_PROJ_2026; s.currentWeek=16; s.weeklyKickers={week:16,teams:{PIT:'+JSON.stringify({name,out})+'}};'+
      's.teamOf["Test Replacement"]="PIT"; s.weeks[16]["Test Replacement"]=[8.513,8.513,8.513,20,20];'+
      's.weeks[16]['+JSON.stringify(out)+']=[0,0,0,null,null];})();';
    await route.fulfill({response:res,body});
  });
  await page.reload();
  await page.waitForFunction(()=>window.receiveWeek && window.SIM_PROJ_2026?.weeklyKickers?.teams?.PIT);
  await page.evaluate(()=>{
    window.isAdmin=()=>true;
    window._weeklyScheduleWeek=()=>16;
    window.receiveWeek({exists:true,metadata:{fromCache:false},data:()=>({week:16,publishedWeek:16,assumeOutFrozenWeek:16})});
    window._weeklySaved.jacks={_week:16,_ownedPos:['K'],_order:versionBoards.jacks.redraft.map(i=>D[i].n).filter(n=>n!=='Test Replacement')};
    window._weeklyOwnedPos.jacks={16:{K:true}};
    window._weeklyReconcileBoard('jacks');
  });
  const click = sel=>page.locator(sel).first().evaluate(el=>el.click());
  for (const ver of ['jacks','sims','consensus']) {
    await click('.version-tab[data-version="'+ver+'"]');
    await click('.pos-btn[data-pos="K"]');
    await click('.rnk-statmode-btn[data-rnkstatmode="fantasy"]');
    const results=await rows(page).evaluateAll(list=>({version:currentVersion,rows:list.map(r=>{
      const d=D[+r.dataset.idx];return {name:d.n,team:teamAbbr(d.t),pts:r.querySelector('.ppg-proj-cell')?.innerText};
    })}));
    expect(results.version).toBe(ver);
    expect(results.rows).toHaveLength(32);
    expect(results.rows.filter(r=>r.team==='PIT')).toEqual([{name,team:'PIT',pts:'8.5'}]);
    const replacementIndex=results.rows.findIndex(r=>r.name===name);
    expect(replacementIndex).toBeGreaterThan(0);
    expect(replacementIndex).toBeLessThan(31);
    if (ver==='consensus') {
      const rank = await page.evaluate(name=>window._consensusWeeklyProj[name].posRank,name);
      expect(rank).toBeGreaterThan(1);
    }
  }
  await page.evaluate(()=>{
    window._weeklyScheduleWeek=()=>17;
    window.receiveWeek({exists:true,metadata:{fromCache:false},data:()=>({week:17,publishedWeek:17,assumeOutFrozenWeek:17})});
  });
  await click('.version-tab[data-version="jacks"]');
  await click('.pos-btn[data-pos="K"]');
  await expect(rows(page).filter({hasText:name})).toHaveCount(0);
  await expect(rows(page).filter({hasText:out})).toHaveCount(1);
});

test('weekly QB change updates a saved frozen board for one game and preserves subsequent edits', async ({page})=>{
  const out='Josh Allen', name='Test Quarterback';
  await page.route('**/data/sim_proj_2026.js*',async route=>{
    const res=await route.fetch();
    const body=(await res.text())+'\n'+
      '(()=>{const s=window.SIM_PROJ_2026;s.currentWeek=16;s.weeklyQBs={week:16,teams:{BUF:'+JSON.stringify({name,out:out+' III'})+'}};'+
      's.teamOf["Test Quarterback"]="BUF";s.weeks[16]["Test Quarterback"]=[18.3,18.3,18.3,15,18];'+
      's.teamOf["Josh Allen III"]="BUF";s.weeks[16]["Josh Allen III"]=[0,0,0,null,null];})();';
    await route.fulfill({response:res,body});
  });
  await page.reload();
  await page.waitForFunction(()=>window.receiveWeek && window.SIM_PROJ_2026?.weeklyQBs?.teams?.BUF);
  await page.evaluate(()=>{
    window.isAdmin=()=>true;
    window._weeklyScheduleWeek=()=>16;
    window.receiveWeek({exists:true,metadata:{fromCache:false},data:()=>({week:16,publishedWeek:16,assumeOutFrozenWeek:16})});
    const order=versionBoards.jacks.redraft.map(i=>D[i].n).filter(n=>n!=='Test Quarterback');
    window._weeklySaved.jacks={_week:16,_ownedPos:['QB'],_order:[...order,'Test Quarterback']};
    window._weeklyOwnedPos.jacks={16:{QB:true}};
    window._weeklyReconcileBoard('jacks');
  });
  const click = sel=>page.locator(sel).first().evaluate(el=>el.click());
  for(const ver of ['jacks','sims','consensus']){
    await click('.version-tab[data-version="'+ver+'"]');
    await click('.pos-btn[data-pos="QB"]');
    await click('.rnk-statmode-btn[data-rnkstatmode="fantasy"]');
    const board=await rows(page).evaluateAll(list=>list.map(tr=>({
      n:D[+tr.dataset.idx].n,v:parseFloat(tr.querySelector('.ppg-proj-cell')?.innerText)
    })));
    expect(board.filter(r=>r.n===out),ver).toHaveLength(0);
    expect(board.filter(r=>r.n===name),ver).toEqual([{n:name,v:18.3}]);
    expect(board.findIndex(r=>r.n===name),ver).toBeLessThan(32);
  }
  const saved=await page.evaluate(()=>{
    window._weeklySaved.jacks._qbStarts=['Test Quarterback'];
    window._weeklyReconcileBoard('jacks');
    return versionBoards.jacks.weekly.map(i=>D[i]).filter(d=>d.s==='QB').at(-1).n;
  });
  expect(saved).toBe(name);
  await page.evaluate(()=>{
    window._weeklyScheduleWeek=()=>17;
    window.receiveWeek({exists:true,metadata:{fromCache:false},data:()=>({week:17,publishedWeek:17,assumeOutFrozenWeek:17})});
  });
  await click('.version-tab[data-version="jacks"]');
  await click('.pos-btn[data-pos="QB"]');
  await expect(rows(page).filter({hasText:name})).toHaveCount(0);
  await expect(rows(page).filter({hasText:out})).toHaveCount(1);
});

test('weekly workload changes remove ruled-out RBs, WRs and TEs even when frozen and honor later edits', async ({page})=>{
  const pairs=[['RB','James Cook','Ty Johnson'],['WR','Khalil Shakir','Keon Coleman'],['TE','Dalton Kincaid','Dawson Knox']];
  await page.route('**/data/sim_proj_2026.js*',async route=>{
    const res=await route.fetch();
    const body=(await res.text())+'\n'+
      '(()=>{const s=window.SIM_PROJ_2026;s.currentWeek=16;const team={out:[],moves:{}};'+
      's.weeklySkills={week:16,teams:{BUF:team}};'+
      'for(const [pos,out,name] of '+JSON.stringify(pairs)+'){team.out.push(out);team.moves[out]=[name];'+
      's.teamOf[name]=s.teamOf[out]="BUF";s.weeks[16][out]=[0,0,0,null,null];'+
      's.weeks[16][name]=[24,25,23,20,20];}delete s.qs.teams.BUF;})();';
    await route.fulfill({response:res,body});
  });
  await page.reload();
  await page.waitForFunction(()=>window.receiveWeek && window.SIM_PROJ_2026?.weeklySkills?.teams?.BUF);
  await page.evaluate(pairs=>{
    window.isAdmin=()=>true;
    window._weeklyScheduleWeek=()=>16;
    window.receiveWeek({exists:true,metadata:{fromCache:false},data:()=>({week:16,publishedWeek:16,assumeOutFrozenWeek:16})});
    const subs=pairs.map(p=>p[2]);
    const names=versionBoards.jacks.redraft.map(i=>D[i].n).filter(n=>!subs.includes(n));
    window._weeklySaved.jacks={_week:16,_ownedPos:['RB','WR','TE'],_order:[...names,...subs]};
    window._weeklyOwnedPos.jacks={16:{RB:true,WR:true,TE:true}};
    window._weeklyReconcileBoard('jacks');
  },pairs);
  const click=sel=>page.locator(sel).first().evaluate(el=>el.click());
  for(const ver of ['jacks','sims','consensus']){
    await click('.version-tab[data-version="'+ver+'"]');
    for (const [pos,out,name] of pairs){
      await click('.pos-btn[data-pos="'+pos+'"]');
      await page.evaluate(()=>revealRankings()); // include backups below the initial 48 rows
      const board=await rows(page).evaluateAll(r=>r.map(el=>D[+el.dataset.idx].n));
      expect(board,ver+' '+pos).not.toContain(out);
      expect(board.filter(n=>n===name),ver+' '+pos).toHaveLength(1);
      if(ver!=='consensus')expect(board.indexOf(name),ver+' '+pos).toBeLessThan(8);
    }
  }
  const edited=await page.evaluate(()=>{
    window._weeklySaved.jacks._roleMoves=_weeklyRoleIds(16);
    window._weeklyReconcileBoard('jacks');
    return ['RB','WR','TE'].map(pos=>versionBoards.jacks.weekly.map(i=>D[i]).filter(d=>d.s===pos).at(-1).n);
  });
  expect(edited).toEqual(pairs.map(p=>p[2]));
  await page.evaluate(()=>{
    window._weeklyScheduleWeek=()=>17;
    window.receiveWeek({exists:true,metadata:{fromCache:false},data:()=>({week:17,publishedWeek:17,assumeOutFrozenWeek:17})});
  });
  await click('.version-tab[data-version="jacks"]');
  for(const [pos,out] of pairs){
    await click('.pos-btn[data-pos="'+pos+'"]');
    await expect(rows(page).filter({hasText:out})).toHaveCount(1);
  }
});

test('weekly automatic injury list requires current confirmation for a stale K1 Out tag', async ({page})=>{
  await openWeekly(page);
  const result=await page.evaluate(()=>{
    const k=D[versionBoards.jacks.redraft.find(i=>D[i]?.s==='K')];
    k.inj='Back, Out';
    k.out=2028;
    window._weeklyOutConfirmed=()=>false;
    const auto=()=>window._weeklyAssumeOutSeed(15,{automatic:true}).includes(k.n);
    const pending=auto(), manual=window._weeklyAssumeOutSeed(15).includes(k.n);
    const label=_injPill(k), starter=_kStarterBadge(k);
    window._weeklyOutConfirmed=()=>true;
    const confirmed=auto();
    k.inj='';
    return {pending,manual,confirmed,label,starter,contractOut:_kRuledOut(k)};
  });
  expect(result).toMatchObject({pending:false,manual:true,confirmed:true,starter:'',contractOut:false});
  expect(result.label).toContain('Pending');
});

test('saved portfolios sync on Rankings without building a hidden dashboard or loading the archive',async({page})=>{
  const sync=id=>page.evaluate(id=>{
    const picks=['Josh Allen','Bijan Robinson','Justin Jefferson','Brock Bowers'].map((name,i)=>({name,pick:i+1}));
    window._mffSetPortfolio({drafts:[{id,tournament:'Test',phase:'nfl',picks}]});
  },id);
  await page.evaluate(()=>window._mtEnsureLoaded?.('test'));
  const dash=page.locator('#mtUnderdogDashboard');
  await sync('first');
  await page.evaluate(()=>new Promise(resolve=>requestIdleCallback(()=>resolve(),{timeout:1000})));
  expect(await page.evaluate(()=>window._udPortfolio.numDrafts)).toBe(1);
  await expect(dash.locator('*')).toHaveCount(0);
  expect(await page.evaluate(()=>!!window._weeklyDataPromise)).toBe(false);
  await page.evaluate(()=>switchPage('myteams'));
  await expect(dash.locator('*')).toHaveCount(0);
  await page.click('#mtSrcUnderdog');
  await expect(dash).toBeVisible();
  await expect.poll(()=>page.evaluate(()=>window._udData?.numDrafts)).toBe(1);
  await page.evaluate(()=>switchPage('rankings'));
  await sync('second');
  expect(await page.evaluate(()=>window._udPortfolio.numDrafts)).toBe(2);
  expect(await page.evaluate(()=>window._udData.numDrafts)).toBe(1);
  await page.evaluate(()=>switchPage('myteams'));
  await expect.poll(()=>page.evaluate(()=>window._udData?.numDrafts)).toBe(2);
  await expect(dash).toBeVisible();
});

test('phone pickup adds destinations as needed, saves a move across batches and restores position', async ({page})=>{
  await page.setViewportSize({width:390,height:844});
  await page.evaluate(()=>{window._rankBlurPolicy=()=>({blur:false});render();});
  await page.click('#rnkEditToggle');
  const list=rows(page);
  const first=await list.first().getAttribute('data-idx');
  await list.first().locator('.myrank-cell').click();
  await expect(list).toHaveCount(48);
  await expect(page.locator('#tbody .mv-slot')).toHaveCount(47);
  await list.last().evaluate(el=>el.scrollIntoView({block:'center'}));
  await expect(list).toHaveCount(96);
  await expect(page.locator('#tbody .mv-slot')).toHaveCount(95);
  await page.getByRole('button',{name:'Move to #51',exact:true}).click();
  await expect(list.nth(50)).toHaveAttribute('data-idx',first);
  await saved(page);
  const y=await page.evaluate(()=>document.getElementById('pageRankings').scrollTop);
  expect(y).toBeGreaterThan(1000);
  await page.evaluate(()=>switchPage('home'));
  await expect(list).toHaveCount(0);
  await page.evaluate(()=>switchPage('rankings'));
  await expect(list.nth(50)).toHaveAttribute('data-idx',first);
  await expect.poll(()=>page.evaluate(()=>document.getElementById('pageRankings').scrollTop)).toBe(y);
  await page.click('#btnUndoMove');
  await saved(page);
  await expect(list.first()).toHaveAttribute('data-idx',first);
});

test('desktop and touch clients exchange complete autosaves while the table is unmounted',async({page,browser,baseURL})=>{
  const phone=await browser.newPage({baseURL,viewport:{width:390,height:844},isMobile:true,hasTouch:true,serviceWorkers:'block'});
  const names=p=>p.evaluate(()=>board.map(i=>D[i].n));
  const deliver=async (from,to)=>{
    const doc=await from.evaluate(()=>window.savedBoard);
    expect(JSON.parse(doc.data).mine.redraft._order).toEqual(await names(from));
    await to.evaluate(data=>{
      window.savedBoard=data;
      window.receiveRankings({exists:true,id:'board-test',metadata:{fromCache:false,hasPendingWrites:false},data:()=>data});
    },doc);
    const expected=await names(from);
    await expect.poll(()=>names(to)).toEqual(expected);
  };
  try {
    await setupBoard(phone);
    expect((await names(page)).length).toBeGreaterThan(400);
    await move(page);
    await saved(page);
    await deliver(page,phone);
    const desktopOrder=await names(page);
    await page.evaluate(()=>switchPage('home'));
    await phone.tap('#rnkEditToggle');
    await rows(phone).nth(2).locator('.myrank-cell').tap();
    await phone.getByRole('button',{name:'Move to #1',exact:true}).tap();
    await saved(phone);
    expect(await names(phone)).not.toEqual(desktopOrder);
    await deliver(phone,page);
    await expect(rows(page)).toHaveCount(0);
    await page.evaluate(()=>switchPage('rankings'));
    await expect(rows(page).first()).toHaveAttribute('data-idx',await rows(phone).first().getAttribute('data-idx'));
    await phone.tap('#btnUndoMove');
    await saved(phone);
    await deliver(phone,page);
    expect(await names(page)).toEqual(desktopOrder);
    expect(await writes(page)).toHaveLength(1);
    expect(await writes(phone)).toHaveLength(2);
  } finally {
    await phone.close();
  }
});

test('editable rows stay flush when revealing and inserting a tier', async ({page})=>{
  const insert=page.locator('#tbody [data-add-tier="2"]');
  await expect(insert).toBeAttached();
  const [a,b]=await page.evaluate(()=>{
    const row=document.querySelector('#tbody [data-add-tier="2"]').closest('tr');
    return [row.previousElementSibling,row.nextElementSibling].map(r=>r.getBoundingClientRect().toJSON());
  });
  const target=rows(page).nth(1);
  const player=await target.getAttribute('data-idx');
  expect(Math.abs(b.y-a.y-a.height)).toBeLessThanOrEqual(1);
  await page.mouse.move(a.x+20,b.y-2);
  await expect(insert).toHaveCSS('pointer-events','auto');
  await expect.poll(async()=> (await target.boundingBox())?.y).toBe(a.y);
  await expect(insert).toHaveAccessibleName('Start a tier above rank 2');
  await insert.click();
  await expect(target).toHaveAttribute('data-idx',player);
  await expect(target.locator('xpath=preceding-sibling::tr[1]')).toHaveAttribute('data-tier-id',/\d+/);
  await expect(insert).toHaveCount(0);
  await expect.poll(async()=> (await target.boundingBox())?.y).toBeGreaterThan(a.y);
});

test('drag preview shows the destination without shifting columns and Escape cancels', async ({page})=>{
  const grip = rows(page).first().locator('.drag-handle');
  const target = rows(page).nth(2);
  // Wait for a visible, stable handle after the initial board finishes painting.
  await grip.hover();
  // Resolve and measure in one browser task. A late board refresh can detach
  // a previously resolved locator between finding it and reading its bounds.
  const before = await page.evaluate(()=>document.querySelectorAll('#tbody tr[data-idx] .myrank-cell')[2].getBoundingClientRect().toJSON());
  await page.mouse.down();
  await page.mouse.move(before.x-8,before.y+before.height*.8,{steps:5});
  await expect(page.locator('.moving-player')).toContainText('#1 → #3');
  await expect(target).toHaveClass(/drag-below/);
  expect((await target.locator('.myrank-cell').boundingBox()).x).toBeCloseTo(before.x);
  await page.keyboard.press('Escape');
  await page.mouse.up();
  await expect(page.locator('.moving-player')).toHaveCount(0);
  await expect(page.locator('#btnSave')).toHaveText(/Autosave/);
  expect(await writes(page)).toEqual([]);
});

test('batches quick edits and syncs a move made during a pending save', async ({page})=>{
  await page.evaluate(()=>{window.holdWrite=true;movePlayer(board[0],1);movePlayer(board[0],2);});
  await page.waitForFunction(()=>!!window.releaseWrite);
  expect(await writes(page)).toEqual(['/rankings/board-test']);
  await move(page);
  await page.evaluate(()=>{window.holdWrite=false;window.releaseWrite();});
  await saved(page);
  expect(await writes(page)).toEqual(['/rankings/board-test','/rankings/board-test']);
  expect(await page.evaluate(()=>JSON.parse(window.savedBoard.data).mine.redraft._order.slice(0,4)))
    .toEqual(await page.evaluate(()=>board.slice(0,4).map(i=>D[i].n)));
});

test('phone numbered move waits offline and autosaves on reconnect', async ({page,context})=>{
  await page.setViewportSize({width:320,height:780});
  await context.setOffline(true);
  await page.click('#rnkEditToggle');
  const pick = rows(page).nth(2);
  const id = await pick.getAttribute('data-idx');
  await pick.locator('.myrank-cell').click();
  await page.getByRole('button',{name:'Move to #1',exact:true}).click();
  await expect(rows(page).first()).toHaveAttribute('data-idx',id);
  await expect(page.locator('#btnSave')).toHaveText(/Offline/);
  expect(await writes(page)).toEqual([]);
  await context.setOffline(false);
  await saved(page);
  expect(await writes(page)).toEqual(['/rankings/board-test']);
});

test('a stale device cannot replace a newer personal order', async ({page})=>{
  await page.evaluate(()=>{window.savedBoard={updatedAt:'newer-device'};});
  await move(page);
  await expect(page.locator('#btnSave')).toHaveText(/Review/);
  await expect(page.locator('#btnUndoMove')).toBeDisabled();
  expect(await writes(page)).toEqual([]);
});

test('weekly edits preserve the custom FLEX order on another device', async ({page})=>{
  await openWeekly(page);
  const order = await page.evaluate(()=>{
    const ids = [...document.querySelectorAll('#tbody tr[data-idx]')].map(r=>+r.dataset.idx);
    const target = ids.find(id=>D[id].s!==D[ids[0]].s);
    movePlayer(ids[0],board.indexOf(target));
    return [D[target].n,D[ids[0]].n];
  });
  await saved(page);
  const wk = await page.evaluate(()=>JSON.parse(window.savedBoard.data).mine.weekly);
  expect(wk._week).toBe(15);
  expect(wk._ownedPos).toContain('FLEX');
  expect(wk._order.indexOf(order[1])).toBe(wk._order.indexOf(order[0])+1);
  await page.click('#btnUndoMove');
  await saved(page);
  const restored = await page.evaluate(()=>JSON.parse(window.savedBoard.data));
  expect(restored.mine.weekly._ownedPos).not.toContain('FLEX');
  expect(restored.mineMeta.weeklyWeeks['15']).toBeFalsy();
  await page.click('#btnRedoMove');
  await saved(page);
  const redone = await page.evaluate(()=>JSON.parse(window.savedBoard.data));
  expect(redone.mineMeta.weeklyWeeks['15']).toBeTruthy();
  expect(redone.mine.weekly._ownedPos).toContain('FLEX');
  expect(redone.mine.weekly._order).toEqual(wk._order);
});

const order = page => page.evaluate(()=>board.slice(0,6).map(i=>D[i].n));
const cloud = page => page.evaluate(()=>JSON.parse(window.savedBoard.data).mine.redraft._order.slice(0,6));

test('Undo and Redo restore synced position tiers and keep native text undo', async ({page})=>{
  const undo = page.locator('#btnUndoMove');
  const redo = page.locator('#btnRedoMove');
  await expect(redo).toBeDisabled();
  await expect(undo).toBeDisabled();
  await page.evaluate(()=>{
    window._posSyncEnabled = true;
    versionTiers.mine.redraft.ALL = [{id:1,label:'A',afterRank:2}];
    syncMode();
  });
  const state = () => page.evaluate(()=>['redraft','superflex'].map(mode=>[
    versionBoards.mine[mode],versionTiers.mine[mode],versionTierCounters.mine[mode]
  ]));
  const original = await state(), names = await order(page);
  await move(page);
  const afterFirst = await state();
  expect(afterFirst).not.toEqual(original);
  await move(page);
  const afterSecond = await state();
  await saved(page);
  await page.locator('#search').focus();
  await page.keyboard.press('Control+z');
  expect(await state()).not.toEqual(afterFirst);
  await undo.click();
  expect(await state()).toEqual(afterFirst);
  await page.keyboard.press('Control+z');
  expect(await state()).toEqual(original);
  await saved(page);
  expect(await cloud(page)).toEqual(names);
  await expect(undo).toBeDisabled();
  await page.keyboard.press('Control+Shift+z');
  expect(await state()).toEqual(afterFirst);
  await page.keyboard.press('Control+y');
  expect(await state()).toEqual(afterSecond);
  await expect(redo).toBeDisabled();
  await undo.click();
  await expect(redo).toBeEnabled();
  await move(page);
  await expect(redo).toBeDisabled();
});

test('Undo during a pending write saves the restored order on the next pass', async ({page})=>{
  const names = await order(page);
  await page.evaluate(()=>window.holdWrite=true);
  await move(page);
  await page.waitForFunction(()=>!!window.releaseWrite);
  await page.click('#btnUndoMove');
  expect(await order(page)).toEqual(names);
  await page.evaluate(()=>{window.holdWrite=false;window.releaseWrite();});
  await saved(page);
  expect(await cloud(page)).toEqual(names);
  expect(await writes(page)).toHaveLength(2);
});

test('phone Undo fits at 320px and restores the player before autosave', async ({page})=>{
  await page.setViewportSize({width:320,height:740});
  const names = await order(page);
  const edit = page.locator('#weekHome #rnkEditToggle');
  await expect(edit).toBeInViewport({ratio:1});
  const bounds = await edit.boundingBox();
  expect(bounds.y + bounds.height).toBeLessThanOrEqual((await rows(page).first().boundingBox()).y);
  await edit.click();
  await expect(edit).toContainText('Done');
  await rows(page).nth(2).locator('.myrank-cell').click();
  await page.getByRole('button',{name:'Move to #1',exact:true}).click();
  const undo = page.locator('#btnUndoMove');
  await expect(undo).toBeEnabled();
  await expect(undo).toBeInViewport();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy();
  const moved = await order(page);
  await undo.click();
  await saved(page);
  expect(await order(page)).toEqual(names);
  expect(await cloud(page)).toEqual(names);
  const redo = page.locator('#btnRedoMove');
  await expect(redo).toBeInViewport({ratio:1});
  await redo.click();
  await saved(page);
  expect(await cloud(page)).toEqual(moved);
});

test('Undo is cleared by a saved order arriving from a second device',async ({page})=>{
  await move(page);
  await move(page);
  await page.click('#btnUndoMove');
  await expect(page.locator('#btnSave')).toHaveText(/Saved/,{timeout:20000});
  // A slow render can leave time for autosave to run between local moves.
  // Receiving the remote order must not write anything back.
  const beforeRemote = await writes(page);
  expect(beforeRemote.length).toBeGreaterThan(0);
  expect(await cloud(page)).toEqual(await order(page));
  await expect(page.locator('#btnRedoMove')).toBeEnabled();
  await expect(page.locator('#btnUndoMove')).toBeEnabled();
  await page.evaluate(()=>{
    const obj = JSON.parse(window.savedBoard.data);
    obj.mine.redraft._order.reverse();
    window.savedBoard = {updatedAt:'other-device',data:JSON.stringify(obj)};
    window.receiveRankings({exists:true,id:'board-test',metadata:{},data:()=>window.savedBoard});
  });
  await expect(page.locator('#btnUndoMove')).toBeDisabled();
  await expect(page.locator('#btnRedoMove')).toBeDisabled();
  expect(await order(page)).toEqual(await cloud(page));
  expect(await writes(page)).toEqual(beforeRemote);
});

test('Undo remains reachable below the toolbar and restores a whole position group', async ({page})=>{
  await page.setViewportSize({width:375,height:720});
  const original = await page.evaluate(()=>board.slice());
  await page.evaluate(()=>{
    const first = board[0];
    const mate = board.findIndex(i=>i!==first && D[i].s===D[first].s);
    const destination = board.findIndex((i,p)=>p>mate && D[i].s!==D[first].s);
    movePositionGroup(first,destination);
    render();
    document.getElementById('pageRankings').scrollTop = 700;
  });
  expect(await page.evaluate(()=>board.slice())).not.toEqual(original);
  await expect(page.locator('#btnSave')).not.toBeInViewport();
  const undo = page.locator('#btnUndoMove');
  await expect(undo).toBeInViewport();
  await undo.click();
  expect(await page.evaluate(()=>board.slice())).toEqual(original);
});


test('scrolling while dragging loads the next batch and drops on the newly visible player',async({page})=>{
  await openWeekly(page);
  await page.evaluate(()=>{
    document.querySelector('.pos-btn[data-pos=WR]').click();
    window._rankBlurPolicy=()=>({blur:false});
    render();
  });
  const list=rows(page);
  const first=await list.first().getAttribute('data-idx');
  await list.first().locator('.drag-handle').hover();
  await page.mouse.down();
  await page.mouse.move(250,430);
  await list.nth(46).evaluate(el=>el.scrollIntoView({block:'center'}));
  await expect.poll(()=>list.count()).toBeGreaterThan(50);
  await list.nth(50).evaluate(el=>el.scrollIntoView({block:'center'}));
  const b=await list.nth(50).boundingBox();
  await page.mouse.move(b.x+120,b.y+b.height*.55);
  await expect(page.locator('.moving-player')).toContainText('→ #51');
  await page.mouse.up();
  await expect(list.nth(50)).toHaveAttribute('data-idx',first);
  await saved(page);
});

test('a saved Redraft view opens Weekly while late season hides that board, then Redraft again',async({page})=>{
  await page.evaluate(()=>{window.prompt=()=>'My view';window._saveViewPreset();});
  await openWeekly(page);
  await page.click('#rnkMobCtlToggle');
  await expect(page.locator('.mode-tab').first()).toHaveAttribute('id','weeklyModeTab');
  await page.click('.pos-btn[data-pos=QB]');
  await page.click('.vp-chip');
  await expect(page.locator('#weeklyModeTab')).toHaveClass(/active/);
  // The view was saved on ALL. Weekly has no such list, so it opens on FLEX.
  await expect(page.locator('#flexPosBtn')).toHaveClass(/active/);
  await expect(rows(page).first()).toBeVisible();
  // An embedded board (?embed=) is never moved.
  const redraft=page.locator('.mode-tab[data-mode=redraft]');
  await page.evaluate(()=>document.body.classList.add('mff-embed'));
  await page.click('.vp-chip');
  await expect(redraft).toHaveClass(/active/);
  await page.evaluate(()=>document.body.classList.remove('mff-embed'));
  await page.click('#weeklyModeTab');
  // The season ends and the board comes back.
  await page.evaluate(()=>{window._weeklyScheduleWeek=()=>null;window._weeklyAdminCheck();});
  await page.click('.vp-chip');
  await expect(redraft).toBeVisible();
  await expect(redraft).toHaveClass(/active/);
});

test('the admin 2027 board stays open when late-season week settings change',async({page})=>{
  await openWeekly(page);
  await page.click('#rnkMobCtlToggle');
  await page.evaluate(()=>{window.isAdmin=()=>true;window._s27Audience();});
  const next=page.locator('#sim2027Tab');
  await next.click();
  await expect(next).toHaveClass(/active/);
  await page.evaluate(()=>window.receiveWeek({exists:true,metadata:{fromCache:false},data:()=>({week:15,publishedWeek:15})}));
  await expect(next).toHaveClass(/active/);
  // Losing admin leaves it open on the visitors' copy. This account's database has none.
  await page.evaluate(()=>{window.isAdmin=()=>false;window._s27Audience();});
  await expect(page.locator('#sim2027Bar')).toContainText('The 2027 rankings aren\'t up yet');
  await expect(next).toHaveClass(/active/);
  await expect(rows(page)).toHaveCount(0);
});
