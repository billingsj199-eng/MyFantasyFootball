'use strict';
// One-game smoke check. Writes evidence locally. No login, server edits or refresh clicks.
const {chromium,devices}=require('@playwright/test');
const fs=require('node:fs'), path=require('node:path');
const site='https://www.myfantasyfootball.co/';
const api='https://us-central1-jackb933-website.cloudfunctions.net/liveNfl';
const espn='https://site.api.espn.com/apis/site/v2/sports/football/nfl/scoreboard';
const sleeper='https://api.sleeper.com/stats/nfl/2026/15?season_type=regular&position[]=QB&position[]=RB&position[]=WR&position[]=TE&position[]=K&position[]=DEF';
const preview=process.argv.includes('--pregame');
const out=require.main!==module?null:process.env.GAME_EVIDENCE || fs.mkdtempSync(path.join(require('node:os').tmpdir(),'mff-game-'));
if(out)fs.mkdirSync(out,{recursive:true});
const wait=ms=>new Promise(r=>setTimeout(r,ms));
const abbr=x=>x.team?.abbreviation;
const norm=n=>String(n).toLowerCase().replace(/\s+(jr\.?|sr\.?|ii|iii|iv|v)$/i,'').replace(/[^a-z0-9]/g,'');
const read=async url=>{
  const response=await fetch(url,{signal:AbortSignal.timeout(12000)});
  if(!response.ok) throw Error('HTTP '+response.status);
  return response.json();
};
async function official(){
  const sb=await read(espn);
  const c=sb.events?.find(e=>e.competitions?.[0].competitors?.some(t=>abbr(t)==='LAC'))?.competitions[0];
  if(!c||+sb.week.number!==15||+sb.season.year!==2026||!c.competitors.some(t=>abbr(t)==='SF'))throw Error('No matching SF at LAC event');
  return {phase:c.status.type.state,period:c.status.period,half:/HALFTIME/.test(c.status.type.name),clock:c.status.displayClock,
    scores:Object.fromEntries(c.competitors.map(t=>[abbr(t),+t.score])),at:Date.now()};
}
async function stats(){
  const rows=await read(sleeper);
  return rows.filter(r=>['SF','LAC'].includes(r.team||r.player?.team)&&r.stats&&r.player)
    .map(r=>({name:r.player.position==='DEF'?'DEF:'+r.player_id:[r.player.first_name,r.player.last_name].join(' '),
      ppr:r.stats.pts_ppr??0, half:r.stats.pts_half_ppr??0, std:r.stats.pts_std??0}));
}
async function sources(){
  const [nfl,fantasy]=await Promise.allSettled([official(),stats()]);
  return {nfl:nfl.value||{error:nfl.reason.message},fantasy:fantasy.value||[],statsError:fantasy.reason?.message,at:Date.now()};
}
const results={site,matchup:'SF at LAC, Week 15 of 2026',preview,samples:[],browsers:[],review:[],notes:[]};
const opened=[];
const match='#whPanel button[data-hub="game:LAC"]';
const save=()=>fs.writeFileSync(path.join(out,'check.json'),JSON.stringify(results,null,2));
async function launch(mobile){
  const device=mobile?'phone':'desktop';
  // Separate Chrome processes keep both dashboards visible and timers running.
  const b=await chromium.launch({channel:'chrome',headless:true});
  opened.push(b);
  const p=await b.newPage({...mobile?devices['Pixel 5']:{viewport:{width:1440,height:900}},locale:'en-US',timezoneId:'America/New_York'});
  const evidence={device,feed:[],errors:[]};
  results.browsers.push(evidence);
  p.on('pageerror',e=>evidence.errors.push(e.message.slice(0,160)));
  p.on('requestfailed',r=>{if(r.url()===api)evidence.errors.push('Feed '+r.failure()?.errorText)});
  p.on('response',async r=>{
    if(r.url()!==api) return;
    const rec={at:Date.now(),http:r.status()};
    evidence.feed.push(rec);
    try {
      const raw=await r.body();
      const body=JSON.parse(raw);
      Object.assign(rec,{decodedBytes:raw.length,networkBytes:(await r.request().sizes()).responseBodySize,
        fetchMs:Math.round(r.request().timing().responseEnd),gameAt:body.at,pointsAt:body.pointsAt,week:body.week?.number,
        playerRows:body.points?.length||0,
        game:body.events?.find(e=>e.competitions?.[0].competitors?.some(t=>abbr(t)==='LAC')),
        points:body.points?.filter(r=>['LAC','SF'].includes(r.team))});
    }catch(e){rec.error=e.message.slice(0,100)}
  });
  await p.addInitScript(()=>{
    if(location.origin==='https://www.myfantasyfootball.co')localStorage.setItem('mff_seen_intro','1');
    window.__checkLong=[];
    try{new PerformanceObserver(list=>{
      window.__checkLong.push(...list.getEntries().map(e=>({start:Math.round(e.startTime),duration:Math.round(e.duration)})));
    }).observe({entryTypes:['longtask']})}catch{}
  });
  p.setDefaultTimeout(20000);
  evidence.loadedAt=Date.now();
  await p.goto(site,{waitUntil:'domcontentloaded',timeout:45000});
  await p.waitForFunction(()=>window.MffHome && window._weeklyPublishedWeek);
  if(mobile) await p.tap('#whScores');else await p.click('#whScores');
  await p.waitForFunction(()=>window._liveWeekState?.sbWeek===15 && window._liveWeekState.games?.LAC?.opp==='SF',null,{timeout:16000}).catch(()=>{});
  await p.locator(match).waitFor();
  if(mobile)await p.tap(match);else await p.click(match);
  await p.locator('#whPanel .wh-player').first().waitFor();
  return {p,device,evidence};
}
async function sample(client,index,last) {
  const {device,p}=client;
  const data=await p.evaluate(selector=>{
    const el=document.querySelector(selector);
    const panel=document.querySelector('#whPanel');
    const board=window._liveWeekState||{}, sf=board.games?.SF;
    const buttons=Array.from(el?.parentElement?.querySelectorAll('.wh-player')||[]);
    const rows=buttons.map(node=>{
      const name=node.dataset.hub.slice(7), point=node.querySelector('strong');
      const box=point.getBoundingClientRect();
      return {name,text:point.innerText,team:node.querySelector('small')?.innerText,
       clipped:box.right>innerWidth+1||box.left<0||point.scrollWidth>point.clientWidth+2};
    });
    const rect=el?.getBoundingClientRect();
    const shown=el?.querySelector('strong')?.innerText.trim().replace(/\s+/g,' ');
    return {now:Date.now(),visible:!document.hidden,heading:panel.querySelector('h3')?.innerText,
      note:panel.querySelector('small')?.innerText,score:shown,clock:el?.querySelector('small')?.innerText,
      scoreAt:board.at,pointsAt:board.actAt,phase:sf?.st,feedTag:sf?.tag,
      expected:sf?.st==='pre'?'SF @ LAC':sf?'SF '+sf.pts+' @ LAC '+sf.oppPts:null,
      week:board.sbWeek,expanded:el?.getAttribute('aria-expanded')==='true',
      overflow:Math.max(document.documentElement.scrollWidth-innerWidth,panel.scrollWidth-panel.clientWidth),
      fits:!!rect && rect.width>0 && rect.right<=innerWidth+1 && rect.left>=-1,
      fmt:typeof rankingScoringFmt==='string'?rankingScoringFmt:null,rows,
      width:innerWidth,elapsed:Math.round(performance.now()),longTasks:window.__checkLong?.length,
      responseWindows:performance.getEntriesByType('resource').filter(e=>e.name.endsWith('/liveNfl')).slice(-3).map(e=>({
        at:Math.round(e.responseEnd),longMs:(window.__checkLong||[]).filter(t=>t.start>=e.responseEnd-5 && t.start<=e.responseEnd+650).map(t=>t.duration)
      }))};
  },match);
  if(index===0||last){
    if(await p.locator(match).count())await p.locator(match).evaluate(n=>n.scrollIntoView({block:'center'}));
    await p.screenshot({path:path.join(out,device+'-'+index+'.png')});
  }
  return {device,...data};
}

