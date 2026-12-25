const {test,expect}=require('@playwright/test');
const fs=require('fs');
// Made-up numbers and orders for real names, saved on the site itself and cut by the server code
// that makes the visitor copies (functions redraft27.js).
const DOCS=require('./fixtures/redraft-2027.json');

// 2027 REDRAFT is the site's redraft board: this season's REDRAFT gives way to it. Jack reads and edits
// the private originals (admin_sims), premium reads the full copy, everyone else the free one, which ends
// at the free limits (36 overall, 12 a position). In-memory account; nothing reaches the real database.
// `week` = the published week (null = no season), `offline` = nothing of 2027 can be read.
async function openBoard(page,{who='admin',week=10,offline=false,presets=null,path='/#rankings',publish=true}={}) {
  await page.route('https://**/*',r=>r.request().url().includes('/firebasejs/')
    ? r.fulfill({contentType:'application/javascript',body:''}) : r.abort());
  await page.addInitScript(({docs,who,week,offline,presets,publish})=>{
    localStorage.setItem('mff_seen_intro','1');
    localStorage.setItem('mff_board_mode','redraft');
    if (presets) localStorage.setItem('mff_view_presets',JSON.stringify(presets));
    Object.defineProperty(window,'_weeklyScheduleWeek',{get:()=>()=>week,set(){}});
    const user=who=>who==='visitor' ? null : {uid:'test-'+who,emailVerified:true,
      get email(){return who==='admin' ? window._JSMODEL_ADMIN_EMAILS[0] : who+'@example.invalid';}};
    const T=window.T={who,docs,offline,publish,reads:[],calls:[]};
    const listeners=[], auth={currentUser:user(who),onAuthStateChanged(cb){
      listeners.push(cb); queueMicrotask(()=>cb(auth.currentUser)); return ()=>{};
    }};
    T.become=who=>{T.who=who; auth.currentUser=user(who); listeners.forEach(cb=>cb(auth.currentUser));};
    const value=path=>path==='/settings/active_week' ? {week:week||18,publishedWeek:week||18}
      : path==='/users/test-premium' ? {premium:{status:'active',plan:'season',currentPeriodEnd:Date.now()+9e9}} : T.docs[path];
    // The same doors as firestore.rules.
    const read=path=>{
      if (/2027/.test(path)) {
        T.reads.push(path);
        if (T.offline) throw Object.assign(new Error('offline'),{code:'unavailable'});
        if (path.startsWith('/admin_sims/') && T.who!=='admin' || path==='/rankings_2027/full' && !['admin','premium'].includes(T.who))
          throw Object.assign(new Error('refused'),{code:'permission-denied'});
      }
      const data=value(path);
      return {exists:!!data,data:()=>data && structuredClone(data),metadata:{fromCache:false,hasPendingWrites:false}};
    };
    const ref=path=>({
      path,doc:n=>ref(path+'/'+n),collection:n=>ref(path+'/'+n),settings(){},enablePersistence:async()=>{},
      get:async()=>read(path),set:async data=>{read(path); T.docs[path]=structuredClone(data);},
      onSnapshot(options,callback,failed){
        setTimeout(()=>{ let snap; try { snap=read(path); } catch(e) { failed?.(e); return; } if (snap.exists || /2027/.test(path)) callback(snap); },0);
        return ()=>{};
      }
    });
    const db=ref(''), functions=()=>({httpsCallable:name=>async()=>{
      T.calls.push(name);
      if (!T.publish) throw new Error('internal');
      return {data:{published:true}};
    }});
    window.firebase={apps:[{}],app:()=>({functions}),auth:()=>auth,firestore:()=>db};
  },{docs:DOCS,who,week,offline,presets,publish});
  await page.goto(path);
  await expect(rows(page).first()).toBeVisible({timeout:60_000});
}
const rows=page=>page.locator('#tbody tr[data-idx]');
const wall=page=>page.locator('#premiumWallRow');
const heading=page=>page.locator('#whHeading');
const tabs=page=>page.locator('.mode-tab:not(#playoffTab):visible');   // the boards; NFL PLAYOFFS beside them opens its own page
const pills=(page,pos)=>page.locator('#pageRankings .pos-btn[data-pos="'+pos+'"]');
const model=(page,name)=>page.locator('.version-tab[data-version="'+(name==='jack' ? 'jacks' : 'sims')+'"]');
const controls=page=>page.click('#rnkMobCtlToggle');
const copy=name=>JSON.parse(DOCS['/rankings_2027/'+name].data);
const names=name=>DOCS['/rankings_2027/'+name].csv.split('\n').slice(1).map(l=>l.split(',')[0]);
const held=page=>page.evaluate(()=>_s27.rows.map(r=>r.name).sort());
const reads=page=>page.evaluate(()=>[...new Set(T.reads)]);
const columns=page=>page.locator('thead tr').first().locator('th').evaluateAll(th=>
  th.map((t,i)=>getComputedStyle(t).display==='none'?-1:i).filter(i=>i>=0));
