// Build the daily game alongside the small Home quiz. No API calls from the game,
// no randomized grading, and no need for a browser to load entire game logs.
'use strict';
const fs=require('node:fs'), path=require('node:path'),crypto=require('node:crypto');
const {todayET,addDays,calendarContext,diffDays}=require('./calendar');
const history=require('./five_history.json');
const positions=['QB','RB','WR','TE'];
const units={pts:'PPR points',half:'half-PPR points',standard:'non-PPR points',rec:'receptions',yards:'scrimmage yards',pass:'passing yards',
  targets:'targets',touches:'touches',pick:'overall pick',rush:'rushing yards',air:'receiving yards'};
const rounds={SB:'Super Bowl',WC:'Wild Card',DIV:'Divisional round',CON:'Conference championships'};
const aliases={LA:'LAR',WSH:'WAS',JAC:'JAX',OAK:'LV',SD:'LAC',STL:'LAR'};
const team=t=>aliases[t]||t;
const key=n=>n.toLowerCase().replace(/\s+\((QB|RB|TE|WR)\)$/i,'').replace(/\s+(jr|sr|ii|iii|iv|v)\.?$/i,'').replace(/[^a-z0-9]/g,'');
const shortDay=d=>new Date(d+'T12:00Z').toLocaleDateString('en-US',{month:'short',day:'numeric',timeZone:'UTC'});
const etKick=new Intl.DateTimeFormat('en-US',{timeZone:'America/New_York',weekday:'short',month:'short',day:'numeric',hour:'numeric',minute:'2-digit'});
function read(root,name,variable) {
  const file=path.join(root,'data',name);
  if(!fs.existsSync(file))return null;
  const raw=fs.readFileSync(file,'utf8');
  if(!variable)return JSON.parse(raw);
  const start=raw.indexOf(variable+'=');
  const alt=raw.indexOf(variable+' =');
  const at=Math.max(start,alt);
  if(at<0)throw new Error('Missing '+variable);
  return JSON.parse(raw.slice(raw.indexOf('=',at)+1,raw.lastIndexOf(';')));
}
function metrics(name,pos,yr,tm,s){
  const rec=s.rec??s.rc??0;
  return {name,pos,yr,tm,pts:Math.round((s.fpts+rec*.5)*10)/10,rec,yards:(s.ry||0)+(s.rcy||0),
    pass:s.py||0,targets:s.tgt||0,touches:(s.ra||0)+rec,rush:s.ry||0,air:s.rcy||0};
}
function readData(root) {
  const seasons={},drafts={},slates={},news=[],fixtures=[];
  const years=new Set(fs.readdirSync(path.join(root,'data')).map(f=>/^(?:camp_news|weather|nfl_schedule)_(\d{4})\./.exec(f)?.[1]).filter(Boolean));
  for(const yr of years) {
    const feed=read(root,'camp_news_'+yr+'.json');
    news.push(...(feed?.items||[]));
    const schedule=read(root,'weather_'+yr+'.js','WEATHER_'+yr);
    for(const [week,games] of Object.entries(schedule?.weeks||{}))for(const {away,home,kick} of Object.values(games)){
      if(!away||!home||!Number.isFinite(Date.parse(kick)))continue;
      fixtures.push({season:+yr,week:+week,home:team(home),away:team(away),kick});
    }
    // The full-season file also covers weeks without confirmed kickoff times.
    const source=path.join(root,'data','nfl_schedule_'+yr+'.js');
    if(fs.existsSync(source)){
      const pairs=fs.readFileSync(source,'utf8').split('NFL_SCHEDULE_'+yr+' = {')[1]?.split('};')[0]||'';
      for(const [,week,chunk] of pairs.matchAll(/^\s*(\d+):\s*\[([\s\S]*?)^\s*\],/gm)){
        if(schedule?.weeks?.[week])continue;
        for(const [,away,home] of chunk.matchAll(/\['([A-Z]+)','([A-Z]+)'\]/g)){
          fixtures.push({season:+yr,week:+week,home:team(home),away:team(away)});
        }
      }
    }
  }
  const archive=read(root,'all_players.js','ALL_PLAYERS_DB')||[];
  for(const {pos,name,career,debut} of archive){
    if(!positions.includes(pos)||!name)continue;
    for(const s of career||[]){
      if(!s.tm||s.yr<1999||s.gp<4||s.fpts<50)continue;
      (seasons[s.yr]||=[]).push({...metrics(name,pos,s.yr,s.tm,s),rookie:debut===s.yr});
    }
  }
  for(const {y,t,p,n,pos} of Object.values(read(root,'historical_draft_picks.js','HISTORICAL_DRAFT_PICKS')||{})){
    if(positions.includes(pos)&&p>0&&n&&t)(drafts[y]||=[]).push({yr:y,tm:t,pick:p,name:n,pos});
  }
  const logs=read(root,'weekly_stats_active.js','WEEKLY_STATS_ACTIVE')||{};
  for(const [name,p] of Object.entries(logs)){
    if(!positions.includes(p.pos))continue;
    for(const [yr,weeks] of Object.entries(p.seasons||{}))for(const row of weeks){
      if(!row.tm||!row.opp||!Number.isFinite(row.fpts)||row.wk<1||row.wk>18)continue;
      ((slates[yr]||={})[row.wk]||=[]).push(metrics(name,p.pos,+yr,team(row.tm),row));
    }
  }
  return {seasons,drafts,slates,news,fixtures};
}

