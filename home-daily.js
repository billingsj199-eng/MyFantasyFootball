// Start on approach to the Home challenge, without taking focus or scrolling.
(() => {
  const card=document.getElementById('homeDaily'), arc=window.MffArcade;
  if (!card || !arc) return;
  const calendar=new Intl.DateTimeFormat('sv-SE',{timeZone:'America/New_York'});
  const today=()=>calendar.format(new Date());
  const rotation=[
    ['draftbattle','Draft Battle','Draft five players and beat the house.'],
    ['higherlower','Higher or Lower','Who scored more fantasy points?'],
    ['careerpath','Career Path','Name five players from their team histories.'],
    ['blindrank','Blind Rank','Rank five players without seeing who’s next.'],
    ['trivia','NFL Trivia','Five questions from the NFL archives.'],
    ['connections','Connections','Group the players by what they have in common.'],
    ['guesswho','Elite Pull','Identify the player as the clues unfold.']
  ];
  const graphic=`<svg class="hd-field" aria-hidden="true" viewBox="0 0 88 84" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
    <path d="M14 63V43L44 13M30 13h14v14M55 63V43l15-15m-11 0h11v11"/>
    <circle cx="14" cy="69" r="5"/><circle cx="55" cy="69" r="5"/>
    <path opacity=".55" d="M33 56l8 8m0-8-8 8M68 50l8 8m0-8-8 8M11 18l8 8m0-8-8 8"/>
  </svg>`;
  let day, id, title, description, running=false, inView=false, shareText, generation=0, rendered='';
  const previous=d=>new Date(Date.parse(d)-86400000).toISOString().slice(0,10);
  function paint() {
    if (today()!==day) {
      day=today();
      [id,title,description]=rotation[new Date(day).getUTCDay()];
      running=false;
      generation++;
    }
    const data=arc.profile(), results=data.featured, result=results[day];
    const signature=JSON.stringify([day,results]);
    if (rendered===signature) return;
    rendered=signature;
    let streak=0;
    for(let d=result?day:previous(day);results[d];d=previous(d)) streak++;
    const streakText=streak ? ' · '+streak+' day streak' : '';
    const heading='Daily challenge'+(result?' · Complete':'')+streakText;
    // A signed-in account can arrive after the first question. Update just
    // the streak so the player's current question and selection stay put.
    if (running && !result) {
      card.querySelector('.hd-info small').textContent=heading;
      return;
    }
    const restoreFocus=running && card.contains(document.activeElement);
    const review=running && result && card.querySelector('#hdGame .arc-result') ? card.querySelector('#hdGame') : null;
    running=false;
    card.hidden=false;
    card.dataset.game=id;
    const stat=result ? (id==='draftbattle' ? result.score+' pts · ' : '')+result.detail+' · +'+result.xp+' XP' : description;
    shareText=title+' · '+day+'\n'+stat+streakText+'\nhttps://www.myfantasyfootball.co/#home';
    card.innerHTML=`<div class="hd-strip">${graphic}
      <div class="hd-info"><small>${heading}</small>
      <h2>${title}</h2><p role="status"></p></div>
      <div class="hd-actions">${result?'<button type="button" data-do="board">Leaderboard</button><button type="button" data-do="share">Share score</button>':''}</div></div>`;
    card.querySelector('p').textContent=stat;
    card.classList.toggle('hd-open',!result);
    if (!result) {
      if (inView) start();
      return;
    }
    if (review && ['blindrank','connections','draftbattle'].includes(id)) {
      const details=document.createElement('details');
      details.innerHTML='<summary>Review results</summary>';
      review.hidden=false;
      review.querySelectorAll('button,.arc-result,.ag-actions').forEach(el=>el.remove());
      details.appendChild(review);
      card.appendChild(details);
    }
    if (restoreFocus) card.querySelector('[data-do="share"]').focus({preventScroll:true});
  }
  async function start() {
    if (day!==today()) return paint();
    if (running || arc.profile().featured[day]) return;
    const token=++generation;
    running=true;
    card.classList.add('hd-open');
    card.querySelector('.hd-info p').textContent=description;
    card.querySelector('.hd-actions').innerHTML='<button type="button" data-do="fold" aria-expanded="true" aria-controls="hdGame">Minimize</button>';
    const game=document.createElement('div');
    game.id='hdGame';
    game.className='archive-game';
    game.dataset.challengeDay=day;
    game.innerHTML='<p role="status">Loading today’s game…</p>';
    card.appendChild(game);
    try {
      // Trivia, Higher or Lower and Elite Pull do not require the full arcade.
      const quiz=window._SPLIT_LAZY_DATA?.homeQuiz;
      if (quiz && ['trivia','higherlower','guesswho'].includes(id)) {
        try {
          const response=await fetch(quiz);
          if (!response.ok) throw new Error('Quiz data unavailable');
          const seasons=await response.json();
          if(token!==generation || !game.isConnected) return;
          playQuiz(game,seasons);
          return;
        } catch (_) {
          // Keep the same daily seed if the small file is unavailable.
          if(token!==generation || !game.isConnected) return;
        }
      }
      await window._ensureChunk('games');
      if(token!==generation || !game.isConnected) return;
      await arc.playHome(game,id,day);
    } catch(e) {
      if(token!==generation || !game.isConnected) return;
      game.remove();
      running=false;
      card.classList.remove('hd-open');
      card.querySelector('.hd-actions').innerHTML='<button type="button" data-do="retry">Try again</button>';
      card.querySelector('p').textContent='Couldn’t load the game. Check your connection and try again.';
    }
  }
  function playQuiz(game,seasons) {
    const seeded={...arc,randomFor:key=>arc.randomFor(key,day)};
    const showName=n=>String(n).replace(/\s\((?:QB|RB|WR|TE)\)$/, '');
    function mix(list,random) {
      const a=list.slice();
      for (let i=a.length-1;i>0;i--) {
        const j=Math.floor(random()*(i+1));
        [a[i],a[j]]=[a[j],a[i]];
      }
      return a;
    }
    function paintPhoto(root,p) {
      const target=root.querySelector('.hl-photo');
      const fallback=()=>{target.innerHTML=window._mffFaceFallbackSvg(showName(p.name),p.tm,p.yr);};
      const url=window._mffHeadshotUrl?.(p.name,{team:p.tm,size:'sm'});
      if (!url) return fallback();
      const img=new Image();
      img.alt='';img.decoding='async';img.onerror=fallback;img.src=url;
      target.appendChild(img);
    }
    const aliases={LA:'LAR',STL:'LAR',SD:'LAC',OAK:'LV',WSH:'WAS',JAC:'JAX'};
    window.MffHomeRound(game,id,seeded,{
      seasonRows:yr=>seasons[yr].map(p=>({...p,yr})),mix,paintPhoto,showName,
      esc:escapeHTML,teamLabel:tm=>window._displayTeamForReveal?.(aliases[tm]||tm)||aliases[tm]||tm
    });
  }
  card.addEventListener('click',async event=>{
    const button=event.target.closest('[data-do]');
    if (!button) return;
    switch(button.dataset.do) {
      case 'retry': return start();
      case 'fold': {
        const game=card.querySelector('#hdGame');
        game.hidden=!game.hidden;
        card.classList.toggle('hd-open',!game.hidden);
        button.textContent=game.hidden?'Resume':'Minimize';
        button.setAttribute('aria-expanded',String(!game.hidden));
        break;
      }
      case 'board':
        window.switchPage('games');
        window._gamesShowTab('leaderboard');
        break;
      case 'share':
        try {
          if (navigator.share) await navigator.share({text:shareText});
          else {await navigator.clipboard.writeText(shareText);button.textContent='Copied!';}
        } catch(e) {
          if(e.name!=='AbortError') window.prompt('Copy score',shareText);
        }
    }
  });
  if (document.documentElement.classList.contains('nav-draft-phase')) card.parentNode.insertBefore(card,document.querySelector('.home-tabs'));
  paint();
  function show() {
    arc.watch();
    if (!card.querySelector('[data-do="retry"]')) start();
  }
  if (window.IntersectionObserver) {
    // The empty lineup shell can briefly put the card above the fold. Wait for
    // the board to settle, and cancel if the user has already scrolled away.
    let pending;
    const observer=new IntersectionObserver(entries=>{
      clearTimeout(pending);
      inView=entries[entries.length-1].isIntersecting;
      if (inView) pending=setTimeout(show,200);
    });
    observer.observe(card);
  } else {inView=true;queueMicrotask(show);}
  document.addEventListener('mff-arcade-profile',()=>queueMicrotask(paint));
  const roll=()=>{if(!document.hidden && day!==today()) paint();};
  document.addEventListener('visibilitychange',roll);
  setInterval(roll,30000);
})();

