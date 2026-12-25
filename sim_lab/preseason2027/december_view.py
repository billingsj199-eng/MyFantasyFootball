"""Standalone local score and tier explorer. No network, persistence or edits to the original board."""
import json


def render(data,week,engine):
    models={**engine['starter'],**engine['events']}
    def safe(s):
        return s.replace('<',r'\u003c').replace('>',r'\u003e').replace('&',r'\u0026')
    return PAGE.replace('@week',str(week)).replace('@models',safe(json.dumps(models,allow_nan=False))).replace(
        '@data',safe(data.to_json(orient='records',double_precision=9)))


PAGE=r"""<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>2027 · Player scores & tiers</title>
<style>
*{box-sizing:border-box}body{margin:0;color:#172f37;background:#f3f6f5;font:14px/1.45 system-ui,sans-serif;font-variant-numeric:tabular-nums}
header{background:#102e34;color:#fff;border-bottom:4px solid #40c3a0}
.wrap{max-width:1520px;margin:auto;padding:20px clamp(12px,3vw,44px)}
header .wrap{display:flex;align-items:center;justify-content:space-between;gap:14px;flex-wrap:wrap}
h1,h2,h3,p{margin:0}h1{font-size:clamp(25px,3vw,35px);letter-spacing:-1px;font-weight:730}h2{font-size:24px;line-height:1.15;margin-bottom:6px}
h3{font-size:15px;margin:19px 0 6px}header p{color:#cde0de;max-width:570px}header b,.eyebrow{font-weight:700;font-size:11px;letter-spacing:1.7px;text-transform:uppercase;color:#79dfc4}
.controls,.chips{display:flex;align-items:end;flex-wrap:wrap;gap:9px}.controls{margin-bottom:12px}
label,summary,button,select{cursor:pointer}label{font-size:12px;color:#42606a;font-weight:600}
input,select,button{font:inherit;color:inherit}input:not([type=range]),select,.ctl{display:block;border:1px solid #ccd9dc;border-radius:7px;background:#fff;padding:8px 10px;margin-top:3px;min-height:38px;color:#17323c;font-size:14px;font-weight:500}
button:hover,summary:hover{color:#03755e}button:focus-visible,summary:focus-visible,select:focus-visible,input:focus-visible{outline:3px solid #e6a527;outline-offset:2px}
.search{flex:1;min-width:170px}.search input{width:100%}.ctl{background:#163d43;color:#fff;border-color:#163d43}.ctl:hover{background:#245d61;color:white}
details{margin:12px 0}summary{font-weight:650}details p{margin:6px 0;max-width:1040px}.sub,small{font-size:12px;color:#516c75}
#bar{display:flex;align-items:center;justify-content:space-between;gap:10px;margin:12px 0 7px}
.table{background:white;border:1px solid #d8e2e2;border-radius:11px;overflow:auto;max-height:70vh}
table{width:100%;border-collapse:separate;border-spacing:0;text-align:right;white-space:nowrap}
td,th{padding:9px 12px;border-bottom:1px solid #e8eded}th{font-size:12px;color:#416069;background:#e6eeed;position:sticky;top:0;z-index:2}
th button,.player{border:none;padding:0;background:none;font-weight:700}th[aria-sort] button{color:#006654}
td:first-child,th:first-child{text-align:left;position:sticky;left:0;background:white;z-index:1;min-width:204px;border-right:1px solid #e5eceb}
th:first-child{background:#e6eeed;z-index:3}.player{text-align:left;font-size:14px;display:block}
.player span{display:inline-block;color:#58747c;width:33px;font-size:12px}.who small{display:block;margin-left:33px}
tr:hover td,tr:hover td:first-child{background:#f4fcfa}.num{font-weight:740;color:#096653;font-size:16px}
tr.start td{border-top:2px solid #aacbc7}tr.start:first-child td{border-top:none}
.tag,.tier{font-size:11px;background:#e9f1fc;color:#33558c;border-radius:5px;padding:4px 7px;font-weight:700;display:inline-block;margin:2px}
.good{background:#d6f6ea;color:#005844}.bad{color:#a33c27;background:#ffe8e2}.tier{color:#144d56;background:#e3eff0;min-width:34px;text-align:center}
.tagcell{text-align:left;white-space:normal;min-width:132px}.rail{margin:3px 0 0 0;height:4px;border-radius:4px;background:#e7efed;min-width:72px}
.rail i{display:block;background:#199578;height:100%;border-radius:4px}
dialog{background:white;color:inherit;border:0;box-shadow:0 12px 80px #102e3433;border-radius:15px;width:min(614px,96vw);max-height:92dvh;padding:22px}
dialog::backdrop{background:#122b37a3}.close{position:sticky;top:0;float:right;background:#ecf1f0;border:0;border-radius:50%;font-size:22px;width:34px;height:34px}
.metrics{display:grid;grid-template-columns:repeat(3,1fr);gap:7px;margin:12px 0}.metrics div,.panel{background:#f0f6f5;padding:12px;border-radius:9px}
.metrics b{display:block;font-size:21px;letter-spacing:-.5px}.line{display:flex;justify-content:space-between;gap:8px;border-bottom:1px solid #e1ecea;padding:5px 0}
.panel{margin-top:14px}.panel h3{margin:0 0 4px}input[type=range]{display:block;accent-color:#05735c;width:100%;margin:9px 0}
#scenario{color:#035c4f;font-size:17px;display:block;margin:8px 0}dialog p{margin:6px 0}#empty{padding:30px}
@media(max-width:720px){.wrap{padding:14px 10px}.controls{display:grid;grid-template-columns:1fr 1fr;gap:6px}.search{min-width:0}select{width:100%;max-width:46vw}
td,th{padding:7px}td:first-child,th:first-child{min-width:156px;white-space:normal}.player{max-width:157px;font-size:13px}.who small{margin-left:0}
.player span{width:26px}.metrics b{font-size:17px}.metrics div{padding:7px}dialog{padding:14px}header p{font-size:13px}.table{max-height:66vh}#bar{font-size:12px}}
.phase{display:grid;grid-template-columns:1.45fr repeat(3,1fr);border-bottom:1px solid #d2e1df;font-size:13px;gap:5px;padding:6px 0}
.phase span:not(:first-child){text-align:right}.phase strong{text-align:right}.cover{background:#fdf0db;color:#7d4c08}
.event{border-left:3px solid #25816c;padding-left:12px;margin:15px 0}.event .sub{line-height:1.55}
.opportunity{background:#eff7f5;border-radius:10px;padding:12px 15px;margin:14px 0;color:#173d3d}
.opportunity h3{margin:0 0 8px}.opportunity p{margin-top:8px;line-height:1.5}
.opportunity .line{gap:10px}.opportunity .line b{text-align:right}
.tag.gain{background:#deedf9;color:#174c75}#gainNote{margin:8px 0 12px;font-size:13px}
</style></head><body>
<header><div class="wrap"><div><b>2027 Redraft &nbsp; / &nbsp; Pre-free agency</b><h1>Player scores & tiers</h1></div>
<p>Score estimates a starter finish in a 12-team league. 7,000 means 70% modeled odds. Select any player to explore the evidence and try a different workload.</p></div></header>
<main class="wrap">
<div class="controls">
<label class="search">Find a player or team<input id="find" type="search" placeholder="Search all players" autocomplete="off"></label>
<label>Scoring<select id="fmt"><option value="half">Half-PPR</option><option value="ppr">PPR</option><option value="std">Standard</option></select></label>
<label>Draft pool<select id="scope"><option value="180">Top 180 by value</option><option value="120">Top 120 by value</option><option value="60">Top 60 by value</option><option value="sleepers">Outside 180 · watchlist</option><option value="0">All players</option></select></label>
<label>Tier pool<select id="pos"><option value="">Overall</option><option>QB</option><option>RB</option><option>WR</option><option>TE</option></select></label>
<label>Focus<select id="filter"><option value="">All players</option><option>Young opportunity watch</option><option>Young opportunity top 5</option><option>High breakout</option><option>High risk</option><option>Injury opportunities</option><option>Held after return</option><option>Return untested</option><option>Temporary cover</option><option>Volume watch</option><option>Rebound watch</option><option>Upside watch</option><option>Rookie</option><option>1–2 NFL seasons</option><option>All breakout candidates</option></select></label>
<label>Tier spacing<select id="span"><option value="1000">Standard</option><option value="500">Narrow</option><option value="1500">Wide</option></select></label>
<button class="ctl" id="reset">Reset</button></div>
<details><summary>How to read scores, flags and ranges</summary>
<p><b>Young opportunity watch</b> compares first-time starter candidates with one or two NFL seasons inside the top 180 by value. It weighs rising work per team game, rising snap share and other players’ potentially expiring contracts equally. The comparison uses the final five team games against the full season to date. A contract can be extended and an opening can go to a newcomer. No future roster assignments are assumed.</p>
<p>In the six historical half-PPR replays, the five highest names per year produced 11 workload increases in 30 picks. Eight of those 11 became starters. In the incomplete 2026 check, none of the five had reached the increase through Week 15. Watch ranks are exploratory and leave starter scores unchanged.</p>
<p><b>Injury opportunities</b> show observed 2026 roles separately from predicted 2027 breakouts. We compare up to five shared games before a higher-volume teammate missed time, the confirmed absence, and the first three games that teammate played again. Another absence pauses the count. If the replacement loses his spot, zero-work games count. This screen uses archived Out reports and offensive participation. Incomplete reports and season-long absences can leave cases unidentified.</p>
<p><b>Workload held</b> means a player kept at least 3 extra RB opportunities, 2 WR/TE opportunities or 6 QB opportunities per game versus the pre-injury baseline. <b>Production held</b> means he scored in weekly starter range at least twice in three return games. Both can hold together. An untested return needs more evidence. These labels explain the forecast without adding a second bonus for the same production.</p>
<p><b>Starter score</b> estimates the chance of a top 12 QB, top 24 RB, top 36 WR or top 12 TE season, excluding the NFL finale. The score uses pre-free-agency information only. A separate value rank compares points above replacement for 1 QB, 2 RB, 3 WR, 1 TE and a flex. Starter odds and draft value answer different questions.</p>
<p><b>Tiers</b> split at nearby score gaps, with narrower bands near the bottom. Filters preserve the full pool’s ranks. Gap measures the distance to the next score in the chosen pool. One point on this scale represents 0.01 percentage points. Small differences and very high scores have considerable uncertainty.</p>
<p><b>High breakout</b> means at least 35% starter odds, outside starter range through Week @week and no same-position starter season in the available earlier history since 2012. A prior starter is a rebound candidate. Rookie estimates use their JM prospect grades separately. The last three annual half-PPR tests caught 8 of 41 first-time starters in 14 flags.</p>
<p><b>High risk</b> requires at least a 50% chance of finishing below 70% of original Sims points. The tag is withheld for the first 60 by value because the early-pick test failed. <b>Upside watch</b> means at least a 35% chance of beating Sims by 30%. Both tags require 75 or more original half-PPR points. The risk and upside models cover veterans projected at 25 or more. Missing odds mean limited evidence.</p>
<p><b>Volume watch</b> flags a projected increase per team game of 6 QB attempts plus carries, 3 RB carries plus targets, or 2 WR/TE targets plus carries. This can reflect returning to play. Recent absence alone cannot identify injuries.</p>
<p><b>Range</b> is the estimated 10th–90th percentile of season points. It includes role and playing-time uncertainty. The QB model uses similar historical seasons. The model adjusts veteran RB and WR points for December conditions. Rookie and TE points follow the original Sims. Confirmed moves and future draft outcomes require a new board.</p></details>
<div id="bar"><b id="count" aria-live="polite"></b><span class="sub">2026 through Week @week · Local comparison</span></div>
<div class="opportunity" id="gainNote" hidden><b>Opportunity watch · First or second NFL season</b><p>Watch # ranks potential workload growth in the top-180 breakout pool. The score still measures starter odds. Check the player card for recent snaps, returning teammates and expiring contracts. Five picks per year found 11 increases in 30 attempts in half-PPR during 2020–25. The partial 2026 test found 0 of 5.</p></div>
<div class="table" tabindex="0" aria-label="Scrollable 2027 player board"><table><thead><tr id="head"></tr></thead><tbody id="rows"></tbody></table><div id="empty" hidden>No players match those filters. Try Reset.</div></div>
</main><dialog id="card"><button class="close" aria-label="Close" id="close">×</button><div id="profile"></div></dialog>
<script>
'use strict'
const data=@data, models=@models, $=s=>document.getElementById(s)
const num=v=>v==null?'—':v.toLocaleString('en-US'), fix=v=>v==null?'—':v.toFixed(1)
const signed=v=>(v>0?'+':'')+fix(v), pct=v=>v==null?'—':(v*100).toFixed(1)+'%'
const esc=v=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const tags=s=>s?s.split(' | ').map(t=>'<span class="tag '+(t==='High risk'?'bad':t==='High breakout'?'good':'')+'">'+esc(t)+'</span>').join(''):''
const roleTag=r=>!r.role_lead?'':'<span class="tag '+(r.role_evidence.endsWith('held')?'good':'cover')+'">'+esc(r.role_evidence)+'</span>'
function focusFilter(r,key){
 if(!key)return true
 if(key==='Young opportunity watch')return r.gain_rank!=null
 if(key==='Young opportunity top 5')return r.gain_rank!=null&&r.gain_rank<=5
 if(key==='Injury opportunities')return !!r.role_lead
 if(key==='Held after return')return !!r.role_lead&&r.role_evidence.endsWith('held')
 if(key==='All breakout candidates')return r.path==='Breakout'
 if(key==='1–2 NFL seasons')return r.exp>0&&r.exp<=2
 return r.tags.includes(key)||r.role_evidence===key
}
const fields=[['name','Player'],['score','Score'],['tier','Tier'],['gap','Gap'],['tags','Signals'],['risk','Risk'],['upside','Upside'],['points','Points'],['p10','10–90%'],['workload_delta','Volume Δ'],['rank','Value #'],['sim_rank','Sims #'],['blend_rank','Blend #']]
let sort='score',dir=-1,f='half',pool=[]
function tiers(a,span){
 let i=0,t=1
 while(i<a.length){
  let w=Math.max(.12*span,Math.min(span,.4*a[i].score)),end=a.length,best=-1,d=Infinity
  for(let j=i+1;j<a.length;j++){
   let gap=a[j-1].score-a[j].score,mid=a[i].score-(a[j-1].score+a[j].score)/2
   if(!gap||(mid<.65*w&&gap<.5*w))continue
   if(mid>1.30*w&&best>=0)break
   if(gap>best||(gap===best&&Math.abs(mid-w)<d)){end=j;best=gap;d=Math.abs(mid-w)}
   if(mid>1.30*w)break
  }
  for(let j=i;j<end;j++)a[j].tier=t
  t++;i=end
 }
}

function draw(){
 f=$('fmt').value
 const pos=$('pos').value,filter=$('filter').value,query=$('find').value.toLowerCase().trim()
 pool=data.map((r,id)=>{
   const x={...r,id}
   for(const k of Object.keys(r))if(k.startsWith(f+'_'))x[k.slice(f.length+1)]=r[k]
   return x
 }).filter(r=>!pos||r.pos===pos).sort((a,b)=>a.score_rank-b.score_rank)
 const scope=$('scope').value
 if(scope==='sleepers')pool=pool.filter(r=>r.rank>180&&/High breakout|Volume watch|Upside watch|Rebound watch/.test(r.tags))
 else if(+scope)pool=pool.filter(r=>r.rank<=+scope)
 tiers(pool,+$('span').value)
 pool.forEach((x,i)=>{x.order=i+1;x.gap=i+1<pool.length?x.score-pool[i+1].score:null})
 const rows=pool.filter(r=>(!query||[r.name,r.team,r.school].join(' ').toLowerCase().includes(query))&&
 focusFilter(r,filter))
 const watching=filter.startsWith('Young opportunity')
 $('gainNote').hidden=!watching
 const get=r=>sort==='risk'&&r.rank<=60?null:r[sort]
 rows.sort((a,b)=>get(a)==null&&get(b)!=null?1:get(b)==null&&get(a)!=null?-1:
 (dir*(typeof get(a)==='string'?get(a).localeCompare(get(b)):get(a)-get(b)))||a.order-b.order)
 $('count').textContent=rows.length+' of '+pool.length+' players · '+new Set(rows.map(r=>r.tier)).size+' tiers'
 $('head').innerHTML=fields.map(([k,label])=>'<th scope="col" '+(sort===k?'aria-sort="'+(dir>0?'ascending':'descending')+'"':'')+'><button data-sort="'+k+'">'+label+(sort===k?(dir===1?' ↑':' ↓'):'')+'</button></th>').join('')
 $('rows').innerHTML=rows.map((r,i)=>'<tr class="'+((sort==='score'||sort==='tier')&&r.tier!==rows[i-1]?.tier?'start':'')+'">'+
 '<td class="who"><button class="player" data-id="'+r.id+'"><span>'+r.order+'</span>'+esc(r.name)+'</button><small>'+r.pos+r.position_rank+' · '+esc(r.provisional?r.school||'Rookie':r.team||'FA')+'</small></td>'+
 '<td class="num">'+num(r.score)+'<div class="rail"><i style="width:'+r.score/100+'%"></i></div></td>'+
 '<td><span class="tier">T'+r.tier+'</span></td><td>'+num(r.gap)+'</td><td class="tagcell">'+(r.gain_rank!=null&&(watching||r.gain_rank<=5)?'<span class="tag gain">Watch #'+r.gain_rank+'</span>':'')+tags(r.tags)+roleTag(r)+'</td>'+
 '<td>'+(r.rank<=60&&r.risk!=null?'<span title="Early picks have weak risk calibration">Limited</span>':pct(r.risk))+'</td><td>'+pct(r.upside)+'</td><td><b>'+fix(r.points)+'</b></td><td>'+Math.round(r.p10)+'–'+Math.round(r.p90)+'</td>'+
 '<td>'+(r.workload_delta==null?'—':signed(r.workload_delta))+'</td><td>'+r.rank+'</td><td>'+r.sim_rank+'</td><td>'+r.blend_rank+'</td></tr>').join('')
 $('empty').hidden=rows.length>0
}
const line=(a,b)=>'<div class="line"><span>'+esc(a)+'</span><b>'+esc(b)+'</b></div>'
const metric=(a,b)=>'<div><small>'+esc(a)+'</small><b>'+esc(b)+'</b></div>'
function parts(r,games,rate,depth,jm){
 let key=r.provisional?'rookie.'+r.pos+'.'+f+'.grade':r.path==='Breakout'?r.pos+'.'+f+'.starter.jm':'vet.'+r.pos+'.'+f+'.usage'
 const model=models[key], x={...r,gap:data[r.id].gap,level:r.sim*rate*games/Math.max(.001,r.games),games,depth,jm}
 let z=model.intercept,terms={}
 for(const [k,[m,s,b]] of Object.entries(model.terms))if(x[k]!=null){
  terms[k]=b*Math.max(-3,Math.min(3,(x[k]-m)/s));z+=terms[k]
 }
 return {z,terms}
}
const points=z=>Math.round(10000/(1+Math.exp(-z)))
const score=(...args)=>points(parts(...args).z)
function explain(r){
 const {z,terms}=parts(r,r.games,1,r.depth,r.jm)
 const groups={'Projected points & games':['level','games'],'Age above position threshold':['older'],'Participation & snaps':['seasonMiss','lateMissing','core'],
 'Depth & opportunity':['depth','d_share','wo'],'Scoring opportunities & non-TD output':['gap','clean'],'Receiving efficiency':['tpr','fdRate'],'JM adjusted for experience':['jmFade']}
 let effects=[]
 for(const [label,keys] of Object.entries(groups)){
   const delta=keys.reduce((total,k)=>total+(terms[k]||0),0)
   if(delta)effects.push([label,points(z)-points(z-delta)])
 }
 effects.sort((a,b)=>Math.abs(b[1])-Math.abs(a[1]))
 return '<details><summary>What drives this score?</summary><p class="sub">Change in score compared with setting each group to its historical average, one at a time. Effects overlap and do not add up.</p>'+
 effects.map(([label,n])=>line(label,(n>0?'+':'')+num(n))).join('')+'</details>'
}
function spell(r){
 if(!r.role_lead)return ''
 const phase=(title,a,b,c)=>'<div class="phase"><span>'+esc(title)+'</span><span>'+esc(a)+'</span><span>'+esc(b)+'</span><strong>'+esc(c)+'</strong></div>'
 return '<section class="event"><h3>2026 · When '+esc(r.role_lead)+' missed time</h3>'+roleTag(r)+
   phase('Period','Before','Out','Back')+phase('Games',r.role_pre_games,r.role_out_games,r.role_after_games)+
   phase('Work / game',fix(r.role_pre_work),fix(r.role_out_work),fix(r.role_after_work))+
   phase('Points / game',fix(r.role_pre_ppg),fix(r.role_out_ppg),fix(r.role_after_ppg))+
   '<p class="sub">Out in weeks '+esc(r.role_out)+'. '+(r.role_after?'Return sample from weeks '+esc(r.role_after)+'. ':'')+
   (r.role_after_games<3?'Waiting for three games back.':r.role_hits+' of 3 games back reached weekly starter range.')+
   ' Repeated absences pause the return sample. The comparison uses the first qualifying spell and does not change the score.</p></section>'
}
function growthCard(r){
 if(r.gain_rank==null)return ''
 const peer=r.top_peer&&r.peer_played<3?'The leading teammate played fewer than three of the last five. Recheck the role with competition back.':''
 const short=r.gain_active_games<8?'Limited playing sample. More games alone could lift his average.':''
 const caution=r.role_evidence==='Temporary cover'?'The injury-period role did not hold.':r.role_evidence==='Return untested'?'The return sample is incomplete.':''
 return '<section class="opportunity" id="growthCard"><h3>Opportunity watch · #'+r.gain_rank+' of '+r.gain_pool+'</h3>'+
 line('Work per team game · season → last five',fix(r.current)+' → '+fix(r.gain_closing))+
 line('Offensive snaps · season → last five',pct(r.gain_snap)+' → '+pct(r.gain_snap_late))+
 line('Other work on potentially expiring deals',pct(r.gain_vacancy))+
 line('Work per offensive appearance',fix(r.gain_active_work)+' in '+r.gain_active_games+' games')+
 line('2027 threshold for a larger role',fix(r.current+r.gain_limit)+' per team game')+
 line('At his current pace when active',r.gain_route)+
 '<p class="sub">'+esc([peer,short,caution].filter(Boolean).join(' ')||'Watch who returns, who joins the team and how often he plays alongside the leading teammate.')+'</p>'+
 '<p class="sub">Young '+r.pos+' workload forecasts have missed by '+fix(r.gain_error)+' opportunities per team game on average. This watch rank does not change his starter score.</p></section>'
}
function card(r){
 const v=!r.provisional, prior=r.prior_rank, unit=r.pos==='QB'?'pass attempts + carries':'targets + carries'
 let h='<small>OVERALL #'+r.score_rank+' &nbsp; / &nbsp; '+r.pos+r.position_rank+' &nbsp; / &nbsp; TIER '+r.tier+'</small><h2>'+esc(r.name)+'</h2>'+tags(r.tags)+
 '<p class="sub">'+esc(v?r.team||'No team':r.school||'Provisional rookie')+' · '+esc(r.path)+' · '+$('fmt').selectedOptions[0].text+'</p>'+
 '<div class="metrics">'+metric('Score / 10,000',num(r.score))+metric('Starter odds',pct(r.score/10000))+metric('Season points',fix(r.points))+'</div>'+
 line(v?'Points-only score':'Rookie position baseline',num(r.simple))+
 line('Score change from context',(r.score>r.simple?'+':'')+num(r.score-r.simple))+
 line('Original Sims → local points',fix(r.sim)+' → '+fix(r.points))+line('10th–90th percentile',fix(r.p10)+' – '+fix(r.p90))+
 line('Value rank / Sims rank / Blend rank',[r.rank,r.sim_rank,r.blend_rank].join(' / '))
 if(v){
  h+=growthCard(r)+spell(r)+explain(r)+'<h3>Opportunity & risk</h3>'+line('2026 through Week @week',r.pos+prior+' · '+r.played+' games')+
    line('Earlier → last five team games ('+r.team_at_cut+')',fix(r.early_work)+' → '+fix(r.late_work))+
    (r.top_peer?line('Last five with '+r.top_peer+' active',fix(r.recent_with_peer)+' · '+r.peer_played+' games'):'')+
    line('Appearances in last five team games',r.lateN+' / 5')+line('Games above 60% of snaps',pct(r.core))+
    line('Recent change in weighted usage share',signed(r.d_share*100)+' pp')+
    line('Projected opportunities per team game',fix(r.current)+' → '+fix(r.workload))+
    '<p class="sub">Workload counts '+unit+' and includes missed games. Recent share combines target share and 45% of carry share, scaled for appearances.</p>'+
    line('NFL seasons / prior JM',r.exp+' / '+fix(r.jmPrior))+
    line('Below '+fix(r.sim*.7)+' points',r.rank<=60?'Insufficient support':pct(r.risk))+line('Above '+fix(r.sim*1.3)+' points',pct(r.upside))
  if(r.path==='Breakout')h+='<p>Outside starter range this year with no earlier starter season recorded at this position. The model gives more weight to JM early in an NFL career.</p>'
  if(r.qb_games_scenario!=null)h+=line('QB availability scenario',fix(r.qb_games_scenario)+' games · '+fix(r.qb_games_scenario*r.sim/r.games)+' pts')
  if(r.change!==0){
    h+='<details><summary>Why season points moved '+signed(r.change)+'</summary>'
    const labels={Baseline:'December bias',Projection:'Original projection',Age:'Age',Participation:'Participation',Role:'Role & share',Production:'Non-TD output & TD chances',Receiving:'Receiving efficiency',Limit:'Adjustment cap'}
    for(const [k,label] of Object.entries(labels))if(Math.abs(r[k])>.001)h+=line(label,signed(r[k]))
    h+='<p class="sub">These terms explain the points adjustment. The starter score is a separate probability model.</p></details>'
  }
 }else h+=line('Provisional JM grade',fix(r.jm))+'<p>Rookie starter odds rely on historical prospect grades. College return decisions, NFL draft position and landing spot are still unknown. Veteran risk labels do not apply.</p>'
 const slider=(id,title,min,max,step,val)=>'<label>'+title+' <output id="'+id+'Value"></output><input id="'+id+'" type="range" min="'+min+'" max="'+max+'" step="'+step+'" value="'+val+'"></label>'
 h+='<div class="panel"><h3>Try a scenario</h3><p class="sub">Change one player while holding all others fixed. This sensitivity check leaves the board and flags unchanged.</p>'+
 (v?slider('g','Projected games',1,17,'any',r.games)+slider('rate','Scoring per game vs Sims',60,140,1,100)+slider('dep','Depth rank',1,5,1,r.depth):
 slider('jm','JM grade',0,100,'any',r.jm))+
 '<b id="scenario" aria-live="polite"></b><button class="ctl" id="restore">Restore inputs</button></div>'
 $('profile').innerHTML=h
 function update(){
  let g=r.games,rate=1,d=r.depth,jm=r.jm
  if(v){
   g=+$('g').value;rate=+$('rate').value/100;d=+$('dep').value
   $('gValue').value=fix(g);$('rateValue').value=(rate*100).toFixed(0)+'%';$('depValue').value=d
  }else{jm=+$('jm').value;$('jmValue').value=fix(jm)}
  const s=score(r,g,rate,d,jm)
  let order=1+pool.filter(q=>q.id!==r.id&&(q.score>s||(q.score===s&&q.rank<r.rank))).length
  $('scenario').textContent=num(s)+' score · '+pct(s/10000)+' starter odds · #'+order+' in pool'
 }
 $('profile').querySelectorAll('input').forEach(e=>e.oninput=update)
 $('restore').onclick=()=>{$('profile').querySelectorAll('input').forEach(e=>e.value=e.defaultValue);update()}
 update()
 $('card').showModal();$('card').scrollTop=0
}
$('head').onclick=e=>{const k=e.target.dataset.sort;if(!k)return;dir=k===sort?-dir:(['name','rank','sim_rank','blend_rank','tier','tags'].includes(k)?1:-1);sort=k;draw()}
$('rows').onclick=e=>{const b=e.target.closest('.player');if(b)card(pool.find(x=>x.id===+b.dataset.id))}
$('close').onclick=()=>$('card').close()
$('reset').onclick=()=>{document.querySelectorAll('select').forEach(s=>s.selectedIndex=0);$('find').value='';sort='score';dir=-1;draw()}
for(const el of document.querySelectorAll('select,#find'))el.addEventListener('input',()=>{
 if(el.id==='filter'){
   if(el.value.startsWith('Young opportunity')){sort='gain_rank';dir=1}
   else if(sort==='gain_rank'){sort='score';dir=-1}
 }
 draw()
})
draw()
</script></body></html>"""
