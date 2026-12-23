const {test, expect} = require('@playwright/test');

// A fill-in or a role change that lands after a weekly board was saved is placed on it automatically.
// Every number is made up here, so the daily data files cannot change the result.
test.beforeEach(async ({page}) => {
  await page.route('https://**/*', route => route.abort());
  await page.addInitScript(() => localStorage.setItem('mff_seen_intro','1'));
  await page.goto('/#rankings');
  await page.waitForFunction(() => window.BETTING_2026 && window.SIM_PROJ_2026 && window._consensusWeeklyMeta);
});

// Jack's saved order at one position, as each man's points this week. His favorite has a bad week,
// and the second man is ruled out but keeps his spot. The rest run 20 down to 7, then 5 to 2.
const SAVED = [6,0,20,19,18,17,16,15,14,13,12,11,10,9,8,7,5,4,3,2];

// Adds fill-ins to that board: {pts, at} puts one at that index of the saved order, no `at` leaves him
// off it (a new kicker) or last on it (everyone else). Returns the men who play, in board order.
async function place(page, pos, fillIns, {standIn=true, ver='jacks'}={}) {
  return page.evaluate(({pos,fillIns,standIn,ver,SAVED}) => {
    const wk = window._weeklyActiveWeek = 16;
    window._weeklyScheduleWeek = () => wk;
    window._weeklyAssumedOut = window._weeklyActivated = () => false;
    _kickSubs.length = _qbSubs.length = _skillMoves.length = 0;
    for (const d of D) {
      d.inj = '';
      d._qbOutWeek = d._skillOutWeek = d._kOutWeek = d._kWeekOnly = d._qbWeekOnly = undefined;
      d._kReplacement = d._qbReplacement = d._roleWeek = d._qbSimName = d._roleName = undefined;
    }
    const men = D.filter(d => d.s===pos && d.t && !d._retired && clayLookup(d.n)).slice(0,SAVED.length+fillIns.length);
    const subs = men.splice(SAVED.length), rows = {}, row = v => [v,v,v,v ? 20 : null,v ? 20 : null];
    for (const d of D) if (d.s===pos) rows[d.n] = row(0);
    men.forEach((d,i) => rows[d.n] = row(SAVED[i]));
    subs.forEach((d,i) => rows[d.n] = row(fillIns[i].pts));
    // Only the spot is under test, so both paths read these points directly.
    window.SIM_PROJ_2026 = {currentWeek:wk, weeks:{[wk]:rows}};
    window._weeklyProjPprOf = d => rows[d.n]?.[1] ?? null;
    if (standIn) for (const d of subs) {
      if (pos==='K') { d._kReplacement = wk; _kickSubs.push({starter:men[1], sub:d}); }
      else if (pos==='QB') { d._qbReplacement = wk; _qbSubs.push(d); }
      else { d._roleWeek = wk; _skillMoves.push({d, id:'X|Out|'+d.n}); }
    }
    const order = men.slice();
    subs.forEach((d,i) => { if (fillIns[i].at != null) order.splice(fillIns[i].at,0,d); });
    const rest = versionBoards.jacks.redraft.map(i => D[i]).filter(d => !men.includes(d) && !subs.includes(d));
    const late = pos==='K' ? [] : subs.filter((d,i) => fillIns[i].at == null);
    const owned = {QB:true,RB:true,WR:true,TE:true,K:true,DST:true,FLEX:true};
    window._mineCustomWeekly = {[wk]:true};
    window._weeklySaved[ver] = {_week:wk, _ownedPos:Object.keys(owned), _order:[...order,...rest,...late].map(d => d.n)};
    window._weeklySessionBoards[ver] = {};
    window._weeklyOwnedPos[ver] = {[wk]:owned};
    window._weeklyReconcileBoard(ver);
    const board = versionBoards[ver].weekly.map(i => D[i]).filter(d => d.s===pos && rows[d.n][1] > 0);
    return {points:board.map(d => rows[d.n][1]), spots:subs.map(d => board.indexOf(d)+1)};
  }, {pos,fillIns,standIn,ver,SAVED});
}

const playing = SAVED.filter(v => v);
const without = (list, ...pts) => list.filter(v => !pts.includes(v));

test('a fill-in lands where his projection belongs, not at the top of a hand-ranked list', async ({page}) => {
  for (const ver of ['jacks','mine']) for (const pos of ['K','QB','RB','WR','TE']) {
    const got = await place(page, pos, [{pts:8.5}], {ver});
    expect(got.spots, ver+' '+pos).toEqual([13]);   // twelve men project higher
    expect(without(got.points,8.5), ver+' '+pos+': everyone else').toEqual(playing);
  }
});

test('a kicker added after the board was saved follows the same rule', async ({page}) => {
  const got = await place(page, 'K', [{pts:8.5}], {standIn:false});
  expect(got.spots).toEqual([13]);
  expect(without(got.points,8.5)).toEqual(playing);
});

test('several fill-ins at one position each get their own spot', async ({page}) => {
  for (const pos of ['K','QB','RB','WR','TE']) {
    const got = await place(page, pos, [{pts:8.5},{pts:15.5},{pts:25},{pts:1},{pts:8.5}]);
    expect(got.spots, pos).toEqual([15,7,1,24,16]);
    expect(without(got.points,8.5,15.5,25,1), pos+': everyone else').toEqual(playing);
  }
});

test('more work never moves a man down from where he was ranked by hand', async ({page}) => {
  for (const pos of ['QB','RB','WR','TE']) {
    const got = await place(page, pos, [{pts:8.5, at:3},{pts:17.5, at:12}]);
    // Third stays third. Three men project higher than the other one, so he moves up to fourth.
    expect(got.points, pos).toEqual([6,20,8.5,17.5,19,18,17,16,15,14,13,12,11,10,9,8,7,5,4,3,2]);
  }
});
