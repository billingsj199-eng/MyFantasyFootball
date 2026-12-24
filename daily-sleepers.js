// Daily Sleepers. Every board uses five completed regular seasons per slot.
// The score is fixed by the archive, independent of other players' guesses.
(() => {
  'use strict';
  const slots=['QB','RB','WR','TE','FLEX'];
  const targets={
    QB:[['ptd',25,'passing TDs'],['py',3800,'passing yards'],['ptd',30,'passing TDs'],['ry',300,'rushing yards'],['rtd',4,'rushing TDs']],
    RB:[['ry',1000,'rushing yards'],['rc',50,'receptions'],['rtd',10,'rushing TDs'],['rcy',400,'receiving yards'],['tgt',65,'targets']],
    WR:[['rcy',1000,'receiving yards'],['rctd',9,'receiving TDs'],['rc',85,'receptions'],['tgt',130,'targets'],['rcy',1200,'receiving yards']],
    TE:[['rctd',6,'receiving TDs'],['rc',60,'receptions'],['rcy',700,'receiving yards'],['tgt',90,'targets']],
    FLEX:[['ppr',240,'full-PPR points'],['total',12,'total rushing + receiving TDs'],['yds',1250,'scrimmage yards'],['rc',90,'receptions'],['ppr',270,'full-PPR points']]
  };
  const full=s=>Math.round((s.fpts+s.rc*.5)*10)/10;
  const measure=(s,key)=>key==='ppr'?full(s):key==='total'?s.rtd+s.rctd:key==='yds'?s.ry+s.rcy:s[key];
  const strip=n=>n.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/\s+\((?:QB|RB|TE|WR)\)$/i,'').replace(/\s+(jr|sr|ii|iii|iv|v)\.?$/,'').trim();
  const norm=n=>strip(n.trim()).replace(/[^a-z0-9]/g,'');
  const aliases={hollywoodbrown:'marquisebrown',robbieanderson:'robbiechosen',robbyanderson:'robbiechosen',
    obj:'odellbeckham',cmc:'christianmccaffrey',gabedavis:'gabrieldavis',gabrieldavis:'gabedavis',mitchtrubisky:'mitchelltrubisky'};
  function matches(pool,value){
    const q=norm(value);
    if(!q)return [];
    // Preserve the archive's position suffix for namesakes on FLEX.
    const named=pool.find(p=>p.name.toLowerCase()===value.trim().toLowerCase());
    if(named)return [named];
    const exact=pool.filter(p=>norm(p.name)===q);
    if(exact.length)return exact;
    return pool.filter(p=>aliases[q]===norm(p.name)||norm(strip(p.name).split(' ').at(-1))===q);
  }
  function draw(archive,random,avoid){
    const list=archive.filter(p=>slots.includes(p.pos)&&p.career?.some(s=>s.yr>=2015&&s.yr<=2025));
    const pick=a=>a[Math.floor(random()*a.length)];
    return slots.map((slot,i)=>{
      const [key,min,unit]=pick(avoid?targets[slot].filter(t=>t[0]!==avoid[i].key):targets[slot]);
      const start=2015+Math.floor(random()*7),end=start+4;
      const pool=[];
      for(const p of list){
        if(slot==='FLEX'?p.pos==='QB':p.pos!==slot)continue;
        const seasons=p.career.filter(s=>s.yr>=start&&s.yr<=end&&s.gp>0);
        if(!seasons.length)continue;
        const hits=seasons.filter(s=>measure(s,key)>=min).sort((a,b)=>measure(b,key)-measure(a,key));
        pool.push({name:p.name,pos:p.pos,hits,seasons,total:Math.round(seasons.reduce((n,s)=>n+full(s),0)*10)/10});
      }
      const good=pool.filter(p=>p.hits.length).sort((a,b)=>a.total-b.total);
      if(good.length<6)throw Error('Missing player archive');
      for(const p of good){
        const lower=good.findIndex(x=>x.total===p.total);
        p.bonus=4-Math.floor(5*lower/good.length);
        p.base=7-p.hits.length;
        p.points=p.base+p.bonus;
      }
      return {slot,start,end,pool,good,key,min,unit,goal:min.toLocaleString('en-US')+'+ '+unit};
    });
  }
  function points(player,hint,captain){
    return Math.min(player?.points||0,hint?5:10)*(captain?2:1);
  }
  if(typeof module!=='undefined'&&module.exports){module.exports={draw,points,matches,norm,measure,targets};return;}
  const root=document.getElementById('gamesSleepers');
  const esc=n=>escapeHTML(String(n));
  const qs=selector=>root.querySelector(selector);
  const action=(id,label,main=false)=>'<button type="button" data-sl="'+id+'"'+(main?' class="sl-main"':'')+'>'+label+'</button>';
  const score=()=>state.picks.reduce((total,p)=>total+p.score,0);
  const used=name=>state.picks.some(p=>p.name===name);
  const captained=()=>state.picks.some(p=>p.captain);
  const fresh=practice=>({stage:'intro',practice,picks:[],time:90000,hint:false});
  let state=fresh(false),board,dailyBoard,arc,key,ticker,loading=false,savedResult;
  const visible=()=>root.classList.contains('active')&&document.getElementById('pageGames').classList.contains('active');
  // Rates use published first finishes only. Each player occurs at most once per
  // lineup, so the overall percentage includes FLEX without double counting.
  let ranking=null,rateError=false,requested=false;
  const completed=()=>!!savedResult||(!state.practice&&state.stage==='done');
  function percent(n,count){
    if(!count)return '—';
    const p=n*100/count;
    if(p>0&&p<.1)return '<0.1%';
    if(p<100&&p>99.9)return '>99.9%';
    return number(Math.round(p*10)/10)+'%';
  }
  function rateLine(i){
    const rates=ranking?.overall.picks;
    if(!rates||!rates.count)return '';
    const row=rates.rows.find(r=>r.name===state.picks[i].name);
    const any=row?.total||0,slot=row?.slots[i]||0;
    return esc(percent(any,rates.count))+' picked · '+esc(percent(slot,rates.count))+' at '+slots[i];
  }
  function updateRates(){
    if(state.practice)return;
    const rates=ranking?.overall.picks;
    root.querySelectorAll('[data-sl-rate]').forEach(el=>el.innerHTML=rateLine(+el.dataset.slRate));
    const note=qs('[data-sl-count]');
    if(note)note.textContent=rates?.count?'Based on '+rates.count+' ranked lineup'+(rates.count===1?'':'s')+' today.':
      rateError?'Pick rates unavailable. Open the leaderboard to retry.':rates?'No ranked lineups yet today.':'Loading pick rates…';
    const link=qs('[data-sl-result]');
    if(link){
      const mine=ranking?.overall.mine;
      link.textContent=mine?'Rank #'+mine.rank+' of '+ranking.overall.count+' · '+mine.score+'/60 →':
        ranking?.pending!=null?'Post '+ranking.pending+'/60 · Choose a nickname →':'Sleepers leaderboard →';
    }
    const all=qs('[data-sl-board="rates"]');
    if(all)all.hidden=!rates?.count;
  }
  function received(data){
    if(!data.overall?.picks)return;
    if(ranking?.overall.count>data.overall.count)return;
    if(ranking?.overall.mine&&!data.overall.mine)return;
    ranking=data;rateError=false;updateRates();
  }
  function accountChanged(){
    ranking=null;requested=false;rateError=false;
    updateRates();
    if(arc&&!state.practice&&['reveal','done'].includes(state.stage))loadRates();
  }
  function loadRates(submit=false){
    if(!window.MffDailyRanks||(!submit&&requested))return;
    requested=true;
    const job=submit?window.MffDailyRanks.recordSleepers(arc.day,state.picks.map(p=>({
      name:p.name,hint:!!p.hint,captain:!!p.captain
    }))):window.MffDailyRanks.pickRates(arc.day);
    job.catch(()=>{rateError=true;requested=false;updateRates();});
  }
  // The complete list appears only after the daily round or for yesterday.
  function pickTable(rates,own=[]){
    if(!rates.count)return '';
    return '<details class="sl-dist"><summary>Player pick rates</summary>'+
      '<label>Lineup slot<select data-sl-filter><option value="-1">Any slot</option>'+
      slots.map((s,i)=>'<option value="'+i+'">'+s+'</option>').join('')+'</select></label>'+
      '<p>Share of '+rates.count+' ranked lineup'+(rates.count===1?'':'s')+'. Includes misses. A pass counts as an empty slot.</p>'+
      '<div data-sl-distribution>'+distribution(rates,own,-1)+'</div></details>';
  }
  function distribution(rates,own=[],index){
    const amount=row=>index<0?row.total:row.slots[index];
    const list=rates.rows.filter(r=>amount(r)>0).sort((a,b)=>amount(b)-amount(a));
    if(!list.length)return '<p>Nobody picked a player here.</p>';
    return '<ul>'+list.map(r=>{
      const n=amount(r),mine=index<0?own.includes(r.name):own[index]===r.name;
      return '<li><span>'+esc(r.name)+(mine?' <small>You</small>':'')+'</span>'+
        '<small>'+n+' of '+rates.count+'</small><b>'+esc(percent(n,rates.count))+'</b>'+
        '<i aria-hidden="true" style="width:'+n*100/rates.count+'%"></i></li>';
    }).join('')+'</ul>';
  }
  const eastern=new Intl.DateTimeFormat('sv-SE',{timeZone:'America/New_York'});
  function rolledOver(){
    if(!arc||eastern.format(new Date())===arc.day)return false;
    clearInterval(ticker);
    root.innerHTML='<p>A new daily lineup is ready.</p>'+action('reload','Load today’s game',true);
    return true;
  }
  function persist(){
    if(state.practice)return;
    try{sessionStorage.setItem(key,JSON.stringify(state));}catch{}
  }
  function display(){
    clearInterval(ticker);
    const current=state.picks.length;
    const deck=slots.map((slot,i)=>{
      const p=state.picks[i];
      return '<div class="sl-slot '+(p?(p.score?'hit':'miss'):i===current?'live':'')+'"><b>'+slot+'</b><span>'+
        (p?(p.captain?'★ ':'')+'+'+p.score:i===current&&state.stage==='pick'?'Picking':'—')+'</span></div>';
    }).join('');
    root.innerHTML='<div class="sl-header"><div><small>'+(state.practice?'Untimed practice':new Date(arc.day+'T12:00Z').toLocaleDateString('en-US',{timeZone:'UTC',weekday:'short',month:'short',day:'numeric'})+' · Daily challenge')+
      '</small><h2>Daily Sleepers</h2></div><div class="sl-score"><b>'+score()+'</b> / 60<small>35 to win</small></div></div>'+
      '<div class="sl-slots">'+deck+'</div><div class="sl-panel"></div>';
    const panel=qs('.sl-panel');
    if(state.stage==='intro'){
      const done=arc.profile().daily.sleepers===arc.day;
      panel.innerHTML='<div class="sl-intro"><svg aria-hidden="true" viewBox="0 0 150 114" fill="none" stroke="currentColor" stroke-width="3.8" stroke-linecap="round" stroke-linejoin="round">'+
        '<path stroke-dasharray="6 8" d="M14 92V18h74q44 0 44 40v31"/><path d="M121 77l11 14 11-14M40 74l20 20m0-20L40 94M81 32l14 14m0-14L81 46"/><circle cx="83" cy="80" r="10"/><circle cx="48" cy="44" r="10"/></svg>'+
        '<h3>Find the overlooked starters.</h3><p>Five slots. One 90-second clock. Name a different player for each target. FLEX accepts RB, WR or TE.</p></div>'+
        '<div class="sl-rules"><p><b>Pick a one-off.</b> One season hitting the target earns 6 points. Each extra qualifying season costs 1.</p>'+
        '<p><b>Think deeper.</b> Earn up to 4 more points for a lower five-year PPR total than other qualifiers.</p>'+
        '<p><b>Choose a captain.</b> Double one pick. The clock pauses between picks.</p></div>'+
        '<div class="sl-actions">'+(done?'':action('start','Start daily · 90s',true))+action('practice','Untimed practice',done)+'</div>'+
        '<small>'+(done?'Today’s daily XP is in. New lineup at midnight ET.':'Only your first timed finish counts for XP and rankings. Warm up with different targets in practice.')+'</small>';
    }else if(state.stage==='pick')question(panel);
    else if(state.stage==='reveal')reveal(panel);
    else summary(panel);
  }
  function question(panel){
    const i=state.picks.length,q=board[i],last=i===4&&!captained();
    panel.innerHTML='<div class="sl-line"><small>Pick '+(i+1)+' of 5 · '+q.slot+'</small><b id="sl-time">'+(state.practice?'Practice':'')+'</b></div>'+
      (state.practice?'':'<div class="sl-track"><i></i></div>')+
      '<h3>'+q.goal+'</h3><p>Name '+(q.slot==='FLEX'?'an RB, WR or TE':'a '+q.slot)+' who did this in one regular season from <b>'+q.start+' through '+q.end+'</b>.</p>'+
      '<form><label for="sl-answer">Player name · full name or unique surname</label>'+
      '<input id="sl-answer" type="text" maxlength="64" autocomplete="off" autocorrect="off" autocapitalize="words" spellcheck="false" placeholder="Type a name" enterkeyhint="go">'+
      '<div class="sl-message" role="status"></div><div class="sl-options"></div>'+
      (captained()?'':('<label class="sl-captain"><input type="checkbox" '+(last?'checked disabled':'')+'> '+(last?'Last slot · captain ×2':'Make this my captain · ×2')+'</label>'))+
      '<div class="sl-actions"><button type="submit" class="sl-main">Lock pick</button>'+action('hint','Hint')+action('pass','Pass')+'</div></form>'+
      '<small>Only a recognized name locks. Hint caps the pick at 5 before doubling.</small>';
    qs('form').onsubmit=e=>{e.preventDefault();submit();};
    if(state.hint)hint();
    if(!state.practice){
      if(!tick())return;
      ticker=setInterval(tick,160);
    }
    if(visible())qs('#sl-answer').focus({preventScroll:true});
  }
  function tick(){
    if(state.stage!=='pick'||state.practice||rolledOver())return false;
    const left=state.deadline-Date.now();
    if(left<=0){
      while(state.picks.length<5)state.picks.push({name:'',score:0,expired:true});
      finish();
      return false;
    }
    const secs=Math.ceil(left/1000);
    const timer=qs('#sl-time');
    timer.textContent=Math.floor(secs/60)+':'+String(secs%60).padStart(2,'0');
    timer.classList.toggle('sl-bad',secs<=10);
    qs('.sl-track i').style.width=Math.min(100,left/900)+'%';
    return true;
  }
  // His face from the season in question: illustration, real photo or initials on the team colour.
  function face(p,season){
    const s=season||p.seasons[p.seasons.length-1];
    return window._mffFace(p.name,{src:window._mffSeasonPhoto({name:p.name,yr:s.yr,tm:s.tm,pos:p.pos}).src,team:s.tm,yr:s.yr});
  }
  function options(players){
    qs('.sl-options').innerHTML=players.map(p=>'<button type="button" data-name="'+esc(p.name)+'">'+face(p)+esc(p.name)+'</button>').join('');
  }
  function hint(){
    const q=board[state.picks.length],random=arc.randomFor('sl-hint'+q.slot,arc.day);
    const take=pool=>pool.splice(Math.floor(random()*pool.length),1)[0];
    const inactive=q.pool.filter(p=>!p.hits.length&&!used(p.name)).sort((a,b)=>b.total-a.total).slice(0,28);
    const values=[take(inactive),take(inactive)];
    values.splice(Math.floor(random()*3),0,take(q.good.filter(p=>!used(p.name))));
    options(values);
    state.hint=true;persist();
    qs('.sl-message').textContent='One of these three qualifies. Tap a name, then lock it.';
    qs('[data-sl=hint]').disabled=true;
  }
  function submit(pass=false){
    if(state.stage!=='pick'||!state.practice&&!tick())return;
    const q=board[state.picks.length],input=qs('#sl-answer');
    const found=matches(q.pool,input.value);
    const message=qs('.sl-message');
    if(!pass){
      if(!found.length){message.textContent='No matching '+q.slot+' in these seasons. Check the name or use a hint.';return;}
      if(found.length>1){
        message.textContent='Which player? Choose a full name.';
        options(found);return;
      }
      if(used(found[0].name)){message.textContent='Already in your lineup. Try a different player.';return;}
    }
    const p=pass?null:found[0], captain=!pass&&!!qs('.sl-captain input')?.checked;
    const earned=points(p,state.hint,captain);
    state.picks.push({name:p?.name||'',score:earned,hint:state.hint,captain});
    if(!state.practice)state.time=Math.max(0,state.deadline-Date.now());
    state.hint=false;
    if(visible())arc.tone(earned?'win':'miss');
    if(state.picks.length===5)return finish();
    state.stage='reveal';persist();display();
  }
  function number(n){return n.toLocaleString('en-US',{maximumFractionDigits:1});}
  function line(record,q){
    const club=record.tm==='LV'&&record.yr<2020?'OAK':record.tm==='LAC'&&record.yr<2017?'SD':
      ['LAR','LA'].includes(record.tm)&&record.yr<2016?'STL':record.tm;
    return record.yr+' · '+esc(club)+' · '+number(measure(record,q.key))+' '+q.unit;
  }
  function info(i,expanded){
    const q=board[i],pick=state.picks[i],p=q.pool.find(v=>v.name===pick.name);
    const best=p?.hits[0]||p?.seasons.slice().sort((a,b)=>measure(b,q.key)-measure(a,q.key))[0];
    const title=esc(p?.name||(pick.expired?'Time ran out':'Passed'));
    const alt=q.good.find(x=>x.points===10&&x!==p&&!used(x.name))||q.good[0];
    const breakdown=pick.score?p.base+' for '+p.hits.length+' qualifying season'+(p.hits.length===1?'':'s')+
      ' + '+p.bonus+' for a five-year total of '+number(p.total)+' PPR pts'+(pick.hint?' · capped at 5':'')+(pick.captain?' · captain ×2':''):
      'One answer was '+esc(alt.name)+' · '+line(alt.hits[0],q)+'.';
    const detail='<div class="sl-break">'+(p?.hits.length>1?p.hits.slice(1).map(h=>'<small>'+line(h,q)+'</small>').join(''):'')+
      '<p>'+breakdown+'</p>'+
      (pick.score?'<small>Lower PPR total than '+q.good.filter(x=>x.total>p.total).length+' of '+(q.good.length-1)+' other qualifiers.</small>':'')+
      (p?.points&&p.points<10?'<small>10-point pick · '+esc(alt.name)+' · '+line(alt.hits[0],q)+'</small>':'')+'</div>';
    const head='<div class="sl-player">'+(p?face(p,best):'<span class="sl-pos">'+q.slot+'</span>')+
      '<div><b>'+title+(pick.captain?' ★':'')+'</b><small>'+(best?(pick.score?'':'Best · ')+line(best,q):q.goal)+'</small></div>'+
      '<strong class="'+(pick.score?'':'sl-bad')+'">+'+pick.score+'</strong></div>'+
      (p&&!state.practice?'<small data-sl-rate="'+i+'"></small>':'');
    return expanded?head+detail:'<details><summary>'+head+'</summary><small>'+q.slot+' · '+q.goal+' · '+q.start+'–'+q.end+'</small>'+detail+'</details>';
  }
  function reveal(panel){
    const i=state.picks.length-1,q=board[i],pick=state.picks[i];
    panel.innerHTML='<small>'+q.slot+' · '+q.start+'–'+q.end+' · '+q.goal+'</small>'+
      '<h3>'+(pick.score?(pick.score/(pick.captain?2:1)===10?'Top sleeper!':'Good pick!'):pick.name?'Missed the mark':'Slot passed')+'</h3>'+
      info(i,true)+(state.practice?'':'<small data-sl-count></small>')+'<div class="sl-actions">'+action('next','Next pick · '+slots[i+1]+' →',true)+'</div>'+
      '<small>'+(state.practice?'Untimed practice':'Clock paused · '+Math.ceil(state.time/1000)+'s left')+'</small>';
    if(!state.practice){updateRates();loadRates();}
    if(visible())qs('[data-sl=next]').focus({preventScroll:true});
  }
  function finish(){
    state.stage='done';persist();display();
    if(!state.practice){
      savedResult=state;
      const value=score();
      arc.finish(root,'sleepers',value,value+'/60 pts · '+state.picks.filter(p=>p.score).length+' of 5 starters',value>=35,value===60);
    }
  }
  function summary(panel){
    panel.innerHTML='<small>'+(state.practice?'Practice · no XP':'Today’s lineup')+'</small><h3>'+
      (score()===60?'Perfect lineup!':score()>=35?'Winning lineup!':'You scored '+score()+' / 60')+'</h3>'+
      (state.practice?'':'<div class="sl-ranklinks"><button type="button" data-sl-board data-sl-result>Sleepers leaderboard →</button>'+
        '<button type="button" data-sl-board="rates" hidden>All pick rates</button></div><small data-sl-count></small>')+
      '<p>Tap a pick for its target and scoring.</p>'+state.picks.map((_,i)=>info(i,false)).join('')+
      '<div class="sl-actions">'+(!state.practice?action('copy','Copy score',true):action('daily',savedResult?'Daily result':'Back to daily',true))+
      action('practice','Practice again')+'</div><div class="sl-message" role="status"></div>';
    if(!state.practice){
      updateRates();
      if(!state.queued&&window.MffDailyRanks){
        state.queued=true;persist();loadRates(true);
      }else if(!ranking)loadRates();
    }
  }
  function startPick(){
    state.stage='pick';
    state.deadline=Date.now()+state.time;
    persist();display();
  }
  async function copy(){
    const result='Daily Sleepers · '+arc.day+' · '+score()+'/60\n'+state.picks.map((p,i)=>slots[i]+(p.captain?' ★':'')+' '+p.score).join('  ')+
      '\n'+new URL('?gday=sleepers#games-sleepers',location.origin+location.pathname).href;
    const notice=qs('.sl-message');
    try{await navigator.clipboard.writeText(result);notice.textContent='Spoiler-free score copied.';}
    catch{window.prompt('Copy your score',result);}
  }
  root.addEventListener('click',e=>{
    const btn=e.target.closest('button');
    if(!btn)return;
    if(btn.dataset.name){
      qs('#sl-answer').value=btn.dataset.name;
      qs('.sl-message').textContent='Ready to lock in '+btn.dataset.name+'?';return;
    }
    if(btn.dataset.sl!=='reload'&&rolledOver())return;
    switch(btn.dataset.sl){
      case 'start':state=fresh(false);startPick();break;
      case 'next':startPick();break;
      case 'practice':
        // Warmups must not reveal today's targets. Finished players can replay them.
        board=savedResult||arc.profile().daily.sleepers===arc.day?dailyBoard:draw(ALL_PLAYERS_DB,Math.random,dailyBoard);
        state=fresh(true);startPick();break;
      case 'daily':board=dailyBoard;state=savedResult||fresh(false);display();break;
      case 'hint':hint();break;
      case 'pass':submit(true);break;
      case 'copy':copy();break;
      case 'reload':location.reload();break;
    }
  });
  root.addEventListener('error',e=>{if(e.target.tagName==='IMG')e.target.hidden=true;},true);
  async function open(){
    if(loading||!window.MffArcade||rolledOver())return;
    if(board){
      if(state.stage==='pick'&&!state.practice)tick();
      return;
    }
    arc=window.MffArcade;
    loading=true;
    root.innerHTML='<p role="status">Loading the player archive…</p>';
    try{
      await window._loadRetiredData();
      window._loadLegendHeadshots?.()?.catch(()=>{});
      dailyBoard=board=draw(ALL_PLAYERS_DB,arc.randomFor('sleepers',arc.day));
      key='mff_sleepers_v1_'+arc.day;
      try{
        const prev=JSON.parse(sessionStorage.getItem(key));
        if(prev&&['pick','reveal','done'].includes(prev.stage)&&Array.isArray(prev.picks)&&prev.picks.length<=5){
          state=prev;
          if(state.stage==='done')savedResult=state;
        }
      }catch{}
      display();
    }catch{
      board=null;
      root.innerHTML='<p>Player stats are unavailable. Your daily attempt is safe.</p>'+action('reload','Reload game',true);
    }finally{loading=false;}
  }
  window.MffSleepers={open,received,accountChanged,completed,pickTable,distribution};
  if(visible())open();
})();
