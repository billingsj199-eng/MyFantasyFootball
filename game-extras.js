// Optional Game Room features. No league data is used by share links or artwork.
(()=>{
  'use strict';
  const r=window.MffGameRewards,$=id=>document.getElementById(id);
  const query=new URLSearchParams(location.search);
  const fmt=d=>new Date(d+'T12:00Z').toLocaleDateString('en-US',{month:'short',day:'numeric',timeZone:'UTC'});
  const unit={trivia:'/5',sleepers:'/60',startsit:'/5',cap:'%',blindrank:'/10',higherlower:' straight',draftbattle:' pts',connections:' pts',careerpath:' pts',clock:' pts'};
  const scoreText=(id,n)=>Number(n.toFixed(2))+(unit[id]||'');
  const label=(id,names)=>id==='trivia'?'Daily Fantasy Trivia':names[id];
  let state,viewer,dialog;
  function resetPrivateView(uid){
    if(viewer!==uid){
      dialog?.close();dialog?.replaceChildren();state=null;viewer=uid;
      $('arcDuel').hidden=true;
      document.querySelectorAll('.game-challenge').forEach(b=>b.remove());
    }
  }
  function paint({p,day,trail,kit,equip,names}){
    state={p,day,names};
    const reset=r.weekStart(day);
    const tasks=r.missions(p,day);
    $('arcWeekly').innerHTML='<div class="arc-run-head"><b>Weekly missions</b><span>'+fmt(reset)+' – '+fmt(r.shift(reset,6))+' ET</span></div>'+
      '<div class="mission-list">'+tasks.map(m=>'<div class="'+(m.date?'mission-done':'')+'"><b>'+m.label+'</b><span>'+(m.date?'✓ Earned':m.n+' / '+m.goal)+' · +'+m.xp+' XP</span>'+
      '<progress max="'+m.goal+'" value="'+m.n+'" aria-label="'+m.label+'"></progress></div>').join('')+'</div>'+
      '<p>First daily finishes count. XP is automatic. New missions every Tuesday.</p>';
    const last=r.shift(day,-1);
    $('arcFreezes').textContent='❄ '+trail.bank+(trail.bank===1?' freeze':' freezes')+' available · '+
      (trail.frozen.has(last)?'Yesterday protected':trail.until+(trail.until===1?' day':' days')+' to the next freeze');
    const events=$('arcEvents'),special=r.events.find(s=>s.live(day.slice(5)));
    events.querySelector('summary').textContent=special?special.name+' · '+(r.eligible(p,special)?'Seasonal reward unlocked':'Finish a daily to unlock'):'Seasonal jerseys & badges';
    const grid=events.querySelector('div');
    if(!grid.children.length)for(const s of r.events){
      const button=document.createElement('button');
      button.type='button';button.dataset.season=s.key;
      button.onclick=()=>equip(s.key);
      grid.appendChild(button);
    }
    r.events.forEach((s,i)=>{
      const b=grid.children[i],owned=r.eligible(p,s),active=kit===s;
      b.disabled=!owned;b.setAttribute('aria-pressed',String(active));
      b.innerHTML=r.shirt(s,r.level(p))+'<span><b>'+s.name+'</b><small>'+(owned?'★ '+s.badge+' badge':s.window+' · Finish one daily')+'</small></span><strong>'+
        (active?'Wearing':owned?'Equip':s.live(day.slice(5))?'Available':'Locked')+'</strong>';
    });
    const any=r.played(p,day);
    document.querySelectorAll('[data-open-recap]').forEach(b=>b.hidden=!any);
    if(any){
      const b=document.createElement('button');
      b.type='button';b.dataset.openRecap='';b.textContent='Recap ↗';
      $('arcDailyBoost').querySelector('b').before(b);
    }
    duel($('arcRules').dataset.game,day,p,!!document.querySelector('#gamesTrivia:is(.active) :is(.tq-league,.tq-custom):not([hidden])'));
  }
  function earned(box,before,p,day,equip){
    const prior=r.missions(before,day);
    for(const [i,m] of r.missions(p,day).entries()){
      if(!m.date||prior[i].date)continue;
      const note=document.createElement('b');
      note.textContent='✓ '+m.label+' · +'+m.xp+' mission XP';
      box.appendChild(note);
    }
    if(r.trail(p,day).earned.has(day)&&!r.trail(before,day).earned.has(day)){
      const note=document.createElement('b');note.textContent='❄ Seven days straight · Freeze earned';
      box.appendChild(note);
    }
    for(const s of r.events){
      if(!r.eligible(p,s)||r.eligible(before,s))continue;
      const b=document.createElement('button');
      b.type='button';b.className='arc-wear';
      b.innerHTML=r.shirt(s,r.level(p))+'<span>★ '+s.badge+' badge · Equip '+s.name+'</span>';
      b.onclick=e=>{e.stopPropagation();equip(s.key);b.querySelector('span').textContent='✓ Wearing '+s.name;};
      box.appendChild(b);
    }
  }
  function edition(id,day){
    return id==='trivia'?window._SPLIT_LAZY_DATA?.five?.[day]?.[2]||'archive':'1';
  }
  function lockedScore(p,id,day){
    const row=p.scores?.[id];
    return row?.day===day&&Number.isFinite(row.score)?row.score:null;
  }
  function duel(id,day,p,hidden){
    const box=$('arcDuel');
    box.hidden=true;
    if(hidden||!r.games.includes(id)||query.get('gday')!==id||!query.has('beat'))return;
    const raw=query.get('target'),target=Number(raw);
    box.hidden=false;
    if(query.get('beat')!==day||query.get('edition')!==edition(id,day)){
      box.textContent='That challenge ended. You can play today’s edition below.';return;
    }
    if(!raw||!Number.isFinite(target)||Math.abs(target)>1000000){
      box.textContent='This challenge has an invalid score.';return;
    }
    const mine=lockedScore(p,id,day);
    box.textContent=mine==null?'Beat my score · Target '+scoreText(id,target)+' · Ends midnight ET':
      (mine>target?'You won!':mine<target?'Friend won':'Tie game')+' · You '+scoreText(id,mine)+' · Friend '+scoreText(id,target);
    if(mine!=null&&state)box.appendChild(linkButton(p,id,day,state.names,target));
  }
  function challengeLink(id,day,n){
    const url=new URL(location.pathname,location.origin);
    url.search=new URLSearchParams({gday:id,beat:day,target:String(n),edition:edition(id,day)});
    url.hash='games-'+id;
    return url.href;
  }
  function linkButton(p,id,day,names,replyTo=null){
    const n=lockedScore(p,id,day);
    if(n==null||!r.games.includes(id))return;
    const btn=document.createElement('button');
    btn.type='button';btn.className='game-challenge';btn.textContent=replyTo==null?'Beat my score':'Send result';
    btn.onclick=async e=>{
      e.stopPropagation();
      const url=challengeLink(id,day,n);
      const text=replyTo==null?'Beat my '+scoreText(id,n)+' in '+label(id,names)+' before midnight ET.':
        label(id,names)+' · My '+scoreText(id,n)+' vs your '+scoreText(id,replyTo)+'.';
      try{
        if(navigator.share)await navigator.share({title:btn.textContent,text,url});
        else{await navigator.clipboard.writeText(text+'\n'+url);btn.textContent=replyTo==null?'Challenge copied ✓':'Result copied ✓';}
      }catch(error){if(error.name!=='AbortError')window.prompt('Copy challenge link',url);}
    };
    return btn;
  }
  function challenge(result,id,day,p,names){
    const link=linkButton(p,id,day,names);
    if(link)result.appendChild(link);
  }
  const outcome=xp=>xp===40?'Perfect':xp===20?'Win':'Finished';
  function artwork(p,day,names){
    const report=r.report(p,day),kit=r.equipped(p);
    const c=document.createElement('canvas');c.width=1080;c.height=1350;
    c.setAttribute('role','img');c.setAttribute('aria-label','Game Room daily recap for '+day);
    const ctx=c.getContext('2d');
    const fill=ctx.createLinearGradient(0,0,900,1200);
    fill.addColorStop(0,kit.ink);fill.addColorStop(.75,'#0c1729');fill.addColorStop(1,'#09101a');
    ctx.fillStyle=fill;ctx.fillRect(0,0,1080,1350);
    const text=(msg,x,y,size,color='#ffffff',align='left',width=920)=>{
      ctx.fillStyle=color;ctx.textAlign=align;ctx.font='bold '+size+'px Arial';ctx.fillText(msg,x,y,width);
    };
    const short=report.games.length<=6;
    if(!short){ctx.save();ctx.translate(397,-155);r.stamp(ctx,kit,r.level(p));ctx.restore();}
    text('MY FANTASY FOOTBALL     /     '+day,66,83,29,kit.trim);
    text('DAILY RECAP',63,174,79);
    const count=report.games.filter(g=>r.games.includes(g.id)).length;
    const stats=[[count+'/10','Dailies'],[String(r.streak(p,day)),'Day streak'],['+'+report.xp,'Daily XP']];
    stats.forEach(([v,k],i)=>{
      const x=66+i*323;
      ctx.fillStyle='#ffffff0e';ctx.fillRect(x,225,299,153);
      text(v,x+24,302,60,kit.trim);text(k,x+24,349,32,'#d9e4f6');
    });
    const stride=short?Math.min(128,Math.floor(509/report.games.length)):69;
    const offset=short?1150-(report.games.length-1)*stride:462;
    if(short){
      const space=offset-478,mid=388+space/2;
      const scale=Math.min(3.6,space/178);
      ctx.save();ctx.translate(540,mid);ctx.scale(scale,scale);ctx.translate(-540,-269);
      r.stamp(ctx,kit,r.level(p));ctx.restore();
      const x=540-scale*89;
      ctx.fillStyle=kit.trim;
      ctx.globalAlpha=.35;
      for(let k=0;k<3;k++){
        const length=x-68-k*32;
        ctx.fillRect(68,mid-28+k*22,length,7);ctx.fillRect(1012-length,mid-28+k*22,length,7);
      }
      ctx.globalAlpha=1;
      text(kit.name.toUpperCase()+'     /     LEVEL '+r.level(p),540,offset-80,31,kit.trim,'center');
    }
    report.games.forEach((g,i)=>{
      const y=offset+i*stride;
      ctx.fillStyle='#ffffff25';ctx.fillRect(68,y+23,942,2);
      text(label(g.id,names),68,y,short?43:37,'#ffffff','left',527);
      text(g.score==null?outcome(g.xp):scoreText(g.id,g.score),811,y,34,'#cfdef4','right',194);
      text(g.xp?'+'+g.xp+' XP':'✓',1012,y,33,kit.trim,'right',176);
    });
    const extras=[report.sweep?'All 10  +'+report.sweep+' XP':'',report.weekly?'Weekly missions  +'+report.weekly+' XP':''].filter(Boolean);
    if(extras.length)text(extras.join('     /     '),68,1234,32,kit.trim);
    text('myfantasyfootball.co',68,1302,33,'#dceaff');
    text(short?'GAME ROOM':kit.name+'   /   LV '+r.level(p),1012,1302,30,kit.trim,'right',480);
    return c;
  }
  function openRecap(){
    if(!state)return;
    const {p,day,names}=state,report=r.report(p,day);
    if(!report.games.length)return;
    if(!dialog){
      dialog=document.createElement('dialog');
      dialog.className='arc-recap';dialog.setAttribute('aria-labelledby','recapTitle');document.body.appendChild(dialog);
    }
    dialog.innerHTML='<form method="dialog"><h2 id="recapTitle">Daily recap</h2><button aria-label="Close recap">×</button></form>'+
      '<div class="arc-image"></div><div class="recap-actions"><button type="button" data-save>Save PNG</button></div>'+
      '<details><summary>Scores &amp; friend challenges</summary></details>';
    const image=artwork(p,day,names);
    dialog.querySelector('.arc-image').appendChild(image);
    const filename='MFF-daily-'+day+'.png';
    dialog.querySelector('[data-save]').onclick=()=>{
      const a=document.createElement('a');a.href=image.toDataURL('image/png');a.download=filename;a.click();
    };
    if(navigator.canShare&&navigator.share)image.toBlob(blob=>{
      if(!blob||!image.isConnected)return;
      const file=new File([blob],filename,{type:'image/png'});
      if(!navigator.canShare({files:[file]}))return;
      const b=document.createElement('button');b.type='button';b.textContent='Share image';
      b.onclick=()=>navigator.share({files:[file],title:'Daily recap'}).catch(e=>{if(e.name!=='AbortError')b.textContent='Use Save PNG';});
      dialog.querySelector('.recap-actions').appendChild(b);
    });
    for(const g of report.games){
      const line=document.createElement('div'),desc=document.createElement('span');
      desc.textContent=label(g.id,names)+' · '+(g.score==null?outcome(g.xp):scoreText(g.id,g.score));
      line.appendChild(desc);
      const challenge=linkButton(p,g.id,day,names);if(challenge)line.appendChild(challenge);
      dialog.querySelector('details').appendChild(line);
    }
    dialog.showModal();
  }
  document.addEventListener('click',e=>{if(e.target.closest('[data-open-recap]'))openRecap();});
  window.MffGameExtras={paint,resetPrivateView,challenge,earned,duel,artwork};
})();
