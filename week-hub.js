// Shared home views. Player records stay in the board, league records in My Teams.
// Recent activity uses a private per-user document. Guests stay browser-local.
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  if (!$('weekHome')) return;
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  function read(key, fallback) {
    try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch (_) { return fallback; }
  }
  function write(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch (_) {}
  }
  function show(id, html) {
    const el = $(id);
    if (!el || el._lastHtml === html) return;
    el._lastHtml = html;
    const focus = el.contains(document.activeElement) ? document.activeElement : null;
    const i = focus ? [...el.querySelectorAll('button,summary')].indexOf(focus) : -1;
    el.innerHTML = html;
    if (i >= 0) el.querySelectorAll('button,summary')[i]?.focus({preventScroll:true});
  }
  const draft = () => document.documentElement.classList.contains('nav-draft-phase');
  const week = () => Number(window._weeklyActiveWeek || window._weeklyPublishedWeek || window._liveWeekState?.sbWeek || 0);
  const fmt = () => ({ppr:'PPR',half:'Half PPR',std:'Standard'})[rankingScoringFmt] || 'PPR';
  const btn = (action, label, cls='') => `<button type="button" class="${cls}" data-hub="${esc(action)}">${esc(label)}</button>`;
  const find = n => D.find(d => d.n === n && !d._retired) || D.find(d => d.n === n);
  const accountId = () => window._authCurrentUser?.uid || uid;
  const matchingOwner = () => !window._mtSavedOwner || window._mtSavedOwner===accountId();
  const waitingForRoster = () => accountId() && window._mtSavedOwner!==accountId();
  const list = () => (matchingOwner() && window._mtSavedLeagues || []).filter(lg => lg?.leagueId && Array.isArray(lg.teams));
  const mine = lg => lg?.teams.find(t => t.isMyTeam);
  const picked = () => list().find(lg => String(lg.leagueId) === _rnkLgId);
  const indexOf = lg => (window._mtSavedLeagues || []).indexOf(lg);
  let uid = '', panel = '', frame = 0, scoreTab = 'games', expanded = '';
  let sstNames = [], cmpNames = [], recent = [];

  // A private ten-entry feed per signed-in user. Guests never leave this browser.
  // Every clear changes the generation, so older offline edits cannot undo it.
  const activityKey = id => 'mff_recent_v1:' + (id || 'guest');
  const queueKey = id => 'mff_recent_pending:' + id + ':';
  const token = () => crypto.randomUUID?.() || Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-');
  let activity = null;
  function cleanItem(r) {
    if (!r || !['player','compare','startsit'].includes(r.type) || !Array.isArray(r.names) ||
        !r.names.length || r.names.length > 8 || !r.names.every(n=>typeof n==='string' && n.trim() && n.length<120) ||
        (r.type==='compare' && r.names.length<2)) return null;
    const scoring = r.type==='startsit' && ['half','std','ppr'].includes(r.scoring) ? r.scoring : '';
    return {type:r.type,names:r.names.slice(),scoring,at:Number.isSafeInteger(r.at) && r.at>0 ? r.at : 0};
  }
  const identity = r => JSON.stringify([r.type,r.names,r.scoring]);
  function newest(rows) {
    const seen = new Set();
    return rows.map(cleanItem).filter(Boolean).sort((a,b)=>b.at-a.at).filter(r=>{
      const k=identity(r);
      if(seen.has(k)) return false;
      seen.add(k);
      return true;
    }).slice(0,10);
  }
  function cleanFeed(data) {
    return {generation:typeof data?.generation==='string'?data.generation:'initial',
      items:newest(Array.isArray(data?.items)?data.items:[])};
  }
  function fold(feed, edits) {
    let {generation,items}=feed;
    for(const edit of edits) {
      if (edit.clear) {
        // Replaying an acknowledged clear from another tab must not remove
        // newer work added after that clear.
        if (generation===edit.id) continue;
        generation=edit.id;
        items=[];
      } else if (edit.generation===generation || edit.generation===null) {
        items=newest([...edit.items,...items]);
      }
    }
    return {generation,items};
  }
  function publish(a) {
    if (a!==activity) return;
    recent=fold(a.base,a.pending).items;
    refresh();
  }
  function activityStatus() {
    if(!activity) return 'Saved on this browser';
    if(!navigator.onLine || activity.error) return 'Saved here · Waiting to sync';
    return activity.ready && !activity.pending.length ? 'Synced to account' : 'Syncing to account…';
  }
  function forgetLocal(k) {
    try { localStorage.removeItem(k); } catch (_) {}
  }
  function addEdit(a, edit) {
    const op = {...edit,id:token(),time:Date.now()};
    // One key per edit keeps a second tab from overwriting an unsent update.
    write(queueKey(a.uid)+op.id,op);
    a.pending.push(op);
    if (!op.clear && a.pending.length>11) {
      // Bound the offline log to the same ten distinct questions as the UI.
      const seen=new Set();
      a.pending=a.pending.slice().reverse().filter(event=>{
        if(event.clear) return true;
        const keep=event.items.some(item=>{
          const k=identity(item);
          if(seen.size>=10 || seen.has(k)) return false;
          seen.add(k);
          return true;
        });
        if(!keep) forgetLocal(queueKey(a.uid)+event.id);
        return keep;
      }).reverse();
    }
    if (op.clear) {
      for(const old of a.pending.slice(0,-1)) forgetLocal(queueKey(a.uid)+old.id);
      a.pending=[op];
      write(activityKey(a.uid),{generation:op.id,items:[]});
    }
    publish(a);
    scheduleSync(a,200);
  }
  function scheduleSync(a, delay) {
    if(activity!==a) return;
    clearTimeout(a.timer);
    a.timer=setTimeout(()=>flush(a),delay);
  }
  function retry(a) {
    if(a!==activity) return;
    a.error=true;
    publish(a);
    scheduleSync(a,a.delay);
    a.delay=Math.min(a.delay*2,60000);
  }
  function listen(a) {
    if(a.off || a!==activity) return;
    a.off=a.ref.onSnapshot({includeMetadataChanges:true}, snap=>{
      if(activity!==a || snap.metadata.hasPendingWrites) return;
      if(snap.metadata.fromCache && (!snap.exists || a.ready)) return;
      a.base=cleanFeed(snap.data());
      a.ready=!snap.metadata.fromCache;
      if(a.ready) {
        a.error=false;
        if(!a.pending.some(op=>op.clear)) write(activityKey(a.uid),a.base);
        if(a.pending.length) scheduleSync(a,0);
      }
      publish(a);
    },()=>{
      a.off=null;
      retry(a);
    });
  }
  async function flush(a) {
    if(a!==activity || a.busy || !navigator.onLine || firebase.auth().currentUser?.uid!==a.uid) return;
    listen(a);
    if(!a.ready || !a.pending.length) return;
    a.busy=true;
    const edits=a.pending.slice();
    try {
      const updated=await a.db.runTransaction(async tx=>{
        const snap=await tx.get(a.ref);
        if(activity!==a || firebase.auth().currentUser?.uid!==a.uid) throw new Error('Account changed');
        const base=cleanFeed(snap.data());
        const next=fold(base,edits);
        if(JSON.stringify(base)!==JSON.stringify(next)) tx.set(a.ref,next);
        return next;
      });
      if(activity!==a) return;
      for(const edit of edits) forgetLocal(queueKey(a.uid)+edit.id);
      a.pending=a.pending.filter(op=>!edits.includes(op));
      a.base=updated;
      if(!a.pending.some(op=>op.clear)) write(activityKey(a.uid),updated);
      a.delay=1500;
      a.error=false;
      publish(a);
      if(a.pending.length) scheduleSync(a,0);
    } catch (_) { retry(a); }
    finally { a.busy=false; }
  }
  function stopActivity() {
    if(activity) {
      activity.off?.();
      clearTimeout(activity.timer);
      activity=null;
    }
  }
  function restore() {
    stopActivity();
    const saved=read(activityKey(uid),null);
    if(!uid) {
      recent=newest(Array.isArray(saved)?saved:[]);
      return;
    }
    const db=firebase.firestore();
    const a=activity={uid,db,ref:db.collection('users').doc(uid).collection('data').doc('recent'),
      pending:[],base:cleanFeed(saved),delay:1500,ready:false,known:!!saved};
    const prefix=queueKey(uid);
    try {
      for(const k of Object.keys(localStorage)) {
        if(!k.startsWith(prefix)) continue;
        const edit=read(k,null);
        if(!edit || k!==prefix+edit.id || !Number.isSafeInteger(edit.time)) continue;
        if(edit.clear) a.pending.push(edit);
        else if(Array.isArray(edit.items)) a.pending.push({...edit,items:newest(edit.items)});
      }
    } catch (_) {}
    a.pending.sort((x,y)=>x.time-y.time);
    // Only migrate the previous signed-in list. Legacy items sort behind new
    // ones and never enter an account that has already cleared its history.
    if(Array.isArray(saved) && saved.length && !a.pending.length) {
      addEdit(a,{generation:'initial',items:newest(saved)});
    }
    publish(a);
    listen(a);
  }
  function remember(type,names,scoring) {
    const item=cleanItem({type,names:names.slice(0,8),scoring,at:Date.now()});
    if(!item || (recent[0] && identity(recent[0])===identity(item))) return;
    const a=activity;
    if(a) {
      const generation=a.ready || a.known || a.pending.some(op=>op.clear) ? fold(a.base,a.pending).generation : null;
      addEdit(a,{generation,items:[item]});
    } else {
      recent=newest([item,...recent]);
      write(activityKey(uid),recent);
      refresh();
    }
  }
  function clearRecent() {
    if(activity) addEdit(activity,{clear:true});
    else {
      recent=[];
      write(activityKey(uid),recent);
      refresh();
    }
  }
  function forgetActivity(id) {
    if(id===activity?.uid) { stopActivity(); recent=[]; refresh(); }
    forgetLocal(activityKey(id));
    forgetLocal('mff_home_league:'+id);
    try {
      for(const k of Object.keys(localStorage)) if(k.startsWith(queueKey(id))) forgetLocal(k);
    } catch (_) {}
  }
  window.addEventListener('offline',refresh);
  window.addEventListener('online',()=>{
    if(activity) scheduleSync(activity,0);
    refresh();
  });
  function history(limit) {
    const rows = recent.slice(0,limit).map((r,i) => {
      const title = r.type === 'player' ? 'Player card' : r.type === 'compare' ? 'Compare' : 'Start / Sit';
      const text = r.names.length === 1 ? r.names[0] : r.names.slice(0,2).map(_shortName).join(' vs ') + (r.names.length > 2 ? ' +' + (r.names.length - 2) : '');
      return `<button type="button" class="wh-item" data-hub="resume:${i}"><small>${title}</small><strong>${esc(text)}</strong></button>`;
    });
    return `<div class="wh-block"><div class="wh-line"><h3>Pick up where you left off</h3>${rows.length ? btn('clear','Clear','wh-link') : ''}</div>
      ${rows.length ? '<div class="wh-recent">'+rows.join('')+'</div>' : '<p>Open a player card or compare players to find them here.</p>'}<small class="wh-sync" role="status">${activityStatus()}</small></div>`;
  }
  function resume(r) {
    if (!r) return;
    if (r.type === 'player') {
      const d = find(r.names[0]);
      if (d) openPlayerCard(d);
      else toast('Player data is unavailable. Try again after the board loads.');
    } else if (r.type === 'startsit') {
      switchPage('startsit');
      window._sstChoose(r.names, r.scoring);
    } else {
      window._cmpResume(r.names);
    }
  }
  let reopenOwnership=false;
  function card(d) {
    if (!$('cardLeagues') || !d?.n) return;
    const expandedBefore = $('cardLeagues').querySelector('details')?.open || reopenOwnership;
    reopenOwnership=false;
    const n = _rnkLgNorm(d.n);
    const rows = [];
    let count = 0;
    for (const lg of list()) {
      if (!lg.teams.some(t => t.players?.length)) continue;
      const holder = lg.teams.find(t => t.players?.some(p => _rnkLgNorm(p) === n));
      if (holder?.isMyTeam) count++;
      const status = holder?.isMyTeam ? 'My roster' : holder ? (holder.owner || 'Rostered') : 'Available';
      rows.push(`<button type="button" data-hub="league:${indexOf(lg)}"><span>${esc(lg.name || 'League')}</span><strong class="${holder?.isMyTeam?'wh-owned':holder?'':'wh-free'}">${esc(status)}</strong></button>`);
    }
    show('cardLeagues', rows.length ? `<details><summary>On my roster in ${count} of ${rows.length} leagues</summary>${rows.join('')}<small>Based on your last league sync</small></details>` : '');
    if (expandedBefore) $('cardLeagues').querySelector('details')?.setAttribute('open','');
  }
  function selectLeague(lg, scope='all') {
    _rnkLgShow = scope;
    _rnkLgSet(lg?.leagueId || '');
    write('mff_home_league:' + uid, lg ? String(lg.leagueId) : '');
    if (lg) window._mtCheckRoster?.(lg);
    refresh();
  }
  function leagues() {
    const lgs = list();
    const previous = read('mff_home_league:' + uid, null);
    const lg = previous === '' ? null : lgs.find(l => String(l.leagueId) === previous) || picked() || lgs.find(mine) || lgs[0];
    window._rnkLgCache = null;
    if (lg) {
      if (String(lg.leagueId) !== _rnkLgId || (_rnkLgShow==='mine' && !mine(lg))) _rnkLgShow = 'all';
      _rnkLgSet(lg.leagueId);
    } else if (previous === '' || !lgs.length) _rnkLgSet('');
    refresh();
  }
  function openTeam(lg, action) {
    switchPage('myteams');
    const idx = indexOf(lg);
    if (!lg || idx < 0) return;
    window._mtSwitchSource?.('sleeper');
    if (action==='lineup') window._mtOpenLeagueLineup?.(idx);
    else {
      window._mtPickLeague?.(idx);
      if (action==='matchups') window._mtOpenTool?.('matchups');
    }
  }

  function lineup(lg) {
    const year=new Date();
    if (lg?.season && +lg.season !== year.getFullYear()-(year.getMonth()===0?1:0)) return null;
    if (!mine(lg) || lg.format?.bestBall || draft() || !week() || !Array.isArray(mine(lg).starters)) return null;
    const result = window._mtHomeLineup?.(lg);
    return result?.l?.week === week() ? result : null;
  }
  const playable = d => d.n && d.t && !d._retired && !d.rm && !d.devy && /^(QB|RB|WR|TE|K|DST)$/.test(d.s);
  function projection(d) {
    const base = adjProjPpg(d);
    return window._weeklyAdjustPpg ? window._weeklyAdjustPpg(d, base, {mt:true}) : base;
  }
  let backup = null, backupAt = 0;
  function loadBackup() {
    const now = Date.now();
    if (now - backupAt < 60000) return;
    backupAt = now;
    fetch('data/game_day.json', {cache:'no-store'}).then(r=>r.ok?r.json():null).then(board=>{
      if (board?.year !== 2026 || !board.at || !board.events?.length || !window._liveScoreSnapshot) return;
      backup = {games:window._liveScoreSnapshot(board), at:board.at, sbWeek:board.week.number};
      refresh();
    }).catch(()=>{ /* the built-in schedule still works offline */ });
  }
  function playerLines(players,limit,games) {
    const rows = players.filter(playable).map(d => {
      const game = games[teamAbbr(d.t)] || window._liveGameFor?.(d);
      const score = window._liveActualFor?.(d, rankingScoringFmt);
      const projected = game && game.st !== 'pre' ? null : projection(d);
      const num = Number.isFinite(score) ? score : projected;
      return {d, num, label: Number.isFinite(score) ? 'pts' : Number.isFinite(projected) ? 'proj' : '', game};
    }).sort((a,b) => (b.num ?? -999) - (a.num ?? -999));
    return rows.slice(0,limit).map(({d,num,label,game}) =>
      `<button type="button" class="wh-player" data-hub="player:${esc(d.n)}"><span>${esc(d.n)} <small>${esc([d.s,teamAbbr(d.t),game?.tag].filter(Boolean).join(' · '))}</small></span><strong>${Number.isFinite(num)?pointLabel(num,d)+' '+label:'—'}</strong></button>`
    ).join('') || '<p>No matching players on this board.</p>';
  }
  function gameDay(lg) {
    let state = window._liveWeekState;
    const direct = state?.sbWeek === week() && Object.keys(state.games).length;
    if (!direct || Date.now()-state.at > 900000 || (Object.values(state.games).some(g=>g.st==='in') && Date.now()-state.at>120000)) {
      loadBackup();
      if (backup?.sbWeek === week() && (!direct || backup.at > state.at)) state = backup;
    }
    const games = (week() && state?.sbWeek === week()) ? state.games : {};
    const starters = mine(lg)?.starters?.filter(Boolean) || [];
    const live = Object.values(games).some(g => g.st === 'in');
    const updated = state?.at && Object.keys(games).length ? new Date(state.at).toLocaleTimeString([], {hour:'numeric',minute:'2-digit'}) : '';
    const note = !updated ? 'Schedule only · Scores unavailable'
      : state===backup ? 'Saved ' + new Date(state.at).toLocaleDateString([], {month:'short',day:'numeric'}) + ', ' + updated + ' · Kickoffs ET'
      : (Date.now()-state.at > (live?120000:900000) ? 'Last known scores · ' : live ? 'Live · ' : 'Updated ') + updated + ' · Kickoffs ET';
    const refreshNote = state!==backup && updated && live ? '<small class="wh-sync">Checking scores every 30 seconds</small>' : '';
    let html = `<div class="wh-block"><div class="wh-line"><h3>Game day · Week ${week()} · ${fmt()}</h3>${btn('check','Refresh','wh-link')}</div>
      <div class="wh-line"><div><small>${esc(note)}</small>${refreshNote}</div>${starters.length ? btn('tab',scoreTab==='games'?'My starters':'All games') : ''}</div>`;
    if (starters.length && scoreTab==='starters') {
      const roster = starters.map(n=>find(n) || D.find(p=>_rnkLgNorm(p.n)===_rnkLgNorm(n))).filter(Boolean);
      return html + playerLines(roster,roster.length,games) + (starters.length!==roster.filter(playable).length?'<p>Some starters have no match on this board.</p>':'') + '</div>';
    }
    let pairs = Object.entries(games).filter(([,g])=>g.home && g.opp);
    if (!pairs.length) {
      const teams = new Set(D.filter(playable).map(d=>teamAbbr(d.t)));
      for (const team of teams) {
        const scheduled = window.getNflScheduleForTeam?.(team)?.[week()];
        if (scheduled?.opp && scheduled.home && !scheduled.bye) pairs.push([team, {opp:scheduled.opp,st:'pre'}]);
      }
    }
    const order = {in:0,pre:1,post:2};
    pairs.sort((a,b)=>order[a[1].st]-order[b[1].st] || (a[1].kick||'').localeCompare(b[1].kick||''));
    const cards = pairs.map(([team,g])=>{
      const active = expanded === team, pre = g.st==='pre';
      const title = pre ? g.kickLbl || 'Scheduled' : g.tag;
      const detail = active ? playerLines(D.filter(d=>[team,g.opp].includes(teamAbbr(d.t))),8,games) : '';
      return `<div class="wh-game"><button type="button" data-hub="game:${esc(team)}" aria-expanded="${active}">
        <small class="${g.st==='in'?'wh-free':''}">${esc(title)} ${active?'−':'+'}</small>
        <strong>${esc(g.opp)} ${pre?'':esc(g.oppPts ?? '—')} @ ${esc(team)} ${pre?'':esc(g.pts ?? '—')}</strong>
        </button>${detail}</div>`;
    });
    html += cards.length ? '<div class="wh-games">'+cards.join('')+'</div>' : '<p>No games posted for this week.</p>';
    return html + '</div>';
  }

  let suggestions = [];
  function quickPairs(lg) {
    if (sstNames.length) return '';
    const roster = new Set((mine(lg)?.players || []).map(_rnkLgNorm));
    const pool = D.filter(d=>playable(d) && !window._liveGameFor?.(d)?.tag && window._weeklyOppFor?.(d.t)!=='BYE');
    suggestions = [];
    const buttons = ['RB','WR','QB','TE'].map(pos=>{
      const candidates = pool.filter(d=>d.s===pos);
      const own = candidates.filter(d=>roster.has(_rnkLgNorm(d.n)));
      const personal = own.length>=2;
      const pair = (personal?own:candidates).slice(0,2);
      if (pair.length<2) return '';
      const i = suggestions.push(pair.map(d=>d.n))-1;
      return `<button type="button" data-hub="pair:${i}"><small>${personal?'My roster · ':''}${pos}</small><strong>${esc(suggestions[i].map(_shortName).join(' vs '))}</strong></button>`;
    });
    return suggestions.length?'<div class="wh-line"><h3>Quick comparisons</h3></div><div class="wh-pairs">'+buttons.join('')+'</div>':'';
  }
  const modeNames = {weekly:'Weekly',redraft:'Redraft',dynasty:'Dynasty',dynastysf:'Dynasty SF',bestball:'Best ball',rookie:'Rookie',superflex:'Superflex'};
  const positions = ['FLEX','QB','RB','WR','TE','K','DST'];
  const previewSize = 9;
  let period = 'weekly', position = 'FLEX', view = 'rank', rankCount = previewSize;
  let selectedGame = '', showAll = false, gameWeek = 0, comparison = [];
  const isFlex = d => ['RB','WR','TE'].includes(d.s);
  const number = n => Number.isFinite(n) ? n.toFixed(1) : '—';
  const abbr = d => d?.t ? teamAbbr(d.t) : '';
  const schedule = d => window.getNflScheduleForTeam?.(abbr(d))?.[week()];
  const lastName = n => String(n).replace(/ (?:Jr\.?|Sr\.?|II|III|IV|V)$/i,'').split(' ').pop();
  const opp = d => {
    const g = schedule(d);
    return g?.bye ? 'BYE' : g?.opp ? (g.home ? 'vs ' : '@') + g.opp : '—';
  };
  function photo(d, side='') {
    if (!d) return '';
    const url = [d._slImg,d._hsOrig].find(u=>u && u.includes('espncdn.com/')) || d._slImg;
    if (!url) return '';
    return `<img class="home-photo ${side}" src="${esc(url)}" alt="" decoding="async" ${side?'':'loading="lazy"'} onerror="this.hidden=true">`;
  }
  function pointLabel(value,d,flex=false) {
    if (!Number.isFinite(value)) return '—';
    const color = flex && isFlex(d) ? flexFptsColor(value) : posFptsColor(value,d.s);
    return '<span class="home-points" style="--points:'+color+'">'+number(value)+'</span>';
  }
  function row(d, {rank, slot, name=d?.n, pts, game, score, empty=false, ros=false, kind='', projected, clock}) {
    const pos = d?.s, team = abbr(d);
    const live = kind === 'Live';
    const title = score ? [name, score.live ? 'Live' : score.pending ? 'Updating' : 'Final',
      Number.isFinite(score.pts) ? number(score.pts)+' scored' : 'Waiting for points',
      score.live && Number.isFinite(score.projected) && number(score.projected)+' projected finish',
      Number.isFinite(pts) && 'Original projection '+number(pts)].filter(Boolean).join(' · ') :
      live ? [name, clock, Number.isFinite(pts) ? number(pts)+' scored' : 'Waiting for points',
        number(projected)+' projected for the game'].filter(Boolean).join(' · ') : name || 'Empty slot';
    const tag = d ? 'button' : 'div';
    const text = pos==='DST' ? _shortName(name) : name;
    const secondary = game || ['FLEX','SF','W/T','W/R'].includes(slot) ? [pos,team].filter(Boolean).join(' · ') : team;
    return `<${tag} class="home-player ${slot?'preview-starter':'preview-player'}${empty?' empty':''}" ${d?'type="button" data-hub="player:'+esc(d.n)+'"':''} title="${esc(title)}">
      <span class="${slot?'preview-slot':'preview-rank'}">${esc(slot || rank)}</span>
      <span class="home-person">${photo(d)}<span><span class="preview-name">${esc(text || title)}</span>${secondary?'<small>'+esc(secondary)+'</small>':''}</span></span>
      ${!slot && !game?'<span class="home-pos">'+esc(pos)+'</span>':''}
      ${!game && !ros?'<span class="home-opp">'+esc(d?opp(d):'—')+'</span>':''}
      ${score ? `<span class="${game?'home-game-score':'home-line-score home-rank-score'}">
        <strong class="home-actual">${pointLabel(score.pts,d,!game && position==='FLEX')}</strong>${Number.isFinite(score.projected)?' <span class="home-live-proj">('+number(score.projected)+')</span>':''}</span>` :
        live ? `<span class="home-line-score home-live-score" title="${esc(title)}">
        <span class="home-live-pair"><strong>${number(pts)}</strong> <span class="home-live-proj">(${number(projected)})</span></span>
        <small>Live${clock?' · '+esc(clock):''}</small></span>` :
        kind ? `<span class="home-line-score"><strong>${pointLabel(pts,d)}</strong><small>${kind}</small></span>` :
        `<strong>${pointLabel(pts,d,!game && !slot && position==='FLEX')}</strong>`}
    </${tag}>`;
  }
  function columns(...titles) {
    return '<div class="home-player home-cols">'+titles.map(t=>'<span>'+esc(t)+'</span>').join('')+'</div>';
  }
  function pressed(group, action) {
    for (const b of group.querySelectorAll('button[data-hub]')) b.setAttribute('aria-pressed',b.dataset.hub===action);
  }
  function rankingPreview(board, pre) {
    const ros = period==='redraft' || pre;
    // Late season (app.js _rosBoardHidden, Jack 12-21): no "Rest of season" button.
    const rosBtn = $('homeRanks').querySelector('[data-hub="period:redraft"]');
    if (rosBtn) rosBtn.hidden = !pre && !!(window._rosBoardHidden && window._rosBoardHidden());
    const players = board.filter(d=>position==='FLEX'?isFlex(d):d.s===position);
    const shown = players.slice(0,rankCount);
    const heading = $('homeRanks');
    heading.classList.toggle('home-ros',ros);
    pressed(heading.querySelector('.home-modes'),'period:'+(ros?'redraft':'weekly'));
    show('homePositions',positions.map(p=>btn('position:'+p,p==='DST'?'D/ST':p)).join(''));
    pressed($('homePositions'),'position:'+position);
    let scored = false;
    const rows = shown.map((d,i)=>{
      const pts = ros ? adjProjPpg(d) : projection(d);
      const score = !ros && window._rankPointsDisplay(d,week(),pts);
      if (score) scored = true;
      return row(d,{rank:i+1,ros,pts,score});
    });
    const header = columns('#','Consensus · '+fmt(),'Pos',...ros?['PPG']:['Opp',scored?'Pts / Proj':'Our proj']);
    show('homeRankPreview',header+(rows.join('') || '<p class="home-note">No rankings available for this position.</p>'));
    show('homeRankMore',(players.length>rankCount ? btn('more','Show '+Math.min(15,players.length-rankCount)+' more ↓') : '')+
      (rankCount>previewSize ? btn('less','Show fewer ↑') : ''));
  }
  function scorePair(total) {
    const projection = total.projected == null ? '' :
      ` <span class="home-live-proj">(<span class="projected">${number(total.projected)}</span>)</span>`;
    return `<strong><span class="scored">${number(total.scored)}</span>${projection}</strong>`;
  }
  function teamScoreboard(name,format,totals,match) {
    if (!totals || !match?.available) {
      const info = [match?.owner && 'vs '+match.owner, format].filter(Boolean).join(' · ');
      return `<span class="home-club"><strong>${esc(name)}</strong><small>${esc(info)}</small></span>`+
        (totals ? `<span class="home-total">${scorePair(totals)}<small>${esc(totals.label)}</small></span>` : '');
    }
    const pct = match.odds;
    const status = match.final ? (pct==='Tie'?'Final · Tie':'Final') : match.note || 'Scored (proj.)';
    const odds = Number.isFinite(pct) ?
      `<span class="home-odds"><b>${pct}% win</b><span><i style="width:${pct}%"></i></span><b>${100-pct}% win</b></span>` : '';
    return `<button type="button" data-hub="matchups" class="home-contest" title="View both starting lineups">
      <span class="home-total"><span class="home-owner" title="${esc(name)}">${esc(name)}</span>${scorePair(totals)}</span>
      <small><span>${esc(format)}</span><span>${esc(status)}</span></small>
      <span class="home-rival"><span class="home-owner" title="${esc(match.owner)}">${esc(match.owner)}</span>${scorePair(match)}</span>
      ${odds}
    </button>`;
  }
  function teamPreview(lg,status) {
    if (waitingForRoster()) {
      for (const id of ['homeTeamLabel','homeTeamDate','homeSyncNotice','homeReview']) show(id,'');
      show('homeTeamPreview','<div class="home-empty" role="status">'+
        (window._mtRosterLoadError===accountId() ? 'Couldn’t load your saved leagues. Open My Teams to retry.' : 'Loading your leagues…')+'</div>');
      return;
    }
    const t = mine(lg), l = status?.l;
    const saved = lg?.savedAt && new Date(lg.savedAt);
    const updated = saved && !isNaN(saved) ? 'Synced '+saved.toLocaleDateString([],{month:'short',day:'numeric'}) : '';
    const sync = lg && window._mtRosterStatus?.(lg);
    const labelTime=sync?.busy?'Checking…':sync?.age || updated;
    if (sync?.espnUrl && sync.enabled) {
      show('homeTeamDate',esc(labelTime)+' <a class="home-sync" target="_blank" rel="noopener noreferrer" href="'+esc(sync.espnUrl)+'" title="Sync with the MFF ESPN Helper in desktop Chrome">Open ESPN ↗</a>');
      show('homeSyncNotice',sync.stale ? 'Private league · Open your league with the MFF ESPN Helper extension in desktop Chrome to sync.' : '');
    } else {
      show('homeTeamDate',sync?.enabled ? '<button class="home-sync" type="button" data-hub="syncTeam" title="'+esc('Refresh roster · '+sync.stamp)+'" aria-label="'+esc('Refresh roster · '+labelTime)+'" '+(sync.busy?'disabled':'')+'>'+esc(labelTime)+' ↻</button>' : esc(labelTime));
      const note = sync?.issue || (sync?.stale && !draft() ? 'Saved roster may be out of date' : '');
      show('homeSyncNotice',note && !sync.busy ? esc(note+(sync.issue?' · Showing saved roster':'')):'');
    }
    const league = t?.owner || lg?.name || 'Starting lineup';
    const f = lg?.format || {};
    const slots = (f.rosterPositions || []).filter(p=>!['BN','BE','BENCH','IR','TAXI','RESERVE'].includes(p));
    const scoring = f.ppr ?? 0.5;
    const label = scoring===0 ? 'Standard' : scoring===1 ? 'PPR' : scoring===0.5 ? 'Half PPR' : scoring+' PPR';
    const format = [label, f.tep>0 && 'TE +'+f.tep, f.passTd!=null && f.passTd!==4 && f.passTd+' pt pass TD',
      slots.includes('SUPER_FLEX') ? 'Superflex' : slots.filter(s=>s==='QB').length>1 ? '2QB' : f.sf && 'Superflex',
      f.bestBall ? 'Best ball' : ({dynasty:'Dynasty',keeper:'Keeper',redraft:'Redraft'})[f.type]];
    const active = l?.starters?.filter(p=>p.player) || [];
    const finals = active.filter(p=>p.final);
    const hasLive = active.some(p=>p.live);
    $('homeTeamPreview').classList.toggle('has-live',hasLive);
    const pending = finals.some(p=>!Number.isFinite(p.pts));
    const mixed = finals.length > 0 && finals.length < active.length;
    show('homeTeamLabel',lg ? teamScoreboard(league,format.filter(Boolean).join(' · '),l?.totals,l?.matchup) : 'Your starting lineup');
    if (!l?.starters?.length) {
      const text = !lg ? (list().length ? 'Choose a league above to see your starters.' : 'Connect a league to see your starting lineup.') :
        !t ? 'Choose your team in My Teams to see your starting lineup.' :
        draft() ? 'Open your roster and prepare for the draft.' : 'No current starting lineup. Review your synced roster in My Teams.';
      show('homeTeamPreview','<div class="home-empty"><strong>'+esc(text)+'</strong><p>Get weekly start/sit advice and see your projected points here.</p></div>');
      show('homeReview',btn('myteams',lg?'View league →':'Open My Teams →'));
      return;
    }
    const labels = {SUPER_FLEX:'SF',REC_FLEX:'W/T',WRRB_FLEX:'W/R',FLEX:'FLEX',DEF:'D/ST',DST:'D/ST'};
    const rows = l.starters.map(({name,player,pts,final,live,projected,tag},i)=>{
      const d = player && find(player);
      const slot = slots[i] || d?.s || '—';
      const kind = !d ? '' : final ? 'Final' : live ? 'Live' : mixed || hasLive ? 'Proj' : '';
      return row(d,{slot:labels[slot] || slot,name,pts,empty:!name,kind,projected,clock:tag});
    });
    show('homeTeamPreview',columns('Slot','Starter','Opp',hasLive?'Pts (proj)':finals.length?'Pts':'Proj')+rows.join('')+
      (pending?'<small class="home-footnote">Waiting for final stats to update the lineup total.</small>':''));
    show('homeReview',btn('lineup','Review lineup →'));
  }

  // Use the same score feed as Game day. Never pair this week's projections
  // with a game from a previous scoreboard, even while the new feed loads.
  function matchups(pool) {
    const state = window._liveWeekState;
    const games = state?.sbWeek===week() ? state.games : {};
    const pairs = new Map(Object.entries(games || {}).filter(([,g])=>g.home && g.opp));
    if (!pairs.size) {
      // The bundled ESPN venue feed provides kickoff order before live data arrives.
      const slate = window.WEATHER_2026?.weeks?.[week()] || {};
      for (const team of new Set(pool.map(abbr))) {
        const g = window.getNflScheduleForTeam?.(team)?.[week()];
        if (!g?.home || !g.opp || g.bye) continue;
        const kick = slate[team]?.away===g.opp ? slate[team].kick : null;
        const kickLbl = kick && Number.isFinite(Date.parse(kick)) ? new Date(kick).toLocaleString('en-US',{
          weekday:'short',hour:'numeric',minute:'2-digit',timeZone:'America/New_York'
        }).replace(',','') : '';
        pairs.set(team,{opp:g.opp,st:'pre',kick,kickLbl});
      }
    }
    const order = {in:0,pre:1,post:2};
    return [...pairs].sort(([,a],[,b])=>order[a.st]-order[b.st] ||
      (a.st==='post'?-1:1)*(a.kick||'~').localeCompare(b.kick||'~'));
  }
  function gamePreview(pool,pairs) {
    if (gameWeek!==week()) { selectedGame=''; gameWeek=week(); showAll=false; }
    const select = $('homeGame');
    const pair = pairs.find(([home])=>home===selectedGame) || pairs[0];
    $('homeMatch').hidden = draft();
    select.hidden = !pair;
    if (!pair) {
      show('homeGameTime','');
      show('homeGamePreview','<p class="home-note">No games posted for this week.</p>');
      show('homeGameMore','');
      return null;
    }
    const [home,g] = pair, away = g.opp;
    show('homeGame',pairs.map(([team,m])=>{
      const score = m.st==='pre'?'':' · '+(m.oppPts??'—')+' – '+(m.pts??'—');
      return '<option value="'+esc(team)+'">'+esc(m.opp+' @ '+team+score)+'</option>';
    }).join(''));
    select.value = home;
    // Include the full active fantasy pool (also K and D/ST), independently
    // of the Rankings position, search text and roster filters.
    const players = pool.filter(d=>[home,away].includes(abbr(d))).map(d=>({d,pts:projection(d)}))
      .sort((a,b)=>(b.pts??-Infinity)-(a.pts??-Infinity) || a.d.n.localeCompare(b.d.n));
    const shown = players.slice(0,showAll?players.length:previewSize).map(({d,pts})=>
      ({d,pts,score:window._rankPointsDisplay(d,week(),pts)}));
    // Final box scores can arrive before the current scoreboard is available.
    const live = g.st==='in', played = live || g.st==='post' || shown.some(p=>p.score);
    const stale = live && Date.now()-window._liveWeekState.at>120000;
    const time = played ? (stale?'Last known · ':'')+(g.tag || (live?'Live':'FINAL')) : g.kickLbl ? g.kickLbl+' ET' : 'Week '+week();
    show('homeGameTime',esc(time));
    const rows = shown.map(({d,pts,score},i)=>row(d,{rank:i+1,game:true,pts,
      score:score || (played && {live,pending:true,projected:live?null:pts})}));
    $('homeMatch').classList.toggle('home-playing',played);
    show('homeGamePreview',columns('#','Player · '+fmt(),live?'Pts (Live proj)':played?'Pts (Orig proj)':'Proj')+
      (rows.join('') || '<p class="home-note">Player data unavailable.</p>'));
    show('homeGameMore',players.length>previewSize ? btn('gameMore',showAll?'Show fewer ↑':'Show all '+players.length+' players ↓') : '');
    const lead = team=>players.find(p=>abbr(p.d)===team && p.d.s==='QB' && p.pts>0)?.d ||
      players.find(p=>abbr(p.d)===team && p.d.s!=='DST')?.d;
    const day = g.kick && new Date(g.kick);
    const heading = played ? time : day && !isNaN(day) ? day.toLocaleDateString('en-US',{weekday:'long',timeZone:'America/New_York'}) : 'Game day';
    return {home,away,heading,detail:played?(g.oppPts!=null && g.pts!=null?g.oppPts+' – '+g.pts:''):time.replace(/^[A-Za-z]{3} /,''),left:lead(away),right:lead(home)};
  }

  function poster(action,kind,label,lines,detail,player) {
    const longest = Math.max(...lines.map(s=>s.length));
    const size = Math.min(10.7, 113/longest, lines.length>=3 ? 8.4 : 11);
    return `<button class="home-poster ${kind}" type="button" data-hub="${esc(action)}">
      ${photo(player,'portrait')}<small>${esc(label)}</small>
      <strong style="--poster-size:${size.toFixed(1)}cqw">${lines.map(esc).join('<br>')}</strong>
      <span class="${detail.startsWith('+')?'home-gain':''}">${esc(detail)}</span><i aria-hidden="true">↗</i></button>`;
  }
  function features(lg,status,board,game) {
    const l = status?.l, roster = mine(lg);
    const top = pos=>board.filter(d=>d.s===pos);
    const wr = top('WR'), qb = top('QB');
    const owned = new Set((roster?.players || []).map(_rnkLgNorm));
    const myReceivers = wr.filter(d=>owned.has(_rnkLgNorm(d.n)));
    const pair = (myReceivers.length>=2 ? myReceivers : wr).slice(0,2);
    comparison = pair.map(d=>d.n);
    show('homeCompare',comparison.length===2 ?
      poster('comparePair','purple','Compare',[lastName(pair[0].n),'vs '+lastName(pair[1].n)],myReceivers.length>=2?'Your receivers':'WR matchup',pair[0]) :
      poster('compare','purple','Compare',['Compare','players'],'See the matchup',wr[0]));
    const move = l?.moves.filter(m=>m.start && m.gain>0 && owned.has(_rnkLgNorm(m.start.name))).sort((a,b)=>b.gain-a.gain)[0];
    const leader = l?.starters?.map(p=>p.player && find(p.player)).find(d=>d && d.s!=='DST');
    let advice;
    const sync=lg && window._mtRosterStatus?.(lg);
    if (draft()) {
      advice = poster('mockdraft','blue','Draft room',['Mock','draft'],'Practice your picks',wr[1]);
    } else if (sync?.stale && sync.enabled) {
      advice=poster(sync.espnUrl?'syncHelp':'syncTeam','blue','My Teams',['Check','roster'],sync.busy?'Checking…':sync.espnUrl?'How to sync ESPN':sync.issue || 'Refresh your lineup',leader);
    } else if (move && (l.empty || l.flagged.length || l.delta>=0.5)) {
      const n = move.start.name, first = n.split(' ')[0], rest = n.slice(first.length).trim();
      const title = rest ? ['Start '+first, rest] : ['Start',first];
      const detail = l.empty ? l.empty+(l.empty===1?' empty starting spot':' empty starting spots') : '+'+number(move.gain)+' pts'+(move.sit?' over '+lastName(move.sit.name):' projected');
      advice = poster('lineup','blue','Start / Sit',title,detail,find(move.start.player || n));
    } else if (l?.empty || l?.flagged.length) {
      const detail = l.empty ? l.empty+(l.empty===1?' empty starting spot':' empty starting spots') : l.flagged.length+' flagged';
      advice = poster('lineup','blue','My Teams',['Check','starters'],detail,leader);
    } else if (l?.starters?.length && l.actualPts>0 && l.delta<.5 && l.starters.every(s=>s.player)) {
      advice = poster('lineup','green','My Teams',['Lineup','looks good'],'Review your starters',leader);
    } else if (lg) {
      advice = poster('myteams','blue','My Teams',roster?['Check your','lineup']:['Choose','your team'],'Review your roster',leader || qb[0]);
    } else {
      advice = poster('quarterbacks','blue','Weekly leaders',['Top QBs','this week'],'See projected points',qb[0]);
    }
    if (waitingForRoster() && !draft()) {
      const message=window._mtRosterLoadError===accountId()?'Open My Teams to retry':'Loading your leagues…';
      advice='<div class="home-poster blue"><small>My Teams</small><strong>'+message+'</strong></div>';
    }
    show('whSummary',advice);
    show('homeKick',game ? `<button type="button" class="home-poster game" data-hub="match" aria-label="${esc(game.away+' at '+game.home+' '+game.detail+' · View player projections')}">
      ${photo(game.left,'away')}${photo(game.right,'home')}
      <small>${esc(game.heading)}</small><strong>${esc(game.away)} <em>at</em> ${esc(game.home)}</strong>
      <span>${esc(game.detail)}</span></button>` :
      draft()?poster('draftstrategy','green','Draft prep',['Draft','strategy'],'Plan your picks',qb[0]):
      poster('scores','green','NFL',['Game','day'],'View the schedule',qb[0]));
  }
  const tabs = document.querySelector('.home-tabs');
  const slides = document.querySelector('.home-features');
  function setView(key,scroll=false) {
    view = key;
    $('homeBoards').dataset.view = key;
    pressed(tabs,'view:'+key);
    if (scroll) {
      const target = tabs.offsetWidth ? tabs : $('homeBoards');
      target.scrollIntoView({block:'start'});
    }
  }
  function front(lg,lgs) {
    const wk=week(), pre=draft();
    if (waitingForRoster()) lg=null;
    if (!pre && window._weekPending && !window._weekUsingSnapshot) {
      show('homeWeek','Updating projections…');
      const progress='<p class="home-note" role="status">Loading this week’s players…</p>';
      for (const id of ['homeRankPreview','homeTeamPreview','homeGamePreview']) if (!$(id).dataset.boot) show(id,progress);
      return;
    }
    $('homeBoards').classList.toggle('home-draft',pre);
    tabs.querySelector('[data-hub="view:game"]').hidden=pre;
    if (view==='game' && pre) setView('rank');
    const select=$('homeSelect');
    show('homeSelect','<option value="">No league</option>'+lgs.map(l=>'<option value="'+indexOf(l)+'">'+esc(l.name||'League')+'</option>').join(''));
    select.hidden=!lgs.length;
    select.value=lg ? String(indexOf(lg)) : '';
    const status=lineup(lg);
    const pool=D.filter(playable);
    const pairs=pre?[]:matchups(pool);
    const dates=pairs.map(([,g])=>Date.parse(g.kick)).filter(Number.isFinite);
    const dateLabel=ms=>new Date(ms).toLocaleDateString('en-US',{month:'short',day:'numeric',timeZone:'America/New_York'});
    const datesText=dates.length ? [...new Set([dateLabel(Math.min(...dates)),dateLabel(Math.max(...dates))])].join(' – ') : '';
    show('homeWeek',esc([datesText,!pre && window._weekUsingSnapshot && 'Saved data'].filter(Boolean).join(' · ')));
    show('homeTitle',pre?'Draft room':wk?'Week '+wk:'This week');
    // The Home controls only read the public consensus lists. Leave the
    // selected rankings version, personal order, filters and edits alone.
    const consensus=versionBoards.consensus;
    const weekly=(!pre && consensus.weekly?.length?consensus.weekly:consensus.redraft).map(i=>D[i]).filter(d=>d && playable(d) && (pre || !schedule(d)?.bye));
    if(period==='redraft' && !pre && window._rosBoardHidden && window._rosBoardHidden()) period='weekly';
    const ros=period==='redraft' || pre;
    rankingPreview(ros ? consensus.redraft.map(i=>D[i]).filter(d=>d && playable(d)) : weekly,pre);
    teamPreview(lg,status);
    const game=gamePreview(pool,pairs);
    features(lg,status,weekly,game);
    $('whScores').hidden=pre;
    if(panel==='scores' && pre) panel='';
    for(const id of ['whScores','whRecent']) $(id).setAttribute('aria-expanded',panel===$(id).dataset.hub);
    $('whPanel').hidden=!panel;
    show('whPanel',panel==='scores'?gameDay(lg):panel==='recent'?history(10):'');
    show('homeContinue',!panel && recent.length?history(3):'');
  }
  $('homeGame').addEventListener('change',e=>{
    selectedGame=e.target.value;
    showAll=false;
    refresh();
  });
  slides.addEventListener('scroll',()=>{
    const center=slides.getBoundingClientRect().left+slides.clientWidth/2;
    const active=[...slides.children].find(el=>{
      const r=el.getBoundingClientRect();
      return center>=r.left && center<=r.right;
    });
    if (active) pressed(document.querySelector('.home-dots'),'poster:'+active.id);
  },{passive:true});
  function paint() {
    frame = 0;
    const lgs = list(), lg = picked();
    if ($('cardLeagues')) card(window._cardOpenD);
    if ($('pageStartSit').classList.contains('active')) show('sstSuggestions',quickPairs(lg));
    const c = recent.findIndex(r => r.type === 'compare');
    show('cmpContinue', !cmpNames.length && c>=0 ? btn('resume:'+c,'Resume · '+recent[c].names.map(_shortName).join(' vs ')) : '');
    if ($('pageHome').classList.contains('active')) return front(lg,lgs);
    if (!$('pageRankings').classList.contains('active')) return;
    const wk = week();
    const next = currentVersion==='sim27' || currentVersion==='jacks27';   // 2027 REDRAFT: no week, and 1QB / Superflex is a toggle
    show('whWeek', [next ? (currentMode==='superflex' ? 'Superflex' : '') : !draft() && wk && (window._weeklyPublishedWeek || window._weeklyScheduleWeek?.() || currentMode==='weekly') ? 'Week '+wk : '',fmt()].filter(Boolean).join(' · '));
    const waitingForWeek = !!window._weekPending && !window._renderSeq;
    $('rnkMobCtlSummary').hidden = waitingForWeek;
    show('whHeading', waitingForWeek ? 'Rankings' : next ? '2027 Redraft rankings' : (modeNames[currentMode] ? modeNames[currentMode]+' rankings' : 'Player rankings'));
    show('whSelect','<option value="">No league</option>'+lgs.map(l=>`<option value="${indexOf(l)}">${esc(l.name||'League')}</option>`).join(''));
    $('whSelect').hidden = !lgs.length;
    $('whMine').textContent=currentVersion==='mine'?'Consensus':'My ranks';
    $('whMine').hidden=next;
    $('whSelect').value = lg ? String(indexOf(lg)) : '';
    $('whScope').hidden = !lg || !lg.teams.some(t=>t.players?.length);
    $('whScope').querySelector('[data-scope=mine]').hidden = !mine(lg)?.players?.length;
    for(const b of $('whScope').querySelectorAll('button')) b.setAttribute('aria-pressed',b.dataset.scope===_rnkLgShow);
  }
  function refresh() {
    if (!frame) frame = requestAnimationFrame(paint);
  }
  $('homeSelect').addEventListener('change',e=>selectLeague(e.target.value===''?null:window._mtSavedLeagues[e.target.value]));
  $('whMine').addEventListener('click',()=>{
    const ver=currentVersion==='mine'?'consensus':'mine';
    document.querySelector('.version-tab[data-version="'+ver+'"]')?.click();
    refresh();
  });
  $('whSelect').addEventListener('change',e=>selectLeague(e.target.value===''?null:window._mtSavedLeagues[e.target.value]));
  document.addEventListener('click', e=>{
    const b = e.target.closest('.wh button[data-hub],#whScope button');
    if (!b) return;
    if (b.dataset.scope) return selectLeague(picked(),b.dataset.scope);
    const [action,...rest] = b.dataset.hub.split(':'), param = rest.join(':');
    const lg = picked();
    switch(action) {
      case 'syncHelp': setView('team',true); return;
      case 'syncTeam': if(lg) window._mtCheckRoster?.(lg,true); break;
      case 'view': setView(param); return;
      case 'poster':
        slides.scrollLeft = $(param).offsetLeft - $('whSummary').offsetLeft;
        return;
      case 'comparePair': if(comparison.length===2) window._cmpResume(comparison); break;
      case 'quarterbacks': period='weekly'; position='QB'; rankCount=previewSize; setView('rank',true); break;
      case 'match': setView('game',true); break;
      case 'gameMore': showAll=!showAll; if(!showAll) setView('game',true); break;
      case 'more': rankCount+=15; break;
      case 'less': rankCount=previewSize; setView('rank',true); break;
      case 'period': period=param; rankCount=previewSize; break;
      case 'position': position=param; rankCount=previewSize; break;
      case 'scores': case 'recent':
        panel = panel===action?'':action;
        if (panel==='scores') window._liveWeekPoke?.(true);
        break;
      case 'tab': scoreTab = scoreTab==='games'?'starters':'games'; break;
      case 'game': expanded = expanded===param?'':param; break;
      case 'check': backupAt=0; window._liveWeekPoke?.(true); toast('Checking the latest available scores'); break;
      case 'clear': clearRecent(); $('whRecent').focus({preventScroll:true}); break;
      case 'resume': resume(recent[+param]); break;
      case 'pair': if(suggestions[+param]) window._sstChoose(suggestions[+param]); break;
      case 'player': { const d=find(param); if(d) openPlayerCard(d); break; }
      case 'league':
        if (b.closest('#cardLeagues')) $('cardClose')?.click();
        selectLeague(window._mtSavedLeagues[+param]);
        if (!$('pageRankings').classList.contains('active')) switchPage('rankings');
        $('pageRankings').scrollTop=0;
        break;
      case 'matchups': case 'lineup': case 'myteams': openTeam(lg,action); break;
      case 'startsit': case 'playoffs': case 'trade': case 'mockdraft': case 'draftstrategy': case 'compare': switchPage(action); break;
    }
    refresh();
  });
  window.MffHome = {
    refresh, leagues, selectLeague, forgetActivity,
    player(d, repaint) {
      // Late stats can rebuild the entire card while a person reads ownership.
      reopenOwnership = repaint && ($('cardLeagues')?.querySelector('details')?.open ?? reopenOwnership);
      if(d?.n && !repaint) remember('player',[d.n]);
      refresh();
    },
    compare(players) {
      const names = players.filter(Boolean).map(d=>d.n);
      if (names.join('|')!==cmpNames.join('|')) remember('compare',names);
      cmpNames = names;
      refresh();
    },
    startSit(names,scoring,save) {
      sstNames=names.slice();
      if(save) remember('startsit',names,scoring);
      refresh();
    },
    navigate(page) {
      refresh();
      if(page==='home') window._liveWeekPoke?.();
      if(page==='home' || page==='myteams') window._mtCheckVisible?.();
    },
    scoresOpen:()=>$('pageHome').classList.contains('active') && panel==='scores'
  };
  document.addEventListener('mff:latedata',refresh);
  document.addEventListener('mff:weeklycore',refresh);
  restore();
  paint();
  window._whenFirebaseReady?.(()=>{
    window.firebase?.auth?.().onAuthStateChanged(user=>{
      const next = user?.uid || '';
      if(uid===next) {refresh();return;}
      uid=next;
      setView('rank');
      rankCount=previewSize;
      panel='';
      restore();
      refresh();
    });
  });
})();