function clockMatches(label,ref){
  if(ref.phase==='post')return label==='FINAL';
  if(ref.half)return label==='HALF';
  const m=/^(Q\d|OT) (\d+):(\d\d)$/.exec(label);
  if(!m || m[1]!== (ref.period>=5?'OT':'Q'+ref.period))return false;
  const [min,sec]=ref.clock.split(':').map(Number);
  return Math.abs((+m[2]-min)*60 + (+m[3]-sec))<=90;
}

function assess(report) {
  const flags=[], notes=[];
  const latest=report.samples.at(-1);
  const refs=report.samples.map(s=>s.refs).filter(Boolean);
  const nfl=refs.at(-1)?.nfl;
  const stats=refs.at(-1)?.fantasy||[];
  if(!nfl?.scores)flags.push('ESPN cross-check unavailable');
  for(const device of ['desktop','phone']){
    const ev=report.browsers.find(e=>e.device===device);
    const rows=report.samples.flatMap(s=>s.screens.filter(r=>r.device===device));
    const last=rows.at(-1);
    const flag=why=>flags.push(device+' · '+why);
    if(!ev || !last || !latest.screens.includes(last)){
      flag('no usable final sample');
      continue;
    }
    if(ev.errors.length)flag('browser errors recorded');
    ev.afterRefresh=Object.values(Object.fromEntries(rows.flatMap(r=>r.responseWindows||[]).map(r=>[r.at,r]))).slice(1);
    const good=ev.feed.filter(f=>f.http===200 && f.week===15);
    if(!good.length)flag('no successful Week 15 Firebase response');
    if(rows.some(r=>!r.visible || !r.fits || r.overflow>1 || !r.expanded || r.rows.some(x=>x.clipped)))flag('dashboard hidden, collapsed or clipped');
    if(!last.rows.length || last.week!==15 || last.expected!==last.score || /Saved|Last known|unavailable/i.test(last.note))flag('missing, stale or incorrectly displayed score');
    if(report.preview) {
      if(last.phase!=='pre' || last.score!=='SF @ LAC' || !last.rows.some(r=>r.text.endsWith(' proj')))flag('expected the scheduled game with projections');
      if(nfl?.phase!=='pre')flag('pregame state differs from ESPN');
      continue;
    }
    if(!['in','post'].includes(last.phase)){flag('no in-game or final data');continue}
    const active=rows.filter(r=>r.phase==='in');
    if(last.phase==='in'){
      if(good.length<2 || new Set(active.map(r=>r.scoreAt).filter(Boolean)).size<2)flag('scoreboard did not refresh automatically');
      if(new Set(active.map(r=>r.pointsAt).filter(Boolean)).size<2)flag('fantasy feed did not refresh automatically');
      if(!last.scoreAt || last.now-last.scoreAt>120000)flag('scoreboard over two minutes old');
      if(!last.pointsAt || last.now-last.pointsAt>180000)flag('fantasy data missing or over three minutes old');
      if(new Set(active.map(r=>r.clock)).size===1)notes.push(device+' · Clock held steady, possibly a break in play');
    }
    const label=last.clock?.replace(/[+−]\s*$/,'').trim();
    if(!label || label!==last.feedTag)flag('displayed clock differs from the site feed');
    if(nfl?.scores){
      if(last.score!=='SF '+nfl.scores.SF+' @ LAC '+nfl.scores.LAC)flag('score differs from ESPN');
      if(last.phase!==nfl.phase || !clockMatches(label,nfl))flag('period or clock differs from ESPN');
    }
    if(!last.rows.some(x=>x.text.endsWith(' pts')) || last.rows.some(x=>x.text.endsWith(' proj')))flag('actuals missing or projections still visible');
    const matched=[],issues=[];
    for(const row of last.rows) {
      const source=stats.find(x=>norm(x.name)===norm(row.name));
      if(!source)continue;
      const value=source[last.fmt],shown=parseFloat(row.text);
      if(!row.text.endsWith(' pts') || !Number.isFinite(value) || !Number.isFinite(shown) || Math.abs(shown-value)>.051)issues.push([row.name,row.text,value]);
      else matched.push(row.name);
    }
    ev.playerChecks={matched,issues};
    if(matched.length<2)flag('fewer than two verified Sleeper totals');
    if(issues.length)flag('points differ from Sleeper for '+issues.map(x=>x[0]).join(', '));
  }
  const pair=latest.screens;
  if(pair.length===2 && pair[0].score!==pair[1].score)flags.push('Score differs between screens');
  if(pair.length===2 && pair[0].fmt===pair[1].fmt && pair[0].rows.some(r=>pair[1].rows.find(p=>p.name===r.name)?.text!==r.text))flags.push('Displayed player totals differ between screens');
  report.notes=notes;
  return flags;
}
function summary(){
  const lines=['## SF at LAC · '+(preview?'Pregame rehearsal':'Thursday night check'),
    '','Checked '+new Date().toLocaleString('en-US',{timeZone:'America/New_York'})+' ET on [MyFantasyFootball.co]('+site+').',''];
  const clean=v=>String(v??'—').replace(/[|<>[\]\r\n]/g,' ').slice(0,220);
  if(results.review.length)lines.push('**Review needed**',...results.review.map(x=>'- '+clean(x)));
  else lines.push(preview?'Both layouts loaded the Week 15 pregame feed. No in-game points tested.':'Both layouts passed the automatic checks.');
  if(results.firstReview?.length)lines.push('','Rechecked after 90 seconds',...results.firstReview.map(x=>'- '+clean(x)));
  const final=results.samples.at(-1);
  const ref=final?.refs?.nfl;
  if(ref?.scores)lines.push('','ESPN · '+clean([ref.phase,'SF '+ref.scores.SF,'LAC '+ref.scores.LAC,ref.phase==='in'?'Q'+ref.period+' '+ref.clock:''].join(' ')));
  for(const device of ['desktop','phone']){
    const ev=results.browsers.find(b=>b.device===device);
    const rows=results.samples.flatMap(s=>s.screens.filter(r=>r.device===device));
    if(!ev || !rows.length)continue;
    const last=rows.at(-1);
    const largest=Math.max(0,...ev.feed.map(x=>x.networkBytes||x.decodedBytes||0));
    const tasks=(ev.afterRefresh||[]).flatMap(w=>w.longMs);
    lines.push('', '### '+(device==='desktop'?'Desktop Chrome':'Pixel 5 emulation in Chrome')+' · '+last.width+' px',
      '',clean(last.score)+' · '+clean(last.clock)+' · '+clean(last.fmt)+' · '+clean(last.note),
      '', 'Feed responses '+ev.feed.length+' · Largest '+(largest/1024).toFixed(1)+' KiB · Long tasks within 650 ms of updates '+tasks.length+(tasks.length?' · Longest '+Math.max(...tasks)+' ms':''),
      '', '| Player | Displayed | Sleeper |','|---|---:|---:|');
    for(const r of last.rows){
      const expected=final.refs?.fantasy?.find(p=>norm(p.name)===norm(r.name))?.[last.fmt];
      lines.push('| '+clean(r.name)+' | '+clean(r.text)+' | '+(preview?'—':clean(expected))+' |');
    }
  }
  lines.push('',...results.notes.map(n=>'- '+clean(n)),'','See the attached screenshots and check.json for the full time series.');
  const md=lines.join('\n')+'\n';
  fs.writeFileSync(path.join(out,'report.md'),md);
  if(process.env.GITHUB_STEP_SUMMARY)fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY,md);
}
async function main(){
  console.log('Evidence',out);
  const attempts=await Promise.allSettled([launch(false),launch(true)]);
  const clients=attempts.filter(c=>c.status==='fulfilled').map(c=>c.value);
  for(const a of attempts)if(a.status==='rejected')results.review.push(a.reason.message.slice(0,250));
  if(!clients.length)throw Error('No dashboard loaded');
  const capture=async(index,withSources,screenshot)=>{
    const [screens,refs]=await Promise.all([
      Promise.all(clients.map(c=>sample(c,index,screenshot))),
      withSources?sources():null
    ]);
    results.samples.push({screens,refs});
    console.log(index,screens.map(r=>[r.device,r.score,r.clock,r.note,r.fmt,r.rows.slice(0,2).map(x=>x.name+' '+x.text).join(', ')]));
    save();
  };
  const steps=preview?[0]:[0,37,77,117,158];
  const start=Date.now();
  for(const [i,sec] of steps.entries()){
    await wait(Math.max(0,start+sec*1000-Date.now()));
    await capture(i,i===0||i===2||i===steps.length-1,i===steps.length-1);
  }
  let issues=assess(results);
  // Avoid failing on a just-scored TD while the upstream feeds catch up.
  if(issues.length && !preview){
    results.firstReview=issues;
    console.log('Rechecking',issues);
    save();
    await wait(90000);
    await capture(steps.length,true,true);
    issues=assess(results);
  }
  results.review.push(...issues);
}
if(require.main===module){
  main().catch(e=>results.review.push(e.message.slice(0,250))).finally(async()=>{
    await Promise.allSettled(opened.map(b=>b.close()));
    save();
    summary();
    console.log('Review',results.review);
    if(results.review.length)process.exitCode=1;
  });
}
module.exports={assess};
