// Exercise the same inputs as the exporter, without touching the published projections.
const assert=require('node:assert/strict');
const fs=require('fs'),path=require('path'),vm=require('vm');
const code=fs.readFileSync(path.join(__dirname,'export_site_proj.js'),'utf8');
global.window=global;
const inputs=code.slice(code.indexOf('// ---------- load Sim Lab data'),code.indexOf('const E = global.SimEngine;'));
new Function('require','__dirname','fs','vm','path',inputs)(require,__dirname,fs,vm,path);
const E=global.SimEngine;
const sch=E.buildSchedule(), wk=16;
const teams={PIT:{out:'Chris Boswell', name:'Michael Badgley'},KC:{out:'Justin Tucker',name:'Harrison Butker'}};
global.SIM_DEPTH_2026.weeklyKickers={week:wk,teams};
global.SIM_KICKOFFS_2026=JSON.parse(fs.readFileSync(path.join(__dirname,'data/kickoffs_2026.json')));
global.SIM_NOW_MS=Date.parse('2026-12-24T18:00:00Z');
const players=E.buildPlayers(sch);
E.applyInSeasonInjuries(players,wk,{active:true});
for(const [tm,change] of Object.entries(teams)){
 const ks=players.list.filter(p=>p.tm===tm&&p.pos==='K');
 const old=ks.find(p=>p.name===change.out), next=ks.find(p=>p.name===change.name);
 assert.ok(old&&next,tm+': '+ks.map(p=>p.name));
 assert.equal(E.injAdj(old,wk),0);
 assert.equal(E.injAdj(next,wk),1);
 const wp=E.weeklyProjection(next,wk,E.PRESETS.ppr,sch);
 console.log(tm,next.name,E.effMean(wp),wp?.kick?.mean);
 assert.ok(wp.kick&&E.effMean(wp)>0);
 assert.equal(E.weeklyProjection(next,wk+1,E.PRESETS.ppr,sch),null);
 assert.ok(E.weeklyProjection(old,wk+1,E.PRESETS.ppr,sch));
 assert.deepEqual(ks.filter(p=>E.injAdj(p,wk)>0).map(p=>p.name),[next.name]);
}
