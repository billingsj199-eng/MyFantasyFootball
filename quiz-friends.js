// Shared challenges live behind one callable. The practice library never
// supplies leaderboard points and the ranked renderer never receives a key.
window.createQuizFriends=function(root,{esc,mix,home,face,league=false,onOpen}){
  const $=sel=>root.querySelector(sel);
  const prefix='League trivia · ';
  const isLeague=title=>title.startsWith(prefix);
  const urlFor=(id,shared=league)=>{
    const link=new URL(location.pathname,location.origin);
    if(id)link.searchParams.set(shared?'leagueChallenge':'challenge',id);
    else link.searchParams.set(league?'leagueQuiz':'categories','1');
    link.hash='games-trivia';
    return link.href;
  };
  let screen=0,auth,user,loaded,unsubscribe,reopen,linkId;
  const member=u=>u && !u.isAnonymous?u:null;
  function ready(){
    if(!loaded)loaded=new Promise(resolve=>window._whenFirebaseReady(()=>{
      try{
        auth=window.firebase?.auth?.();
        if(!auth)return resolve();
        let first=true;
        unsubscribe=auth.onAuthStateChanged(u=>{
          const before=user?.uid;
          user=member(u);
          if(first){first=false;resolve();}
          else if(user?.uid!==before)reopen?.();
        },()=>resolve());
      }catch{resolve()}
    }));
    return loaded;
  }
  async function call(action,params={}){
    const headers={'Content-Type':'application/json'};
    const uid=user?.uid;
    if(user)headers.Authorization='Bearer '+await user.getIdToken();
    const ctl=new AbortController(),timer=setTimeout(()=>ctl.abort(),30000);
    try{
      const res=await fetch('https://us-central1-jackb933-website.cloudfunctions.net/quizChallenge',{
        method:'POST',headers,body:JSON.stringify({data:{action,...params}}),signal:ctl.signal
      });
      const body=await res.json();
      if(!res.ok || !body.result || uid!==user?.uid)throw Object.assign(new Error(),{status:body.error?.status});
      return body.result;
    }finally{clearTimeout(timer)}
  }
  function errorText(e){
    return ({NOT_FOUND:'This challenge link is unavailable.',UNAUTHENTICATED:'Sign in again to continue.',
      INVALID_ARGUMENT:'Check the questions, choices and nickname and try again.',
      FAILED_PRECONDITION:'The challenge has changed. Refresh the leaderboard to see your status.'})[e.status]||
      'Could not reach the challenge. Check your connection and try again.';
  }
  function dispose(){
    ++screen;reopen=null;unsubscribe?.();unsubscribe=null;user=null;auth=null;loaded=null;
  }
  function leave(){
    dispose();
    if(linkId || new URLSearchParams(location.search).has(league?'leagueChallenge':'challenge'))history.replaceState(history.state,'',urlFor());
    linkId=null;home();
  }
  function frame(title,html,back=leave){
    root.innerHTML='<div class="tc-heading"><button data-out>‹ '+(back===leave?(league?'Your league':'My categories'):'Leaderboard')+'</button><small>'+(league?'League challenge':'Friend challenge')+'</small></div>'+
      '<section class="qf"><h2>'+esc(title)+'</h2>'+html+'<div role="status" class="qf-status"></div></section>';
    $('[data-out]').onclick=back;
  }
  const message=s=>{const node=$('.qf-status');if(node)node.textContent=s;};
  const count=n=>n+' question'+(n===1?'':'s');
  const full=(attr,label)=>'<button class="ag-main qf-full" '+attr+'>'+label+'</button>';
  function signin(){
    const btn=$('[data-signin]');
    if(btn)btn.onclick=()=>{
      if(!auth || !window.openAuthModal){message('Sign-in is unavailable. Reload the page and check your connection.');return}
      window.openAuthModal();
    };
  }
  async function load(title,retry,render){
    const key=++screen;
    reopen=retry;
    frame(title,'<p role="status">Opening challenge…</p>');
    try{
      await ready();
      if(key===screen)await render(key);
    }catch(e){
      if(key!==screen)return;
      frame(title,'<p>'+esc(errorText(e))+'</p>'+full('data-retry','Try again'));
      $('[data-retry]').onclick=retry;
    }
  }
  async function action(btn,perform,success){
    if(btn.disabled)return;
    const key=screen;
    btn.disabled=true;btn.setAttribute('aria-busy','true');message('Working…');
    try{
      const result=await perform();
      if(key===screen){message('');success(result)}
    }catch(e){if(key===screen)message(errorText(e))}
    finally{btn.disabled=false;btn.removeAttribute('aria-busy')}
  }
  function share(quiz){
    load(quiz.title,()=>share(quiz),()=>{
      if(league){
        frame('Challenge your league','<p class="qf-meta">'+count(quiz.questions.length)+' · One score per account</p>'+
          '<p>Everyone gets the same questions and choices, even if rosters change. You can play too. Answers stay hidden until you submit.</p>'+
          '<label class="tc-label">Round name<input data-round maxlength="42" value="'+esc(quiz.title)+'"></label>'+
          '<p>Anyone with the link can see the round name, nicknames and scores. Signed-in players can see team or manager names, players, draft picks and results in the quiz. Only share with people you trust.</p>'+
          (user?full('data-publish','Create challenge link'):full('data-signin','Sign in to share')));
      }else frame(quiz.title,'<p class="qf-meta">'+count(quiz.questions.length)+' · One ranked attempt per account</p>'+
        '<h3>Challenge your friends</h3><p>Anyone with the link can see the leaderboard. Signed-in players can take this quiz and review answers after they finish.</p>'+
        '<p>Your local edits stay private. Sharing an edited version creates a separate link and leaderboard.</p>'+
        (user?full('data-publish','Get challenge link'):full('data-signin','Sign in to share')));
      signin();
      const btn=$('[data-publish]');
      if(btn)btn.onclick=()=>{
        if(league&&!quiz.allowed(user?.uid)){message('Your league or account changed. Return to Your league and try again.');return}
        const field=$('[data-round]');
        const title=league?prefix+(field.value.trim()||quiz.title):quiz.title;
        if(league&&title.includes('@')){message('Choose a round name without an email address.');return}
        return action(btn,()=>call('share',{category:quiz.id,title,questions:quiz.questions}),r=>open(r.id));
      };
    });
  }
  function historyList(){
    load('My challenges',historyList,async key=>{
      if(!user){frame('My challenges','<p>Sign in to find challenges you hosted or played.</p>'+full('data-signin','Sign in'));signin();return}
      const history=await call('history');
      const links=history.links.filter(l=>!league||isLeague(l.title));
      if(key!==screen)return;
      frame(league?'League challenges':'My challenges',links.length?'<p>Your most recent shared quizzes and ranked attempts.</p>'+
        links.map((l,i)=>'<button class="qf-history" data-link="'+i+'"><span><strong>'+esc(l.title)+'</strong><small>'+
          (l.host?'Host · ':'')+count(l.size)+'</small></span><b>'+(l.score===null?'Open':l.score+'/'+l.size)+' →</b></button>').join(''):
        league?'<p>Choose Challenge your league on a saved league or play a leaguemate’s link to get started.</p>':
        '<p>No challenges yet. Choose <strong>Challenge friends</strong> on a saved category, or play a friend’s link.</p>');
      root.querySelectorAll('[data-link]').forEach(btn=>btn.onclick=()=>open(links[+btn.dataset.link].id));
    });
  }
  function open(id){
    onOpen?.();
    if(!/^[a-f0-9]{40}$/.test(id)){frame('Link unavailable','<p>Check the full challenge link and try again.</p>');return}
    linkId=id;
    history.replaceState(history.state,'',urlFor(id));
    load('Friend challenge',()=>open(id),async key=>{
      const data=await call('view',{id});
      if(key===screen)board(id,data);
    });
  }
  function board(id,data){
    ++screen;
    reopen=()=>open(id);
    const {title,host,count:total,size,board:rows,mine,closed}=data;
    const shared=league||isLeague(title);
    const link=urlFor(id,shared);
    const primary=mine?
      '<div class="qf-result"><div><small>Your score</small><strong>'+mine.score+' / '+size+'</strong></div><div><small>Place</small><strong>#'+mine.rank+' of '+total+'</strong></div></div>'+full('data-review','Review answers'):
      closed?'<p>The host has closed this challenge.</p>':
      !user?'<p>Sign in to play. Your first completed attempt sets your score.</p>'+full('data-signin','Sign in to compete'):
      '<form class="qf-start"><label class="tc-label">Leaderboard nickname<input required type="text" maxlength="24" autocomplete="off" placeholder="Your team name"></label>'+
      '<p>Anyone with the link can see your nickname and score. One ranked attempt per account. Ties share a place. No daily XP.</p>'+
      '<button type="submit" class="ag-main qf-full">Start challenge →</button></form>';
    const row=r=>'<li class="'+(r.me?'qf-me':'')+'"><b>#'+r.rank+'</b><span>'+esc(r.name)+
      (r.me?' <small>You</small>':'')+(r.host?' <small>Host</small>':'')+'</span><strong>'+r.score+'/'+size+'</strong></li>';
    frame(title,'<div class="qf-meta">'+count(size)+' · '+(closed?'Closed':total===1?'1 player':total+' players')+(host?' · You host':'')+'</div>'+
      (shared&&!mine&&!closed?'<p>Same questions for everyone. No league import needed.</p>':'')+
      '<div class="qf-share"><button data-copy>Copy link</button>'+(navigator.share?'<button data-native>Share ↗</button>':'')+
      '<input readonly hidden aria-label="Challenge link" value="'+esc(link)+'"></div><div class="qf-notice" role="status"></div>'+
      primary+'<div class="tc-heading qf-board"><h3>Leaderboard</h3><button data-refresh>Refresh</button></div>'+
      (rows.length?'<ol class="qf-ranks">'+rows.map(row).join('')+'</ol>':'<p class="qf-empty">No scores yet. Share the link to get the first player on the board.</p>')+
      (total>rows.length?'<small>Showing the top 50. Ties share a place.</small>':'')+
      (host?'<button class="qf-control" data-lock>'+(closed?'Reopen':'Close')+' challenge</button>':''));
    signin();
    const notice=$('.qf-notice');
    $('[data-copy]').onclick=async()=>{
      try{await navigator.clipboard.writeText(link);notice.textContent=shared?'Link copied. Send it to your leaguemates.':'Link copied. Send it to your friends.';}
      catch{const input=notice.previousElementSibling.querySelector('input');input.hidden=false;input.focus();input.select();notice.textContent='Select and copy this link.';}
    };
    const native=$('[data-native]');
    if(native)native.onclick=()=>navigator.share({title,text:shared?'Who knows our league best? Play '+title:'Take my trivia challenge — '+title,url:link}).catch(e=>{if(e.name!=='AbortError')notice.textContent='Use Copy link to share.'});
    const form=$('.qf-start');
    const refresh=$('[data-refresh]');
    refresh.onclick=()=>action(refresh,()=>call('view',{id}),data=>{
      const value=form?.querySelector('input').value;
      board(id,data);
      if(value && $('.qf-start input'))$('.qf-start input').value=value;
    });
    const lock=$('[data-lock]');
    if(lock)lock.onclick=()=>{
      if(!closed&&!confirm('Close this challenge? New scores will stop, and existing results will stay visible.'))return;
      action(lock,()=>call('lock',{id,closed:!closed}),()=>open(id));
    };
    if(form)form.onsubmit=e=>{
      e.preventDefault();
      const name=form.querySelector('input').value.trim();
      if(!name||name.includes('@')){notice.textContent='Choose a nickname without an email address.';return}
      notice.textContent='';
      action(form.querySelector('button'),()=>call('start',{id}),r=>play(id,data,name,r.questions));
    };
    const review=$('[data-review]');
    if(review)review.onclick=()=>action(review,()=>call('review',{id}),r=>showReview(id,data,r));
  }
  function play(id,data,name,questions){
    ++screen;
    const answers=Array(questions.length).fill(null);
    // League hosts shuffle once before publishing. Preserve those indices for everyone.
    const order=league||isLeague(data.title)?a=>a:mix;
    const rounds=order(questions.map((q,i)=>({q,i,options:order(q.choices.map((_,j)=>j))})));
    let pos=0;
    function back(){
      if(answers.every(v=>v===null) || confirm('Leave without submitting? Your selections will be lost.'))open(id);
    }
    function paint(){
      const {q,i,options}=rounds[pos];
      const last=pos===rounds.length-1;
      frame(data.title,'<div class="tq-game"><div class="tq-meta"><span>Question '+(pos+1)+' of '+rounds.length+'</span><span>'+esc(name)+'</span></div>'+
        '<div class="tq-track" aria-hidden="true">'+rounds.map((r,k)=>'<i class="'+(k===pos?'current':answers[r.i]!==null?'qf-done':'')+'"></i>').join('')+'</div>'+
        (q.image?'<div class="tc-clue"><img src="'+esc(q.image)+'" alt="Illustrated player clue"></div>':'')+
        '<h3 tabindex="-1">'+esc(q.prompt)+'</h3><div class="tq-options tc-answers'+(q.image?' tc-names':'')+'">'+
        options.map((j,k)=>'<button class="tq-card" aria-pressed="'+(answers[i]===j)+'" style="--order:'+k+'"><span class="tc-icon" aria-hidden="true">'+
          String.fromCharCode(65+k)+'</span><strong>'+esc(q.choices[j])+'</strong></button>').join('')+'</div>'+
        '<div class="tc-actions">'+(pos?'<button data-prev>Previous</button>':'')+'<button class="ag-main" data-next '+(answers[i]===null?'disabled':'')+'>'+
        (last?'Submit score':'Next →')+'</button></div><p>'+(last?'Your score is final once submitted.':'Answers are revealed after you submit.')+'</p></div>',back);
      const buttons=Array.from(root.querySelectorAll('.qf .tq-card'));
      const next=$('[data-next]');
      buttons.forEach((btn,k)=>{
        face?.(btn.querySelector('.tc-icon'),q.players?.[options[k]]);
        btn.onclick=()=>{
          answers[i]=options[k];
          buttons.forEach((b,j)=>b.setAttribute('aria-pressed',String(k===j)));
          next.disabled=false;
        };
      });
      const prev=$('[data-prev]');
      if(prev)prev.onclick=()=>{pos--;paint()};
      next.onclick=async()=>{
        if(answers[i]===null)return;
        if(!last){pos++;paint();return}
        const controls=[...buttons,$('[data-out]'),prev].filter(Boolean);
        controls.forEach(b=>b.disabled=true);
        await action(next,()=>call('submit',{id,answers,name}),result=>{
          board(id,result);
          $('.qf-result')?.scrollIntoView({block:'nearest'});
        });
        controls.forEach(b=>b.disabled=false);
      };
      const title=$('.tq-game h3');
      title.focus({preventScroll:true});
      $('.tq-game').scrollIntoView({block:'nearest'});
    }
    paint();
  }
  function showReview(id,data,{questions,answers}){
    ++screen;
    frame(data.title,'<p class="qf-meta">Your answers · '+data.mine.score+' of '+data.size+' correct</p>'+
      questions.map((q,i)=>{
        const hit=answers[i]===q.correct;
        return '<div class="tc-review"><b class="'+(hit?'tc-hit':'tc-miss')+'">'+(hit?'✓':'✕')+'</b><div>'+
          esc(q.prompt)+(hit?'':'<p>Your pick · '+esc(q.choices[answers[i]])+'</p>')+'<strong>'+esc(q.choices[q.correct])+'</strong>'+
          (q.note?'<small>'+esc(q.note)+'</small>':'')+'</div></div>';
      }).join('')+full('data-board','Back to leaderboard'),()=>open(id));
    $('[data-board]').onclick=()=>open(id);
  }
  return {open,share,history:historyList,dispose};
};