const loaded=(page,who)=>expect.poll(()=>page.evaluate(()=>_s27.rows ? _s27.who : null)).toBe({visitor:'free',free:'free',premium:'full',admin:'admin'}[who]);

test('Jack gets 2027 Redraft in place of Redraft, laid out like Dynasty',async({page})=>{
  await openBoard(page);
  await controls(page);
  await expect(heading(page)).toHaveText('2027 Redraft rankings');
  await expect(tabs(page)).toHaveText(['2027 REDRAFT','DYNASTY 1QB','DYNASTY SF','WEEKLY']);
  await expect(page.locator('#dataFreshness')).toContainText('through Week 15');
  await expect(page.locator('#tbody')).toContainText('Test Rookie A');
  await expect(wall(page)).toHaveCount(0);
  expect(await reads(page)).toEqual(expect.arrayContaining(['/admin_sims/rankings_2027','/admin_sims/jacks_2027']));
  expect((await reads(page)).filter(p=>p.startsWith('/rankings_2027/'))).toEqual([]);
  await model(page,'jack').click();
  // Straight from the controls to the table, as on every other board.
  expect(await page.locator('#sim2027Bar').evaluate(el=>el.offsetHeight)).toBe(0);
  const next=await columns(page);
  await page.click('.mode-tab[data-mode="dynasty"]');
  await expect(heading(page)).toHaveText('Dynasty rankings');
  await model(page,'jack').click();
  expect(next).toEqual(await columns(page));
  await expect(page.locator('#sim2027Bar')).toHaveCount(0);
});

test('visitors get the free part of 2027 Redraft, and the page holds nothing more',async({page})=>{
  await openBoard(page,{who:'visitor'});
  await controls(page);
  await loaded(page,'visitor');
  await expect(heading(page)).toHaveText('2027 Redraft rankings');
  await expect(tabs(page)).toHaveText(['2027 REDRAFT','DYNASTY 1QB','DYNASTY SF','WEEKLY']);
  await expect(rows(page)).toHaveCount(36);
  await expect(wall(page)).toContainText('the full 2027 Redraft board');
  for (const pos of ['QB','RB','WR','TE','ROOKIE']) {
    await pills(page,pos).click();
    await expect(rows(page)).toHaveCount(12);
    await expect(wall(page)).toBeVisible();
  }
  expect(await reads(page)).toEqual(['/rankings_2027/free']);
  expect(await held(page)).toEqual(names('free').sort());
  const locked=names('full').filter(n=>!names('free').includes(n));
  expect(locked.length).toBeGreaterThan(20);
  expect(await page.evaluate(locked=>D.filter(d=>d.myRank!=null && locked.includes(d.n)).map(d=>d.n),locked)).toEqual([]);
  // Jack's order next to the sims is a premium column; ranking tools are his alone.
  await expect(page.locator('#tbody .cons-cell').first()).toHaveText('🔒');
  for (const id of ['btnSave','more2027Items']) await expect(page.locator('#'+id)).toBeHidden();
  // His board: twelve tight ends above his cut line, all of them free.
  await model(page,'jack').click();
  await pills(page,'TE').click();
  await expect(rows(page)).toHaveCount(12);
  await expect(wall(page)).toHaveCount(0);
  await pills(page,'K').click();
  await expect(rows(page)).toHaveCount(12);
  await expect(wall(page)).toBeVisible();
  // Nobody found, and the cards: both close with the same card.
  await pills(page,'ALL').click();
  await page.fill('#search','no such player');
  await expect(wall(page)).toContainText('No match in the free part.');
  await expect(rows(page)).toHaveCount(0);
  await page.fill('#search','');
  await expect(rows(page)).toHaveCount(36);
  await page.click('[data-viewmode="tierCard"]');
  await expect(page.locator('#tierCardWrap .tcv-wall')).toContainText('the full 2027 Redraft board');
});

