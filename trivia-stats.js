// Daily Fantasy Trivia. Private to the signed-in player, fetched only on this page.
(() => {
  const root=document.getElementById('gamesTriviastats'),body=document.getElementById('ts-body');
  const esc=v=>escapeHTML(String(v));
  const fmt=(date,year=false)=>new Date(date+'T12:00Z').toLocaleDateString('en-US',
    {month:'short',day:'numeric',year:year?'numeric':undefined,timeZone:'UTC'});
  const labels={day:'Daily',week:'Weekly',season:'Season'};
  const button=(action,label)=>'<button type="button" data-ts="'+action+'">'+label+'</button>';
  let unit='day',room='',cursors=[],version=0,data,selected;
  const active=()=>root.classList.contains('active')&&document.getElementById('pageGames').classList.contains('active');
  function when(r,compact=false){
    const year=!compact&&r.start.slice(0,4)!==data.today.slice(0,4);
    if(unit==='season')return r.start.slice(0,4)+'–'+r.end.slice(2,4);
    if(unit==='week')return fmt(r.start)+(compact?'':' – '+fmt(r.end,year));
    return fmt(r.start,year);
  }
  function result(r){
    return unit==='day'?r.score+'/5':r.score+(r.score===1?' pt':' pts');
  }
  function position(v){
    if(!v)return '<span class="ts-muted">—</span>';
    const delta=v.change;
    const move=delta==null?'':delta===0?'<small aria-label="Unchanged"> =</small>':
      '<em class="'+(delta>0?'ts-up':'ts-down')+'" aria-label="'+(delta>0?'Up ':'Down ')+Math.abs(delta)+' places">'+
        (delta>0?'↑':'↓')+Math.abs(delta)+'</em>';
    return '<strong>#'+v.rank+'</strong><small> of '+v.count+'</small>'+move;
  }
  function overview(){
    const s=data.summary;
    const metric=(key,value,detail)=>'<div><dt>'+key+'</dt><dd>'+value+'</dd><small>'+detail+'</small></div>';
    const streak=s.current===1?'1 day':s.current+' days';
    return '<dl class="ts-metrics">'+
      metric('Games played',s.days,s.points+' correct answers')+
      metric('Accuracy',s.days?Math.round(s.points*20/s.days)+'%':'—',s.days?(s.points/s.days).toFixed(1)+'/5 on average':'All daily rounds')+
      metric('Current streak',streak,'Best · '+s.best+(s.best===1?' day':' days'))+
      metric('Perfect games',s.perfect,'5 out of 5')+'</dl>';
  }
  function controls(){
    const groups=data.groups;
    return '<div class="ts-controls"><div class="ts-tabs" role="group" aria-label="Rank history period">'+
      Object.keys(labels).map(k=>'<button type="button" data-unit="'+k+'" aria-pressed="'+(unit===k)+'">'+labels[k]+'</button>').join('')+'</div>'+
      (groups.length?'<select aria-label="Compare with friends" data-ts-room>'+groups.map(g=>'<option value="'+esc(g.id)+'" '+(room===g.id?'selected':'')+'>'+esc(g.name)+'</option>').join('')+'</select>':
        button('friends','Add friends'))+'</div>';
  }
  function compare(r){
    const cell=(name,v,key)=>'<div><small><i class="'+key+'"></i>'+name+'</small><div>'+position(v)+'</div></div>';
    return '<div><b>'+when(r)+'</b><span>'+result(r)+(r.end>=data.today?' · Live':'')+'</span></div>'+
      cell('Everyone',r.overall,'ts-world')+(room?cell('Friends',r.friends,'ts-crew'):'');
  }
  function chart(){
    const ranked=data.rows.filter(r=>r.overall).reverse();
    if(!ranked.length)return '<p class="ts-empty">Post a daily score to start your rank history. Private games still count toward your personal stats.</p>';
    const max=Math.max(2,...ranked.flatMap(r=>[r.overall.rank,r.friends?.rank||0]));
    const x=i=>ranked.length===1?50:100*i/(ranked.length-1);
    const y=rank=>100*(rank-1)/(max-1);
    const line=(k,cls)=>'<polyline class="'+cls+'" vector-effect="non-scaling-stroke" points="'+ranked.map((r,i)=>x(i)+','+y(r[k].rank)).join(' ')+'"/>';
    const dot=(v,cls)=>'<i class="'+cls+'" style="top:'+y(v.rank)+'%"></i>';
    selected=ranked.at(-1);
    const points=ranked.map((r,i)=>{
      const txt=when(r)+' · '+result(r)+' · Everyone #'+r.overall.rank+(r.friends?' · Friends #'+r.friends.rank:'');
      return '<button type="button" style="left:'+x(i)+'%;width:'+Math.min(28,98/Math.max(1,ranked.length-1))+'%" data-point="'+data.rows.indexOf(r)+
        '" aria-label="'+txt+'" aria-pressed="'+(r===selected)+'" title="'+txt+'">'+dot(r.overall,'ts-world')+(r.friends?dot(r.friends,'ts-crew'):'')+'</button>';
    }).join('');
    return '<div class="ts-readout" aria-live="polite">'+compare(selected)+'</div>'+
      (ranked.length===1?'<p class="ts-empty">Your first rank is in. The trend line appears after two ranked '+(unit==='day'?'days':unit+'s')+'.</p>':
        '<div class="ts-plot"><div class="ts-axis"><span>#1</span><span>#'+max+'</span></div>'+
        '<div class="ts-lines"><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">'+
        line('overall','ts-world')+(room?line('friends','ts-crew'):'')+'</svg>'+points+'</div></div>'+
        '<div class="ts-range"><span>'+when(ranked[0],true)+'</span><span>'+when(selected,true)+'</span></div>');
  }
  function table(){
    const rows=data.rows;
    if(!rows.length)return '';
    return '<div class="ts-section ts-log"><div class="ts-row"><h2>'+(unit==='day'?'Past scores':labels[unit]+' results')+'</h2>'+
      '<span class="ts-muted">'+(unit==='day'?'First finish · ET':'Ranked games · ET')+'</span></div>'+
      '<table><thead><tr><th>'+(unit==='day'?'Date':unit==='week'?'Week':'Season')+'</th><th>Score</th><th>Everyone</th>'+(room?'<th>Friends</th>':'')+'</tr></thead><tbody>'+
      rows.map(r=>'<tr><th scope="row">'+when(r)+(r.end>=data.today?'<small>Live</small>':'')+'</th><td>'+
        result(r)+(unit==='day'?(r.score===5?'<small class="ts-perfect">Perfect</small>':''):'<small>'+r.days+(r.days===1?' day':' days')+'</small>')+'</td>'+
        (r.ranked?'<td>'+position(r.overall)+'</td>'+(room?'<td>'+position(r.friends)+'</td>':''):
          '<td colspan="'+(room?2:1)+'" class="ts-muted">Private</td>')+'</tr>').join('')+
      '</tbody></table><div class="ts-pages">'+(cursors.length?button('newer','← Newer'):'')+(data.more?button('older','Older →'):'')+'</div></div>';
  }
  function render(){
    root.querySelector('.ts-play').textContent=(data.unclaimed||data.summary?.last&&data.summary.last===data.today)?'Practice today’s five →':'Play today’s five →';
    if(data.guest){
      body.innerHTML='<div class="ts-section ts-welcome"><h2>Keep your daily record</h2><p>'+
        (data.unclaimed?'Today’s guest round is ready to save. Sign in and claim it in this tab before midnight ET.':
          'Sign in to track every daily score, your longest streak and every perfect five. Compare your rank with friends or everyone over time.')+
        '</p>'+button('signin','Sign in to see my stats')+'<p>Only you can see this page. Posting a score to the leaderboard is optional.</p></div>';
      return;
    }
    const s=data.summary;
    const claim=data.unclaimed?'<div class="ts-note">You finished today’s game as a guest. '+button('claim','Save my guest result')+'</div>':'';
    const prompt=!s.days?'<div class="ts-section ts-welcome"><h2>Your first five</h2><p>Finish a daily round to start your record. Practice rounds don’t change your stats.</p></div>':
      s.last!==data.today&&s.current&&!claim?'<p class="ts-note">Play before midnight ET to extend your '+s.current+'-day streak.</p>':'';
    const rankNote='Arrows compare consecutive ranked '+(unit==='day'?'days':unit+'s')+'. Ties share a place.'+
      (room?' Friend ranks use the group’s current members.':'')+(unit==='week'?' Weeks run Tuesday through Monday.':unit==='season'?' Seasons run March through February.':'');
    body.innerHTML=claim+overview()+prompt+
      '<div class="ts-section ts-history"><div class="ts-row"><h2>Rank history</h2>'+button('refresh','Refresh')+'</div>'+controls()+
      (data.rows.length?chart():'<p class="ts-empty">No ranked '+(unit==='day'?'games':unit+'s')+' yet.</p>')+
      '<p class="ts-caption">'+rankNote+'</p></div>'+table()+
      '<div class="ts-end"><p>Personal stats include private daily finishes. Only published scores count toward ranks and weekly or season totals. Streaks count consecutive days played in Eastern time.</p>'+
      button('board','Leaderboard')+'</div>';
  }
  async function load(claim=false){
    const token=++version;
    body.setAttribute('aria-busy','true');
    if(!data)body.innerHTML='<p role="status" class="ts-note">Loading your record…</p>';
    try{
      const res=await window.MffDailyRanks.history(unit,room,cursors.at(-1),claim);
      if(token!==version)return;
      data=res;room=data.room||'';
      render();
    }catch(e){
      if(token!==version)return;
      room='';cursors=[];data=null;
      body.innerHTML='<div class="ts-section ts-welcome"><p role="status">Couldn’t load your stats. Check your connection and try again.</p>'+button('refresh','Try again')+'</div>';
    }finally{
      if(token===version)body.removeAttribute('aria-busy');
    }
  }
  function choose(btn){
    const row=data.rows[Number(btn.dataset.point)];
    if(selected===row)return;
    selected=row;
    body.querySelectorAll('[data-point]').forEach(el=>el.setAttribute('aria-pressed',String(el===btn)));
    body.querySelector('.ts-readout').innerHTML=compare(row);
  }
  body.addEventListener('pointerover',e=>{
    const point=e.target.closest('[data-point]');
    if(point&&e.pointerType==='mouse')choose(point);
  });
  body.addEventListener('focusin',e=>{if(e.target.matches('[data-point]'))choose(e.target);});
  body.onclick=e=>{
    const btn=e.target.closest('button');
    if(!btn||body.getAttribute('aria-busy')==='true')return;
    if(btn.hasAttribute('data-point'))return choose(btn);
    if(btn.dataset.unit){
      unit=btn.dataset.unit;cursors=[];return load();
    }
    switch(btn.dataset.ts){
      case 'signin':
        if(window.openAuthModal)window.openAuthModal();
        else btn.textContent='Reload to sign in';
        break;
      case 'board':window.MffDailyRanks.open();break;
      case 'friends':window.MffDailyRanks.open('','friends');break;
      case 'refresh':load();break;
      case 'claim':load(true);break;
      case 'newer':case 'older':
        if(btn.dataset.ts==='older')cursors.push(data.more);else cursors.pop();
        load().then(()=>body.querySelector('.ts-history')?.scrollIntoView({block:'start'}));break;
    }
  };
  body.onchange=e=>{
    if(e.target.matches('[data-ts-room]')){room=e.target.value;cursors=[];load();}
  };
  function show(){
    data=null;unit='day';room='';cursors=[];selected=null;
    load();
  }
  function accountChanged(){
    version++;data=null;selected=null;body.replaceChildren();
    root.querySelector('.ts-play').textContent='Play today’s five →';
    if(active())show();
  }
  window.MffTriviaStats={show,accountChanged,refresh:()=>{if(active()){room='';cursors=[];load();}}};
  if(active())show();
})();