function theme(day) {
  const c=calendarContext(day),wk=c.nflWeek,month=+day.slice(5,7);
  const gap=diffDays(c.anchors.superBowl,day);
  const round=gap>=-1&&gap<=13?'SB':c.playoffWindow?gap<=20?'CON':gap<=27?'DIV':'WC':'';
  // The 2027 draft runs Apr 29–May 1. Include the first week of rookie drafts.
  // https://www.nfl.com/news/nfl-announces-dates-for-2027-draft-in-washington-d-c
  const draft=c.draftWindow||(day>='2027-05-03'&&day<='2027-05-07');
  const label=round?rounds[round]+(round==='SB'?' week':''):draft?'NFL Draft':c.combineWindow?'Scouting Combine':
    c.freeAgencyWindow?'Free agency':c.thanksgivingDay||c.blackFriday?'Thanksgiving football':
    c.kickoffWeek?'Kickoff week':wk?(c.fantasyPlayoffs?(wk===17?'Championship':'Fantasy playoffs')+' · ':'')+'Week '+wk:
    month===8||month===9?'Fantasy draft season':month===7?'Training camp':month===5?'Rookie watch':
    month===6?'Best ball season':month===4?'Draft countdown':'Offseason spotlight';
  return {...c,round,draft,label,month};
}
function safeLink(url){
  try {const u=new URL(url);return u.protocol==='https:'&&!u.username&&!u.password?u.href:'';}catch{return '';}
}
const practice={scoring:'Fantasy scoring',playoffs:'Fantasy playoffs',draft:'NFL Draft',post:'NFL playoffs',sb:'Super Bowl'};
function edition(day,data,topic='',variation=0){
  const c=theme(day),sy=c.seasonYear,wk=c.nflWeek;
  let state=((c.dayIndex+variation*7919)*2654435761)>>>0;
  function mix(list){
    const a=list.slice();
    for(let i=a.length-1;i>0;i--){
      state=(Math.imul(state,1664525)+1013904223)>>>0;
      const j=Math.floor(state/4294967296*(i+1));
      [a[i],a[j]]=[a[j],a[i]];
    }
    return a;
  }
  const questions=[],seen=new Set(),usedMetrics=new Set();
  function add(info,pool,metrics,required=[]){
    if(questions.length===5)return false;
    const available=pool.filter(p=>!seen.has(key(p.name))&&p.name&&p.tm);
    // Prefer new stats. Every comparison uses four different names and values.
    const stats=mix(metrics).sort((a,b)=>Number(usedMetrics.has(a))-Number(usedMetrics.has(b)));
    for(const metric of stats){
      const candidates=available.filter(p=>p[metric]>0 && Number.isFinite(p[metric])&&
        (p.pos!=='QB'||!['touches','rec','targets','yards','air'].includes(metric)));
      if(candidates.length<4)continue;
      candidates.sort((a,b)=>b[metric]-a[metric]);
      const picks=[];
      const eligible=p=>!picks.some(q=>key(p.name)===key(q.name)||p[metric]===q[metric]);
      for(const predicate of required){
        const p=mix(candidates.filter(predicate).slice(0,4)).find(eligible);
        if(!p)break;
        picks.push(p);
      }
      if(picks.length<required.length)continue;
      const shortlist=metric==='pick'?candidates.slice(-16):candidates.slice(0,14);
      for(const p of mix(shortlist)){
        if(picks.length===4)break;
        if(eligible(p))picks.push(p);
      }
      if(picks.length!==4)continue;
      const unit=units[metric];
      const prompt=info.focus?'Which player was in the report?':metric==='pick'?'Who was drafted first?':
        metric==='pts'?'Who scored the most in full PPR?':metric==='targets'?'Who drew the most targets?':
        metric==='touches'?'Who handled the most touches?':metric==='rec'?'Who caught the most passes?':
        'Who led these four in '+unit+'?';
      const players=mix(picks).map(({name,pos,tm,yr,...rest})=>({name,pos,tm,yr,value:rest[metric]}));
      questions.push({...info,metric,unit,prompt,players});
      players.forEach(p=>seen.add(key(p.name)));
      usedMetrics.add(metric);
      return true;
    }
    return false;
  }
  const years=Object.keys(data.seasons).map(Number).filter(y=>y<sy||y===sy&&!wk&&c.month<3).sort((a,b)=>b-a);
  const last=years[0], yearList=mix(years.slice(0,15));
  const weeks=data.slates[sy]||{};
  const limit=wk||((c.round||c.month<=2)?19:1);
  const through=Math.max(0,...Object.keys(weeks).map(Number).filter(w=>w<limit&&weeks[w].length>=180));
  const totals=new Map();
  for(let i=1;i<=through;i++)for(const p of weeks[i]||[]){
    const entry=totals.get(p.name);
    if(!entry)totals.set(p.name,{...p});
    else {
      entry.tm=p.tm;
      for(const k of Object.keys(units))if(k in p)entry[k]=Math.round((entry[k]+p[k])*10)/10;
    }
  }
  const current=[...totals.values()];
  const seasonLabel=through?sy+' through Week '+through:last+' regular season';
  const recent=through?current:data.seasons[last]||[];
  const line=['yards','targets','rec','touches','air','rush'];
  const note='Full PPR awards one point per reception.';
  function headline(){
    const stories=data.news.filter(n=>n.player&&n.headline&&safeLink(n.url)&&/^\d{4}-\d\d-\d\d$/.test(n.date)
      &&n.date<day&&diffDays(day,n.date)<=3);
    const weight=n=>({transaction:6,role:5,riser:4,faller:4,injury:3}[n.tag]||2)+
      (/record|milestone|traded|extension/i.test(n.headline)?5:0);
    for(const n of mix(stories).sort((a,b)=>b.date.localeCompare(a.date)||weight(b)-weight(a))){
      const player=recent.find(p=>key(p.name)===key(n.player)&&p.pos===n.pos);
      if(!player)continue;
      const peers=recent.filter(p=>p.pos===player.pos);
      // Keep a real report as the clue. Include one unique fantasy total so
      // the answer is unambiguous even if several players had the same news.
      const lastName=n.player.replace(/\s+(Jr|Sr|II|III|IV|V)\.?$/i,'').split(' ').at(-1);
      const escaped=s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
      const masked=n.headline.replace(new RegExp('(?:'+escaped(n.player)+'|'+escaped(lastName)+')(?=\\W|$)','gi'),'___');
      if(!masked.includes('___')||masked.length>146)continue;
      const info={kind:'news',label:'In the news · '+shortDay(n.date),context:masked,full:n.headline,
        period:seasonLabel,source:safeLink(n.url),focus:player.name};
      if(add(info,peers,['pts'],[p=>p===player]))return true;
    }
    return false;
  }
  function matchup(){
    const scheduled=data.fixtures.filter(f=>f.season===sy&&f.kick).map(f=>({...f,date:todayET(new Date(f.kick))}))
      .filter(f=>f.date>=day&&diffDays(f.date,day)<=6);
    const games=scheduled.length?mix(scheduled).sort((a,b)=>a.date.localeCompare(b.date)):
      mix(data.fixtures.filter(f=>!f.kick&&f.season===sy&&f.week===wk));
    for(const game of games){
      const {away,home,kick}=game;
      if(questions.some(q=>q.match===away+' at '+home))continue;
      const sides=[away,home];
      const pair=recent.filter(p=>sides.includes(team(p.tm))&&p.pos!=='QB');
      if(add({kind:'match',label:'Matchup · '+away+' at '+home,match:away+' at '+home,
        context:kick?etKick.format(new Date(kick))+' ET':sy+' · Week '+wk,period:seasonLabel,kick},
        pair,['targets','yards','touches','pts','rec'],sides.map(t=>p=>team(p.tm)===t)))return true;
    }
    return false;
  }
  function throwback(kind){
    const pool=history[kind]||{};
    for(const yr of mix(Object.keys(pool))){
      const rows=pool[yr].map(([name,pos,tm,pts,rec,yards,pass,targets,touches,date])=>({name,pos,tm,yr:+yr,pts,rec,yards,pass,targets,touches,date}));
      if(!rows.length||rows.at(0).date>=day)continue;
      const period=kind==='SB'?'Super Bowl · '+shortDay(rows[0].date)+', '+rows[0].date.slice(0,4):
        yr+' · '+(rounds[kind]||'Week '+kind.slice(1));
      if(questions.some(q=>q.period===period))continue;
      if(add({kind:'flashback',label:rounds[kind]?'Playoff flashback':'Week '+kind.slice(1)+' rewind',
        context:kind==='SB'?[...new Set(rows.map(p=>p.tm))].join(' vs '):'Single-game stats',period},rows,
        questions.length===0?['pts']:['pts','yards','targets','rec','touches','pass']))return true;
    }
    return false;
  }
  function draftClass(){
    for(const y of mix(Object.keys(data.drafts).filter(y=>+y<+day.slice(0,4)))){
      if(add({kind:'draft',label:'Draft capital',period:y+' NFL Draft',context:'The lowest overall pick number wins.'},
        data.drafts[y],['pick']))return true;
    }
  }
  function season(rookie=false){
    for(const y of yearList){
      const players=data.seasons[y].filter(p=>!rookie||p.rookie);
      const period=y+(rookie?' rookies':' regular season');
      if(questions.some(q=>q.period===period))continue;
      const position=mix(positions)[0];
      if(add({kind:'season',label:rookie?'Rookie impact':position+' spotlight',period,
        context:rookie?'First NFL season':'Season totals'},
        players.filter(p=>rookie||p.pos===position),questions.length===0||rookie?['pts','yards','rec']:position==='QB'?['pass','pts']:line))return true;
    }
  }
  function recentGame(){
    if(through && (wk||c.round)){
      const type=mix(positions)[0];
      return add({kind:'last',label:'Last time out',period:sy+' · Week '+through,context:type+' box scores'},
        weeks[through].filter(p=>p.pos===type),type==='QB'?['pts','pass']:['pts',...line]);
    }
  }
  function scoring(){
    const formats=mix(['pts','half','standard','pts','half']);
    for(const yr of yearList){
      if(questions.length===5)break;
      const pos=mix(['WR','RB','TE'])[0];
      const format=formats[questions.length];
      const pool=data.seasons[yr].filter(p=>p.pos===pos).map(p=>({...p,
        half:Math.round((p.pts-p.rec*.5)*10)/10,standard:Math.round((p.pts-p.rec)*10)/10}));
      add({kind:'scoring',label:pos+' scoring',period:yr+' regular season',
        context:format==='standard'?'No reception bonus':format==='half'?'0.5 per catch':'1 point per catch'},pool,[format]);
    }
  }
  if(topic==='scoring')scoring();
  else if(topic==='playoffs'||topic==='post'||topic==='sb'){
    const games=topic==='playoffs'?['W15','W16','W17']:topic==='post'?['WC','DIV','CON']:['SB'];
    for(let i=0;i<5;i++)throwback(games[i%games.length]);
  }else if(topic==='draft'){
    draftClass();season(true);draftClass();season(true);draftClass();
  }else if(c.round){
    throwback(c.round);
    matchup();
    headline();
    while(questions.length<5&&throwback(c.round)){}
  }else if(c.draft||c.combineWindow||c.month===4||c.month===5){
    draftClass();season(true);headline();draftClass();season(true);draftClass();
  }else if(wk||c.kickoffWeek){
    if(c.postGameDays)recentGame();
    matchup();headline();throwback('W'+(wk||1));
    if(!c.postGameDays)recentGame();
    matchup();
  }else{
    headline();season(true);season();
    if(c.freeAgencyWindow)draftClass();
    if(c.month>=6&&c.month<=9)scoring();
  }
  for(let n=0;questions.length<5&&n<8;n++)season(n===3);
  if(questions.length!==5)throw new Error('Incomplete daily fantasy quiz for '+day);
  const hints={pts:note,yards:'Scrimmage yards combine rushing and receiving yards.',
    targets:'Targets count passes intended for a player, including incompletions.',
    touches:'Touches here are carries plus receptions.',pick:'Earlier picks have smaller overall numbers.'};
  for(const q of questions)q.explanation=hints[q.metric]||'';
  const title=practice[topic]||c.label;
  const lead=questions.find(q=>q.match)?.match;
  const topics=[lead,questions.some(q=>q.kind==='news')?'Player news':'',c.draft?'Rookie impact':c.round?'Postseason PPR':'Fantasy stats'].filter(Boolean);
  return {day,title,subtitle:topics.join(' · '),questions};
}
// Only a daily player needs the questions. The page shell gets a tiny title,
// description and content hash per date. Reuse today's published file even if
// new reports land mid-round. Future editions update with every site release.
const hash=body=>crypto.createHash('sha256').update(body).digest('hex').slice(0,12);
const fileFor=day=>'data/fantasy-five/'+day+'.json';
function valid(pack,day){
  return pack?.day===day&&typeof pack.title==='string'&&typeof pack.subtitle==='string'&&
    Array.isArray(pack.questions)&&pack.questions.length===5&&pack.questions.every(q=>
      typeof q.period==='string'&&typeof q.prompt==='string'&&Object.hasOwn(units,q.metric)&&
      (!q.source||safeLink(q.source))&&Array.isArray(q.players)&&q.players.length===4&&
      (!q.focus||q.players.some(p=>p.name===q.focus))&&
      new Set(q.players.map(p=>p.value)).size===4&&new Set(q.players.map(p=>p.name)).size===4&&
      q.players.every(p=>typeof p.name==='string'&&p.name&&positions.includes(p.pos)&&Number.isFinite(p.value)&&p.value>0));
}
async function existing(day){
  const url='https://www.myfantasyfootball.co/'+fileFor(day)+'?edition='+day;
  for(let i=0;i<2;i++)try{
    const res=await fetch(url,{signal:AbortSignal.timeout(4500),redirect:'error'});
    if(res.status===404)return;
    if(!res.ok)continue;
    const record=await res.json();
    if(valid(record,day))return record;
  }catch(e){console.warn('Daily read:',e.message);}
}
// Team schedules in the weather feed cover the regular season. During
// the postseason use announced matchups only, never projected seeds.
async function playoffGames(data,today){
  if(!theme(today).playoffWindow&&theme(today).nflWeek!==18)return;
  const range=[today,addDays(today,13)].map(s=>s.replace(/-/g,'')).join('-');
  try{
    const r=await fetch('https://site.api.espn.com/apis/site/v2/sports/football/nfl/scoreboard?dates='+range,{signal:AbortSignal.timeout(4800)});
    if(!r.ok)return;
    for(const e of (await r.json()).events||[]){
      if(+e.season?.type!==3||!Number.isFinite(Date.parse(e.date)))continue;
      const sides=e.competitions?.[0]?.competitors||[];
      const get=s=>team(sides.find(p=>p.homeAway===s)?.team?.abbreviation);
      const away=get('away'),home=get('home');
      if(!away||!home||[away,home].includes('TBD')||home===away)continue;
      data.fixtures.push({season:+e.season.year,away,home,kick:e.date});
    }
  }catch(e){console.warn('Postseason matchups unavailable:',e.message);}
}
async function publish(root,{day=todayET(),live=false,prior}={}){
  const data=readData(root),manifest={};
  if(live)[prior]=await Promise.all([existing(day),playoffGames(data,day)]);
  fs.mkdirSync(path.join(root,'data','fantasy-five'),{recursive:true});
  for(let i=0;i<14;i++){
    const date=addDays(day,i);
    const pack=i===0&&valid(prior,date)?prior:edition(date,data);
    if(!valid(pack,date))throw new Error('Invalid edition '+date);
    const body=JSON.stringify(pack);
    fs.writeFileSync(path.join(root,fileFor(date)),body);
    manifest[date]=[pack.title,pack.subtitle,hash(body)];
  }
  const topics={};
  for(const [id,label] of Object.entries(practice)){
    const games=Array.from({length:8},(_,i)=>edition(day,data,id,i+1));
    if(!games.every(g=>valid(g,day)))continue;
    const body=JSON.stringify(games.map(g=>g.questions));
    fs.writeFileSync(path.join(root,fileFor(id)),body);
    topics[id]=[label,hash(body)];
  }
  return {five:manifest,fivePractice:topics};
}
module.exports={publish,readData,edition,theme,valid};