test('free, premium and Jack see the same ranks and numbers in every view',async({browser},info)=>{
  const open=async who=>{
    const page=await browser.newPage({baseURL:info.project.use.baseURL,serviceWorkers:'block'});
    await openBoard(page,{who});
    await loaded(page,who);
    if (who==='admin') await expect.poll(()=>page.evaluate(()=>_j27.ready)).toBe(true);
    // The '26 PPG, xFP and JM columns fill in as this season's stats and the prospect model arrive.
    await page.waitForFunction(()=>window._jmScoresAttached && adjSeasonPpg(D.find(d=>d.n==='Bijan Robinson')).yr===26);
    return page;
  };
  const pages=await Promise.all(['visitor','premium','admin'].map(open));
  const lists=copy('free').lists, sizes=copy('free').size, problems=[];
  let compared=0;
  for (const ver of ['sim27','jacks27']) for (const sf of [false,true]) for (const fmt of ['ppr','half','std']) {
    for (const pos of ['ALL','QB','RB','WR','TE','ROOKIE',...(ver==='jacks27' ? ['K','DST'] : [])]) {
      const view=[ver,sf,fmt,pos].join(' '), key=ver==='jacks27' ? (sf ? 'jsf' : 'j1qb') : sf ? 'sf' : '1qb|'+fmt;
      const [free,premium,jack]=await Promise.all(pages.map(page=>page.evaluate(({ver,sf,fmt,pos})=>{
        _s27SetModel(ver); _s27SetSf(sf);
        if (rankingScoringFmt!==fmt) document.querySelector('[data-rnkscoring="'+fmt+'"]').click();
        if (filter!==pos) document.querySelector('#pageRankings .pos-btn[data-pos="'+pos+'"]').click();
        render();
        // The tier over each row, then the row: free visitors have no JACK'S column.
        const out=[], tiers=[]; let tier='';
        for (const tr of document.getElementById('tbody').rows) {
          if (tr.classList.contains('tier-row')) tiers.push([tier=tr.querySelector('.tier-badge').textContent,tr.querySelector('.tier-badge + *')?.textContent.trim(),[]]);
          else if (tr.dataset.idx) {
            const r=_s27.byIdx.get(+tr.dataset.idx);
            if (ver==='sim27' && tiers.length) tiers[tiers.length-1][2].push(Math.round(_s27F(r).total));
            const skip=ver==='sim27' ? '.cons-cell,.diff-cell' : 'x';
            out.push([tier,...[...tr.cells].filter(td=>!td.matches(skip) && !td.querySelector('input,.drag-handle') && getComputedStyle(td).display!=='none')
              .map(td=>td.innerText.replace(/\(\d+\)/g,'').replace(/\s+/g,' ').trim())].join('|'));
          }
        }
        return {out,tiers,count:getFiltered().length,wall:!!document.getElementById('premiumWallRow')};
      },{ver,sf,fmt,pos})));
      const cap=pos==='ALL' ? 36 : 12, all=sizes[key][pos] || 0, own=lists[key].filter(e=>e[3].includes(pos==='ALL' ? 'a' : pos==='ROOKIE' ? 'r' : 'p')).length;
      if (free.out.length!==Math.min(cap,all) || free.wall!==all>cap || premium.wall || own<free.out.length || premium.count!==all) problems.push([view,free.out.length,free.wall,premium.count,all]);
      free.out.forEach((row,i)=>{
        compared++;
        if (row!==premium.out[i] || row!==jack.out[i]) problems.push([view,i,row,premium.out[i],jack.out[i]]);
      });
      if (ver!=='sim27') continue;
      // The same tiers for all three. A position's say the points of exactly their players (to a free visitor
      // only when all of them are free); on the mixed lists points would say nothing, so there are none.
      if (JSON.stringify(premium.tiers)!==JSON.stringify(jack.tiers)) problems.push([view,'premium and Jack see other tiers']);
      if (!free.tiers.length || free.tiers.some(([,name],i)=>![premium.tiers[i][1],premium.tiers[i][1].split(' · ')[0]].includes(name))) problems.push([view,free.tiers.map(t=>t[1]),premium.tiers.map(t=>t[1])]);
      for (const [,name,points] of premium.tiers) {
        const hi=Math.max(...points), lo=Math.min(...points), said=pos==='ALL' || pos==='ROOKIE' || name==='DEEP BENCH' ? '' : ' · '+(hi===lo ? hi : hi+' to '+lo)+' PTS';
        if (!/^(ELITE|TIER [A-Z]|DEEP BENCH)$/.test(name.replace(said,'')) || !name.endsWith(said)) problems.push([view,name,said]);
      }
    }
  }
  expect(problems.slice(0,5)).toEqual([]);
  expect(compared).toBeGreaterThan(1000);
  await Promise.all(pages.map(page=>page.close()));
});

