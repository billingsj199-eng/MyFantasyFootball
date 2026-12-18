// Shared lineup and trade polls. Only choices and counts are public by link.
(()=>{
  const pollId=new URLSearchParams(location.search).get('poll');
  let dialog, current;
  const text=(tag,value,cls)=>{
    const node=document.createElement(tag);
    node.textContent=value;
    if(cls) node.className=cls;
    return node;
  };
  function dismiss(){
    if(!current) return;
    current.stopAuth?.();
    current.stopPoll?.();
    current=null;
    const url=new URL(location.href);
    if(url.searchParams.has('poll')){
      url.searchParams.delete('poll');
      history.replaceState(history.state,'',url);
    }
  }
  function open(id,draft){
    if(!dialog){
      dialog=document.createElement('dialog');
      dialog.className='mff-poll';
      dialog.setAttribute('aria-labelledby','fanPollTitle');
      dialog.addEventListener('close',dismiss);
      document.body.appendChild(dialog);
    }
    if(current) dismiss();
    const state=current={draft,id,ready:false,busy:false,choice:null,data:draft};
    const header=text('div','','fp-top'),close=text('button','×');
    close.setAttribute('aria-label','Close poll');
    close.onclick=()=>dialog.close();
    header.append(text('strong','MY FANTASY FOOTBALL'),close);
    const title=text('h2','Opening poll…');
    title.id='fanPollTitle';
    const meta=text('p',''),options=text('div','','fp-options'),status=text('p','','fp-status');
    status.setAttribute('role','status');
    const controls=text('div','','fp-actions');
    dialog.replaceChildren(header,title,meta,options,status,controls);
    if(!dialog.open) dialog.showModal();
    function action(label,handler,primary=false){
      const btn=text('button',label,primary?'fp-main':'');
      btn.onclick=handler;
      btn.disabled=state.busy;
      controls.append(btn);
    }
    function auth(){
      // Keep the same poll or draft open once the site's sign-in form closes.
      const previous=state.user?.uid;
      dialog.close();
      const off=firebase.auth().onAuthStateChanged(user=>{
        if(!user || user.uid===previous) return;
        off();clearTimeout(timeout);
        if(!current) open(state.id,state.draft);
      });
      const timeout=setTimeout(off,180000);
      window.openAuthModal();
    }
    function share(){
      const url=new URL(location.pathname,location.origin);
      url.searchParams.set('poll',state.id);
      const fallback=()=>{
        const input=text('input','');
        input.readOnly=true; input.value=url.href;input.setAttribute('aria-label','Poll link');
        controls.replaceChildren(input);input.focus();input.select();
      };
      if(!navigator.clipboard?.writeText) return fallback();
      navigator.clipboard.writeText(url.href).then(()=>{status.textContent='Poll link copied. Anyone with the link can see the results.'},fallback);
    }
    function draw(){
      if(current!==state || !state.data) return;
      const p=state.data,trade=p.kind==='trade',total=Object.values(p.counts||{}).reduce((a,b)=>a+b,0);
      title.textContent=trade?'Which side would you take?':'Who would you start?';
      meta.textContent=p.format+' · '+(state.id?total+(total===1?' vote':' votes'):'Poll preview');
      options.replaceChildren();
      p.options.forEach((label,i)=>{
        const row=text('button','','fp-option');
        const percent=total?Math.round(100*p.counts[i]/total):0;
        row.style.setProperty('--share',percent+'%');
        row.disabled=!state.id || !state.ready || !state.user || state.choice!==null || state.busy;
        row.classList.toggle('picked',state.choice===i);
        row.append(text('b',String.fromCharCode(65+i)),text('span',label));
        if(state.id) row.append(text('strong',(state.choice===i?'✓ ':'')+percent+'%'));
        row.onclick=()=>vote(i);
        options.append(row);
      });
      controls.replaceChildren();
      if(!state.ready) status.textContent='Connecting…';
      else if(!state.user) {
        status.textContent=state.id?'Sign in to cast one vote.':'Sign in to create a shareable poll.';
        action('Sign in',auth,true);
      } else if(!state.id){
        status.textContent='Only these choices and the format will be shared. Anyone with the link can view totals.';
        action(state.busy?'Creating…':'Create poll link',create,true);
      } else status.textContent=state.choice!==null?'Vote recorded. Results update live.':state.busy?'Saving vote…':'Select one option. Your vote is final.';
      if(state.id) action('Copy link',share);
    }
    function fail(message){
      if(current!==state)return;
      state.busy=false; draw();
      if(!state.data) title.textContent='Poll unavailable';
      status.textContent=message;
    }
    async function create(){
      if(state.busy||!state.user||state.id)return;
      state.busy=true;draw();
      try{
        const ref=state.db.collection('fan_polls').doc();
        const counts=Object.fromEntries(Array.from({length:8},(_,i)=>[i,0]));
        await ref.set({...draft,counts,created:firebase.firestore.FieldValue.serverTimestamp()});
        if(current!==state) return;
        state.id=ref.id;state.busy=false;state.draft=null;
        const url=new URL(location.href);url.searchParams.set('poll',ref.id);history.replaceState(history.state,'',url);
        connect();
      }catch{fail('Could not create the poll. Check your connection and try again.');}
    }
    async function vote(choice){
      if(!state.ready || !state.user || state.busy || state.choice!==null)return;
      state.busy=true;draw();
      const uid=state.user.uid;
      try{
        const batch=state.db.batch();
        batch.set(state.ref.collection('ballots').doc(uid),{choice});
        batch.update(state.ref,{['counts.'+choice]:firebase.firestore.FieldValue.increment(1)});
        await batch.commit();
        if(state.user?.uid===uid)state.choice=choice;
        state.busy=false;draw();
      }catch{
        if(state.user?.uid!==uid) return;
        state.busy=false;
        await checkBallot(state.user);
        if(state.choice===null)fail('The vote was not saved. Reconnect and try again.');
      }
    }
    async function checkBallot(user){
      if(current!==state) return;
      state.user=user;state.choice=null;state.ready=false;draw();
      const uid=user?.uid;
      if(uid && state.ref){
        try{
          const doc=await state.ref.collection('ballots').doc(uid).get();
          if(current!==state||state.user?.uid!==uid)return;
          if(doc.exists) state.choice=doc.data().choice;
        }catch{return fail('Could not check your ballot. Reopen the link to retry.');}
      }
      state.ready=true;draw();
    }
    function connect(){
      if(current!==state)return;
      state.ref=state.db.collection('fan_polls').doc(state.id);
      checkBallot(state.user);
      state.stopPoll=state.ref.onSnapshot(doc=>{
        if(current!==state||doc.metadata?.hasPendingWrites)return;
        if(!doc.exists) return fail('This link does not match a poll.');
        state.data=doc.data();draw();
      },()=>fail('Unable to load live results. Reopen the link to retry.'));
    }
    draw();
    window._whenFirebaseReady(()=>{
      if(current!==state)return;
      if(!window.firebase?.firestore || !window.firebase?.auth)return fail('Poll service unavailable. Check your connection.');
      state.db=firebase.firestore();
      if(id) connect();
      state.stopAuth=firebase.auth().onAuthStateChanged(checkBallot);
    });
  }
  window.mffOpenPoll=(kind,format,options)=>{
    if(options.length<2 || options.some(o=>!o.trim()) || new Set(options).size!==options.length)
      return toast(kind==='trade'?'Add different assets to both sides first.':'Select at least two different players.');
    if(options.some(s=>s.length>300))return toast('Shorten each side to 300 characters or fewer.');
    open(null,{kind,format,options});
  };
  if(pollId && /^[A-Za-z0-9]{20}$/.test(pollId)) open(pollId,null);
})();
