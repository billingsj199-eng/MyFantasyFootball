// Run with node scripts/test_dst_matchups.cjs. No browser or network required.
const {test} = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const js = fs.readFileSync(require.resolve('../dst-matchups.js'), 'utf8');

function setup() {
  const events = {opp:'LAR', sacks:2.78, takeaways:1.53};
  const log = (wk, sck, itc, fr, chart) => ({wk, sck, itc, fr, chart, opp:'@LA'});
  const games = [
    log(1, 5, 1, 1, [40, 8, 6]),
    log(2, 0, 0, 0, [10, 2, 1]),
    log(4, 1, 0, 1, [20, 4, 3]),
    log(5, 2, 1, 1, [30, 18, 16]),
    log(6, 3, 2, 0, [40, 6, 5]),
    log(7, 8, 4, 3, [32, 30, 9]),
  ];
  const window = {
    DST_WEEKLY:{NE:{2026:[...games].reverse(),2025:[games[0]]}},
    SIM_PROJ_2026:{season:2026, weeks:{7:{DST_NE:[8.9]}}, dstEvents:{7:{NE:events}}},
    getNflScheduleForTeam: () => ({3:{bye:true},7:{home:false,opp:'LA'}}),
  };
  const roots = {};
  const document = {addEventListener(){},getElementById(id){
    return roots[id] = {dataset:{},classList:{toggle(){}},addEventListener(k,fn){this[k]=fn;}};
  }};
  vm.runInNewContext(js,{window,document});
  return {games,events,window,roots,...window.MffDstStats};
}

test('last four uses prior completed games, includes zeroes and weights rates by dropbacks', () => {
  const {matchup} = setup();
  const row = matchup('NE',7);
  assert.equal(row.points,8.9);
  assert.equal(row.expSacks,2.78);
  assert.equal(row.expTake,1.53);
  for (const split of [row.defense,row.offense]) {
    assert.equal(split.through,6);
    assert.equal(split.season.games,5);
    assert.equal(split.season.sacks,11/5);
    assert.equal(split.recent.games,4);
    assert.equal(split.recent.sacks,1.5);
    assert.equal(split.recent.turnovers,1.25);
    assert.equal(split.recent.pressure,30);
    assert.equal(split.recent.blitz,25);
  }
});

test('a lost fumble through the end zone counts only toward opponent giveaways', () => {
  const {games,matchup} = setup();
  games[1].giveaways = 1;
  const row = matchup('NE',7);
  assert.equal(row.defense.recent.turnovers,1.25);
  assert.equal(row.offense.recent.turnovers,1.5);
});

test('missing charting suppresses only affected rates', () => {
  const {games,matchup} = setup();
  delete games[0].chart;
  const row = matchup('NE',7);
  assert.equal(row.defense.season.pressure,null);
  assert.equal(row.defense.recent.pressure,30);
  assert.equal(row.offense.season.sacks,11/5);
  games[3].chart = [30, null, 4];
  assert.equal(matchup('NE',7).offense.recent.pressure,null);
});

test('avoid stale forecasts, future leakage, and bye projections', () => {
  const {events,matchup,card} = setup();
  events.opp = 'KC';
  assert.equal(matchup('NE',7).expSacks,null);
  assert.equal(matchup('NE',7).expTake,null);
  assert.equal(matchup('NE',1).defense.season.games,0);
  assert.equal(matchup('NE',3).bye,true);
  assert.equal(matchup('NE',3).points,null);
  assert.doesNotMatch(card('NE',3), /dsm-forecast|NaN|undefined/);
  assert.match(card('NE',7), /LAR offense/);
});

