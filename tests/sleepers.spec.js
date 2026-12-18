const {test,expect}=require('@playwright/test');
const fs=require('node:fs');
const engine=require('../daily-sleepers.js');
const src=fs.readFileSync(require.resolve('../data/all_players.js'),'utf8');
const players=JSON.parse(src.slice(src.indexOf('=',src.indexOf('ALL_PLAYERS_DB'))+1,src.lastIndexOf(';')));
const url='/?gday=sleepers#games-sleepers';
test.use({viewport:{width:320,height:690},isMobile:true,hasTouch:true,serviceWorkers:'block'});
test.beforeEach(async({page})=>{
  await page.addInitScript(()=>localStorage.setItem('mff_seen_intro','1'));
  await page.route('**/*',r=>['localhost','127.0.0.1'].includes(new URL(r.request().url()).hostname)?r.continue():r.abort());
  await page.clock.install({time:new Date('2026-12-18T14:00:00Z')});
});
test('Daily Sleepers archive covers every position, category and five-year range',()=>{
  const visited=new Set();
  for(let i=0;i<35;i++){
    let j=0;
    const questions=engine.draw(players,()=>j++%2===0?(Math.floor(i/7)+.01)/5:(i%7+.01)/7);
    for(const q of questions){
      visited.add(q.slot+q.goal+q.start);
      expect(q.good.length).toBeGreaterThan(10);
      expect(q.good.filter(p=>p.points===10).length).toBeGreaterThan(1);
      expect(q.good.every(p=>p.points>=2&&p.points<=10&&p.hits.length<=5&&Number.isFinite(p.total))).toBe(true);
      expect(q.good.every(p=>engine.matches(q.pool,p.name).length===1)).toBe(true);
      expect(q.good.every(p=>p.hits.every(s=>s.yr>=q.start&&s.yr<=q.end&&engine.measure(s,q.key)>=q.min))).toBe(true);
      expect(q.pool.filter(p=>!p.hits.length).length).toBeGreaterThan(10);
    }
  }
  expect(visited.size).toBe(168);
  const namesakes=[{name:'David Johnson'},{name:'David Johnson (TE)'}];
  expect(engine.matches(namesakes,'David Johnson')).toEqual([namesakes[0]]);
  expect(engine.matches(namesakes,'David Johnson (TE)')).toEqual([namesakes[1]]);
  expect(engine.matches(namesakes,'Johnson')).toHaveLength(2);
  expect(engine.points({points:10},true,true)).toBe(10);
  expect(engine.points(null,false,true)).toBe(0);
});
test('Daily Sleepers locks a captain, shows supporting stats, and gives XP once',async({page})=>{
  await page.goto(url);
  const root=page.locator('#gamesSleepers');
  await root.locator('[data-sl=start]').click();
  await expect(root.locator('h3')).toHaveText('30+ passing TDs');
  await root.locator('#sl-answer').fill('ZzzFakePlayer');
  await root.locator('button[type=submit]').click();
  await expect(root.locator('.sl-message')).toContainText('No matching');
  await root.locator('.sl-captain input').check();
  for(const [i,name] of ['Luck','deangelo williams','Calvin Johnson Jr.','Dwayne Allen','Darren Waller'].entries()){
    await root.locator('#sl-answer').fill(name);
    await root.locator('button[type=submit]').click();
    if(i===0){
      await expect(root.locator('.sl-player')).toContainText('39 passing TDs');
      await expect(root.locator('.sl-score b')).toHaveText('20');
      await page.clock.fastForward(95000);
    }
    if(i<4)await root.locator('[data-sl=next]').click();
  }
  await expect(root.locator('.arc-result')).toContainText('+40 XP');
  await expect(root.locator('.sl-score b')).toHaveText('60');
  await expect(root.locator('details')).toHaveCount(5);
  await page.evaluate(()=>Object.defineProperty(navigator,'clipboard',{value:{writeText:async t=>window.shared=t}}));
  await root.locator('[data-sl=copy]').click();
  const share=await page.evaluate(()=>window.shared);
  expect(share).toContain('60/60');
  expect(share).not.toContain('Luck');
  await page.reload();
  await root.locator('[data-sl=practice]').click();
  await expect(root.locator('#sl-time')).toHaveText('Practice');
  await root.locator('[data-sl=hint]').click();
  await expect(root.locator('.sl-options button')).toHaveCount(3);
  await root.locator('#sl-answer').fill('Andrew Luck');
  await root.locator('button[type=submit]').click();
  await expect(root.locator('.sl-score b')).toHaveText('5');
  for(let i=0;i<4;i++){
    await root.locator('[data-sl=next]').click();
    await root.locator('[data-sl=pass]').click();
  }
  await expect(root.locator('.arc-result')).toHaveCount(0);
  await root.locator('[data-sl=daily]').click();
  await expect(root.locator('.sl-score b')).toHaveText('60');
  const profile=await page.evaluate(()=>window.MffArcade.profile());
  expect(profile.xp).toBe(40);
  expect(profile.daily.sleepers).toBe('2026-12-18');
  expect(profile.best.sleepers).toBe(60);
});
test('Daily Sleepers expires on the clock, rejects repeats and keeps a narrow layout',async({page})=>{
  await page.goto('/#games-sleepers');
  const root=page.locator('#gamesSleepers');
  await root.locator('[data-sl=start]').click();
  for(const name of ['Andrew Luck','Jeremy Hill','Calvin Johnson','Dwayne Allen']){
    await root.locator('#sl-answer').fill(name);
    await root.locator('button[type=submit]').click();
    await root.locator('[data-sl=next]').click();
  }
  await root.locator('#sl-answer').fill('Calvin Johnson');
  await root.locator('button[type=submit]').click();
  await expect(root.locator('.sl-message')).toContainText('Already in your lineup');
  expect(await root.evaluate(el=>el.scrollWidth<=el.clientWidth+1)).toBe(true);
  await page.clock.fastForward(91000);
  await expect(root.locator('details').last()).toContainText('Time ran out');
  await expect(root.locator('.arc-result')).toHaveCount(1);
  // The site reloads the active Game Room when the Eastern date changes.
  await Promise.all([page.waitForEvent('domcontentloaded'),page.clock.fastForward(86400000)]);
  await expect(root.locator('[data-sl=start]')).toBeVisible();
  expect(await page.evaluate(()=>window.MffArcade.day)).toBe('2026-12-19');
  await root.locator('[data-sl=start]').click();
  await expect(root.locator('h3')).toHaveText('25+ passing TDs');
});
test('Daily Sleepers keeps the clock on reload and explains a missed pick',async({page})=>{
  await page.goto(url);
  const game=page.locator('#gamesSleepers');
  await game.locator('[data-sl=start]').click();
  await page.clock.fastForward(31000);
  await page.reload();
  await expect(game.locator('#sl-time')).toHaveText(/^0:[45]\d$/);
  await game.locator('#sl-answer').fill('Sam Darnold');
  await game.locator('button[type=submit]').click();
  await expect(game.locator('h3')).toHaveText('Missed the mark');
  await expect(game.locator('.sl-break')).toContainText('One answer was');
  await expect(game.locator('.sl-score b')).toHaveText('0');
  await game.locator('[data-sl=next]').click();
  await page.click('#arcBack');
  await page.click('[data-games-tab=clock]');
  await page.clock.fastForward(91000);
  await expect(page.locator('#arcMode')).toBeVisible();
  await expect(page.locator('#arcMode')).toContainText('Free play');
});
