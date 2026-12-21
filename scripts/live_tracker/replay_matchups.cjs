// Run the site's scoring and matchup code on real pre-snap states. Only the
// final grading step sees the players' subsequent fantasy points.
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname,'../..');
const dir = process.argv[2], ppr = +process.argv[3];
global.window = {SIM_PROJ_2026:require(path.join(root,'data/sim_proj_2026.json')),
  _liveUsageFor:d=>d.usage};
require(path.join(root,'data/live_situations.js'));
const src = fs.readFileSync(path.join(root,'app.js'),'utf8');
const start = src.indexOf('function _liveProjectedPoints('), end = src.indexOf('function _rankPointsDisplay(');
if (start<0 || end<start) throw Error('Check app.js live model boundaries');
const {project,risk,inputs,probability,profile,single,trees} = new Function(src.slice(start,end)+
  '\nreturn {project:_liveProjectedPoints,risk:_matchupRisk,inputs:_matchupInputs,probability:_matchupProbability,'+
  'profile:_comebackSide,single:_singleWinProbability,trees:_liveTrees}')();
const league={format:{ppr}};
const drives=process.argv.includes('--drives');
const models=window.MFF_SITUATIONS.drives;
if(!drives)delete window.MFF_SITUATIONS.drives;
// Grade a second draw of fantasy teams and score margins on the same plays.
const resample=process.argv.includes('--resample');
let seed=resample?20261218:12182026;
function random(){
  seed=(Math.imul(1664525,seed)+1013904223)>>>0;
  return seed/4294967296;
}
function read(line){
  const fields=line.split(',');
  const [year,week,game,,team,id,pos]=fields;
  const [, , ,secs, , , ,expect,rec,pts,caught,final,catches,margin,ball,down,dist,goal,otos,dtos,
    rec_tgt,rush_att,pass_att,off_snp,tm_off_snp,field,pace,teamPass,clutch]=fields.map(Number);
  const pre=expect-(1-ppr)*rec, actual=pts-(1-ppr)*caught;
  const d={s:pos,usage:{rec_tgt,rush_att,pass_att,off_snp,tm_off_snp,pace,teamPass,clutch}};
  const [, ,away,home]=game.split('_'), opp=team===home?away:home;
  const g={st:'in',f:Math.min(.99,1-secs/3600),pts:Math.max(0,margin),oppPts:Math.max(0,-margin),
    secs,margin,ball,down,dist,goal,otos,dtos,field};
  const live={};
  const remaining=project(d,g,actual,pre,league,live)-actual;
  let before;
  if(drives && live.features){
    delete window.MFF_SITUATIONS.drives;
    const old={};
    const left=project(d,g,actual,pre,league,old)-actual;
    before=risk(team,opp,pos,g.f,left,old.features);
    window.MFF_SITUATIONS.drives=models;
  }
  return {year,week,game,team,id,pos,secs,before,left:final-(1-ppr)*catches-actual,
    p:risk(team,opp,pos,g.f,remaining,live.features)};
}
const close=resample || process.argv.includes('--close') || (drives && !process.argv.includes('--single'));
const one=process.argv.includes('--single');
if(one && close)throw Error('Choose a single replay mode');
const name=(drives?'drives-':'')+(one?'single':resample?'resampled':close?'close':'matchups');
const output=fs.createWriteStream(path.join(dir,name+'-'+ppr+'.csv'));
const fields='beat quiet underTwo remaining sd2 seconds on off run pass protect chase red qb targets snaps lateLead size'.split(' ');
if(one) output.write('year,game,pid,secs,pos,pre,ball,margin,need,result,new,current\n');
else output.write('year,week,game,secs,split,countA,countB,stack,cross,lead,result,old,new,z,late,x0,x1,x2,x3,x4,x5,x6,x7'+
  (close?',current,'+['a','b'].flatMap(side=>fields.map(k=>side+'_'+k)).join(','):'')+'\n');