test('rank across the NFL by role and window, including byes and full-precision ties', () => {
  const {window, matchup, card} = setup();
  const teams = 'NE KC MIA LAR NYJ BUF DET GB MIN CHI SEA SF ARI HOU TEN IND JAX BAL PIT CLE CIN DAL PHI WAS NYG CAR ATL NO TB DEN LV LAC'.split(' ');
  window.getNflScheduleForTeam = t => ({7:t === 'KC' ? {bye:true} : {opp:'LAR'}});
  window.DST_WEEKLY = Object.fromEntries(teams.map((t,i) => [t, {2026:
    [1, 2, 4, 5, 6, 7].map(wk => ({
      wk, opp: teams[(i+2)%32], sck: wk === 7 || (wk === 1 && i === 3) ? 20 : [3,4,3,1][i] || 0,
      itc:0, fr:i === 0 ? 1 : 0, chart:[500, i === 0 ? 150 : 0, 25]
    }))
  }]));
  const row = matchup('NE',7);
  assert.equal(row.defense.season.ranks.sacks.rank,3);
  assert.equal(row.defense.recent.ranks.sacks.rank,2);
  assert.equal(row.defense.recent.ranks.sacks.tied,true);
  assert.equal(row.offense.recent.ranks.sacks.rank,1);
  assert.equal(row.defense.season.ranks.turnovers.rank,1);
  assert.equal(row.offense.season.ranks.turnovers.rank,2);
  assert.equal(matchup('LAR',7).defense.recent.ranks.sacks.rank,4);
  assert.equal(matchup('KC',7).defense.recent.ranks.sacks.rank,1);
  assert.match(card('NE',7),/>T-2</);
  assert.equal((card('NE',7).match(/class="dsm-rank"/g)||[]).length,14);
  // Two different rates that both display as 30.0% should not tie.
  window.DST_WEEKLY.KC[2026][0].chart = [500,151,25];
  for (const g of window.DST_WEEKLY.KC[2026].slice(1)) g.chart = [500,150,25];
  assert.equal(matchup('NE',7).defense.season.ranks.pressure.rank,2);
  assert.equal(matchup('NE',7).defense.season.ranks.pressure.tied,false);
  assert.equal(matchup('NE',7).defense.recent.ranks.pressure.tied,true);
  delete window.DST_WEEKLY.KC[2026][0].chart;
  const incomplete = matchup('NE',7);
  assert.equal(incomplete.defense.season.ranks.pressure,undefined);
  assert.equal(incomplete.defense.recent.ranks.pressure.rank,1);
  assert.equal(incomplete.defense.season.ranks.sacks.rank,3);
});

test('filtered D/ST board retains league colors and ranks weekly projections among active teams', () => {
  const {window, roots, rankings} = setup();
  const teams = 'NE KC MIA LAR NYJ BUF DET GB MIN CHI SEA SF ARI HOU TEN IND JAX BAL PIT CLE CIN DAL PHI WAS NYG CAR ATL NO TB DEN LV LAC'.split(' ');
  const sim = window.SIM_PROJ_2026;
  sim.dstMeans = {7:{}};
  window.getNflScheduleForTeam = t => {
    const i = teams.indexOf(t);
    return {7: i >= 30 ? {bye:true} : {opp:teams[i^1]}};
  };
  for (const [i,t] of teams.entries()) {
    const opp=teams[i^1];
    window.DST_WEEKLY[t] = {2026:[{wk:1,opp,sck:i,itc:1,fr:0,chart:[35,i,32-i]}]};
    sim.weeks[7]['DST_'+t]=[8.2];
    sim.dstMeans[7][t] = 8.2-i/1000;
    sim.dstEvents[7][t]={opp,sacks:i/10,takeaways:i/10};
  }
  const root=roots.dstRankingStats;
  const show=t=>rankings([{team:t,rank:1}],7);
  show('NE');
  root.click({target:{closest:()=>({dataset:{dsmShow:'true'},attributes:[]})}});
  const ranks=()=>Array.from(root.innerHTML.matchAll(/data-band="(\w+)" title="[^"]*rank (\d+) of (\d+)"/g),m=>m.slice(1).join('/'));
  assert.deepEqual(ranks().slice(0,4),['high/1/30','low/30/30','low/30/30','low/32/32']);
  // The opponent faced this same defense in the single historical game.
  assert.equal(ranks()[7],'low/32/32');
  for (const [position,band] of [[8,'high'],[9,'mid'],[24,'mid'],[25,'low']]) {
    show(teams[32-position]);
    assert.equal(ranks()[3],band+'/'+position+'/32');
  }
  show('LAC');
  assert.equal(ranks().length,4);
  delete sim.dstEvents[7].KC;
  show('NE');
  assert.equal(ranks().length,8);
  assert.match(root.innerHTML,/Ranks wait for all teams/);
});
