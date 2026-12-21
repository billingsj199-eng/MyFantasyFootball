// Local-only export for replay_leagues.py. Supply season-specific league IDs
// as arguments. Never publish the output or store it under the site root.
'use strict';
const fs=require('node:fs'),path=require('node:path');
const dest=path.resolve(process.argv[2]);
const site=path.resolve(__dirname,'../..');
if(!path.relative(site,dest).startsWith('..'+path.sep))throw Error('Choose a private directory outside the site');
const api='https://api.sleeper.app/v1/';
const pos=['QB','WR','TE','RB','FB','K','DEF','DL','DB','LB'].map(p=>'&position[]='+p).join('');
async function get(url){
  const r=await fetch(url,{signal:AbortSignal.timeout(30000)});
  if(!r.ok)throw Error('Sleeper returned '+r.status);
  return r.json();
}
async function main(){
  const weeks=new Map();
  const players=await get(api+'players/nfl');
  for(const entry of process.argv.slice(3)){
    const [key,id]=entry.split('=');
    if(!/^[a-z]+$/.test(key)||!/^\d+$/.test(id))throw Error('Expected alias=leagueNumber');
    const url=api+'league/'+id, lg=await get(url);
    if(!['2025','2026'].includes(String(lg.season)))throw Error('Unsupported season');
    const out=path.join(dest,key+lg.season);
    fs.mkdirSync(out,{recursive:true});
    const save=(name,d)=>fs.writeFileSync(path.join(out,name+'.json'),JSON.stringify(d));
    save('settings',lg.scoring_settings);
    for(let w=1;w<Math.min(15,lg.settings.playoff_week_start);w++){
      const wk=lg.season+'/'+w;
      if(!weeks.has(wk)){
        const rows=await get('https://api.sleeper.com/stats/nfl/'+wk+'?season_type=regular'+pos);
        weeks.set(wk,new Map(rows.map(r=>[String(r.player_id),r.team])));
      }
      const rows=await get(url+'/matchups/'+w);
      const teams=rows.map(r=>({team:r.roster_id,match:r.matchup_id,points:r.points,
        starters:r.starters.map((id,i)=>{
          const p=players[id]||{};
          return {id,gsis:p.gsis_id,espn:p.espn_id,name:p.full_name||id,nfl:weeks.get(wk).get(String(id))||null,
            pos:p.position,pts:r.starters_points?.[i]??r.players_points?.[id]??0};
        })}));
      if(teams.length!==lg.total_rosters||teams.some(t=>!Number.isFinite(t.points)))throw Error('Incomplete week '+wk);
      save('week'+w,teams);
    }
    console.log(key,lg.season,'complete');
  }
}
main().catch(e=>{console.error(e.message);process.exitCode=1});
