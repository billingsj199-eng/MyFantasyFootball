'use strict';
// A QB ruled out by name (overrides.js QB_WEEKLY_STARTS) who is no longer on the roster list must not take the new starter down with him.
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const code=fs.readFileSync(path.join(__dirname,'export_site_proj.js'),'utf8');
global.window=global;
global.SIM_OWN_MODEL=false;   // the engine half on its own
const inputs=code.slice(code.indexOf('// ---------- load Sim Lab data'),code.indexOf('const E = global.SimEngine;'));
new Function('require','__dirname','fs','vm','path',inputs)(require,__dirname,fs,vm,path);
const E=global.SimEngine,schedule=E.buildSchedule(),wk=+global.SIM_DEPTH_2026.qbRoles.week;
const players=E.buildPlayers(schedule),depth=global.SIM_DEPTH_2026.teams;
const run=calls=>{global.QB_WEEKLY_STARTS={[wk]:calls};return E.applyInSeasonInjuries(players,wk,{active:true});};
const pts=p=>{const q=E.weeklyProjection(p,wk,E.PRESETS.half,schedule);return q?E.effMean(q)*E.injPlay(p,wk):0;};
const room=tm=>players.list.filter(p=>p.pos==='QB'&&p.tm===tm);
// a team that plays, whose first man on the chart is healthy
let tm,first;
run({});
for(const t of Object.keys(depth)){
  if(!schedule.byTeam[t]||!schedule.byTeam[t][wk]||!depth[t].QB)continue;
  const p=room(t).find(q=>q.name===depth[t].QB[0]);
  if(p&&E.injPlay(p,wk)>=1&&pts(p)>10){tm=t;first=p;break;}
}
assert(first,'no healthy starter found');
const plain=pts(first);
for(const call of [{out:'Gone Quarterback',name:first.name,source:'test'},{out:'Gone Quarterback',source:'test'}]){
  const s=run({[tm]:call}),m=s.map[first.norm];
  assert(!(m&&m.mult===0),first.name+' was marked out for a man who is not on the list');
  assert.equal(s.weeklyQBs[tm].name,first.name);
  assert(Math.abs(pts(first)-plain)<.5,'starter '+plain+' became '+pts(first));
}
// the normal case still works: a man on the list who is ruled out sits, the next one starts
const second=room(tm).find(q=>q!==first&&depth[tm].QB.includes(q.name));
if(second){
  const s=run({[tm]:{out:first.name,name:second.name,source:'test'}});
  assert.equal(s.map[first.norm].mult,0);
  assert.equal(pts(first),0);
}
console.log('Named QB changes passed ('+tm+', '+first.name+').');
