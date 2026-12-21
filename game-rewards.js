// One Eastern calendar date per row. Keep the storage order independent of the
// lobby order. The last slot is the rotating Home-only Elite Pull challenge.
(function(){
  'use strict';
  const games=['trivia','sleepers','startsit','cap','draftbattle','blindrank','clock','higherlower','careerpath','connections'];
  const ids=[...games,'guesswho'];
  const empty='.'.repeat(ids.length);
  const bonus=50;
  // A dot is unplayed. 0 preserves an old date with unknown XP. A full row
  // always includes its bonus in xp, so a retried merge cannot add it again.
  const values=[0,5,20,40];
  const full=row=>!row.slice(0,games.length).includes('.');
  const valid=d=>typeof d==='string' && /^\d{4}-\d\d-\d\d$/.test(d) &&
    Number.isFinite(Date.parse(d)) && new Date(d).toISOString().slice(0,10)===d;
  const shift=(day,n)=>new Date(Date.parse(day)+86400000*n).toISOString().slice(0,10);
  function played(p,day,id){
    const row=p.rounds[day];
    return !!row && (!id || /[0-3]/.test(row[ids.indexOf(id)]||''));
  }
  function streak(p,day,id){
    if(!id)return trail(p,day).run;
    let d=played(p,day,id)?day:shift(day,-1),n=0;
    while(played(p,d,id)){n++;d=shift(d,-1);}
    return n;
  }
  const best=p=>trail(p).record;
  // Shared streak counts played days. A freeze bridges a missed date but
  // cannot add a played day, an individual game streak, a win or XP.
  function trail(p,asOf){
    let last,run=0,perfectAttendance=0,bank=0,record=0;
    const frozen=new Set(),earned=new Set();
    function bridge(until){
      if(!last)return;
      const gap=Math.round((Date.parse(until)-Date.parse(last))/86400000)-1;
      if(gap<=0)return;
      perfectAttendance=0;
      const used=Math.min(gap,bank);
      for(let i=1;i<=used;i++)frozen.add(shift(last,i));
      bank-=used;
      if(gap>used)run=0;
    }
    for(const d of Object.keys(p.rounds).sort()){
      if(asOf&&d>asOf)break;
      bridge(d);
      last=d;run++;perfectAttendance++;
      if(perfectAttendance%7===0){bank++;earned.add(d);}
      record=Math.max(record,run);
    }
    if(asOf)bridge(asOf);
    return {run,record,bank,frozen,earned,until:7-perfectAttendance%7};
  }
  const weekStart=d=>shift(d,-((new Date(d).getUTCDay()+5)%7));
  // Start with launch week. Each threshold is derived from first finishes
  // so two devices cannot independently collect the same mission.
  const firstWeek='2026-12-15';
  function missions(p,day){
    const start=weekStart(day);
    const tasks=[
      {label:'Play on three days',goal:3,xp:25},
      {label:'Win five dailies',goal:5,xp:25},
      {label:'Perfect three dailies',goal:3,xp:40}
    ].map(t=>({...t,n:0}));
    function increment(t,d){
      if(t.n<t.goal&&++t.n===t.goal)t.date=d;
    }
    for(let i=0;i<7;i++){
      const d=shift(start,i),row=p.rounds[d];
      if(!row)continue;
      increment(tasks[0],d);
      for(const value of row){
        if(value==='2'||value==='3')increment(tasks[1],d);
        if(value==='3')increment(tasks[2],d);
      }
    }
    return tasks;
  }
  function settle(p,previous){
    const weeks=new Set(Object.keys(p.rounds).filter(d=>d>=firstWeek).map(weekStart));
    let sum=0;
    for(const start of weeks)for(const m of missions(p,start))if(m.date)sum+=m.xp;
    p.missionXP=sum;
    p.xp=Math.max(0,p.xp+sum-previous);
  }
  function report(p,day){
    const gamesToday=ids.filter(id=>played(p,day,id)).map(id=>{
      const slot=p.rounds[day][ids.indexOf(id)];
      return {id,xp:values[slot],score:p.scores?.[id]?.day===day?p.scores[id].score:null};
    });
    const sweep=full(p.rounds[day]||empty)?bonus:0;
    const weekly=day<firstWeek?0:missions(p,day).filter(m=>m.date===day).reduce((v,m)=>v+m.xp,0);
    return {games:gamesToday,sweep,weekly,xp:gamesToday.reduce((n,g)=>n+g.xp,sweep+weekly)};
  }
  function entry(id,xp){
    const i=ids.indexOf(id);
    if(i<0)return empty;
    return empty.slice(0,i)+Math.max(0,values.indexOf(xp))+empty.slice(i+1);
  }
  function restore(p,v){
    p.rounds={};
    for(const [d,row] of Object.entries(v.rounds||{})){
      if(typeof row==='string'&&row.length===ids.length&&row!==empty&&/^[.0123]+$/.test(row)&&valid(d))p.rounds[d]=row;
    }
    // Only credited daily dates count. Ordinary free play never extends a streak.
    function remember(d,id,xp){
      if(!valid(d)||!ids.includes(id)||played(p,d,id))return;
      const old=p.rounds[d]||empty,i=ids.indexOf(id);
      const row=old.slice(0,i)+entry(id,xp)[i]+old.slice(i+1);
      if(!full(old)&&full(row))p.xp+=bonus;
      p.rounds[d]=row;
    }
    for(const [d,r] of Object.entries(p.featured))remember(d,r.id,r.xp);
    for(const [id,d] of Object.entries(p.daily))remember(d,id,0);
    // Older Home results may predate daily flags. Keep the game launchers,
    // completion meter and streak display aligned after importing them.
    for(const [d,r] of Object.entries(p.featured)){
      if(valid(d)&&ids.includes(r.id)&&(!p.daily[r.id]||p.daily[r.id]<d))p.daily[r.id]=d;
    }
    p.scores={};
    for(const id of ids){
      const s=v.scores?.[id];
      if(s&&valid(s.day)&&played(p,s.day,id)&&Number.isFinite(s.score))p.scores[id]={day:s.day,score:s.score};
    }
    settle(p,Number.isSafeInteger(v.missionXP)&&v.missionXP>=0?v.missionXP:0);
    p.jersey=collection.some(s=>s.key===v.jersey)?v.jersey:'home';
    p.jerseyAt=Number.isSafeInteger(v.jerseyAt)&&v.jerseyAt>0?v.jerseyAt:0;
  }
  // The caller has already added the incoming profile's counters. Deduct
  // overlapping guest rounds and reconcile full sets in the same transaction.
  function merge(p,part){
    p.scores||={};
    for(const [id,s] of Object.entries(part.scores||{})){
      if(!played(p,s.day,id)&&(!p.scores[id]||s.day>p.scores[id].day))p.scores[id]=s;
    }
    for(const [day,add] of Object.entries(part.rounds)){
      const old=p.rounds[day]||empty;
      const row=[...old].map((v,i)=>{
        if(v==='.')return add[i];
        if(add[i]!=='.'){
          const earned=values[add[i]];
          p.xp=Math.max(0,p.xp-earned);
          if(earned>=20)p.wins=Math.max(0,p.wins-1);
          if(earned===40)p.perfect=Math.max(0,p.perfect-1);
        }
        return v;
      }).join('');
      if(full(add))p.xp=Math.max(0,p.xp-bonus);
      if(!full(old)&&full(row))p.xp+=bonus;
      p.rounds[day]=row;
    }
    settle(p,(p.missionXP||0)+(part.missionXP||0));
    if(part.jerseyAt>p.jerseyAt){p.jersey=part.jersey;p.jerseyAt=part.jerseyAt;}
  }
  // Level, key, name, jersey body, trim, numerals and dark scorecard ink.
  const styles=[
    [1,'home','Home','#203553','#ffbf53','#ffffff','#182d4c'],
    [2,'tide','High Tide','#066557','#70f2ce','#ffffff','#06443f'],
    [3,'blaze','Blaze','#992f24','#ffac4e','#fff5da','#601f22'],
    [4,'frost','Frost','#e1f6ff','#3997df','#0d335f','#123d69'],
    [5,'volt','Voltage','#183958','#d5ff42','#d5ff42','#153e45'],
    [6,'night','Midnight','#302354','#d39aff','#f7eaFF','#37255d'],
    [8,'sunset','Sunset','#ac285a','#ffb562','#fff7ef','#68183e'],
    [10,'gold','Gold Rush','#f2b338','#fff2a2','#332211','#553807'],
    [15,'nova','Supernova','#143679','#69f7ff','#fffaff','#1f2860'],
    [20,'dynasty','Dynasty','#181b24','#ffce56','#ffce56','#373039']
  ].map(([level,key,name,body,trim,number,ink])=>({level,key,name,body,trim,number,ink}));
  const level=p=>1+Math.floor(p.xp/100);
  // Recurring game event windows (inclusive Eastern dates), not kickoff times.
  const events=[
    {key:'playoffs',name:'Playoff Ice',badge:'Playoff push',window:'Dec 10 – Jan 4',live:d=>d>='12-10'||d<='01-04',body:'#123e66',trim:'#88edff',number:'#ffffff',ink:'#104563'},
    {key:'bowl',name:'Final Drive',badge:'Super Bowl club',window:'Feb 1 – 14',live:d=>d>='02-01'&&d<='02-14',body:'#702067',trim:'#ffc250',number:'#fff5dc',ink:'#581452'},
    {key:'draft',name:'On the Clock',badge:'Draft class',window:'Apr 20 – 30',live:d=>d>='04-20'&&d<='04-30',body:'#08583e',trim:'#b8fa79',number:'#ffffff',ink:'#0b453c'}
  ];
  const collection=styles.concat(events);
  const eligible=(p,s)=>s.live?Object.keys(p.rounds||{}).some(d=>s.live(d.slice(5))):s.level<=level(p);
  const equipped=p=>collection.find(s=>s.key===p.jersey&&eligible(p,s))||styles[0];
  // The same vector artwork is used by the locker, the profile and the PNG.
  function art(kit){
    const {body,trim,number,key}=kit;
    const markings={
      playoffs:'M26 15h4v16h-4zM20 21h16v4H20zM70 15h4v16h-4zM64 21h16v4H64zM23 79h54v5H23z',
      bowl:'M22 15l28 14 28-14v6L50 35 22 21zM23 77h54v3H23zM23 83h54v2H23z',
      draft:'M22 16l17 8-17 8zM78 16l-17 8 17 8zM23 79h54v4H23z',
      home:'M22 21h56v4H22z',
      tide:'M22 16l28 12 28-12v6L50 34 22 22z',
      blaze:'M22 12l20 22-20-10zM78 12L58 34l20-10z',
      frost:'M22 12h12l-12 16zM78 12H66l12 16zM23 80h54v5H23z',
      volt:'M28 14h10l-7 9h8L24 37l5-11h-6zM65 14h10l-7 9h8L61 37l5-11h-6z',
      night:'M22 14l18 9-18 8zM78 14l-18 9 18 8zM23 81h54v2H23z',
      sunset:'M23 20h54v3H23zM23 26h54v2H23zM23 77h54v3H23zM23 83h54v2H23z',
      gold:'M22 13l28 15 28-15v5L50 33 22 18zM23 78h54v7H23z',
      nova:'M21 15l12 3 4-6 2 10 7 5-10-1-5 6-1-10zM79 15l-12 3-4-6-2 10-7 5 10-1 5 6 1-10z',
      dynasty:'M22 16l11 6 2-8 15 14 15-14 2 8 11-6-5 15H27zM23 80h54v3H23z'
    };
    return [
      [body,'M35 5L15 12 3 37l17 8 4-9-1 52q27 6 54 0l-1-52 4 9 17-8-12-25L65 5z'],
      [trim,'M35 5h30Q63 17 50 23 37 17 35 5M7 29l17 8-2 5-17-8zM93 29l-17 8 2 5 17-8z'],
      ['#091321','M40 5H60Q59 12 50 17 41 12 40 5'],
      [trim,markings[key]],
      [number,'M9 25l16 8-1 2-16-8zM91 25l-16 8 1 2 16-8z'],
      ['#00000026','M24 31l8 56-9 1zM76 31l-8 56 9 1z']
    ];
  }
  const digits=n=>String(n).padStart(2,'0').slice(-2);
  function shirt(kit,n){
    return '<svg class="arc-jersey" aria-hidden="true" viewBox="0 0 100 96">'+
      art(kit).map(([fill,d],i)=>'<path fill="'+fill+'" d="'+d+'"'+(i?'':' stroke="'+kit.trim+'" stroke-width="2"')+'/>').join('')+
      '<text x="50" y="69" text-anchor="middle" font-size="37" font-weight="900" font-family="Arial,sans-serif" fill="'+kit.number+'">'+digits(n)+'</text></svg>';
  }
  function stamp(ctx,kit,n){
    ctx.save();ctx.translate(465,194);ctx.scale(1.5,1.5);
    for(const [color,d] of art(kit)){ctx.fillStyle=color;ctx.fill(new Path2D(d));}
    ctx.fillStyle=kit.number;ctx.font='900 37px Arial';ctx.textAlign='center';ctx.fillText(digits(n),50,69);
    ctx.restore();
  }
  const api={games,bonus,entry,played,streak,best,shift,restore,merge,styles,level,equipped,shirt,stamp,
    trail,weekStart,missions,report,events,collection,eligible};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
  else window.MffGameRewards=api;
})();