test('premium opens the whole board without a reload, and signing out takes it back',async({page})=>{
  await openBoard(page,{who:'free',week:null});
  await loaded(page,'free');
  await expect(rows(page)).toHaveCount(36);
  await expect(wall(page)).toContainText('Upgrade to PRO');
  // The free rows stay up while the full copy loads.
  await page.evaluate(()=>{ window.emptied=0; new MutationObserver(()=>{ if (!document.querySelector('#tbody tr[data-idx]')) window.emptied++; }).observe(document.getElementById('tbody'),{childList:true}); });
  await page.evaluate(()=>T.become('premium'));
  await loaded(page,'premium');
  await expect(wall(page)).toHaveCount(0);
  expect(await held(page)).toEqual(names('full').sort());
  await expect(page.locator('#tbody .cons-cell').first()).not.toHaveText('🔒');
  await page.evaluate(()=>T.become('visitor'));
  await loaded(page,'visitor');
  await expect(rows(page)).toHaveCount(36);
  await expect(wall(page)).toBeVisible();
  expect(await held(page)).toEqual(names('free').sort());
  const locked=names('full').filter(n=>!names('free').includes(n));
  expect(await page.evaluate(locked=>D.filter(d=>d.myRank!=null && locked.includes(d.n)).map(d=>d.n),locked)).toEqual([]);
});

test('signing Jack out drops the private numbers and leaves the free copy',async({page})=>{
  await openBoard(page,{week:null});
  await controls(page);
  await loaded(page,'admin');
  await expect.poll(()=>page.evaluate(()=>_j27.ready)).toBe(true);
  await model(page,'jack').click();
  await page.evaluate(()=>T.become('visitor'));
  await loaded(page,'visitor');
  await expect(heading(page)).toHaveText('2027 Redraft rankings');
  await expect(rows(page)).toHaveCount(36);
  await expect(wall(page)).toBeVisible();
  expect(await held(page)).toEqual(names('free').sort());
  const locked=names('full').filter(n=>!names('free').includes(n));
  expect(await page.evaluate(locked=>[canEdit(),_j27.dirty,D.filter(d=>d.myRank!=null && locked.includes(d.n)).length],locked)).toEqual([false,false,0]);
});

