const {test,expect}=require('@playwright/test');

test.use({viewport:{width:375,height:790},hasTouch:true,isMobile:true,serviceWorkers:'block'});
test.beforeEach(async({page})=>{
  await page.addInitScript(()=>localStorage.setItem('mff_seen_intro','1'));
  await page.route('**/*',r=>['127.0.0.1','localhost'].includes(new URL(r.request().url()).hostname)?r.continue():r.abort());
});
test('Custom trivia validates a manual quiz, persists edits and keeps daily XP separate',async({page})=>{
  await page.goto('/?categories=1#games-trivia');
  const editor=page.locator('.tq-custom');
  await editor.locator('[data-new=write]').click();
  await page.fill('#tcTitle','League trivia');
  await editor.locator('textarea').fill('Best group chat name?');
  await editor.locator('[data-choice="0"]').fill('Birds');
  await editor.locator('[data-choice="1"]').fill('birds ');
  await editor.locator('[data-save]').click();
  await expect(editor.getByRole('alert')).toContainText('different');
  await editor.locator('[data-choice="1"]').fill('Cats <b>2</b>');
  await editor.locator('[name=correct]').nth(1).check();
  await editor.locator('#tcNote').fill('Four votes in the final.');
  await editor.locator('[data-preview]').click();
  await editor.getByText('Cats <b>2</b>',{exact:true}).click();
  await expect(editor.locator('.right.tq-card')).toHaveCount(1);
  await expect(editor.locator('.tq-feedback')).toContainText('Four votes');
  await editor.locator('.tq-feedback button').click();
  await expect(editor).toContainText('1 of 1 correct');
  await editor.locator('[data-return]').click();
  await editor.locator('[data-save]').click();
  await page.reload();
  await editor.getByText('Edit',{exact:true}).click();
  await expect(page.locator('#tcTitle')).toHaveValue('League trivia');
  await page.fill('#tcTitle','League history');
  await editor.locator('[data-save]').click();
  await expect(editor.locator('.tc-list')).toHaveCount(1);
  await editor.locator('[data-play]').click();
  await expect(editor).toContainText('League history');
  await page.getByRole('button',{name:'Quick quiz'}).click();
  await expect(page.locator('.tq-standard .tq-card')).toHaveCount(4);
  expect(await page.evaluate(()=>MffArcade.profile().xp)).toBe(0);
});
test('Custom trivia generates historical and modern questions without ties',async({page})=>{
  await page.goto('/?categories=1#games-trivia');
  await page.locator('[data-demo]').click();
  await page.locator('#tcStats [name=min]').selectOption('1980');
  await page.locator('#tcStats [name=end]').selectOption('1989');
  await page.locator('#tcStats [name=position]').selectOption('QB');
  await page.locator('#tcStats [name=metric]').selectOption('py');
  await page.locator('#tcStats [type=submit]').click();
  await expect(page.locator('.tc-tabs button')).toHaveCount(5);
  await page.locator('[data-stats]').click();
  await page.locator('#tcStats [name=min]').selectOption('2018');
  await page.locator('#tcStats [name=end]').selectOption('2025');
  await page.locator('#tcStats [name=dir]').selectOption('fewest');
  await page.locator('#tcStats [type=submit]').click();
  await expect(page.locator('.tc-tabs button')).toHaveCount(10);
  await page.locator('[data-save]').click();
  const list=await page.evaluate(()=>JSON.parse(localStorage.getItem('mff_custom_trivia_v1')));
  for(const [i,q] of list[0].questions.entries()){
    const values=q.players.map(p=>p.value);
    expect(new Set(values).size).toBe(4);
    expect(new Set(q.players.map(p=>p.name)).size).toBe(4);
    expect(q.players.every(p=>p.pos==='QB' && (i<5?p.yr<1990:p.yr>=2018))).toBe(true);
    expect(values[q.correct]).toBe(i<5?Math.max(...values):Math.min(...values));
  }
});
test('Historical Gemini illustrations match the player era and decode',async({page})=>{
  await page.goto('/#games-trivia');
  await page.waitForSelector('.tq-standard .tq-card');
  const info=await page.evaluate(async()=>{
    const portraits=Object.entries(window.TRIVIA_PORTRAITS).flatMap(([name,record])=>
      (Array.isArray(record[0])?record:[record]).map(r=>[name,r]));
    const broken=[];
    for(let i=0;i<portraits.length;i+=12)await Promise.all(portraits.slice(i,i+12).map(async([name,[file,start,end]])=>{
      const img=new Image();img.src=window._triviaPortrait(name,start);
      try{await img.decode();if(!img.src.includes(file)||!img.naturalWidth)broken.push(name)}catch{broken.push(name)}
      if(window._triviaPortrait(name,end+1).includes(file))broken.push(name);
    }));
    return {count:portraits.length,broken,old:window._triviaPortrait('Mike Thomas',1975),newer:window._triviaPortrait('Mike Thomas',2010)};
  });
  expect(info.count).toBeGreaterThanOrEqual(813);
  expect(info.broken).toEqual([]);
  expect(info.old).toContain('mike-thomas-WAS');
  expect(info.newer).toContain('JAX');
});
test('Poll preview uses both trade sides and all Start/Sit choices without exposing an account',async({page})=>{
  await page.goto('/#trade');
  for(const [side,name] of [['A','Jaxon Smith'],['A','McCaffrey'],['B','Bijan Robin']]){
    await page.fill('#tradeSearch'+side,name);
    await page.locator('#tradeDrop'+side+'.show .trade-drop-item').first().click();
  }
  await page.click('#tradePollBtn');
  const modal=page.locator('.mff-poll');
  await expect(modal.locator('.fp-option')).toHaveCount(2);
  await expect(modal.locator('.fp-option').first()).toContainText(' + ');
  await expect(modal.locator('.fp-option').last()).toContainText('Bijan');
  await modal.locator('.fp-top button').click();
  await page.evaluate(()=>{localStorage.setItem('mff_startsit',JSON.stringify(['Josh Allen','Lamar Jackson','Jalen Hurts']))});
  await page.goto('/?test=ss#startsit');
  await page.locator('#sstFmt [data-fmt=half]').click();
  await page.click('#sstPollBtn');
  await expect(modal.locator('.fp-option')).toHaveCount(3);
  await expect(modal).toContainText('Half PPR');
  await expect(modal).toContainText('Jalen Hurts');
  expect(await modal.evaluate(n=>n.scrollWidth<=n.clientWidth+1)).toBe(true);
});
test('Name that player runs five illustrated clues without repeating the answer or giving daily XP',async({page})=>{
  await page.goto('/?categories=1#games-trivia');
  const editor=page.locator('.tq-custom');
  await editor.locator('[data-legends]').click();
  const pictures=new Set();
  for(let i=0;i<5;i++){
    const clue=editor.locator('.tc-clue img');
    await expect(clue).toBeVisible();
    const src=await clue.getAttribute('src');
    expect(src).toMatch(/^headshots\/384\/.+\.webp$/);
    pictures.add(src);
    const cards=editor.locator('.tc-names .tq-card');
    await expect(cards).toHaveCount(4);
    expect(new Set(await cards.locator('strong').allTextContents()).size).toBe(4);
    await cards.first().click();
    await expect(editor.locator('.tq-card.right')).toHaveCount(1);
    await editor.locator('.tq-feedback button').click();
  }
  expect(pictures.size).toBe(5);
  await expect(editor).toContainText('of 5 correct');
  expect(await page.evaluate(()=>MffArcade.profile().xp)).toBe(0);
});
test('Illustrated stat categories show a matched Gemini portrait for every choice',async({page})=>{
  await page.goto('/?categories=1#games-trivia');
  await page.locator('[data-new=stat]').click();
  const f=page.locator('#tcStats');
  await f.locator('[name=min]').selectOption('1970');
  await f.locator('[name=end]').selectOption('2005');
  await f.locator('[name=pool]').selectOption('illustrated');
  await f.locator('[type=submit]').click();
  await page.locator('[data-preview]').click();
  const editor=page.locator('.tq-custom');
  for(let i=0;i<5;i++){
    await expect(editor.locator('.tc-icon img[src^="headshots/384/"]')).toHaveCount(4);
    await editor.locator('.tq-card').first().click();
    await editor.locator('.tq-feedback button').click();
  }
  await expect(editor).toContainText('of 5 correct');
});
test('Historical franchises include their PFR aliases',async({page})=>{
  await page.goto('/?categories=1#games-trivia');
  await page.locator('[data-new=stat]').click();
  const f=page.locator('#tcStats');
  await f.locator('[name=min]').selectOption('1970');
  await f.locator('[name=end]').selectOption('1998');
  await f.locator('[name=team]').selectOption('GB');
  await f.locator('[name=count]').selectOption('1');
  await f.locator('[type=submit]').click();
  await page.locator('[data-preview]').click();
  await expect(page.locator('.tq-custom .tq-card strong')).toHaveText([/GNB$/, /GNB$/, /GNB$/, /GNB$/]);
});
test('Custom trivia round trips a quiz file without overwriting a category or accepting invalid data',async({page})=>{
  await page.goto('/?categories=1#games-trivia');
  const editor=page.locator('.tq-custom');
  const input=editor.locator('input[type=file]');
  await input.setInputFiles({name:'bad.json',mimeType:'application/json',buffer:Buffer.from('{"version":1,"questions":[]}')});
  await expect(editor.getByRole('alert')).toContainText('Could not open');
  await editor.locator('[data-demo]').click();
  await editor.locator('#tcStats [type=submit]').click();
  const downloading=page.waitForEvent('download');
  await editor.locator('[data-download]').click();
  const download=await downloading;
  const file=await download.path();
  await editor.locator('[data-save]').click();
  await input.setInputFiles(file);
  await expect(editor.locator('[data-q]')).toHaveCount(5);
  await editor.locator('[data-save]').click();
  await expect(editor.getByRole('alert')).toContainText('That name is taken');
  await editor.locator('#tcTitle').fill('League copy');
  await editor.locator('[data-save]').click();
  await expect(editor.locator('.tc-list')).toHaveCount(2);
});
