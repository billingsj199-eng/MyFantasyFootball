// Solo rounds stay in this tab. A shared round publishes only the frozen
// question set, after confirmation. Links carry an opaque challenge ID.
(()=>{
  'use strict';
  const name=p=>String(typeof p==='string'?p:(p?.name||p?.n||'')).trim();
  const teamName=t=>String(t.owner||t.name||('Team '+t.id)).trim();
  const same=(a,b)=>String(a)===String(b);
  const unique=a=>[...new Set(a.filter(Boolean))];
  const total=row=>row?.custom_points??row?.points;
  function shuffle(a,rand){
    const out=a.slice();
    for(let i=out.length-1;i>0;i--){const j=Math.floor(rand()*(i+1));[out[i],out[j]]=[out[j],out[i]];}
    return out;
  }
  function build(lg,{week,rows=[],draft,players={},shared=false}={},rand=Math.random){
    const teams=lg.teams,bins={};
    const me=teams.find(t=>t.isMyTeam)||(shared?shuffle(teams,rand)[0]:null);
    const team=shared?t=>{
      const label=String(t.owner||t.name||'').trim();
      const i=teams.findIndex(x=>x===t||same(x.id,t.id));
      return label&&!/@|https?:|\d{9,}/i.test(label)&&label.length<=65?label:'Team '+(i+1);
    }:teamName;
    const owners=teams.map(team),labels=unique(owners),named=t=>t&&owners.filter(n=>n===team(t)).length===1;
    const roster=t=>unique((t.players||[]).map(name));
    const pool=unique(teams.flatMap(roster));
    const pick=a=>shuffle(a,rand);
    function add(key,category,prompt,answer,wrong,why){
      if(!answer)return;
      const choices=pick(unique(wrong).filter(x=>x!==answer)).slice(0,3);
      if(!choices.length)return;
      if(shared){
        const labels=[...choices,answer];
        if(prompt.length>240||labels.some(s=>s.length>100)||new Set(labels.map(s=>s.toLowerCase().replace(/\s+/g,' '))).size!==labels.length)return;
        if([prompt,why,...labels].some(s=>/@|https?:|\d{9,}|[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/i.test(s)))return;
      }
      (bins[key]||=[]).push({category,prompt,answer,choices:pick([...choices,answer]),why,portrait:['player','mine','starter','bench'].includes(key)});
    }
    const picks=(draft?.picks||[]).filter(p=>p.team&&named(p.team)&&p.no>0&&name(p)&&!/^Unknown|^ESPN #/i.test(name(p)));
    for(const p of picks){
      if(picks.some(x=>x!==p&&(x.no===p.no||name(x)===name(p))))continue;
      add('draft','Draft night','Who drafted '+name(p)+'?',team(p.team),labels,team(p.team)+' took '+name(p)+' at pick '+p.no+(p.round?' in round '+p.round:'')+'.');
      if(!shared&&p.team.isMyTeam)add('mine','Your draft','Who did you select at pick '+p.no+'?',name(p),picks.map(name),'You took '+name(p)+' at pick '+p.no+'.');
    }
    const row=me&&rows.find(r=>same(r.roster_id,me.id));
    const opponent=row?.matchup_id!=null?rows.filter(r=>r!==row&&r.matchup_id===row.matchup_id):[];
    const other=opponent.length===1?opponent[0]:null;
    const foe=other&&teams.find(t=>same(t.id,other.roster_id));
    const versus=foe||(()=>{
      const match=(lg.schedule||[]).find(g=>Number(g.week)===week&&(same(g.home,me?.id)||same(g.away,me?.id)));
      return match&&teams.find(t=>same(t.id,same(match.home,me?.id)?match.away:match.home));
    })();
    const played='Week '+week;
    const subject=shared?team(me):'you';
    if(week&&me&&named(versus)&&(!shared||named(me)))add('match',played,shared?'Who faced '+subject+' in '+played+'?':'Who was your Week '+week+' opponent?',team(versus),teams.filter(t=>t!==me).map(team),played+' · '+(shared?subject:'You')+' faced '+team(versus)+'.');
    if(shared&&week){
      const scored=rows.map(r=>({team:teams.find(t=>same(t.id,r.roster_id)),pts:total(r)}))
        .filter(x=>named(x.team)&&Number.isFinite(x.pts)).sort((a,b)=>b.pts-a.pts);
      if(scored.length>1&&scored[0].pts>scored[1].pts){
        const winner=team(scored[0].team);
        add('high',played,'Which of these teams scored the most in '+played+'?',winner,scored.slice(1).map(x=>team(x.team)),winner+' scored '+scored[0].pts.toFixed(2)+' points.');
      }
    }
    if(row&&other&&(!shared||named(me))&&Number.isFinite(total(row))&&Number.isFinite(total(other))&&(total(row)||total(other))){
      const own=total(row),opp=total(other),gap=Math.round((opp-own)*100);
      const score=own.toFixed(2)+' to '+opp.toFixed(2);
      if(!shared)add('score',played,'How did your matchup end in Week '+week+'?',gap>0?'Loss':gap<0?'Win':'Tie',['Win','Loss','Tie'],'Your score came first in the '+score+' result.');
      const starters=(row.starters||[]).map(String),pts=row.players_points||{};
      const list=unique((row.players||[]).map(String)).filter(id=>players.map?.[id]&&Number.isFinite(pts[id]));
      const startersKnown=list.filter(id=>starters.includes(id)).sort((a,b)=>pts[b]-pts[a]);
      if(startersKnown.length>1&&pts[startersKnown[0]]>pts[startersKnown[1]]){
        const top=startersKnown[0],who=players.map[top];
        add('starter',played,'Which of these starters scored the most for '+subject+' in '+played+'?',who,startersKnown.slice(1).map(id=>players.map[id]),who+' scored '+pts[top].toFixed(2)+' points.');
      }
      // Use the submitted lineup and same-position swaps only. Custom overrides
      // and best ball do not establish what a manual substitution would have done.
      if(gap>0&&!lg.format?.bestBall&&!lg.bestBall&&row.custom_points==null&&starters.length){
        for(const start of startersKnown){
          const pos=players.positions?.[start];
          if(!['QB','RB','WR','TE'].includes(pos))continue;
          const bench=list.filter(id=>!starters.includes(id)&&players.positions?.[id]===pos);
          const diff=id=>Math.round((pts[id]-pts[start])*100);
          const wins=bench.filter(id=>diff(id)>gap);
          if(!wins.length)continue;
          const win=wins[0],who=players.map[win],starter=players.map[start];
          if(who===starter)continue;
          add('bench',played+' · What if',shared?'Which bench '+pos+' could have won '+played+' for '+subject+' in place of '+starter+'?':'Which bench '+pos+' could have turned your loss into a win in place of '+starter+'?',who,
            [...bench.filter(id=>diff(id)<=gap).map(id=>players.map[id]),'None of them'],
            who+' scored '+pts[win].toFixed(2)+' to '+starter+'’s '+pts[start].toFixed(2)+'. That swap adds '+(diff(win)/100).toFixed(2)+' points to a '+(gap/100).toFixed(2)+'-point loss.');
        }
      }
    }
    for(const [field,title] of [['wins','wins'],['fpts','points scored'],['fptsAgainst','points against']]){
      const sorted=teams.filter(named).filter(t=>Number.isFinite(t[field])).sort((a,b)=>b[field]-a[field]);
      if(sorted.length>1&&sorted[0][field]>sorted[1][field]){
        const best=sorted[0];
        add('standings','Standings','Which of these teams leads in '+title+'?',team(best),sorted.slice(1).map(team),team(best)+' has '+best[field]+' '+title+' in the saved standings.');
      }
    }
    for(const t of teams.filter(named)){
      const names=roster(t);
      for(const n of names)if(teams.filter(x=>roster(x).includes(n)).length===1){
        add('roster','Saved rosters','Who rosters '+n+'?',team(t),labels,n+' is on '+team(t)+'’s saved roster.');
      }
      const on=names.filter(n=>!pool.some(x=>x!==n&&x.toLowerCase()===n.toLowerCase()));
      if(on.length)add('player','Saved rosters','Which player is on '+team(t)+'’s roster?',pick(on)[0],pool.filter(n=>!names.includes(n)),'Saved roster · '+team(t)+'.');
    }
    const weekly=['bench',...pick(['high','match','starter'])].filter(k=>bins[k]);
    const order=shared?[...weekly.slice(0,1),'draft','standings',...pick(['player','roster']),...weekly.slice(1)]:
      ['bench','mine',...pick(['match','starter','score']),'standings','draft',...pick(['player','roster'])];
    const groups=order.map(k=>pick(bins[k]||[]));
    const deck=[];
    while(deck.length<5&&groups.some(g=>g.length)){
      for(const g of groups){
        const q=g.shift();
        if(q&&!deck.some(x=>x.prompt===q.prompt))deck.push(q);
        if(deck.length===5)break;
      }
    }
    return deck;
  }
  function challengeQuestions(lg,extra,rand=Math.random){
    return shuffle(build(lg,{...extra,shared:true},rand),rand).map(q=>({
      prompt:q.prompt,choices:q.choices,correct:q.choices.indexOf(q.answer),note:q.why.length<=200?q.why:''
    }));
  }
  if(typeof module!=='undefined'&&module.exports){module.exports={build,challengeQuestions};return;}
  if(window.MffLeagueQuiz)return;
  const sample={name:'Sample league',season:2026,teams:[
    {id:1,owner:'End Zone',isMyTeam:true,players:['Lamar Jackson','Bijan Robinson','Puka Nacua'],wins:9,fpts:1412},
    {id:2,owner:'The Blitz',players:['Josh Allen','Saquon Barkley','Brock Bowers'],wins:10,fpts:1367},
    {id:3,owner:'Red Zone',players:['Jahmyr Gibbs','Ja’Marr Chase','Patrick Mahomes'],wins:7,fpts:1254},
    {id:4,owner:'Fourth Down',players:['Justin Jefferson','CeeDee Lamb','Jalen Hurts'],wins:5,fpts:1178}
  ]};
  const esc=x=>escapeHTML(String(x));
  let root,arc,active,activeOwner,friends,revision=0,selected='',week=0;
  const owner=()=>window.firebase?.auth?.()?.currentUser?.uid||window._authCurrentUser?.uid;
  const leagues=()=>!window._mtSavedOwner||window._mtSavedOwner===owner()?
    (window._mtSavedLeagues||[]).filter(l=>l?.leagueId&&Array.isArray(l.teams)&&l.teams.length>=2):[];
  const available=lg=>activeOwner===owner()&&leagues().some(l=>same(l.leagueId,lg.leagueId)&&same(l.season,lg.season));
  function latest(lg){
    const season=Number(lg.season),year=Number(arc.day.slice(0,4))-(arc.day.slice(5,7)<'03'?1:0);
    if(season&&season<year)return 18;
    if(season>year)return 0;
    return Math.max(0,Math.min(18,Number(window._weeklyActiveWeek||window._liveWeekState?.sbWeek||window._weeklyPublishedWeek||1)-1));
  }
  function lobby(){
    revision++;active=null;
    friends?.dispose();friends=null;
    const list=leagues();
    const lg=list.find(l=>same(l.leagueId,selected))||list[0];
    selected=lg?.leagueId||'';
    const weeks=lg?latest(lg):0;
    week=week&&week<=weeks?week:weeks;
    root.innerHTML='<section class="lq-card"><small>'+(lg?'SOLO OR WITH FRIENDS':'PRACTICE')+'</small><h2>Your League Trivia</h2>'+
      (lg?'<p>Play up to five questions about your saved rosters, standings and available draft or matchup history.</p>'+
        '<label>League<select data-lq-league>'+list.map((l,i)=>'<option value="'+i+'" '+(lg===l?'selected':'')+'>'+esc(l.name||'League '+(i+1))+'</option>').join('')+'</select></label>'+
        (weeks&&lg.teams.some(t=>t.isMyTeam)&&(/^\d+$/.test(selected)||lg.schedule?.length)?
        '<label>Matchup week<select data-lq-week>'+Array.from({length:weeks},(_,i)=>'<option '+(weeks-i===week?'selected':'')+' value="'+(weeks-i)+'">Week '+(weeks-i)+'</option>').join('')+'</select></label>':'')+
        '<button data-lq-start>Play solo</button><button data-lq-share class="lq-main">Challenge your league ↗</button>'+
        '<small>One link, the same questions and a leaderboard for your league.</small>':
        '<p>Connect a league in My Teams to play with your own players. Or try a practice round with our sample league.</p><a class="lq-main" href="#myteams">Open My Teams →</a>'+
        '<details><summary>Study the sample rosters</summary>'+sample.teams.map(t=>'<p><b>'+esc(t.owner)+' · '+t.wins+' wins · '+t.fpts+' pts</b><br>'+esc(t.players.join(', '))+'</p>').join('')+'</details>'+
        '<button data-lq-start>Try sample quiz</button>')+
      '<button data-lq-history>My league challenges →</button></section>';
    const selector=root.querySelector('[data-lq-league]');
    if(selector)selector.onchange=()=>{selected=list[+selector.value].leagueId;week=0;lobby();};
    const weeksList=root.querySelector('[data-lq-week]');
    if(weeksList)weeksList.onchange=()=>{week=Number(weeksList.value);};
    root.querySelector('[data-lq-start]').onclick=()=>start(lg||sample);
    const share=root.querySelector('[data-lq-share]');
    if(share)share.onclick=()=>start(lg,true);
    root.querySelector('[data-lq-history]').onclick=()=>sharing(f=>f.history());
  }
  function sharing(show){
    if(!window.createQuizFriends){
      root.innerHTML='<div class="lq-card"><p>Could not load challenges. Reload the page to retry.</p><button>Back to your league</button></div>';
      root.querySelector('button').onclick=lobby;return;
    }
    friends=window.createQuizFriends(root,{esc,league:true,home:lobby,onOpen:()=>{active=null;}});
    show(friends);
  }
  async function start(lg,shared=false){
    if(lg!==sample&&!leagues().includes(lg))return lobby();
    const token=++revision,isDemo=lg===sample;
    week=Number(root.querySelector('[data-lq-week]')?.value||week||0);
    active=lg;activeOwner=owner();
    root.innerHTML='<div class="lq-card" role="status">Building your quiz…</div>';
    let extra={};
    if(!isDemo){
      const key=String(lg.leagueId);
      const hasWeek=week&&/^\d+$/.test(key);
      const history=hasWeek?fetch('https://api.sleeper.app/v1/league/'+key+'/matchups/'+week,{signal:AbortSignal.timeout(6000)}).then(r=>r.ok?r.json():[]):[];
      const draft=Promise.resolve().then(()=>window._mtQuizDraft?.(lg));
      const limit=new Promise(resolve=>setTimeout(resolve,6500));
      const [picks,games]=await Promise.allSettled([Promise.race([draft,limit]),history]);
      if(token!==revision)return;
      if(!available(lg))return lobby();
      const rows=Array.isArray(games.value)?games.value:[];
      extra={week,rows,players:hasWeek?window._mtQuizPlayers?.(lg,rows,picks.value):{},draft:picks.value};
    }
    if(shared){
      const questions=challengeQuestions(lg,extra);
      if(questions.length){
        const title=new Date().toLocaleString('en-US',{timeZone:'America/New_York',month:'short',day:'numeric',hour:'numeric',minute:'2-digit'})+' ET';
        const id='league-'+crypto.randomUUID();
        return sharing(f=>f.share({id,title,questions,allowed:uid=>!!uid&&uid===activeOwner&&token===revision&&available(lg)}));
      }
    }
    const deck=shared?[]:build(lg,extra);
    let index=0,hits=0;
    function render(){
      if(token!==revision)return;
      const q=deck[index];
      const head='<section class="lq-card"><small>'+esc(lg.name||'League')+(isDemo?' · Practice':'')+'</small>';
      if(!q){
        root.innerHTML=head+'<h2>'+(deck.length?hits+' / '+deck.length+' correct':'More league data needed')+'</h2><p>'+(deck.length?(isDemo?'Sample round · No XP':'Your results are private.'):'Refresh your league in My Teams and try again.')+'</p><button data-lq-back>Choose a league</button></section>';
        if(deck.length&&!isDemo){
          const challenge=document.createElement('button');
          challenge.className='lq-main';challenge.textContent='Create a new league challenge ↗';
          challenge.onclick=()=>start(leagues().find(l=>same(l.leagueId,lg.leagueId))||lg,true);
          root.querySelector('[data-lq-back]').before(challenge);
          arc.finish(root,'leaguequiz',hits,hits+'/'+deck.length+' correct',hits>deck.length/2,hits===deck.length);
        }
      }else{
        root.innerHTML=head+'<div class="lq-step">Question '+(index+1)+' of '+deck.length+' · '+esc(q.category)+'</div><h3>'+esc(q.prompt)+'</h3>'+
          '<div class="lq-choices">'+q.choices.map((n,i)=>'<button data-lq-answer="'+i+'">'+esc(n)+'</button>').join('')+'</div>'+
          '<p role="status"></p><button data-lq-next class="lq-main" hidden>'+(index+1===deck.length?'See results':'Next question →')+'</button><button data-lq-back>Change league</button></section>';
        const next=root.querySelector('[data-lq-next]');
        if(q.portrait)for(const btn of root.querySelectorAll('[data-lq-answer]')){
          const src=window._triviaPortrait?.(btn.textContent,lg.season);
          if(!src)continue;
          const img=new Image();
          img.alt='';img.title='Illustration made with Gemini';img.onerror=()=>img.remove();
          img.src=src;btn.prepend(img);
        }
        for(const btn of root.querySelectorAll('[data-lq-answer]'))btn.onclick=()=>{
          if(!next.hidden||token!==revision)return;
          const right=q.choices[+btn.dataset.lqAnswer]===q.answer;
          hits+=Number(right);
          for(const b of root.querySelectorAll('[data-lq-answer]')){
            b.disabled=true;
            b.classList.toggle('lq-correct',q.choices[+b.dataset.lqAnswer]===q.answer);
          }
          if(!right)btn.classList.add('lq-miss');
          root.querySelector('[role=status]').textContent=(right?'Correct! ':'Answer · '+q.answer+'. ')+q.why;
          arc.tone(right?'win':'miss');next.hidden=false;next.focus({preventScroll:true});
        };
        next.onclick=()=>{index++;render();};
      }
      root.querySelector('[data-lq-back]').onclick=lobby;
    }
    render();
  }
  function refresh(){
    if(friends&&!active)return;
    if(root&&(!active||active!==sample&&!available(active)))lobby();
  }
  window.MffLeagueQuiz={refresh,mount(node,api){
    if(root===node)return refresh();
    root=node;arc=api;
    const invite=new URLSearchParams(location.search).get('leagueChallenge');
    if(invite!==null)sharing(f=>f.open(invite));
    else lobby();
    if(owner())window._mtEnsureLoaded?.('league quiz')?.then(refresh);
  }};
})();
