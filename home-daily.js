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
    if (result) window.MffCommunity?.score(card.querySelector('.hd-actions'),id,result.score);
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
  if(id==='trivia') return mffTriviaRound(root,arc,{seasonRows,mix,showName,esc});
  const rand=arc.randomFor(id);
  const shuffle=list=>mix(list,rand);
  const name=p=>esc(showName(p.name));
  const years=shuffle(Array.from({length:16},(_,i)=>2010+i));
  const pool=year=>seasonRows(year).filter(p=>p.rank<=18 && p.tm);
  const choices=list=>{
    const buttons=list.map((text,i)=>`<button type="button" data-answer="${i}">${text}</button>`);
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
    const year=years[turn], list=shuffle(pool(year));
    const a=list[0], b=list.find(p=>p.pts!==a.pts && p.name!==a.name);
    const correct=Number(a.pts>b.pts);
    const question=`<div class="hl-photo"></div>${name(a)} scored ${a.pts} PPR points. Did ${name(b)} score higher or lower?`;
    root.innerHTML=`<div class="hd-prompt"><span>${year} season · Question ${turn+1} of 5</span><span>${score} correct</span></div><h3>${question}</h3>${choices(['Higher','Lower'])}`;
    paintPhoto(root,b);
    bind(i=>{
      const hit=i===correct;
      score+=Number(hit);
      const detail=(hit?'Correct! ':'Answer · ')+name(b)+' · '+b.pts+' PPR points';
      reveal(detail,()=>{
        if (++turn<5) return draw();
        arc.finish(root,id,score,score+'/5 correct',score>=3,score===5);
      },turn===4?'Finish':'Next question');
    });
  }
  draw();
};