test('Jack\'s SAVE reaches visitors, or says when it did not',async({page})=>{
  await openBoard(page);
  await loaded(page,'admin');
  await controls(page);
  await expect.poll(()=>page.evaluate(()=>_j27.ready)).toBe(true);
  // Opening the board checks once that visitors have what is saved.
  await expect.poll(()=>page.evaluate(()=>T.calls)).toEqual(['publishRedraft27']);
  await model(page,'jack').click();
  const second=await rows(page).nth(1).getAttribute('data-idx');
  const save=()=>page.evaluate(async()=>{ movePlayer(board[0],2); _j27MarkDirty(); return _j27Save(); });
  expect(await save()).toBe(true);
  await expect(page.locator('.toast').last()).toContainText('saved & shared with all users');
  expect(await page.evaluate(()=>[T.calls.length,nameToIdx[JSON.parse(T.docs['/admin_sims/jacks_2027'].data).jacks.redraft._order[0]]])).toEqual([2,+second]);
  await page.evaluate(()=>{ T.publish=false; });
  expect(await save()).toBe(true);
  await expect(page.locator('.toast').last()).toContainText('visitors still see the version before it');
});

test('LINEUP picks 1QB or Superflex, and Dynasty SF opens it on Superflex',async({page})=>{
  await openBoard(page,{who:'visitor'});
  await controls(page);
  await loaded(page,'visitor');
  const lineup=page.locator('.rnk-lineup-btn.active'), first=rows(page).first();
  await expect(lineup).toHaveText('1QB');
  const oneQb=await first.getAttribute('data-idx');
  await page.evaluate(()=>document.querySelector('[data-rnklineup="sf"]').click());
  await expect(lineup).toHaveText('SUPERFLEX');
  await expect(page.locator('#whWeek')).toContainText('Superflex');
  await expect(first).not.toHaveAttribute('data-idx',oneQb);
  await page.click('.mode-tab[data-mode="dynastysf"]');
  await expect(heading(page)).toHaveText('Dynasty SF rankings');
  await expect(page.locator('#rnkLineupWrap')).toBeHidden();
  await page.click('#sim2027Tab');
  await expect(heading(page)).toHaveText('2027 Redraft rankings');
  await expect(lineup).toHaveText('SUPERFLEX');
  await page.click('.mode-tab[data-mode="dynasty"]');
  await page.click('#sim2027Tab');
  await expect(lineup).toHaveText('1QB');
});

test('a kicker filter falls back to everyone on the sim model, which has none',async({page})=>{
  await openBoard(page);
  await controls(page);
  await loaded(page,'admin');
  await model(page,'jack').click();
  await pills(page,'K').click();
  await expect(pills(page,'K')).toHaveClass(/active/);
  await model(page,'sims').click();
  await expect(pills(page,'ALL')).toHaveClass(/active/);
  await expect(pills(page,'K')).toBeHidden();
  await expect(rows(page).first()).toBeVisible();
});

test('SYNC leaves Jack\'s published Superflex order alone',async({page})=>{
  await page.addInitScript(()=>localStorage.setItem('_posSyncEnabled','1'));
  await openBoard(page,{who:'premium'});
  await loaded(page,'premium');
  const shown=()=>page.evaluate(()=>board.filter(i=>_s27.byIdx.has(i)).map(i=>D[i].n));
  await page.evaluate(()=>{ _s27SetModel('jacks27'); _s27SetSf(true); });
  const saved=copy('full').jacks.superflex._order.filter(n=>names('full').includes(n));
  expect(await shown()).toEqual(saved);
  await page.evaluate(()=>{ _togglePosSync(); _togglePosSync(); });
  expect(await shown()).toEqual(saved);
});

test('late in the season Weekly opens first, with 2027 Redraft beside it',async({page})=>{
  await openBoard(page,{who:'visitor',week:16});
  await controls(page);
  await expect(heading(page)).toHaveText('Weekly rankings');
  await expect(tabs(page)).toHaveText(['WEEKLY','2027 REDRAFT','DYNASTY 1QB','DYNASTY SF']);
  expect(await reads(page)).toEqual([]);
  await page.click('#sim2027Tab');
  await loaded(page,'visitor');
  await expect(heading(page)).toHaveText('2027 Redraft rankings');
  await expect(rows(page)).toHaveCount(36);
});

