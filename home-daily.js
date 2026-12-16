// The card owns navigation and the calendar. Only Play requests the game bundle.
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
  let day, id, title, description, running=false, collapsed=false, shareText, generation=0, rendered='';
  const previous=d=>new Date(Date.parse(d)-86400000).toISOString().slice(0,10);
  function paint() {
    if (today()!==day) {
      day=today();
      [id,title,description]=rotation[new Date(day).getUTCDay()];
      running=false;
      generation++;
    }
    const data=arc.profile(), results=data.featured, result=results[day];
    if (running && !result) return;
    const signature=JSON.stringify([day,results]);
    if (!running && rendered===signature) return;
    rendered=signature;
    const restoreFocus=running && card.contains(document.activeElement);
    const review=running && result && card.querySelector('#hdGame .arc-result') ? card.querySelector('#hdGame') : null;
    running=false;
    let streak=0;
    for(let d=result?day:previous(day);results[d];d=previous(d)) streak++;
    card.hidden=false;
    card.dataset.game=id;
    const stat=result ? (id==='draftbattle' ? result.score+' pts · ' : '')+result.detail+' · +'+result.xp+' XP' : description;
    const streakText=streak ? ' · '+streak+' day streak' : '';
    shareText=title+' · '+day+'\n'+stat+streakText+'\nhttps://www.myfantasyfootball.co/#home';
    card.innerHTML=`<div class="hd-strip">${graphic}
      <div class="hd-info"><small>Daily challenge${result?' · Complete':''}${streakText}</small>
      <h2>${title}</h2><p role="status"></p></div>
      <div class="hd-actions">${result?'<button type="button" data-do="board">Leaderboard</button><button type="button" data-do="share">Share score</button>':
        '<button type="button" data-do="play">Play now <span aria-hidden="true">→</span></button>'}</div></div>`;
    card.querySelector('p').textContent=stat;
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
    arc.watch();
    const token=++generation;
    running=true;
    collapsed=false;
    card.querySelector('.hd-actions').innerHTML='<button type="button" data-do="fold" aria-expanded="true" aria-controls="hdGame">Minimize</button>';
    const game=document.createElement('div');
    game.id='hdGame';
    game.className='archive-game';
    game.dataset.challengeDay=day;
    game.tabIndex=-1;
    game.innerHTML='<p role="status">Loading today’s game…</p>';
    card.appendChild(game);
    try {
      await window._ensureChunk('games');
      if(token!==generation || !game.isConnected) return;
      await arc.playHome(game,id,day);
      if(!game.isConnected || collapsed) return;
      game.focus({preventScroll:true});
      if(game.getBoundingClientRect().bottom>innerHeight) card.scrollIntoView({block:'start'});
    } catch(e) {
      if(!game.isConnected) return;
      game.remove();
      running=false;
      rendered='';
      paint();
      card.querySelector('p').textContent='Couldn’t load the game. Check your connection and try again.';
    }
  }
  card.addEventListener('click',async event=>{
    const button=event.target.closest('[data-do]');
    if (!button) return;
    switch(button.dataset.do) {
      case 'play': return start();
      case 'fold':
        collapsed=!collapsed;
        card.querySelector('#hdGame').hidden=collapsed;
        button.textContent=collapsed?'Resume':'Minimize';
        button.setAttribute('aria-expanded',String(!collapsed));
        break;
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
  if (window.IntersectionObserver) {
    const observer=new IntersectionObserver(entries=>{
      if(entries.some(e=>e.isIntersecting)) {observer.disconnect();arc.watch();}
    },{rootMargin:'200px'});
    observer.observe(card);
  } else arc.watch();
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
  const choices=list=>`<div class="hd-picks">${list.map((text,i)=>`<button type="button" data-answer="${i}">${text}</button>`).join('')}</div>`;
  function bind(handler) {
    root.onclick=e=>{
      const button=e.target.closest('[data-answer]');
      if(button && root.contains(button)) handler(+button.dataset.answer);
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
    root.innerHTML=`<div class="hd-prompt">${year} · Question ${turn+1} of 5</div><h3>${question}</h3>${choices(duel?['Higher','Lower']:picks.map(name))}`;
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
