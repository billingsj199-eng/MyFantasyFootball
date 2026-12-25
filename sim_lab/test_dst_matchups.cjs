// Regression checks for published matchup weights. Run with node test_dst_matchups.cjs.
const assert = require('node:assert/strict');
global.window = global;
require('./engine.js');
const E = SimEngine;
const off = [0.5, 0.25, 0, 0, 0.125];
const prior = {OFF:off, DEF:[0, 0, 0.25, 0.125, 0]};
const data = global.SIM_DST_MATCHUPS = {season:2026, through:15, weeks:{15:prior, 16:prior}};
const get = (week, rules) => E.dstMatchup('DEF','OFF',week,{dst:rules});
const original = 0.75*off[0] + 0.08*off[1] + 0.12*0.25 + 0.5*0.125;
const weighted = 0.75*(0.5-0.125) + 3*0.75*0.125 + 3*0.08*0.25 + 0.12*0.25 + 0.5*0.125;
const close = (x,y) => assert.ok(Math.abs(x-y)<1e-10, x+' vs '+y);
close(get(15),original);
close(get(16),weighted);
close(get(17),weighted);
close(get(16,{sack:0,int:2}),0.0625);
close(get(16,{sack:0.5,int:1}),0.5*weighted);
global.SIM_DST_OPPONENT_RATES = false;
close(get(16),original);
delete global.SIM_DST_OPPONENT_RATES;
prior.OFF = off.slice(0,4);
close(get(16),original);
prior.OFF = [0.5,0,0,0,0]; // Volume alone stays at 1x.
close(get(16),0.75*0.5 + 0.12*0.25 + 0.5*0.125);
for (const sign of [-1,1]) {
  prior.OFF = [sign,sign,0,0,sign];
  close(get(16),sign);
}
global.SIM_DST_MATCHUP = false;
close(get(16),0);
delete global.SIM_DST_MATCHUP;
data.weeks = {};
close(get(16),0);
console.log('D/ST opponent rates, volume, scoring overrides, cap and fallback passed.');
// The efficiency correction is separate from the capped opportunity term.
const slot = { opp: 'OFF', oppImplied: 20, implied: 23, home: true };
const sched = { byTeam: { DEF: { 15: slot, 16: slot, 17: slot } }, gameWeeks: { DEF: [15,16,17] } };
const forecast = wk => E.weeklyProjection({tm:'DEF',isDST:true,pos:'DST'},wk,E.PRESETS.half,sched);
data.weeks = {16:prior};
prior.OFF = [1,1,0,0,1];
data.efficiency = {through:15, weeks:{16:{DEF:[-.4,.1], OFF:[.25,-.5]}}};
close(E.dstEfficiency('DEF','OFF',15),0);
close(forecast(16).dstMatchup,1);
close(forecast(16).dstEfficiency,.35);
close(forecast(16).mean,E.dstWeeklyMean(20,E.PRESETS.half,1)+.35);
close(forecast(16).dstSD,E.dstWeeklySD(forecast(16).mean));
close(forecast(17).dstEfficiency,.35);
data.efficiency.through = 16;
data.efficiency.weeks[17] = {DEF:[0,.1],OFF:[-.55,0]};
close(forecast(16).dstEfficiency,.35);
close(forecast(17).dstEfficiency,-.45);
global.SIM_DST_EFFICIENCY = false;
close(forecast(16).dstEfficiency,0);
close(forecast(16).dstMatchup,1);
delete global.SIM_DST_EFFICIENCY;
delete data.efficiency;
close(forecast(16).dstEfficiency,0);
console.log('D/ST standard efficiency, cap order, history isolation and missing inputs passed.');
