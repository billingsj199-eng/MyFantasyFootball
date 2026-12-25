'use strict';
// Use the exporter inputs, then supply controlled game logs and outdoor forecasts.
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const code=fs.readFileSync(path.join(__dirname,'export_site_proj.js'),'utf8');
global.window=global;
global.SIM_OWN_MODEL=false;   // this test checks the engine half on its own
const inputs=code.slice(code.indexOf('// ---------- load Sim Lab data'),code.indexOf('const E = global.SimEngine;'));
new Function('require','__dirname','fs','vm','path',inputs)(require,__dirname,fs,vm,path);
const E=global.SimEngine, schedule=E.buildSchedule(), wk=16;
global.SIM_KICKOFFS_2026=JSON.parse(fs.readFileSync(path.join(__dirname,'data/kickoffs_2026.json')));
global.SIM_NOW_MS=Date.parse('2026-12-23T02:40:00Z');
const players=E.buildPlayers(schedule);
const reset=force=>E.applyInSeasonInjuries(players,wk,{active:true,force});
reset();
const project=(p,sc=E.PRESETS.half)=>E.weeklyProjection(p,wk,sc,schedule);
const near=(a,b)=>assert(Math.abs(a-b)<1e-7,a+' vs '+b);
function eligible(pos,floor) {
  return players.list.find(p=>{
    if(p.pos!==pos||E.injAdj(p,wk)<1||E.injPlay(p,wk)<1)return false;
    const q=project(p);
    return q && E.effMean(q)>floor && global.SIM_2026.players[p.norm];
  });
}
const qb=eligible('QB',13),rb=eligible('RB',6);
assert(qb&&rb);
const stats=global.SIM_2026.players[qb.norm];
stats.wf={11:52,12:7,13:10,14:20,15:30,16:100};
global.SIM_TEAM_WEEKS_2026[qb.name]={11:'OTHER',12:qb.tm,13:qb.tm,14:qb.tm,15:qb.tm,16:qb.tm};
const q=project(qb);
assert.equal(q.weekContext.games,4);
assert.equal(q.weekContext.avg,16.75);
assert.equal(q.weekContext.recent,20);
const before=E.effMean({...q,weekContext:null});
const sd=Math.sqrt([7,10,20,30].reduce((sum,x)=>sum+(x-16.75)**2,0)/3);
near(E.effMean(q)-before,.048408857585+.003576756655*before-.029541117452*16.75+
     .013636147287*30+.011768459042*20-.006094827538*sd);
delete stats.wf[12];delete stats.wf[13];
assert.equal(project(qb).weekContext,undefined);
const slot=project(rb).slot,home=slot.home?rb.tm:slot.opp;
const wx={wind:32,lead:3,fc:'2026-12-23T00:20:00Z'};
global.SIM_WEATHER_2026={[home]:{16:wx}};
const half=project(rb);
const base=E.effMean({...half,weekContext:null});
near(E.effMean(half)-base,-.036*base);
for(const format of [E.PRESETS.ppr,E.PRESETS.std]){
  const v=project(rb,format);
  near(E.effMean(v)-E.effMean({...v,weekContext:null}),-.036*base);
}
wx.lead=6;near(project(rb).weekContext.delta,-.018*base);
wx.lead=7;assert.equal(project(rb).weekContext,undefined);
wx.lead=2;wx.fc='2026-12-24T02:40:00Z';assert.equal(project(rb).weekContext,undefined);
wx.fc='2026-12-23T00:20:00Z';
assert.equal(project(rb,{...E.PRESETS.half}).weekContext,undefined);
stats.wf[13]=10;
reset({[qb.name]:'in',[rb.name]:'in'});
assert.equal(project(qb).weekContext,undefined);
assert.equal(project(rb).weekContext,undefined);
reset();
global.SIM_NOW_MS=Date.parse(global.SIM_KICKOFFS_2026[wk][rb.tm]);
assert.equal(project(rb).weekContext,undefined);
console.log('Weekly context, formats, timing and scenario checks passed.');