// One quiz for the Home feature and Game Room. Choose from the bundled photo
// index, never from a network result, so everyone gets the same daily sheet.
function mffTriviaRound(root,arc,{seasonRows,mix,showName,esc}) {
  const home=!!root.dataset.challengeDay;
  const stats=[
    ['pass','passing yards','QB'],['rec','receptions','WR'],['yards','scrimmage yards','RB'],
    ['pts','PPR points','TE'],['pts','PPR points','']
  ];
  const number=n=>n.toLocaleString('en-US',{maximumFractionDigits:1});
  const name=p=>esc(showName(p.name));
  const eraTeam=p=>{
    const t=p.tm==='LA'?'LAR':p.tm;
    return t==='LAR'&&p.yr<2016?'STL':t==='LAC'&&p.yr<2017?'SD':t==='LV'&&p.yr<2020?'OAK':t;
  };
  let rounds,answers,closeCalls=false,streak=0,longest=0;
  const fixed=home||arc.daily('trivia');
  function begin(){
    const random=arc.randomFor('trivia');
    const years=mix(Array.from({length:16},(_,i)=>2010+i),random);
    streak=longest=0;
    answers=[];
    rounds=stats.map(([metric,unit,position],turn)=>{
      const yr=years[turn], picks=[];
      const pool=seasonRows(yr).filter(p=>p.rank<=18 && p.tm && p[metric]>0 && (!position || p.pos===position));
      const shuffled=mix(pool,random);
      // Even a failed remote roster photo has a local portrait behind it.
      const options=shuffled.map(p=>{
        const local=window._mffHeadshotChain(p.name,{team:p.tm,size:'lg',portrait:true}).find(u=>/^(headshots|img\/cutouts)\//.test(u));
        return {...p,local};
      });
      const backed=options.filter(p=>p.local);
      if(closeCalls){
        // Keep all four choices distinct and photo-backed. Deal one of the
        // tightest groups of four instead of changing the daily question set.
        const unique=[];
        for(const p of backed){
          if(!unique.some(q=>q[metric]===p[metric] || showName(p.name)===showName(q.name)))unique.push(p);
        }
        unique.sort((a,b)=>a[metric]-b[metric]);
        if(unique.length>=4){
          const groups=unique.slice(3).map((p,i)=>({at:i,gap:p[metric]-unique[i][metric]}));
          groups.sort((a,b)=>a.gap-b.gap);
          const start=groups[Math.floor(random()*Math.min(groups.length,3))].at;
          picks.push(...mix(unique.slice(start,start+4),random));
        }
      }
      // A missing index must not prevent play on a spotty connection.
      for(const p of new Set([...backed,...options])){
        if(picks.length===4)break;
        if(picks.some(q=>q[metric]===p[metric] || showName(p.name)===showName(q.name))) continue;
        picks.push(p);
        if(picks.length===4) break;
      }
      const best=picks.reduce((a,b)=>a[metric]>b[metric]?a:b);
      return {yr,picks,metric,unit,best};
    });
    draw();
  }
  function portrait(box,p){
    const team=eraTeam(p);
    box.style.setProperty('--club',_faceTeamColors(team,p.yr)?.p||'#31516e');
    const img=new Image();
    img.alt='';img.decoding='async';
    img.dataset.hsName=p.name;
    img.dataset.hsPortrait='';
    img.dataset.hsTeam=p.tm;
    const id=window.FALLBACK_IDS?.[p.name] || window.BAKED_ESPN_IDS?.[p.name] || window.RETIRED_ESPN_IDS?.[p.name];
    const roster=id && window._espnIdFits(p.name,id) && window._espnIdFitsYear(id,p.yr)
      ? 'https://a.espncdn.com/combiner/i?img=/i/headshots/nfl/players/full/'+id+'.png&w=350' : '';
    // A matched illustration changes the portrait, never the seeded choices.
    const gemini=window._triviaPortrait?.(showName(p.name),p.yr);
    if(gemini)img.title='Illustration made with Gemini';
    const src=gemini || (p.local?.startsWith('headshots/') ? p.local :
      window._mffHeadshotUrl(p.name,{current:roster,team:p.tm,size:'lg',portrait:true}) || p.local);
    const fallback=()=>{box.innerHTML=window._mffFaceFallbackSvg(showName(p.name),team,p.yr);};
    if(!src) return fallback();
    img.onerror=fallback;
    img.onload=async()=>{
      img.classList.add('ready');
      if(!img.src.includes('img/cutouts/')) return;
      if(!window.PLAYER_CUTOUTS) await window._loadLegendHeadshots?.().catch(()=>{});
      const entry=window.PLAYER_CUTOUTS?.[p.name]?.byTeam;
      const credit=entry && Object.values(entry).find(c=>img.src.endsWith(c.src || c.url))?.credit;
      if(credit) img.title='Photo by '+credit+' (Wikimedia Commons)';
    };
    box.appendChild(img);
    img.src=src;
  }
  const score=()=>answers.filter(Boolean).length;
  function draw(){
    const turn=answers.length, {yr,unit,picks,metric,best}=rounds[turn];
    const label=metric==='pts'?'Full PPR':'Season totals';
    const mode=!fixed && !turn?`<select class="tq-difficulty" aria-label="Trivia difficulty"><option value="classic">Classic</option><option value="close" ${closeCalls?'selected':''}>Close calls</option></select>`:
      '<span>'+(closeCalls?'Close calls · ':'')+label+'</span>';
    root.innerHTML=(home?'':`<div class="br-title"><h2>NFL Trivia</h2>${mode}</div>`)+
      `<div class="tq-game">
        <div class="hd-prompt tq-meta"><span>${yr} season · Question ${turn+1} of 5</span><span>${score()} correct</span></div>
        <div class="tq-track" aria-hidden="true">${rounds.map((_,i)=>`<i class="${i===turn?'current':i>turn?'':answers[i]?'right':'miss'}"></i>`).join('')}</div>
        <h3>Who had the most ${unit}?</h3>
        ${!home&&!turn?'<p class="tq-goal">'+(closeCalls?'Four similar totals. ':'')+'Get 3 of 5 right to win.</p>':''}
        <div class="tq-options">${picks.map((p,i)=>`<button type="button" data-answer="${i}" class="tq-card" style="--order:${i}">
          <span class="tq-face" aria-hidden="true"></span>
          <span class="tq-player"><small>${esc(eraTeam(p))} · ${p.pos}</small><strong>${name(p)}</strong></span>
          <span class="tq-mark" aria-hidden="true">${String.fromCharCode(65+i)}</span></button>`).join('')}
        </div>
        <div class="tq-feedback" role="status"></div>
      </div>`;
    const difficulty=root.querySelector('.tq-difficulty');
    if(difficulty)difficulty.onchange=()=>{
      closeCalls=difficulty.value==='close';begin();
      root.querySelector('.tq-difficulty')?.focus({preventScroll:true});
    };
    const cards=[...root.querySelectorAll('.tq-card')];
    cards.forEach((btn,i)=>{
      portrait(btn.querySelector('.tq-face'),picks[i]);
      btn.onclick=e=>{
        if(answers.length!==turn) return;
        const hit=picks[i]===best;
        answers.push(hit);
        if(difficulty)difficulty.disabled=true;
        rounds[turn].selected=picks[i];
        streak=hit?streak+1:0;
        longest=Math.max(longest,streak);
        cards.forEach((el,j)=>{
          el.disabled=true;
          el.removeAttribute('data-answer');
          const state=picks[j]===best?'right':j===i?'miss':'other';
          el.classList.add(state);
          const mark=el.querySelector('.tq-mark');
          mark.removeAttribute('aria-hidden');
          mark.textContent=(state==='right'?'✓ ':state==='miss'?'✕ ':'')+number(picks[j][metric]);
        });
        root.querySelector('.tq-meta span:last-child').textContent=score()+' correct';
        root.querySelector('.tq-track .current').className=hit?'right':'miss';
        if(!home) arc.tone(hit?'hit':'miss');
        const feedback=root.querySelector('.tq-feedback');
        const comparison=hit?picks.filter(p=>p!==best).sort((a,b)=>b[metric]-a[metric])[0]:picks[i];
        const difference=number(best[metric]-comparison[metric]);
        const margin=home?'':'<small>'+difference+' ahead of '+name(comparison)+'</small>';
        feedback.innerHTML=`<div><strong class="${hit?'right':'miss'}">${hit?streak>1?streak+' in a row!':'Correct!':'Answer'}</strong> ${name(best)} · ${number(best[metric])} ${unit}${margin}</div>
          <button type="button" class="ag-main" data-answer="next">${turn===4?'Finish':'Next question →'}</button>`;
        const next=feedback.querySelector('button');
        if(!e.detail) next.focus({preventScroll:true});
        if(!home) feedback.scrollIntoView({block:'nearest'});
        next.onclick=event=>{
          if(answers.length<rounds.length) draw();
          else finish();
          if(!home) root.scrollIntoView({block:'nearest'});
          if(!event.detail) root.querySelector('button:enabled')?.focus({preventScroll:true});
        };
      };
    });
  }
  function finish(){
    const count=score();
    if(!home) {
      root.innerHTML=`<div class="br-title"><h2>NFL Trivia</h2><span>${count} / 5 correct</span></div>
        <div class="tq-summary">${count===5?'Perfect round!':count>=3?'You win!':count===2?'One away!':'Try for 3 next round'} · Best streak ${longest}${closeCalls?' · Close calls':''}</div>
        <div class="tq-recap">${rounds.map(({yr,best,metric,unit,selected},i)=>`<div>
          <span class="tq-face" aria-hidden="true"></span><span><strong>${name(best)}</strong><small>${yr} · ${number(best[metric])} ${unit}</small>${answers[i]?'':'<small>Your pick · '+name(selected)+' · '+number(selected[metric])+'</small>'}</span>
          <b class="${answers[i]?'right':'miss'}">${answers[i]?'✓':'✕'}</b></div>`).join('')}</div>
        <button type="button" class="ag-main">${arc.daily('trivia')?'Practice again':'Play again'}</button>`;
      root.querySelectorAll('.tq-face').forEach((box,i)=>portrait(box,rounds[i].best));
      root.querySelector('button').onclick=begin;
    }
    arc.finish(root,'trivia',count,count+'/5 correct',count>=3,count===5);
  }
  begin();
}
