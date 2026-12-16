const {test, expect} = require('@playwright/test');

// Run entirely against a disposable in-memory account. Capture transactions
// at the Firebase boundary so these tests exercise the real board edit paths.
test.beforeEach(async ({page}) => {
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
      get:async()=>({exists:false,data:()=>undefined}), onSnapshot:()=>()=>{},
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
  await page.click('#whMine');
  await expect(page.locator('#btnSave')).toHaveText(/Autosave/);
});

const rows = page => page.locator('#tbody tr[data-idx]');
const move = page => page.evaluate(()=>movePlayer(board[0],2));
const writes = page => page.evaluate(()=>window.boardWrites);
const saved = page => expect(page.locator('#btnSave')).toHaveText(/Saved/);

test('drag preview shows the destination without shifting columns and Escape cancels', async ({page})=>{
  const start = await rows(page).first().locator('.drag-handle').boundingBox();
  const target = rows(page).nth(2);
  const before = await target.locator('.myrank-cell').boundingBox();
  await page.mouse.move(start.x+6,start.y+8);
  await page.mouse.down();
  await page.mouse.move(start.x+6,before.y+before.height*.8,{steps:5});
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
  expect(await writes(page)).toEqual([]);
});

test('weekly edits preserve the custom FLEX order on another device', async ({page})=>{
  await page.evaluate(()=>{
    window._weeklyActiveWeek = window._weeklyPublishedWeek = 15;
    window._weeklyAdminCheck();
    document.getElementById('weeklyModeTab').click();
  });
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
});
