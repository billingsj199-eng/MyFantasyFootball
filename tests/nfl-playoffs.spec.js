const {test, expect} = require('@playwright/test');

// NFL playoffs page (#playoffs). Every number is made up here, so the daily file cannot change the result:
// 40 receivers of two teams that meet in the first round, one quarterback each, and a third team with the bye.
const all = v => [v-1, v, v-2];                                       // half, ppr, std
const TEAMS = {
  BUF: {rec:'14-3', made:1, seed:[1,0,0,0,0,0,0], rounds:[0,1,.7,.5], title:.3, games:2.2, opp:[[],[['KC',1,.6],['CIN',1,.4]],[['DEN',1,.7]],[['SF',2,.5]]]},
  KC:  {rec:'12-5', made:1, seed:[0,1,0,0,0,0,0], rounds:[1,.6,.2,.1], title:.05, games:1.9, opp:[[['CIN',1,1]],[['BUF',0,.6]],[['DEN',1,.2]],[['SF',2,.1]]]},
  CIN: {rec:'10-7', made:1, seed:[0,0,0,0,0,0,1], rounds:[1,.4,.1,.05], title:.02, games:1.55, opp:[[['KC',0,1]],[['BUF',0,.4]],[['DEN',0,.1]],[['SF',2,.05]]]},
};
const man = (t, p, r) => { const c = TEAMS[t].rounds, tot = [0,1,2].map(f => r.reduce((s,v,k) => s + (v ? c[k]*all(v)[f] : 0), 0)), g = r.reduce((s,v,k) => s + (v ? c[k] : 0), 0);
  return {t, p, g:+g.toFixed(2), pg:tot.map(v => +(v/g).toFixed(1)), tot:tot.map(v => +v.toFixed(1)), r:r.map(v => v ? all(v) : 0)}; };

// Opens the page with real names standing in for the men; returns them.
async function open(page, {results=[], premium=true, view={}}={}) {
  await page.route('https://**/*', route => route.abort());
  await page.addInitScript(premium => { localStorage.setItem('mff_seen_intro','1'); if (premium) localStorage.setItem('jb_premium', JSON.stringify({expires:Date.now()+864e5})); }, premium);
  let doc = null;
  await page.route('**/data/playoff_proj_2026.json*', route => route.fulfill({json:doc}));
  await page.goto('/#rankings');
  await page.waitForFunction(() => window.switchPage && document.querySelector('#tbody tr .player-cell'));
  const n = await page.evaluate(() => {
    const on = s => D.filter(d => d.s===s && d.t && d.t!=='FA' && !d._retired && !d._isDevy);
    const wr = on('WR'), late = wr.find(d => / (Jr\.|III|II)$/.test(d.n));      // the sims leave such an ending out
    return {wr:wr.filter(d => d!==late).slice(0,40).map(d => d.n), qb:on('QB').slice(0,3).map(d => d.n), late:late.n};
  });
  const players = {};
  n.wr.forEach((name,i) => { players[name] = man(i%2 ? 'KC' : 'CIN', 'WR', [25-i/2, 24-i/2, 23-i/2, 22-i/2]); });
  n.qb.forEach((name,i) => { players[name] = man(['BUF','KC','CIN'][i], 'QB', i ? [20-i,20-i,20-i,20-i] : [0,22,22,22]); });
  players[n.late.replace(/ (Jr\.|III|II)$/, '')] = man('BUF', 'WR', [0,20,20,0]);     // not expected to play in the Super Bowl
  players.DST_BUF = man('BUF', 'DST', [0,7,7,7]);
  doc = {season:2026, updated:'2027-01-13T15:00:00Z', week:19, open:0, sims:20000, results, players, teams:TEAMS,
    dates:[['2027-01-16T05:00Z','2027-01-18T05:00Z'],['2027-01-23T05:00Z','2027-01-24T05:00Z'],['2027-01-31T05:00Z','2027-01-31T05:00Z'],[]]};
  await page.evaluate(() => switchPage('playoffs'));
  await expect(page.locator('.po-t tbody tr').first()).toBeVisible();
  return n;
}
const pick = (page, what, value) => page.click(`#poRoot [data-${what}="${value}"]`);
const line = (page, name) => page.locator('.po-t tbody tr', {has:page.locator('.po-l', {hasText:name})});

