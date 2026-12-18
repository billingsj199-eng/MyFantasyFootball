const { test,expect }=require('@playwright/test');
test.beforeEach(async ({page})=>{
  await page.route('https://**/firebasejs/**',r=>r.fulfill({body:'',contentType:'application/javascript'}));
  await page.setViewportSize({width:320,height:812});
  await page.addInitScript(()=>localStorage.setItem('mff_seen_intro','1'));
  await page.goto('/');
  await expect(page.locator('#pageHome')).toHaveClass(/active/);
});
async function connected(page,linked=true) {
  await page.evaluate(linked=>{
    window._authCurrentUser={uid:'poll-test'};
    window.calls=[];
    const community=async(data)=>{
      calls.push(data);
      if(data.op==='post')return {data:{id:'123456789012345678'}};
      if(data.op==='link')linked=true;
      return {data:{linked,name:'footballfan',board:false,roles:['dynasty'],panel:'1583475680497242204'}};
    };
    window.firebase={app:()=>({functions:()=>({httpsCallable:()=>community})})};
  },linked);
}
async function fits(page) {
  for(const width of [320,390,1440]){
    await page.setViewportSize({width,height:750});
    expect(await page.locator('.mff-dc').evaluate(el=>el.scrollWidth<=el.clientWidth+1&&el.getBoundingClientRect().right<=innerWidth)).toBe(true);
    expect(await page.locator('.dc-asset b').evaluateAll(totals=>totals.every(n=>
      n.offsetHeight<=Math.ceil(parseFloat(getComputedStyle(n).lineHeight)) && n.scrollWidth<=n.clientWidth+1))).toBe(true);
    if(process.env.MFF_COMMUNITY_SHOTS)await page.screenshot({path:process.env.MFF_COMMUNITY_SHOTS+'/'+test.info().title.split(' ')[0]+width+'.png'});
  }
}
test('Start polls refresh the choices, exclude baselines and require confirmation',async({page})=>{
  await page.evaluate(()=>switchPage('startsit'));
  const button=page.locator('#sstDiscord');
  await expect(button).toBeHidden();
  await page.locator('#sstSuggestions button').first().click();
  await page.locator('#sstFmt [data-fmt=half]').click();
  await connected(page);
  await button.click();
  await expect(page.locator('.dc-meta')).toContainText('Half PPR');
  await expect(page.locator('.dc-choice')).toHaveCount(2);
  await expect(page.locator('.dc-choice a[href*="?player="]')).toHaveCount(2);
  await expect(page.locator('.dc-choice small').first()).toContainText(/projected pts|Bye week|Out/);
  await expect(page.locator('.dc-who')).toContainText('footballfan');
  await fits(page);
  await page.keyboard.press('Escape');
  await expect(page.locator('.mff-dc')).toHaveCount(0);
  expect(await page.evaluate(()=>calls.map(x=>x.op))).toEqual(['status']);
  await button.click();
  await page.locator('.dc-hours select').selectOption('1');
  await page.getByRole('button',{name:'Post poll'}).click();
  await expect(page.locator('.dc-main')).toHaveAttribute('href',/1583461636059172944\/123456789012345678$/);
  expect(await page.evaluate(()=>calls.at(-1).input)).toMatchObject({kind:'start',format:'half',hours:1});
  await page.keyboard.press('Escape');
  await page.locator('#sstClear').click();
  await expect(button).toBeHidden();
});
test('Trade polls include full packages and no private data',async({page})=>{
  await page.evaluate(()=>switchPage('trade'));
  await page.waitForFunction(()=>window._chunkLoaded('trade'));
  await page.locator('[data-tmode=dynastysf]').click();
  const button=page.locator('#tradeDiscord');
  for(const [side,name] of [['A','Bijan Robin'],['B','Gibbs'],['B','Jaxon Smith']]){
    const search=page.locator('#tradeSearch'+side);
    await search.fill(name);
    const first=page.locator('#tradeDrop'+side+'.show .trade-drop-item').first();
    await expect(first).toBeVisible();
    await first.scrollIntoViewIfNeeded();
    await first.click();
    await expect(search).toHaveValue('',{timeout:2200});
    if(side==='A')await expect(button).toBeHidden();
  }
  await page.locator('#tradePicksA [data-round="1st"]').click();
  await page.locator('#tradeSlotPop [data-slot=early]').click();
  await connected(page);
  await button.click();
  await expect(page.locator('.dc-choice').first()).toContainText('Early 1st');
  await expect(page.locator('.dc-choice').last()).toContainText('Jaxon Smith');
  const labels=await page.locator('.dc-side').allTextContents();
  expect(labels[0]).toMatch(/^Side A · Robinson \+ 20\d\d Early 1st · \d+$/);
  expect(labels[1]).toMatch(/^Side B · Gibbs \+ Smith-Njigba · \d+$/);
  await expect(page.locator('.dc-who')).toContainText('footballfan');
  await fits(page);
  await page.getByRole('button',{name:'Post poll'}).click();
  await expect(page.locator('.dc-main')).toHaveAttribute('href',/1583461645211013140\/123456789012345678$/);
  const input=await page.evaluate(()=>calls.at(-1).input);
  expect(Object.keys(input).sort()).toEqual(['a','b','format','hours','kind','stats']);
  expect(input.stats.totals.every(Number.isInteger)).toBe(true);
  expect(labels.map(label=>Number(label.split(' · ').pop()))).toEqual(input.stats.totals);
  expect(input.stats.sides[1][1].value).toBeGreaterThan(0);
  expect(JSON.stringify(input)).not.toMatch(/leagueId|teamName|rosterId|original/);
});
test('Discord links open the player and restore the exact trade for a guest',async({page})=>{
  const {build}=require('../community-format');
  const name="Ja'Marr Chase";
  const trade=build({kind:'trade',format:'dynasty',a:[name,'2027 Mid 1st','2027 1.04'],b:['Drake London'],hours:1,
    stats:{source:'mff',totals:[210,140],sides:[[{value:110},{value:60},{value:50}],[{value:140}]]}
  },new Set([name,'Drake London']));
  const local=url=>url.replace('https://www.myfantasyfootball.co/','/');
  await page.goto(local(trade.groups[0].items[0].url));
  await expect(page.locator('#playerCard')).toBeVisible();
  await expect(page.locator('#playerCard')).toContainText(name);
  await page.goto(local(trade.url));
  await expect(page.locator('#pageTrade')).toHaveClass(/active/);
  await expect(page.locator('#tradePlayersA')).toContainText(name);
  await expect(page.locator('#tradePlayersA')).toContainText('2027 Mid 1st');
  await expect(page.locator('#tradePlayersA')).toContainText('2027 1.04');
  await expect(page.locator('#tradePlayersB')).toContainText('Drake London');
  await expect(page.locator('[data-tmode=dynasty]')).toHaveClass(/active/);
  await expect(page.locator('[data-tsrc=consensus]')).toHaveClass(/active/);
});
test('Game score lets a guest preview, then pair without publishing',async({page})=>{
  const preview=()=>page.evaluate(()=>MffCommunity.open({kind:'score',game:'blindrank',score:8}));
  await preview();
  await expect(page.locator('.dc-score')).toHaveText('8/10');
  await expect(page.locator('.dc-main')).toHaveText('Sign in');
  await page.keyboard.press('Escape');
  await connected(page,false);
  await preview();
  await expect(page.getByRole('link',{name:/Get code in Discord/})).toHaveAttribute('href',/1583461603737604126\/1583475680497242204$/);
  await page.getByLabel('Discord connection code').fill('TEST');
  await page.getByText('Check code').click();
  await page.getByText('Connect @footballfan').click();
  await expect(page.getByText('Post score')).toBeVisible();
  expect(await page.evaluate(()=>calls.map(x=>x.op))).toEqual(['status','inspect','link']);
});