const pick=a=>a[Math.floor(random()*a.length)];
function sample(pool,n) {
  const list=pool.slice();
  for(let i=0;i<n;i++){
    const j=i+Math.floor(random()*(list.length-i));
    [list[i],list[j]]=[list[j],list[i]];
  }
  return list.slice(0,n);
}
function pair(pool,other,n,m,label=other?'mixed':'same'){
  if (pool.length<(other?n:n+m) || other && other.length<m) return;
  for(let trial=0;trial<8;trial++){
    const players=other?sample(pool,Math.ceil((n+m)/2)).concat(sample(other,Math.floor((n+m)/2))):sample(pool,n+m);
    if (other && players.length!==n+m) return;
    const both=other?sample(players,n+m):players;
    const a=both.slice(0,n), b=both.slice(n);
    if ([a,b].some(side=>side.filter(t=>t.pos==='QB').length>1)) continue;
    if (new Set(both.map(p=>p.id)).size!==both.length) continue;
    const lead=pick([-.5,-1,-2,-3,-5,-10,-15,0,.5,1,2,3,5,10,15,Math.round(random()*300)/10-15]);
    let cross=0, stack=0;
    for(const qb of both.filter(t=>t.pos==='QB')){
      for(const rec of both.filter(t=>t.team===qb.team && ['WR','TE'].includes(t.pos))){
        if (a.includes(qb)===a.includes(rec)) stack=1;
        else cross=1;
      }
    }
    const value=ps=>ps.reduce((s,t)=>s+t.left,0);
    const diff=lead+value(a)-value(b);
    const result=Math.abs(diff)<1e-6?.5:diff>0?1:0;
    const state=inputs(a.map(t=>t.p),b.map(t=>t.p),lead);
    const {z,x}=state;
    if(close && !x)return;
    const sd=28*Math.sqrt(both.reduce((s,t)=>s+1-t.p.f,0)/9);
    const expected=lead+both.reduce((s,t,i)=>s+(i<n?1:-1)*t.p.remaining,0);
    const old=1/(1+Math.exp(-1.702*expected/sd));
    const r=pool[0];
    output.write([r.year,r.week,r.game,r.secs,label,n,m,stack,cross,lead,result,
      old,drives?probability(inputs(a.map(t=>t.before),b.map(t=>t.before),lead)):probability({z,x}),z,+!!x,...(x||Array(8).fill(0)),
      ...(close?[probability(state),...profile(state.a,-lead),...profile(state.b,lead)]:[])].join(',')+'\n');
    return;
  }
}
function run(pools){
  const groups=new Map();
  for(const pool of pools.values()){
    const {secs}=pool[0];
    const bin=secs>900?'a'+Math.floor(secs/300):secs>240?'b'+Math.floor(secs/120):'c'+Math.floor(secs/30);
    if(!groups.has(bin))groups.set(bin,[]);
    groups.get(bin).push(pool);
  }
  for(const group of groups.values())for(const players of group){
    pair(players,null,2,2);
    pair(players,null,2,3);
    pair(players,null,3,3);
    pair(players,null,1,2);
    const other=group.filter(p=>p[0].game!==players[0].game && p.length>=4);
    if(other.length) {
      pair(players,pick(other),2,2);
      pair(players,pick(other),3,2);
      pair(players,pick(other),4,4);
    }
  }
  // Extra evaluation only. Keep the primary sample identical between runs.
  const saved = seed;
  const all = Array.from(pools.values()).filter(pool=>pool[0].year>=2025 && pool.length>=4);
  for(const players of all){
    const t=players[0];
    const options=all.filter(p=>p[0].game!==t.game && p[0].secs-t.secs>=300 && p[0].secs-t.secs<=900);
    if(options.length)pair(players,pick(options),2,2,'offset');
  }
  seed = saved;
}
async function main(){
  const lines=require('node:readline').createInterface({input:fs.createReadStream(path.join(dir,'players.csv')),crlfDelay:Infinity});
  const pools=new Map();
  const misses=new Map();
  let wk;
  for await (const line of lines){
    if(line.startsWith('year,'))continue;
    if((one || resample || drives) && +line.slice(0,4)<2025)continue;
    if(one && +line.split(',',4)[3]>900)continue;
    const player=read(line);
    if(one){
      const x=player.p?.features;
      if(!x)continue;
      if(drives){
        const stats=misses.get(player.year)||[0,0,0,0,0];
        const old=player.before.remaining-player.left, updated=player.p.remaining-player.left;
        stats[0]++;
        stats[1]+=Math.abs(old);
        stats[2]+=Math.abs(updated);
        stats[3]+=old*old;
        stats[4]+=updated*updated;
        misses.set(player.year,stats);
      }
      for(const need of [-1,0,.5,1,2,3,5]){
        const diff=player.left-need;
        const result=Math.abs(diff)<1e-6?.5:diff>0?1:0;
        const before=drives ? single(player.before.features,need) : 1/(1+Math.exp(-trees(window.MFF_SITUATIONS.win,x.concat(need))));
        output.write([player.year,player.game,player.id,player.secs,player.pos,x[5],x[10],x[9],
          need,result,before,single(x,need)].join(',')+'\n');
      }
      continue;
    }
    const stamp=player.year+'-'+player.week;
    if(stamp!==wk){run(pools); pools.clear();wk=stamp;}
    const key=player.game+'-'+player.secs;
    if(!pools.has(key)) pools.set(key,[]);
    pools.get(key).push(player);
  }
  run(pools);
  output.end();
  for(const [year,[n,old,updated,s,t]] of misses) {
    console.log(year,n,'Q4 points MAE',old/n,updated/n,'RMSE',Math.sqrt(s/n),Math.sqrt(t/n));
  }
}
main().catch(err=>{console.error(err);process.exitCode=1;});
