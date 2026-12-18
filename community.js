(() => {
  'use strict';
  const fmt=window.MffCommunityFormat;
  if (!fmt) return;
  const server='https://discord.com/channels/951171083460018188/';
  const invite='https://discord.gg/ypSPrNR7DF';
  const updates=server+'1583461603737604126';
  const channels={'start-sit':'1583461636059172944','trade-advice':'1583461645211013140','daily-games':'1583461672406749275'};
  const user=()=>window._authCurrentUser || window.firebase?.auth?.().currentUser;
  function el(tag,cls,text) {
    const n=document.createElement(tag);
    if(cls)n.className=cls;
    if(text!=null)n.textContent=text;
    return n;
  }
  function action(text,fn,cls='dc-minor') {
    const b=el('button',cls,text);
    b.type='button';
    b.onclick=e=>{e.stopPropagation();fn(b);};
    return b;
  }
  function link(label,href,cls) {
    const l=el('a',cls,label);
    l.target='_blank'; l.rel='noopener noreferrer'; l.href=href;
    return l;
  }
  function badge() {
    const i=el('span','discord-mark');
    i.setAttribute('aria-hidden','true');
    return i;
  }
  const note=text=>el('p','mff-dc-note',text);
  let active;
  function open(input) {
    if(active?.open) return;
    const dialog=active=el('dialog','mff-dc');
    dialog.setAttribute('aria-labelledby','dcTitle');
    dialog.setAttribute('data-clarity-mask','true');
    const close=action('×',()=>dialog.close(),'dc-close');
    close.setAttribute('aria-label','Close Discord');
    const score=input?.kind==='score';
    const head=el('header'), brand=el('span','dc-brand','Discord');
    brand.prepend(badge());
    head.append(brand,close);
    const title=el('h2','',input ? score?'Share your score':'Poll Discord':'Manage Discord');
    title.id='dcTitle';
    const preview=el('section','dc-preview'),controls=el('div','dc-controls'),account=el('div','dc-account');
    const status=el('p','dc-status');
    status.setAttribute('role','status');
    dialog.append(head,title,preview,controls,account,status);
    dialog.onclose=()=>dialog.remove();
    document.body.append(dialog);
    dialog.showModal();
    const uid=user()?.uid;
    let ballot,busy=false;
    function renderBallot() {
      const roster=new Map((window.D||[]).filter(p=>!p._isFuturePick).map(p=>[p.n,{
        s:p.s,t:p.t,logo:window._NFL_LOGO_MAP?.[p.t]||window.TEAM_LOGO_IDS?.[p.t],
        photo:/headshots\/nfl\/players\/full\/(\d+)\.png/.exec(p._slImg)?.[1]||window.BAKED_ESPN_IDS?.[p.n]
      }]));
      ballot=fmt.build(input,roster);
      preview.replaceChildren();
      const meta=el('div','dc-meta');
      meta.append(el('b','','#'+ballot.channel),el('span','',ballot.context));
      preview.append(meta,el('h3','',ballot.question));
      if(score) {
        preview.append(el('strong','dc-score',ballot.score));
        return;
      }
      if(ballot.url){
        const nav=el('div','dc-meta');
        nav.append(el('span','',ballot.source || 'Personal values hidden'),link('Open trade ↗',ballot.url));
        preview.append(nav);
      }
      ballot.groups.forEach(({letter,items,total})=>{
        const row=el('div','dc-choice');
        if(ballot.packages){
          const summary=el('div','dc-side','Side '+letter);
          if(total!=null)summary.append(el('span','',total+' total'));
          row.append(summary);
        }
        for(const item of items){
          const line=el('div','dc-asset'),copy=el('div');
          const photo=el('span','dc-photo');
          for(const src of [item.image,item.icon].filter(Boolean)){
            const img=el('img');
            img.alt='';img.onerror=()=>img.remove();img.src=src;photo.append(img);
          }
          if(item.url)copy.append(link(item.name,item.url));
          else copy.append(el('span','',item.name));
          if(item.detail||item.pos)copy.append(el('small','',item.detail||[item.pos,item.team].filter(Boolean).join(' · ')));
          if(photo.childElementCount)line.append(photo);
          line.append(copy);
          if(item.value!=null)line.append(el('b','',item.value));
          row.append(line);
        }
        preview.append(row);
      });
      if(ballot.groups.some(g=>g.total!=null&&g.items.length>1))preview.append(el('small','dc-adjust','Totals include the package adjustment.'));
      const duration=el('label','dc-hours','Voting closes in');
      const select=el('select');
      [1,4,8,24].forEach(h=>select.add(new Option(h+' hour'+(h===1?'':'s'),h,false,input.hours===h)));
      select.onchange=()=>{input.hours=Number(select.value);ballot.hours=input.hours;};
      duration.append(select);
      controls.append(duration);
    }
    if(input){
      try {renderBallot();} catch(e) { status.textContent=e.message;return; }
      const copy=action('Copy text',async b=>{
        const text=[ballot.question+' · '+ballot.context,...(score?[ballot.score]:ballot.packages?.map((s,i)=>(i?'B · ':'A · ')+s)||ballot.answers)].join('\n');
        try{await navigator.clipboard.writeText(text);b.textContent='Copied';}
        catch{const field=el('textarea');field.readOnly=true;field.value=text;b.replaceWith(field);field.select();}
      },'dc-copy');
      controls.append(copy);
    } else {preview.remove();controls.remove();}
    async function request(op,data,done) {
      if (busy) return;
      busy=true; status.textContent=op==='post'?'Posting…':'Connecting…';
      account.inert=true;
      controls.inert=true;
      try {
        if(!uid || uid!==user()?.uid)throw Error('auth');
        const call=window.firebase.app().functions('us-central1').httpsCallable('discordCommunity');
        const response=await call({op,...data});
        if (!dialog.open || uid!==user()?.uid) return;
        status.textContent='';
        done(response.data);
      } catch(e) {
        const safe=['invalid-argument','not-found','already-exists','permission-denied','failed-precondition','resource-exhausted'];
        status.textContent=safe.includes(e.code?.split('/').pop()) ? e.message
          : e.message==='auth'?'Sign in again to continue.':'Discord is unavailable. Try again in a moment.';
        if(op==='status') account.replaceChildren(action('Try again',load),link('Join Discord',invite));
      } finally { busy=false;account.inert=false;controls.inert=false; }
    }
    function sent(result) {
      if(!/^\d{17,20}$/.test(result.id))throw Error('invalid');
      title.textContent=score?'Score shared':'Poll posted';
      controls.remove();
      account.replaceChildren(note('Posted in #'+ballot.channel+(score?'.':' · Voting ends in '+ballot.hours+'h.')),
        link(score?'View score on Discord':'View poll on Discord',server+channels[ballot.channel]+'/'+result.id,'dc-main'));
    }
    function render(info){
      account.replaceChildren();
      if(!info.linked) {
        const intro=note('Tap “Connect website” in the pinned Discord post. Paste your private code here to link once.');
        const getCode=link('Get code in Discord ↗',info.panel?updates+'/'+info.panel:updates,'dc-main');
        getCode.prepend(badge());
        const code=el('input');
        code.placeholder='Discord code';code.autocomplete='off';code.maxLength=24;code.spellcheck=false;
        code.setAttribute('aria-label','Discord connection code');
        const form=el('form','dc-pair');
        const check=el('button','dc-main','Check code');
        form.append(code,check);
        form.onsubmit=e=>{
          e.preventDefault();
          const value=code.value.trim();
          if(!value){code.focus();return;}
          request('inspect',{code:value},identity=>{
            code.value='';
            account.replaceChildren(note('Connect your site account to @'+identity.name+'? Your Premium role will sync automatically.'),
              action('Connect @'+identity.name,()=>request('link',{code:value},render),'dc-main'),action('Back',()=>render(info)));
          });
        };
        account.append(intro,getCode,form,link('Join Discord',invite));
        return;
      }
      const who=el('div','dc-who');
      who.append(el('b','','@'+info.name),el('span','',info.premium?'Premium synced':'Connected'));
      account.append(who);
      if(input){
        account.append(note('Public to server members under your Discord name. No league name or roster is shared.'),
          action(score?'Post score':'Post poll',()=>request('post',{input},sent),'dc-main'));
        return;
      }
      const roles=el('div','dc-roles');
      for(const [key,name] of Object.entries(fmt.roles)){
        const toggle=action(name,()=>request('role',{role:key,enabled:!info.roles.includes(key)},render));
        toggle.setAttribute('aria-pressed',String(info.roles.includes(key)));
        roles.append(toggle);
      }
      const label=el('label','dc-opt'), board=el('input');
      board.type='checkbox';board.checked=!!info.board;
      board.onchange=()=>{const enabled=board.checked;board.checked=!enabled;request('board',{enabled},render);};
      label.append(board,document.createTextNode('Show my Discord name and scores in the weekly competition.'));
      account.append(note('Choose your roles. Rankings Alerts notifies you about major moves.'),roles,label,
        action('Sync Premium',()=>request('sync',{},render)),action('Unlink',()=>{
          account.replaceChildren(note('Remove your Discord link and Premium role? Past posts and topic roles will stay in the server.'),
            action('Unlink Discord',()=>request('unlink',{},render),'dc-main'),action('Cancel',()=>render(info)));
        }));
    }
    function load(){request('status',{},render);}
    if(uid)load();
    else {
      account.append(note('Sign in and connect Discord once to '+(input ? score?'share game scores.':'post a live poll.':'manage your roles.')),
        action('Sign in',()=>{
          dialog.close();
          window.openAuthModal?.();
          // Keep the preview in this tab only while sign-in completes.
          const started=Date.now();
          const resume=setInterval(()=>{
            if(active!==dialog || Date.now()-started>120000) return clearInterval(resume);
            if(user()?.uid){clearInterval(resume);open(input);}
          },500);
        },'dc-main'),link('Join Discord',invite));
    }
  }
  function score(parent,game,score) {
    if(!parent || !Object.hasOwn(fmt.games,game) || !Number.isFinite(score))return;
    const button=action('Discord',()=>open({kind:'score',game,score}),'mff-dc-trigger');
    button.prepend(badge());
    button.setAttribute('aria-label','Share score on Discord');
    parent.append(button);
  }
  document.getElementById('discordSettings')?.addEventListener('click',()=>open());
  window.MffCommunity={open,score};
})();