test('the total counts every round by the chance to play it, and a click opens the card', async ({page}) => {
  const n = await open(page), qb = line(page, n.qb[0]);
  // 22 points x (1 + .7 + .5) rounds; the bye week adds nothing
  await expect(qb.locator('.po-tot')).toHaveText('48.4');
  await expect(qb.locator('.po-rk')).toHaveText('QB1');
  await expect(qb.locator('td').nth(6)).toHaveText('Bye100%');
  await expect(qb.locator('td').nth(8)).toHaveText('22.070%');
  // the site's own spelling of a name, and a round he is not expected to play
  const late = line(page, n.late);
  await expect(late.locator('.po-tot')).toHaveText('34.0');
  await expect(late.locator('td').nth(9)).toHaveText('–');
  await pick(page, 'fmt', 'std');
  await expect(qb.locator('.po-tot')).toHaveText('44.0');
  await pick(page, 'pos', 'DST');
  await expect(page.locator('.po-t tbody tr')).toHaveCount(1);
  await expect(page.locator('.po-t tbody .po-l').first()).toHaveText('Buffalo Bills D/ST');
  await pick(page, 'pos', 'QB');
  await qb.locator('.po-man').click();
  expect(await page.evaluate(() => window._cardOpenD && window._cardOpenD.n)).toBe(n.qb[0]);
});

test('one round: points if he plays, the chance, the opponent, and the score once it is played', async ({page}) => {
  const n = await open(page, {results:[[0,'KC','CIN',20,27]]});
  await pick(page, 'round', 0);
  await expect(page.locator('.po-sub')).toContainText('Jan 16–18');
  await expect(page.locator('.po-sub')).toContainText('This round is over');
  await expect(line(page, n.wr[0]).locator('td').last()).toHaveText('@KCW 27–20');
  await expect(line(page, n.wr[1]).locator('td').last()).toHaveText('CINL 20–27');
  await pick(page, 'round', 1);
  const row = line(page, n.qb[0]);
  await expect(row.locator('td').nth(3)).toHaveText('22.0');
  await expect(row.locator('td').nth(4)).toHaveText('100%');
  await expect(row.locator('td').last()).toHaveText('KC60%');
  await pick(page, 'view', 'teams');
  await expect(page.locator('.po-t tbody tr').last()).toHaveClass('po-out');       // Kansas City lost
  await expect(page.locator('.po-t tbody tr').last()).toContainText('12-5 · out');
  await pick(page, 'team', 'CIN');
  await expect(page.locator('.po-t tbody tr')).toHaveCount(21);                     // his 20 receivers and the quarterback
});

test('free visitors see the top 36 and the top 12 of a position', async ({page}) => {
  await open(page, {premium:false});
  await expect(page.locator('.po-t tbody tr')).toHaveCount(36);
  await expect(page.locator('.po-wall')).toContainText('playoff projection');
  await pick(page, 'pos', 'WR');
  await expect(page.locator('.po-t tbody tr')).toHaveCount(12);
  await pick(page, 'pos', 'QB');
  await expect(page.locator('.po-t tbody tr')).toHaveCount(3);
  await expect(page.locator('.po-wall')).toHaveCount(0);                             // nothing held back
});

test('a phone shows it without sideways scrolling, whatever the round', async ({page}) => {
  await page.setViewportSize({width:360, height:740});
  await open(page);
  for (const [what, value] of [['round',-1],['round',0],['round',3],['view','teams']]) {
    await pick(page, what, value);
    expect(await page.evaluate(() => [document.documentElement.scrollWidth-innerWidth, ...[...document.querySelectorAll('.po-t td, .po-t th')].filter(e => e.offsetWidth).map(e => Math.ceil(e.getBoundingClientRect().right)-innerWidth)].filter(v => v>0))).toEqual([]);
  }
});

test('the links show from December to the Super Bowl only', async ({page}) => {
  await page.route('https://**/*', route => route.abort());
  await page.addInitScript(() => localStorage.setItem('mff_seen_intro','1'));
  for (const [day, shown] of [['2027-01-20',true],['2027-03-10',false]]) {
    await page.clock.setFixedTime(new Date(day+'T15:00:00Z'));
    await page.goto('/?d='+day+'#home');
    await page.waitForFunction(() => window._openCmdK && document.querySelector('#playoffTab'));
    expect(await page.evaluate(() => ['.nav-btn[data-page=playoffs]','#playoffTab'].map(s => getComputedStyle(document.querySelector(s)).display!=='none'))).toEqual([shown,shown]);
    await page.evaluate(() => window._openCmdK());
    await page.fill('#cmdkInput','nfl playoffs');
    await expect(page.locator('#cmdkResults')).toContainText(shown ? 'Playoff projections' : /No |Nothing|^$/);
    await page.keyboard.press('Escape');
  }
});
