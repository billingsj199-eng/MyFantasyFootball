// Replay the browser's production calculation, including the single-starter
// and shared-play cases. The official outcome is read only for grading.
'use strict';
const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'../..');
global.window={SIM_PROJ_2026:require(path.join(root,'data/sim_proj_2026.json')),_liveUsageFor:d=>d.usage};
require(path.join(root,'data/live_situations.js'));
const src=fs.readFileSync(path.join(root,'app.js'),'utf8');
const cut=(a,b)=>src.slice(src.indexOf('function '+a+'('),src.indexOf('function '+b+'('));
const {project,risk,odds}=new Function(cut('_liveProjectedPoints','_rankPointsDisplay')+
  src.slice(src.indexOf('function _mtMatchupOdds('),src.indexOf('const _mtPointsText ='))+
  '\nreturn {project:_liveProjectedPoints,risk:_matchupRisk,odds:_mtMatchupOdds}')();
const model=window.MFF_SITUATIONS.drives;
function side(group,earned){
  const risks=group.map(x=>{
    const usage={rec_tgt:x.targets,rush_att:x.carries,pass_att:x.passes,off_snp:x.snaps,
      tm_off_snp:x.plays,pace:x.pace,teamPass:x.attempts,clutch:x.clutch};
    const game={...x,st:'in',pts:Math.max(0,x.margin),oppPts:Math.max(0,-x.margin),f:Math.min(.99,1-x.secs/3600)};
    const live={};
    const pts=project({s:x.pos,usage},game,x.pts,x.expect,{format:{ppr:1}},live);
    return risk(x.team,x.opp,x.pos,game.f,pts-x.pts,live.features);
  });
  if(risks.some(p=>!p?.features))throw Error('Incomplete state');
  return {done:!risks.length,earned,risks,lastFeatures:risks.length===1?risks[0].features:null,
    finish:earned+risks.reduce((s,p)=>s+p.remaining,0)};
}
const rows=JSON.parse(fs.readFileSync(process.argv[2],'utf8'));
for(const r of rows){
  for(const key of ['before','after']){
    window.MFF_SITUATIONS.drives=key==='before'?null:model;
    const pct=odds(side(r.a,r.lead),side(r.b,0));
    if(!Number.isFinite(pct)) throw Error('No forecast');
    r[key]=pct/100;
  }
}
const summary=(label,g)=>{
  const matches=new Set(g.map(r=>r.match));
  if(!g.length)return;
  const avg=fn=>g.reduce((n,r)=>n+fn(r),0)/g.length;
  const brier=k=>avg(r=>(r[k]-r.result)**2).toFixed(6);
  const trailing=k=>avg(r=>r.lead>0?1-r[k]:r[k]).toFixed(4);
  console.log(label,matches.size,g.length,brier('before'),brier('after'),...['before','after','result'].map(trailing));
};
console.log('group matches observations Brier-before after mean-before after actual');
for(const season of new Set(rows.map(r=>r.season)))summary(season,rows.filter(r=>r.season===season));
const late=rows.filter(r=>r.secs<=240);
const close=late.filter(r=>Math.abs(r.lead)<=3);
summary('all Q4',rows);
summary('first per matchup',Array.from(new Set(rows.map(r=>r.match)),key=>rows.find(r=>r.match===key)));
summary('final four',late);
summary('within 3 Q4',rows.filter(r=>Math.abs(r.lead)<=3));
summary('within 3 last four',close);
summary('within 5 last four',late.filter(r=>Math.abs(r.lead)<=5));
summary('both live Q4',rows.filter(r=>r.a.length&&r.b.length));
summary('one live Q4',rows.filter(r=>r.a.length+r.b.length===1));
