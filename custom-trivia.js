// Local practice only. Separate from the scored daily quiz and the admin board library.
window.mountCustomTrivia = function(root,{esc,mix,showName}){
  const key='mff_custom_trivia_v1';
  const $=selector=>root.querySelector(selector);
  const max=50;
  const metrics={
    ppr:'PPR points',half:'half-PPR points',std:'standard points',gp:'games played',
    py:'passing yards',ptd:'passing TDs',int:'interceptions thrown',ry:'rushing yards',
    rtd:'rushing TDs',rc:'receptions',rcy:'receiving yards',rctd:'receiving TDs',
    yards:'scrimmage yards',td:'rushing + receiving TDs'
  };
  const teams='ARI ATL BAL BUF CAR CHI CIN CLE DAL DEN DET GB HOU IND JAX KC LAC LAR LV MIA MIN NE NO NYG NYJ PHI PIT SEA SF TB TEN WAS'.split(' ');
  const normalize=(tm,yr)=>({WAS:'WAS',WSH:'WAS',JAC:'JAX',LA:'LAR',OAK:'LV',SD:'LAC',LVR:'LV',PHO:'ARI',OIL:'TEN',RAI:'LV',
    STL:yr<1988?'ARI':'LAR',HOU:yr<1997?'TEN':'HOU',BAL:yr<1984?'IND':'BAL'})[tm]||tm;
  const label=(v,options)=>options.map(([id,text])=>`<option value="${id}" ${String(v)===String(id)?'selected':''}>${esc(text)}</option>`).join('');
  const copy=x=>JSON.parse(JSON.stringify(x));
  const read=()=>{try{const list=JSON.parse(localStorage.getItem(key));if(Array.isArray(list))return list.filter(c=>c?.title&&Array.isArray(c.questions)&&c.questions.length);}catch{}return []};
  const clean=s=>s.trim().replace(/\s+/g,' ').toLowerCase();
  let library=read(),draft;
  const empty=()=>({prompt:'',choices:['','','',''],correct:0,note:''});
  function home(msg=''){
    library=read();
    root.innerHTML=`<div class="tc-heading"><h2>My categories</h2><small>Practice · No XP</small></div>
      <p>Build a quiz from NFL stats or write your own questions on any topic. Saved in this browser.</p>
      <div class="tc-new"><button class="ag-main" data-new="stat">Build from stats</button><button data-new="write">Write my own</button></div>
      <p role="status">${esc(msg)}</p>
      ${library.length>1?'<button class="tc-mix">Shuffle all categories</button>':''}
      ${library.map((c,i)=>`<div class="tc-list" data-i="${i}"><div><strong>${esc(c.title)}</strong><small>${c.questions.length} question${c.questions.length===1?'':'s'}</small></div>
        <button data-play>Play</button><button data-edit>Edit</button></div>`).join('')}
      ${!library.length?`<div class="tc-example"><small>Try a category</small><h3>Red zone threats</h3><p>Compare receiving touchdowns from 2015 to 2025.</p><button data-demo>Customize example →</button></div>`:''}`;
    root.querySelectorAll('[data-new],[data-demo]').forEach(btn=>btn.onclick=()=>{
      draft={title:btn.hasAttribute('data-demo')?'Red zone threats':'',questions:[],id:null};
      if(btn.dataset.new==='write'){draft.questions.push(empty());edit(0);}
      else setup();
    });
    root.querySelectorAll('.tc-list').forEach(row=>{
      const c=library[+row.dataset.i];
      row.querySelector('[data-play]').onclick=()=>play(c.title,c.questions,()=>home());
      row.querySelector('[data-edit]').onclick=()=>{draft=copy(c);edit(0)};
    });
    if($('.tc-mix')) $('.tc-mix').onclick=()=>play('Mixed categories',mix(library.flatMap(c=>c.questions.map(q=>({...q,category:c.title})))).slice(0,max),()=>home());
  }
  function head(subtitle){
    return `<div class="tc-heading"><button data-back>‹ Categories</button><small>${subtitle}</small></div>
      <label class="tc-label">Category name<input id="tcTitle" maxlength="70" placeholder="e.g. My league’s greatest hits" value="${esc(draft.title)}"></label>`;
  }
  function wire(){
    $('[data-back]').onclick=()=>{
      if(!draft.title && !draft.questions.some(q=>q.prompt||q.choices.some(Boolean))) return home();
      if(JSON.stringify(draft)===JSON.stringify(library.find(c=>c.id===draft.id)) || confirm('Leave without saving these changes?')) home();
    };
    $('#tcTitle').oninput=e=>draft.title=e.target.value;
  }
  function points(s,k){
    const n=k=>Number(s[k])||0;
    const value={half:n('fpts'),std:n('fpts')-.5*n('rc'),ppr:n('fpts')+.5*n('rc'),yards:n('ry')+n('rcy'),td:n('rtd')+n('rctd')};
    return Math.round(10*(value[k]??n(k)))/10;
  }
  function setup(){
    const years=Array.from({length:56},(_,i)=>[2025-i,2025-i]);
    const f=draft.filters||{metric:'rctd',dir:'most',position:'WR',team:'',min:2015,end:2025,count:5,gp:4};
    const field=(id,title,o)=>`<label class="tc-label">${title}<select name="${id}">${label(f[id],o)}</select></label>`;
    root.innerHTML=head('Season stats')+`<form id="tcStats">
      <div class="tc-grid">${field('metric','Season total',Object.entries(metrics))}${field('dir','Compare',[['most','Highest'],['fewest','Lowest']])}
      ${field('min','From',years)}${field('end','Through',years)}
      ${field('position','Position',[['','All positions'],...['QB','RB','WR','TE'].map(p=>[p,p])])}
      ${field('team','Franchise',[['','All teams'],...teams.map(t=>[t,t])])}
      ${field('gp','Minimum games',[1,4,8,12,16].map(n=>[n,n]))}
      ${field('count','Questions',[1,3,5,10,15,20].map(n=>[n,n]))}</div>
      <p>Compare four different players’ seasons in each question. The pool uses positive totals and excludes tied choices.</p>
      <p role="alert"></p><div class="tc-actions">${draft.questions.length?'<button type="button" data-return>Back to editor</button>':''}<button class="ag-main" type="submit">${draft.questions.length?'Add questions':'Generate questions'} →</button></div></form>`;
    wire();
    if($('[data-return]')) $('[data-return]').onclick=()=>edit(0);
    $('#tcStats').onsubmit=async event=>{
      event.preventDefault();
      const form=event.currentTarget,err=form.querySelector('[role=alert]'),btn=form.querySelector('[type=submit]');
      const f=Object.fromEntries(new FormData(form));
      if(+f.min>+f.end){err.textContent='Start the range on or before its final season.';return;}
      if(+f.count+draft.questions.length>max){err.textContent='A category holds up to '+max+' questions.';return;}
      btn.disabled=true;err.textContent='Looking up seasons…';
      try {
        if(+f.min<1999) await window._loadSeasonTotals7098();
        if(!form.isConnected)return;
        const rows=[];
        function add(name,pos,career,old){
          if(!['QB','RB','WR','TE'].includes(pos)||f.position&&f.position!==pos)return;
          for(const s of career||[]){
            if((s.yr<1999)!==old || s.yr<+f.min || s.yr>+f.end || (s.gp||0)<+f.gp)continue;
            const tm=normalize(s.tm,s.yr);
            if(!teams.includes(tm) || f.team&&tm!==f.team)continue;
            const value=points(s,f.metric);
            if(value>0) rows.push({name:showName(name),yr:s.yr,tm:s.tm,pos,value});
          }
        }
        if(+f.min<1999) for(const p of Object.values(SEASON_TOTALS_7098))add(p.n,p.pos,p.seasons,true);
        if(+f.end>=1999) for(const p of ALL_PLAYERS_DB)add(p.name,p.pos,p.career,false);
        const generated=[],seen=new Set(draft.questions.map(q=>q.choices.slice().sort().join('|')));
        let pool=mix(rows),tries=0;
        while(generated.length<+f.count && tries++<100){
          const chosen=[];
          for(const p of pool){
            if(chosen.every(a=>a.name!==p.name&&a.value!==p.value)) chosen.push(p);
            if(chosen.length===4)break;
          }
          if(chosen.length<4)break;
          const choices=chosen.map(p=>p.name+' · '+p.yr+' '+p.tm),id=choices.slice().sort().join('|');
          if(!seen.has(id)){
            const best=chosen.reduce((a,b)=>(f.dir==='most'?a.value>b.value:a.value<b.value)?a:b);
            generated.push({prompt:'Which season had the '+f.dir+' '+metrics[f.metric]+'?',choices,correct:chosen.indexOf(best),
              note:best.value.toLocaleString('en-US')+' '+metrics[f.metric],players:chosen});
            seen.add(id);
          }
          pool=mix(rows);
        }
        if(generated.length!==+f.count){err.textContent='Only '+generated.length+' unique questions fit. Choose fewer questions or broaden the filters.';return;}
        draft.filters=f;
        if(!draft.title.trim())draft.title=[f.team,f.position,metrics[f.metric],f.min===f.end?f.min:f.min+'–'+f.end].filter(Boolean).join(' · ');
        const at=draft.questions.length;
        draft.questions.push(...generated);edit(at);
      }catch{err.textContent='Could not load the season archive. Try again.';}
      finally{btn.disabled=false;}
    };
  }
  function edit(i,msg=''){
    const qs=draft.questions,q=qs[i];
    root.innerHTML=head('Question '+(i+1)+' of '+qs.length)+`
      <div class="tc-tabs">${qs.map((_,j)=>`<button aria-label="Question ${j+1}" data-q="${j}" aria-pressed="${j===i}">${j+1}</button>`).join('')}</div>
      <label class="tc-label">Question<textarea rows="2" maxlength="240" placeholder="Which team won our league last season?">${esc(q.prompt)}</textarea></label>
      <fieldset><legend>Mark the correct answer · 2 to 4 choices</legend>
      ${Array.from({length:4},(_,j)=>`<div class="tc-answer"><label><input aria-label="Correct answer ${j+1}" name="correct" type="radio" value="${j}" ${q.correct===j?'checked':''}><b>${String.fromCharCode(j+65)}</b></label>
        <input aria-label="Choice ${j+1}" data-choice="${j}" maxlength="100" value="${esc(q.choices[j]||'')}" placeholder="${j<2?'Choice '+(j+1):'Optional'}">
        ${q.players?`<strong>${q.players[j].value.toLocaleString('en-US')}</strong>`:''}</div>`).join('')}</fieldset>
      <label class="tc-label">After the reveal<input maxlength="200" id="tcNote" value="${esc(q.note)}" placeholder="Optional explanation"></label>
      <div class="tc-actions"><button data-add>+ Question</button><button data-stats>+ From stats</button><button data-remove>Remove question</button></div>
      <p role="alert">${esc(msg)}</p>
      <div class="tc-actions"><button data-preview>Preview</button><button class="ag-main" data-save>Save category</button></div>
      ${draft.id?'<button class="tc-delete">Delete category</button>':''}`;
    wire();
    const error=$('[role=alert]');
    $('.tc-tabs [aria-pressed=true]').scrollIntoView({block:'nearest',inline:'nearest'});
    root.querySelectorAll('[data-q]').forEach(b=>b.onclick=()=>edit(+b.dataset.q));
    function manual(){
      if(!q.players)return;
      delete q.players;
      q.note='';$('#tcNote').value='';
      root.querySelectorAll('.tc-answer strong').forEach(el=>el.remove());
      error.textContent='Edited question. Check the answer key before saving.';
    }
    $('textarea').oninput=e=>{q.prompt=e.target.value;manual()};
    $('#tcNote').oninput=e=>q.note=e.target.value;
    root.querySelectorAll('[data-choice]').forEach(el=>el.oninput=()=>{manual();q.choices[+el.dataset.choice]=el.value});
    root.querySelectorAll('[name=correct]').forEach(el=>el.onchange=()=>{manual();q.correct=+el.value});
    $('[data-add]').onclick=()=>{
      if(qs.length>=max){error.textContent='A category holds '+max+' questions.';return;}
      qs.push(empty());edit(qs.length-1);$('textarea').focus();
    };
    $('[data-stats]').onclick=setup;
    $('[data-remove]').onclick=()=>{
      if(q.prompt && !confirm('Remove this question?'))return;
      qs.splice(i,1);if(!qs.length)qs.push(empty());edit(Math.min(qs.length-1,i));
    };
    if($('.tc-delete'))$('.tc-delete').onclick=()=>{
      if(!confirm('Delete this saved category from this browser?'))return;
      store(read().filter(c=>c.id!==draft.id),'Category removed.');
    };
    function store(all,msg){
      try{localStorage.setItem(key,JSON.stringify(all));}
      catch{error.textContent='Browser storage is unavailable. You can still preview this quiz.';return;}
      home(msg);
    }
    function validate(){
      if(!draft.title.trim()){error.textContent='Give your category a name.';$('#tcTitle').focus();return;}
      const questions=[],seen=new Set();
      for(const [j,x] of qs.entries()){
        const choices=x.choices.map(s=>s.trim()).filter(Boolean);
        const selected=x.choices[x.correct]?.trim();
        const reason=!x.prompt.trim()?'Enter a question.':choices.length<2?'Enter at least two choices.':
          !selected?'Mark a filled choice as correct.':new Set(choices.map(clean)).size!==choices.length?'Each choice must be different.':'';
        const identity=JSON.stringify([clean(x.prompt),choices.map(clean).sort()]);
        if(reason || seen.has(identity)){edit(j,'Question '+(j+1)+' · '+(reason||'This question is already in this quiz.'));return;}
        seen.add(identity);questions.push({...x,choices,correct:choices.indexOf(selected)});
      }
      return {...draft,title:draft.title.trim(),questions};
    }
    $('[data-preview]').onclick=()=>{
      const quiz=validate();if(quiz)play(quiz.title,quiz.questions,()=>edit(i));
    };
    $('[data-save]').onclick=()=>{
      const quiz=validate();if(!quiz)return;
      const list=read();
      if(list.some(c=>c.id!==quiz.id && clean(c.title)===clean(quiz.title))){error.textContent='That name is taken. Give this category another name.';return;}
      if(!quiz.id)quiz.id=crypto.randomUUID();
      store([quiz,...list.filter(x=>x.id!==quiz.id)],'Saved '+quiz.title+'.');
    };
  }
  function face(el,p){
    if(!p)return;
    const url=window._triviaPortrait(p.name,p.yr) || window._mffHeadshotChain(p.name,{team:p.tm,size:'lg'}).find(u=>u.startsWith('headshots/'));
    if(!url)return;
    const img=new Image();
    img.alt='';img.onload=()=>{if(el.isConnected)el.replaceChildren(img)};
    img.src=url;
  }
  function play(title,questions,back){
    const rounds=mix(questions.slice()),history=[];
    function draw(){
      const i=history.length,score=history.filter(r=>r.hit).length;
      root.innerHTML=`<div class="tc-heading"><button data-exit>‹ Back</button><small>Practice · No XP</small></div><h2>${esc(title)}</h2><div class="tq-game"></div>`;
      $('[data-exit]').onclick=back;
      const game=$('.tq-game');
      if(i===rounds.length){
        game.innerHTML=`<h3>${score} of ${i} correct</h3>${history.map(({q,hit})=>`<div class="tc-review"><b class="${hit?'tc-hit':'tc-miss'}">${hit?'✓':'✕'}</b><div>${esc(q.prompt)}<strong>${esc(q.choices[q.correct])}</strong></div></div>`).join('')}
          <div class="tc-actions"><button data-return>Back</button><button class="ag-main" data-repeat>Play again</button></div>`;
        $('[data-return]').onclick=back;
        $('[data-repeat]').onclick=()=>play(title,questions,back);
        return;
      }
      const q=rounds[i],order=mix(q.choices.map((_,j)=>j));
      game.innerHTML=`<div class="tq-meta"><span>${q.category?esc(q.category)+' · ':''}Question ${i+1} of ${rounds.length}</span><span>${score} correct</span></div>
        <div class="tq-track">${rounds.map((_,j)=>`<i class="${j===i?'current':j>i?'':history[j].hit?'right':'miss'}"></i>`).join('')}</div>
        <h3>${esc(q.prompt)}</h3>
        <div class="tq-options tc-answers">${order.map((j,k)=>`<button class="tq-card" style="--order:${k}"><span class="tc-icon" aria-hidden="true">${String.fromCharCode(65+k)}</span><strong>${esc(q.choices[j])}</strong><span class="tc-number"></span></button>`).join('')}</div>
        <div class="tq-feedback" role="status"></div>`;
      const buttons=[...game.querySelectorAll('.tq-card')];
      buttons.forEach((button,k)=>{
        const j=order[k];
        face(button.querySelector('.tc-icon'),q.players?.[j]);
        button.onclick=e=>{
          if(history.length!==i)return;
          const hit=j===q.correct;
          history.push({q,hit});
          buttons.forEach((b,s)=>{
            const original=order[s],correct=original===q.correct;
            b.disabled=true;
            b.classList.add(correct?'right':k===s?'miss':'other');
            b.querySelector('.tc-number').textContent=(correct?'✓ ':k===s?'✕ ':'')+(q.players?.[original]?.value.toLocaleString('en-US')||'');
          });
          $('.tq-track .current').className=hit?'right':'miss';
          $('.tq-meta span:last-child').textContent=(score+Number(hit))+' correct';
          const feedback=$('.tq-feedback');
          feedback.innerHTML=`<div><strong class="${hit?'right':'miss'}">${hit?'Correct!':'Answer'} ${esc(q.choices[q.correct])}</strong>${esc(q.note)}</div><button class="ag-main">${i===rounds.length-1?'Results':'Next →'}</button>`;
          const next=feedback.querySelector('button');
          next.onclick=()=>{draw();root.scrollIntoView({block:'nearest'});$('.tq-card, [data-repeat]')?.focus({preventScroll:true})};
          if(!e.detail)next.focus({preventScroll:true});
          feedback.scrollIntoView({block:'nearest'});
        };
      });
    }
    draw();
  }
  home();
};
