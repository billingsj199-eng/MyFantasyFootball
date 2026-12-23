const {test, expect} = require('@playwright/test');

// CONSENSUS · WEEKLY averages each source's ranking of a position. Sportsbook lines and
// stand-in sim numbers exist for only a few players, so neither may act as a full list.
// Every number is made up here, so the daily data files cannot change the result.
test.beforeEach(async ({page}) => {
  await page.route('https://**/*', route => route.abort());
  await page.addInitScript(() => localStorage.setItem('mff_seen_intro','1'));
  await page.goto('/#rankings');
  await page.waitForFunction(() => window.BETTING_2026 && window.SIM_PROJ_2026 && window._consensusWeeklyMeta);
});

// Thirty players at one position, projected 20, 19.5, 19 … 5.5 by two outside sources, plus one
// man none of them lists. Returns the position's order under each scoring format.
async function rank(page, pos, {lines={}, sim, standIn=false}={}) {
  return page.evaluate(({pos,lines,sim,standIn}) => {
    const wk = window._weeklyActiveWeek = 16;
    const men = D.filter(d => d.s===pos && d.t && !d._retired && clayLookup(d.n)).slice(0,31);
    const extra = men.pop(), players = {}, simRows = {}, props = {};
    // Forget this week's real absences and stand-ins.
    for (const d of D) {
      d.inj = '';
      d._qbOutWeek = d._skillOutWeek = d._kReplacement = d._qbReplacement = d._roleWeek = d._qbSimName = d._roleName = undefined;
    }
    men.forEach((d,i) => {
      const v = 20-i/2;
      players[d.n] = {h:v,p:v,s:v,e:[v,v,v]};
      if (sim) simRows[d.n] = [v,v,v,20,20];
    });
    if (sim) simRows[extra.n] = [sim,sim,sim,20,20];
    if (standIn) extra[pos==='QB' ? '_qbReplacement' : '_roleWeek'] = wk;
    for (const [who,rec] of Object.entries(lines)) props[(who==='extra' ? extra : men[who]).n] = rec;
    window._weeklyAssumedOut = window._weeklyActivated = () => false;
    window.WEEKLY_PROJ = {week:wk, players};
    window.SIM_PROJ_2026 = {season:2026, currentWeek:wk, weeks:{[wk]:simRows}, teamOf:{}};
    window.BETTING_2026.weeklyProps = {[wk]:props};
    const out = {};
    for (const fmt of ['ppr','half','std']) {
      rankingScoringFmt = fmt;
      const order = window._computeConsensusWeekly().map(i => D[i]).filter(d => d.s===pos);
      const got = window._consensusWeeklyProj;
      out[fmt] = {
        others: order.filter(d => men.includes(d)).map(d => men.indexOf(d)),
        points: order.filter(d => got[d.n]).map(d => got[d.n].v),
        place: order.indexOf(extra)+1,
        extra: got[extra.n] ? got[extra.n].pts : null,
        fifth: got[men[4].n]
      };
    }
    return out;
  }, {pos,lines,sim,standIn});
}

const inOrder = Array.from({length:30},(_,i)=>i);
// A long shot to score and nothing else, as the books post for deep bench players.
const longShot = {DK:{atd:2500,atd2:20000}, FD:{atd:3500}, UD:{atd:2400,rrtd:.5}};

test('touchdown odds alone are not a projection', async ({page}) => {
  for (const pos of ['RB','WR','TE']) {
    const got = await rank(page,pos,{lines:{extra:longShot, 4:longShot}});
    for (const [fmt,r] of Object.entries(got)) {
      const label = pos+' '+fmt;
      expect(r.extra,label).toBeNull();             // no points, so the page shows a dash
      expect(r.place,label).toBeGreaterThan(30);    // behind everyone somebody projects
      expect(r.others,label).toEqual(inOrder);
      expect(r.fifth.pts,label).toEqual({Sleeper:18,ESPN:18});
      expect(r.fifth.posRank,label).toBe(5);
    }
  }
});

test('a lone book line is placed among the whole position', async ({page}) => {
  const small = {DK:{rec:1.5,rcy:14.5,atd:900}, UD:{rec:1.5,rcy:14.5}};
  const big = {DK:{rec:8.5,rcy:104.5,atd:-120}, UD:{rec:8.5,rcy:104.5}};
  for (const pos of ['RB','WR','TE']) {
    for (const [fmt,r] of Object.entries(await rank(page,pos,{lines:{extra:small}}))) {
      const label = pos+' '+fmt;
      expect(r.extra['Books (UD/DK)'],label).toBeGreaterThan(1);
      expect(r.place,label).toBeGreaterThan(15);
      expect(r.others,label).toEqual(inOrder);
      // All 31 still read from the most projected points to the fewest.
      expect(r.points,label).toHaveLength(31);
      expect(r.points,label).toEqual([...r.points].sort((a,b)=>b-a));
    }
    // A full line for a big game still counts for what it is.
    const star = (await rank(page,pos,{lines:{extra:big}})).ppr;
    expect(star.extra['Books (UD/DK)'],pos).toBeGreaterThan(20);
    expect(star.place,pos).toBe(1);
  }
  // With other sources as well, the line is one more vote: 18 and 18 plus a lower book number.
  const got = (await rank(page,'WR',{lines:{4:small}})).ppr.fifth;
  expect(got.pts).toMatchObject({Sleeper:18,ESPN:18});
  expect(got.pts['Books (UD/DK)']).toBeGreaterThan(1);
  expect(got.v).toBeLessThan(18);
  expect(got.posRank).toBeGreaterThan(5);
});

test('a stand-in with only a sim number is placed among the whole position', async ({page}) => {
  for (const pos of ['QB','RB','WR','TE']) {
    for (const [fmt,r] of Object.entries(await rank(page,pos,{sim:12.2,standIn:true}))) {
      const label = pos+' '+fmt;
      expect(r.extra,label).toEqual({'Sim Lab':12.2});
      expect(r.others,label).toEqual(inOrder);
      expect(r.place,label).toBe(17);   // 16 players at 20 … 12.5 are ahead of him
    }
  }
});