// Short Home rounds use the same completed seasons and seeded random stream
// as the archive games. No countdowns or external trivia requests.
window.MffHomeRound=function(root,id,arc,{seasonRows,mix,paintPhoto,showName,esc,teamLabel}) {
  const rand=arc.randomFor(id);
  const shuffle=list=>mix(list,rand);
  const name=p=>esc(showName(p.name));
  const years=shuffle(Array.from({length:16},(_,i)=>2010+i));
  const pool=year=>seasonRows(year).filter(p=>p.rank<=18 && p.tm);
  const choices=list=>{
    const buttons=list.map((text,i)=>{
      const letter=id==='trivia' && list.length>1 ? `<span aria-hidden="true">${String.fromCharCode(65+i)}</span>` : '';
      return `<button type="button" data-answer="${i}">${letter}${text}</button>`;
    });
    return `<div class="hd-picks">${buttons.join('')}</div>`;
  };
  function bind(handler) {
    root.onclick=e=>{
      const button=e.target.closest('[data-answer]');
      if (!button || !root.contains(button)) return;
      handler(+button.dataset.answer);
      if (!e.detail) root.querySelector('[data-answer]')?.focus({preventScroll:true});
    };
  }
  function reveal(text,next,label) {
    root.querySelector('.hd-picks').outerHTML=`<div class="hd-feedback"><strong role="status">${text}</strong>${choices([label])}</div>`;
    bind(next);
  }
  if(id==='guesswho') {
    const year=years[0], player=shuffle(pool(year))[0];
    const clues=[year+' · '+player.pos,esc(teamLabel(player.tm))+' · '+player.pos+player.rank,player.pts.toFixed(1)+' PPR points'];
    const options=shuffle([player,...shuffle(pool(year).filter(p=>p.pos===player.pos && p.name!==player.name)).slice(0,4)]);
    let tries=0;
    function draw(){
      root.innerHTML=`<div class="hd-prompt">Clue ${tries+1} of 3</div><h3>${clues.slice(0,tries+1).join(' · ')}</h3>${choices(options.map(name))}`;
      bind(i=>{
        const won=options.splice(i,1)[0]===player;
        if (!won && ++tries<3) return draw();
        const points=won?3-tries:0;
        root.insertAdjacentHTML('afterbegin','<div class="hl-photo"></div>');
        paintPhoto(root,player);
        reveal(name(player)+' · '+year,()=>arc.finish(root,id,points,showName(player.name)+' · '+points+'/3 points',won,points===3),'Finish');
      });
    }
    return draw();
  }
  let score=0, turn=0;
  function draw() {
    const year=years[turn], duel=id==='higherlower';
    const metric=duel?'pts':['pass','rec','yards','pts','pts'][turn];
    const unit={pass:'passing yards',rec:'receptions',yards:'scrimmage yards',pts:'PPR points'}[metric];
    const players=shuffle(pool(year).filter(p=>p[metric]>0 && (metric!=='pass' || p.pos==='QB')));
    const picks=[];
    for(const p of players) {
      if (!picks.some(other=>other[metric]===p[metric] || other.name===p.name)) picks.push(p);
      if (picks.length===(duel?2:4)) break;
    }
    const [a,b]=picks, top=picks.reduce((x,y)=>x[metric]>y[metric]?x:y);
    const correct=duel?Number(a.pts>b.pts):picks.indexOf(top);
    const question=duel?`<div class="hl-photo"></div>${name(a)} scored ${a.pts} PPR points. Did ${name(b)} score higher or lower?`:
      'Which player had the most '+unit+'?';
    root.innerHTML=`<div class="hd-prompt"><span>${year} season · Question ${turn+1} of 5</span><span>${score} correct</span></div><h3>${question}</h3>${choices(duel?['Higher','Lower']:picks.map(name))}`;
    if (duel) paintPhoto(root,b);
    bind(i=>{
      const hit=i===correct;
      score+=Number(hit);
      const player=duel?b:top;
      const detail=(hit?'Correct! ':'Answer · ')+name(player)+' · '+player[metric]+' '+unit;
      reveal(detail,()=>{
        if (++turn<5) return draw();
        arc.finish(root,id,score,score+'/5 correct',score>=3,score===5);
      },turn===4?'Finish':'Next question');
    });
  }
  draw();
};
