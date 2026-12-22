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
  const document = {addEventListener(){},getElementById(){return {addEventListener(){}}}};
  vm.runInNewContext(js,{window,document});
  return {games,events,window,...window.MffDstStats};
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
