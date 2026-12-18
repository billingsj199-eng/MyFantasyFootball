// Daily Trivia and Daily Sleepers use separate scores and opt-ins, with shared friend groups.
// Keep the first picks until the server acknowledges them, even after a replay.
(() => {
  const endpoint='https://us-central1-jackb933-website.cloudfunctions.net/dailyTrivia';
  const $=s=>dialog.querySelector(s);
  const esc=v=>escapeHTML(String(v));
  const clock=new Intl.DateTimeFormat('sv-SE',{timeZone:'America/New_York'});
  const today=()=>clock.format(new Date());
  const yesterday=()=>new Date(Date.parse(today())-86400000).toISOString().slice(0,10);
  let game='trivia',focusRates=false;
  const sl=()=>game==='sleepers';
  const title=()=>sl()?'Daily Sleepers':'Daily Fantasy Trivia';
  const maximum=()=>sl()?60:5;
  const link=id=>{
    const u=new URL(location.pathname,location.origin);
    u.searchParams.set('gday',game);
    if(id)u.searchParams.set('fiveGroup',id);
    u.hash='games-'+game;
    return u.href;
  };
  const invite=new URLSearchParams(location.search).get('fiveGroup');
  const dialog=document.createElement('dialog');
  dialog.className='five-board';
  dialog.setAttribute('aria-labelledby','fiveBoardTitle');
  document.body.append(dialog);
  const pending=new Map(),syncing=new Map();
  let user,authReady,auth,revision=0,view,day=today(),tab='overall',room='',resume=false;
  let period='day',previous=false;
  const current=()=>day===today()&&!previous;
  const posted=()=>view.period?view.posted:!!view.overall.mine;
  const actions={};
  function ready(){
    if(!authReady)authReady=new Promise(resolve=>window._whenFirebaseReady(()=>{
      try{
        auth=window.firebase?.auth?.();
        if(!auth)return resolve();
        let first=true;
        auth.onAuthStateChanged(u=>{
          const before=user?.uid;
          user=u&&!u.isAnonymous?u:null;
          if(first){first=false;resolve();return;}
          if(before===user?.uid)return;
          view=null;
          window.MffTriviaStats?.accountChanged();
          window.MffSleepers?.accountChanged();
          document.querySelectorAll('[data-five-result]').forEach(el=>el.textContent='See today’s rankings →');
          if(dialog.open||resume&&user){
            resume=false;
            if(!dialog.open)dialog.showModal();
            update('view');
          }
        },()=>resolve());
      }catch{resolve();}
    }));
    return authReady;
  }
  async function call(action,params){
    const uid=user?.uid,headers={'Content-Type':'application/json'};
    if(user)headers.Authorization='Bearer '+await user.getIdToken();
    const res=await fetch(endpoint,{method:'POST',headers,body:JSON.stringify({data:{action,...params}}),
      signal:AbortSignal.timeout(22000)});
    const body=await res.json();
    if(!res.ok||!body.result||uid!==user?.uid)throw Object.assign(new Error(),{status:body.error?.status});
    return body.result;
  }
  function errorText(e){
    return ({NOT_FOUND:'That friends group is unavailable.',INVALID_ARGUMENT:'Check the date or nickname. Use up to 24 characters without email addresses.',
      UNAUTHENTICATED:'Sign in to continue.',FAILED_PRECONDITION:'The daily board has changed. Refresh to see your result.',
      RESOURCE_EXHAUSTED:'The group is full or you’ve joined ten groups.'})[e.status]||
      'Couldn’t reach the leaderboard. Check your connection and try again.';
  }
  function storageKey(date,uid,kind='trivia'){return (kind==='sleepers'?'mff_sl_rank_v1_':'mff_five_v1_')+date+'_'+(uid||'guest');}
  const activeKey=(date,uid)=>storageKey(date,uid,game);
  function read(k){
    if(pending.has(k))return pending.get(k);
    try{return JSON.parse(sessionStorage.getItem(k));}catch{return null;}
  }
  function store(k,v){
    if(v)pending.set(k,v);else pending.delete(k);
    try{if(v)sessionStorage.setItem(k,JSON.stringify(v));else sessionStorage.removeItem(k);}catch{}
  }
  function send(k){
    if(syncing.has(k))return syncing.get(k);
    const run=read(k);
    if(!run||!user)return;
    const p=call('submit',run).then(data=>{
      store(k,null);report(data);return data;
    }).finally(()=>syncing.delete(k));
    syncing.set(k,p);
    return p;
  }
  function report(data){
    if(data.day!==today()||data.period)return;
    if(data.game==='sleepers'){
      window.MffSleepers?.received(data);
      return;
    }
    const mine=data.overall.mine;
    const text=mine?'You rank #'+mine.rank+' of '+data.overall.count+' · '+mine.score+'/5 →':
      data.pending!=null?'Rank your '+data.pending+'/5 · Choose a nickname →':'See today’s rankings →';
    document.querySelectorAll('[data-five-result]').forEach(el=>el.textContent=text);
  }
  async function record(date,version,answers){
    if(date!==today())return;
    await ready();
    const k=storageKey(date,user?.uid);
    if(!read(k))store(k,{day:date,version,answers});
    if(!user)return;
    try{await send(k);}catch{
      document.querySelectorAll('[data-five-result]').forEach(el=>el.textContent='Retry score sync →');
    }
  }
  async function recordSleepers(date,answers){
    if(date!==today())return;
    await ready();
    const key=storageKey(date,user?.uid,'sleepers');
    if(!read(key))store(key,{day:date,game:'sleepers',answers});
    if(user)return send(key);
    return pickRates(date);
  }
  async function pickRates(date){
    await ready();
    const data=await call('view',{game:'sleepers',day:date,showPicks:true});
    report(data);
    return data;
  }
  const b=(id,text,cls='')=>'<button type="button" class="'+cls+'" data-fb="'+id+'">'+text+'</button>';
  const bar=()=>'<div class="fb-head"><div><small>'+title().toUpperCase()+'</small><h2 id="fiveBoardTitle">Leaderboard</h2></div>'+
    (sl()?'':'<a class="ts-link" href="#games-triviastats">My stats</a>')+
    '<button type="button" aria-label="Close leaderboard" data-fb="close">×</button></div>';
  function form(id,label,placeholder,button,detail){
    return '<form data-rank-form="'+id+'"><label>'+label+'<input name="name" maxlength="24" required autocomplete="off" placeholder="'+placeholder+'"></label>'+
      '<button class="fb-primary">'+button+'</button><small>'+detail+'</small></form>';
  }
  function members(){
    if(!user)return '<div class="fb-note">Sign in to create a group or join your friends.</div>';
    const groups=view.groups;
    let html=groups.length?'<label class="fb-select">Friends group<select aria-label="Friends group">'+
      (room&&!groups.some(g=>g.id===room)?'<option value="" selected>Group invitation</option>':'')+
      groups.map(g=>'<option value="'+esc(g.id)+'" '+(room===g.id?'selected':'')+'>'+esc(g.name)+'</option>').join('')+'</select></label>':'';
    if(!view.group?.joined&&!groups.length)html+='<p>Start a group and share its link. Your group works for both Trivia and Sleepers.</p>';
    if(!groups.some(g=>g.owner)&&current()){
      const create=form('create','Group name','Sunday crew','Create','Anyone with the link can join. Up to 50 players.');
      html+=groups.length?'<details><summary>Create my own group</summary>'+create+'</details>':create;
    }
    return html;
  }
  function table(data){
    const {mine,rows}=data,span=view.period;
    const detail=r=>r.days?r.days+(r.days===1?' day':' days')+' · '+(sl()?(r.score/r.days).toFixed(1)+' pts/day':Math.round(r.score*20/r.days)+'% correct'):'';
    const score=r=>r.score+(span?(r.score===1?' pt':' pts'):'/'+maximum());
    const gap=mine&&span?rows[0].score-mine.score:0;
    const standings=gap?gap+(gap===1?' pt':' pts')+' behind first':rows[1]?.rank===1?'Tied for first':'In first place';
    const empty=current()?'No ranked scores yet. Be the first to post.':'No scores for this '+period+'.';
    const rule=span?(sl()?'Daily lineup points add up. ':'1 point per correct answer. ')+'Your first ranked round each day counts. Ties share a place.':
      'Ties share a place. First finish counts. Resets at midnight ET.';
    return '<div class="fb-summary"><div><small>Your rank</small><strong>'+(mine?'#'+mine.rank:'—')+
      '</strong></div><div><small>'+(span?'Points':'Your score')+'</small><strong>'+(mine?(span?mine.score:score(mine)):'—')+
      '</strong></div><div><small>Ranked</small><strong>'+data.count+'</strong></div></div>'+
      (mine&&span?'<div class="fb-pace"><span>'+detail(mine)+'</span><b>'+standings+'</b></div>':'')+
      (sl()&&!span&&data.picks?window.MffSleepers.pickTable(data.picks,view.myPicks):'')+
      (rows.length?'<ol class="fb-list">'+rows.map(r=>'<li class="'+(r.me?'fb-me':'')+'"><b>#'+r.rank+'</b><span>'+esc(r.name)+
        (r.me?' <small>You</small>':'')+(span?'<small class="fb-record">'+detail(r)+'</small>':'')+
        '</span><strong>'+score(r)+'</strong></li>').join('')+'</ol>':'<p class="fb-empty">'+empty+'</p>')+
      '<p class="fb-foot">'+(data.count>rows.length?'Top 50 shown. ':'')+rule+'</p>';
  }
  function membership(){
    if(!user)return b('signin',read(activeKey(today()))?'Sign in to rank your score':'Sign in to compete','fb-primary fb-wide');
    if(!current())return '';
    const guest=read(activeKey(today()));
    const score=view.pending;
    if(guest&&score==null&&!posted())return b('claim','Use my guest result','fb-primary fb-wide')+
      '<small>This will count as your first finish today.</small>';
    if(!view.name&&!posted())return form('register','Public nickname','Nickname',score!=null?'Post '+score+'/'+maximum():'Join rankings',
      'Your nickname and score will appear on the public '+title()+' board and in your groups today and on future days you play.'+
      (sl()?' Picks count toward group and public pick rates.':''));
    const message=score==null&&!posted()&&!view.overall.mine?'Play '+title()+' to get ranked.':'';
    return (message?'<p>'+message+'</p>':'')+(view.name?'<details><summary>Ranking as '+esc(view.name)+'</summary><p>New daily scores post automatically. Published scores stay on the board.</p>'+b('pause','Pause future posts')+'</details>':'<small>Future posts paused.</small>');
  }
  function groupPanel(){
    const g=view.group;
    if(g&&!g.joined){
      return '<div class="fb-invite"><small>FRIENDS INVITE</small><h3>'+esc(g.name)+'</h3><p>'+g.size+' member'+(g.size===1?'':'s')+' · Your daily score counts here too.</p>'+
        (user&&current()?b('join','Join group','fb-primary fb-wide'):'')+'</div>';
    }
    return members()+(g?'<div class="fb-actions"><span>'+g.size+' member'+(g.size===1?'':'s')+'</span>'+
      b('copy','Copy invite link')+(navigator.share?b('share','Share'):'')+'</div>':'');
  }
  function dateLine(){
    const p=view.period;
    const short=d=>new Date(d+'T12:00Z').toLocaleDateString('en-US',{month:'short',day:'numeric',timeZone:'UTC'});
    const range=!p?short(day):period==='week'?short(p.start)+' – '+short(p.end):
      'Mar '+p.start.slice(0,4)+' – Feb '+p.end.slice(0,4);
    const options=p?[['current','This '+period],['previous','Last '+period]]:[[view.today,'Today'],[view.yesterday,'Yesterday']];
    return '<div class="fb-periods" role="group" aria-label="Leaderboard period">'+
      [['day','Daily'],['week','Weekly'],['season','Season']].map(([id,title])=>
        '<button type="button" data-period="'+id+'" aria-pressed="'+(id===period)+'">'+title+'</button>').join('')+'</div>'+
      '<div class="fb-line"><select aria-label="Standings date" data-date>'+
      options.map(([value,title],i)=>'<option value="'+value+'" '+((i===0)===current()?'selected':'')+'>'+title+'</option>').join('')+
      '</select><span>'+range+' ET</span><button type="button" data-fb="refresh" aria-label="Refresh standings" title="Refresh standings">'+
      '<svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">'+
      '<path d="M3 12a9 9 0 0 1 15-6.7L21 8m0-5v5h-5M21 12a9 9 0 0 1-15 6.7L3 16m0 5v-5h5"/></svg></button></div>';
  }
  function render(){
    const global=tab==='overall';
    const data=global?view.overall:view.friends;
    const canPlay=current()&&!posted()&&view.pending==null&&!(sl()&&window.MffSleepers.completed());
    dialog.innerHTML=bar()+dateLine()+
      '<div class="fb-tabs"><button type="button" data-fb="overall" aria-pressed="'+global+'">Everyone</button>'+
      '<button type="button" data-fb="friends" aria-pressed="'+!global+'">Friends</button></div>'+
      (global?'':groupPanel())+
      '<div role="status"></div>'+
      (global||view.group?.joined||!user?membership():'')+
      (canPlay&&(global||view.group?.joined)?b('play',sl()?'Play Daily Sleepers →':'Play today’s five →','fb-wide'):'')+
      (data?table(data):'')+
      (!global&&view.group?.joined&&!view.group.owner&&current()?'<details><summary>Group options</summary>'+b('leave','Leave group')+'</details>':'');
    dialog.scrollTop=0;
    if(focusRates&&$('.sl-dist')){
      $('.sl-dist').open=true;
      $('.sl-dist').scrollIntoView({block:'nearest'});
    }
    focusRates=false;
  }
  const message=s=>{if($('[role=status]'))$('[role=status]').textContent=s;};
  function showLoading(){
    dialog.innerHTML=bar()+'<p role="status">Loading standings…</p>';
  }
  async function update(action='view',extra={}){
    const token=++revision;
    if(action==='view')showLoading();
    else{
      message('Saving…');
      dialog.querySelectorAll('button:not([data-fb=close]),select').forEach(el=>el.disabled=true);
    }
    try{
      await ready();
      if(token!==revision)return;
      if(day!==today()&&day!==yesterday())day=today();
      if(user&&day===today()&&read(activeKey(day,user.uid)))await send(activeKey(day,user.uid));
      if(token!==revision)return;
      const changed=action!=='view';
      if(action==='claim'){
        await send(activeKey(today()));
        action='view';
      }
      if(token!==revision)return;
      const showPicks=sl()&&period==='day'&&window.MffSleepers.completed();
      const result=await call(action,{game,day,period,previous,showPicks,room:tab==='friends'?room:'',...extra});
      if(token!==revision)return;
      if(period!=='day'&&result.period?.unit!==period)throw new Error('Period unavailable');
      view=result;
      if(changed)window.MffTriviaStats?.refresh();
      if(tab==='friends'){
        room=view.group?.id||'';
        if(!room&&view.groups.length){
          room=view.groups[0].id;
          return update();
        }
      }
      report(view);render();
    }catch(e){
      if(token!==revision)return;
      if(action==='view'){
        dialog.innerHTML=bar()+'<p role="status"></p>'+b('refresh','Try again','fb-wide')+
          (tab==='friends'?b('overall','Everyone','fb-wide'):'');
      }else dialog.querySelectorAll('button,select').forEach(el=>el.disabled=false);
      message(errorText(e));
    }
  }
  function open(id='',audience='overall',kind='trivia',rates=false){
    game=kind;view=null;focusRates=rates;
    day=today();period='day';previous=false;room=id;tab=id?'friends':audience;resume=false;
    if(!dialog.open)dialog.showModal();
    update();
  }
  function close(){dialog.close();}
  dialog.addEventListener('close',()=>{if(!dialog.open)revision++;});
  Object.assign(actions,{
    close,refresh:()=>update(),
    overall:()=>{tab='overall';update();},
    friends:()=>{tab='friends';room=room||view?.groups[0]?.id||'';update();},
    play:()=>{
      close();
      if(sl()){
        if(location.hash!=='#games-sleepers')location.href=link();
        else document.getElementById('gamesSleepers')?.scrollIntoView({block:'nearest'});
        return;
      }
      if(location.hash!=='#games-trivia'||new URLSearchParams(location.search).get('gday')!=='trivia'){
        location.href=link();
      }else{
        document.querySelector('#gamesTrivia .tq-modes button')?.click();
        document.querySelector('#gamesTrivia .tq-standard')?.scrollIntoView({block:'nearest'});
      }
    },
    signin:()=>{
      if(!auth||!window.openAuthModal){message('Sign-in is unavailable. Check your connection and reload.');return;}
      resume=true;close();window.openAuthModal();
    },
    join:()=>update('join'),pause:()=>update('pause'),claim:()=>update('claim'),
    leave:()=>{if(confirm('Leave this friends group? You can rejoin using an invite link.'))update('leave');},
    copy:async()=>{
      try{await navigator.clipboard.writeText(link(room));message('Invite copied. Friends can use this link every day.');}
      catch{window.prompt('Copy group invite',link(room));}
    },
    share:()=>navigator.share({title:title(),text:'Join '+view.group.name+' for '+title()+'.',url:link(room)})
      .catch(e=>{if(e.name!=='AbortError')message('Use Copy invite link to share.');})
  });
  dialog.onclick=e=>{
    if(e.target.closest('.ts-link')){close();return;}
    const scope=e.target.closest('[data-period]')?.dataset.period;
    if(scope&&scope!==period){
      period=scope;previous=false;day=today();
      return update();
    }
    const btn=e.target.closest('[data-fb]');
    if(btn)actions[btn.dataset.fb]?.();
  };
  dialog.onchange=e=>{
    if(e.target.matches('[data-sl-filter]')){
      const data=tab==='overall'?view.overall:view.friends;
      $('[data-sl-distribution]').innerHTML=window.MffSleepers.distribution(data.picks,view.myPicks,Number(e.target.value));
      return;
    }
    if(e.target.matches('[data-date]')){
      if(period==='day')day=e.target.value;
      else previous=e.target.value==='previous';
    }
    else if(e.target.matches('.fb-select select'))room=e.target.value;
    else return;
    update();
  };
  dialog.onsubmit=e=>{
    e.preventDefault();
    const name=e.target.elements.namedItem('name').value.trim();
    if(!name||/[@<>\p{Cc}\p{Cf}]/u.test(name)){message('Use a name without an email address or special formatting.');return;}
    update(e.target.dataset.rankForm,{name});
  };
  document.addEventListener('click',e=>{
    if(e.target.closest('[data-five-board]'))open();
    const board=e.target.closest('[data-sl-board]');
    if(board)open('','overall','sleepers',board.dataset.slBoard==='rates');
  });
  async function history(period,room,before,claim=false){
    await ready();
    const date=today(),guestKey=storageKey(date);
    if(!user)return {guest:true,unclaimed:!!read(guestKey)};
    const uid=user.uid,key=storageKey(date,uid);
    if(read(key))await send(key);
    if(claim&&read(guestKey))await send(guestKey);
    if(uid!==user?.uid)throw new Error('Account changed');
    const data=await call('stats',{period,room,before});
    return {...data,unclaimed:!!read(guestKey)&&data.summary.last!==date};
  }
  window.MffDailyRanks={open,record,history,recordSleepers,pickRates};
  const invitedGame=new URLSearchParams(location.search).get('gday');
  if(invite&&['sleepers','trivia'].includes(invitedGame)&&location.hash==='#games-'+invitedGame){
    open(invite,'friends',invitedGame);
  }
})();