test('Redraft stays where 2027 can\'t be read, and on embedded boards',async({page})=>{
  test.slow();   // the page waits 8 seconds for the database first
  await openBoard(page,{who:'visitor',week:null,offline:true});
  await controls(page);
  await expect(heading(page)).toHaveText('Redraft rankings');
  await expect(tabs(page).first()).toHaveText('REDRAFT');
  // The tab still tries again, and says so when it can't.
  await page.click('#sim2027Tab');
  await expect(page.locator('#sim2027Bar')).toContainText('Couldn\'t load the 2027 rankings');
  await page.evaluate(()=>{ T.offline=false; });
  await page.click('.mode-tab[data-mode="dynasty"]');
  await page.click('#sim2027Tab');
  await loaded(page,'visitor');
  await expect(rows(page)).toHaveCount(36);
});

test('an embedded board never opens 2027',async({page})=>{
  await openBoard(page,{who:'visitor',week:null,path:'/?embed=rankings#rankings'});
  await expect(page.locator('#sim2027Tab')).toBeHidden();
  await expect(page.locator('.mode-tab[data-mode="redraft"]')).toHaveClass(/active/);
  expect(await reads(page)).toEqual([]);
});

test('saved Redraft and Superflex views open 2027 Redraft on that lineup',async({page})=>{
  const view=(name,s)=>({name,s:{scoring:'ppr',stats:'fantasy',...s}});
  await openBoard(page,{who:'visitor',week:null,presets:[view('sf',{version:'consensus',mode:'superflex',pos:'QB'}),
    view('jack',{version:'jacks27',mode:'redraft',pos:'WR'}),view('old',{version:'consensus',mode:'redraft',pos:'RB'}),view('dynasty',{version:'consensus',mode:'dynasty',pos:'TE'})]});
  await loaded(page,'visitor');
  const go=async i=>{ await page.evaluate(i=>window._applyViewPreset(i),i); return page.evaluate(()=>[currentVersion,currentMode,filter]); };
  expect(await go(3)).toEqual(['consensus','dynasty','TE']);
  expect(await go(0)).toEqual(['sim27','superflex','QB']);
  expect(await go(1)).toEqual(['jacks27','redraft','WR']);
  expect(await go(2)).toEqual(['jacks27','redraft','RB']);
  await expect(heading(page)).toHaveText('2027 Redraft rankings');
  await expect(rows(page)).toHaveCount(12);
});

test('downloads, the player card and Compare carry the board\'s own numbers',async({page})=>{
  await openBoard(page,{who:'visitor',week:null});
  await loaded(page,'visitor');
  await expect(rows(page)).toHaveCount(36);
  const file=async id=>{
    const [download]=await Promise.all([page.waitForEvent('download'),page.evaluate(id=>document.getElementById(id).click(),id)]);
    return fs.readFileSync(await download.path(),'utf8').replace(/^\uFEFF/,'');
  };
  const top=await page.evaluate(()=>getFiltered().map(d=>[d.n,_s27F(_s27.byIdx.get(d.idx)).ppg]));
  const csv=(await file('btnExport')).split('\r\n').map(l=>l.split(','));
  expect(csv[0].slice(7,9)).toEqual(['PPG Proj 2027 (PPR)','PPG 2026 (PPR)']);
  expect(csv.slice(1).map(l=>[l[2],+l[7]])).toEqual(top);
  const json=JSON.parse(await file('btnExportJson'));
  expect(json.players.map(p=>[p.name,p.ppgProj])).toEqual(top);
  expect(await page.evaluate(()=>{
    const d=getFiltered()[0], html=document.createElement('div');
    openPlayerCard(d);
    const card=[...document.querySelectorAll('.card-rank-box')].map(e=>e.textContent.replace(/\s+/g,' ').trim()).find(t=>t.includes('Proj PPG'));
    compareSet.clear(); compareSet.add(d.idx); openCompare();
    const compare=[...document.querySelectorAll('.compare-col .card-rank-box')].map(e=>e.textContent.replace(/\s+/g,' ').trim());
    return [card,compare.find(t=>t.includes('Proj PPG')),compare[0]];
  })).toEqual(["'27 Proj PPG"+top[0][1].toFixed(1),"'27 Proj PPG"+top[0][1].toFixed(1),'2027 Rank1']);
});
