const {test,expect}=require('@playwright/test');

// 2027 REDRAFT is the admin's redraft board: this season's REDRAFT gives way to it, and it is laid
// out like DYNASTY. In-memory account and made-up numbers; nothing reaches the real database.
async function openBoard(page,{admin=true,week=10}={}) {
  await page.route('https://**/*',r=>r.request().url().includes('/firebasejs/')
    ? r.fulfill({contentType:'application/javascript',body:''}) : r.abort());
  await page.addInitScript(({admin,week})=>{
    localStorage.setItem('mff_seen_intro','1');
    localStorage.setItem('mff_board_mode','redraft');
    Object.defineProperty(window,'_weeklyScheduleWeek',{get:()=>()=>week,set(){}});
    const user={uid:'board-test',emailVerified:true,
      get email(){return admin && window._JSMODEL_ADMIN_EMAILS?.[0] || 'test@example.invalid';}};
    const callbacks=[], auth={currentUser:user,onAuthStateChanged(cb){
      callbacks.push(cb); queueMicrotask(()=>cb(auth.currentUser)); return ()=>{};
    }};
    window.signOut=()=>{auth.currentUser=null; callbacks.forEach(cb=>cb(null));};
    // Every veteran, plus one rookie the site does not have yet.
    window.simFile=()=>{
      const list=D.filter(d=>['QB','RB','WR','TE'].includes(d.s) && !d._s27Only).slice(0,120)
        .map((d,i)=>[d.n,d.s,20-i*.1,340-i*2,i+1,i%2?i:i+2,'',60,'']);
      list.splice(5,0,['Test Rookie','WR',14.4,244,6,6,1,91,'Test St.']);
      return 'name,pos,ppg,total,rank,sf12_rank,provisional,jm,school,through_week,board_stage\n'+
        list.map(r=>r.join(',')+',15,pre_fa').join('\n');
    };
    const read=path=>path==='/settings/active_week' ? {week:week||18,publishedWeek:week||18}
      : path==='/admin_sims/rankings_2027' && admin ? {csv:window.simFile(),savedAt:'2026-12-20T15:00:00.000Z'} : null;
    const snap=path=>{const data=read(path); return {exists:!!data,data:()=>data||undefined,metadata:{fromCache:false,hasPendingWrites:false}};};
    const ref=path=>({
      path,doc:n=>ref(path+'/'+n),collection:n=>ref(path+'/'+n),settings(){},enablePersistence:async()=>{},
      get:async()=>snap(path),set:async()=>{},
      onSnapshot(options,callback){ if(read(path)) setTimeout(()=>callback(snap(path)),0); return ()=>{}; }
    });
    const db=ref('');
    window.firebase={apps:[{}],app:()=>({}),auth:()=>auth,firestore:()=>db};
  },{admin,week});
  await page.goto('/#rankings');
  await expect(page.locator('#tbody tr[data-idx]').first()).toBeVisible({timeout:60_000});
  await page.click('#rnkMobCtlToggle');
}
const heading=page=>page.locator('#whHeading');
const tabs=page=>page.locator('.mode-tab:visible');
const pills=(page,pos)=>page.locator('.pos-btn[data-pos="'+pos+'"]');
const columns=page=>page.locator('thead tr').first().locator('th').evaluateAll(th=>
  th.map((t,i)=>getComputedStyle(t).display==='none'?-1:i).filter(i=>i>=0));

test('visitors keep Redraft, without the retired Superflex tab or a sign of the 2027 board',async({page})=>{
  await openBoard(page,{admin:false});
  await expect(heading(page)).toHaveText('Redraft rankings');
  await expect(tabs(page)).toHaveText(['REDRAFT','DYNASTY 1QB','DYNASTY SF','WEEKLY']);
  await expect(page.locator('#rnkLineupWrap')).toBeHidden();
  // A view saved on Superflex opens Redraft.
  await page.evaluate(()=>localStorage.setItem('mff_view_presets',JSON.stringify([
    {name:'old',s:{version:'consensus',mode:'superflex',pos:'QB',scoring:'ppr',stats:'fantasy'}},
    {name:'private',s:{version:'jacks27',mode:'superflex'}}])));
  await page.click('.mode-tab[data-mode="dynasty"]');
  await page.evaluate(()=>window._applyViewPreset(0));
  await expect(heading(page)).toHaveText('Redraft rankings');
  await expect(pills(page,'QB')).toHaveClass(/active/);
  await page.evaluate(()=>window._applyViewPreset(1));
  await expect(heading(page)).toHaveText('Redraft rankings');
});

test('the admin gets 2027 Redraft in place of Redraft, laid out like Dynasty',async({page})=>{
  await openBoard(page);
  await expect(heading(page)).toHaveText('2027 Redraft rankings');
  await expect(tabs(page)).toHaveText(['2027 REDRAFT','DYNASTY 1QB','DYNASTY SF','WEEKLY']);
  await expect(page.locator('#dataFreshness')).toContainText('through Week 15');
  await expect(page.locator('#tbody')).toContainText('Test Rookie');
  await page.click('.version-tab[data-version="jacks"]');
  // Straight from the controls to the table, as on every other board.
  expect(await page.locator('#sim2027Bar').evaluate(el=>el.offsetHeight)).toBe(0);
  const next=await columns(page);
  await page.click('.mode-tab[data-mode="dynasty"]');
  await expect(heading(page)).toHaveText('Dynasty rankings');
  await page.click('.version-tab[data-version="jacks"]');
  expect(next).toEqual(await columns(page));
  await expect(page.locator('#sim2027Bar')).toHaveCount(0);
});

test('LINEUP picks 1QB or Superflex, and Dynasty SF opens it on Superflex',async({page})=>{
  await openBoard(page);
  const lineup=page.locator('.rnk-lineup-btn.active'), first=page.locator('#tbody tr[data-idx]').first();
  await expect(page.locator('#dataFreshness')).toContainText('through Week 15');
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
  await page.click('.version-tab[data-version="jacks"]');
  await pills(page,'K').click();
  await expect(pills(page,'K')).toHaveClass(/active/);
  await page.click('.version-tab[data-version="sims"]');
  await expect(pills(page,'ALL')).toHaveClass(/active/);
  await expect(pills(page,'K')).toBeHidden();
  await expect(page.locator('#tbody tr[data-idx]').first()).toBeVisible();
});

test('signing out hands Redraft back and drops the private numbers',async({page})=>{
  await openBoard(page,{week:null});
  await expect(page.locator('#tbody')).toContainText('Test Rookie');
  await page.evaluate(()=>window.signOut());
  await expect(heading(page)).toHaveText('Redraft rankings');
  await expect(tabs(page).first()).toHaveText('REDRAFT');
  await expect(page.locator('#sim2027Tab')).toBeHidden();
  expect(await page.evaluate(()=>[_s27.rows,_s27.facts,D.some(d=>d.n==='Test Rookie' && !d._s27Only)])).toEqual([null,null,false]);
});
