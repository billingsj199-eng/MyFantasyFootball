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
  const list = () => (window._mtSavedLeagues || []).filter(lg => lg?.leagueId && Array.isArray(lg.teams));
  const mine = lg => lg?.teams.find(t => t.isMyTeam);
  const picked = () => list().find(lg => String(lg.leagueId) === _rnkLgId);
  const indexOf = lg => (window._mtSavedLeagues || []).indexOf(lg);
  let uid = '', panel = '', frame = 0, scoreTab = 'games', expanded = '';
  let sstNames = [], cmpNames = [], recent = [];
  const opponents = new Map();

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
  function openTeam(lg, lineup=false) {
    switchPage('myteams');
    const idx = indexOf(lg);
    if (!lg || idx < 0) return;
    window._mtSwitchSource?.('sleeper');
    if (lineup) window._mtOpenLeagueLineup?.(idx);
    else window._mtPickLeague?.(idx);
  }
  // One schedule request per selected league/week, never a request per roster.
  function opponent(lg) {
    if (!lg || !week() || draft() || !mine(lg) || !window._mtHomeOpponent || !/^(espn_)?\d+$/.test(lg.leagueId)) return '';
    if (lg.season && +lg.season !== new Date().getFullYear() && new Date().getMonth() !== 0) return '';
    const k = [uid,lg.leagueId,week(),mine(lg).id].join('/');
    const existing = opponents.get(k);
    if (existing && Date.now()-existing.at < 900000) return existing.label;
    const entry = {at:Date.now(),label:''};
    opponents.set(k,entry);
    window._mtHomeOpponent(lg,week()).then(t => {
      if (!t?.owner || opponents.get(k) !== entry) return;
      entry.label = 'vs ' + t.owner;
      refresh();
    }).catch(() => {});
    return '';
  }
  function lineup(lg) {
    if (!mine(lg) || draft() || !week() || !Array.isArray(mine(lg).starters)) return null;
    const result = window._mtHomeLineup?.(lg);
    return result?.l?.week === week() ? result : null;
  }
  function summary(lg, status) {
    const active = mine(lg);
    const matchup = opponent(lg);
    const l = status?.l;
    let title, text, action, label;
    if (draft()) {
      title = 'Build your draft plan';
      text = 'Try your draft slot or explore the value of each round.';
      action = 'mockdraft'; label = 'Mock draft →';
    } else if (!lg) {
      title = list().length ? 'Choose a league' : 'Bring in your roster';
      text = list().length ? 'Select a league to check starters and available players.' : 'Get lineup alerts and find free agents in your league.';
      action = 'myteams'; label = 'My Teams →';
    } else if (!active || !l) {
      title = active ? 'Check your starters' : 'Choose your team';
      text = active ? 'No current starting lineup to check. Review your synced roster.' : 'Mark your team in My Teams to get lineup advice.';
      action = 'myteams'; label = 'View league →';
    } else if (l.empty || l.flagged.length) {
      title = l.empty ? l.empty + (l.empty===1?' empty starting spot':' empty starting spots') : l.flagged.length + (l.flagged.length===1?' starter needs attention':' starters need attention');
      text = l.flagged.join(', ') || 'Check your lineup.';
      const move = l.moves.find(m => m.start);
      if (move) text += ' Consider ' + move.start.name + '.';
      action = 'lineup'; label = 'Review lineup →';
    } else if (l.delta >= .5 && l.moves.length) {
      title = 'Potential gain of ' + l.delta + ' pts';
      const move = l.moves[0];
      text = 'Consider ' + move.start.name + (move.sit ? ' over '+move.sit.name : '') + '.';
      action = 'lineup'; label = 'Review lineup →';
    } else {
      title = 'No flagged starters';
      text = 'Check your lineup or look for available players.';
      action = 'lineup'; label = 'View lineup →';
    }
    const saved = lg?.savedAt ? new Date(lg.savedAt) : null;
    const note = [matchup, saved && !isNaN(saved) ? 'Roster as of ' + saved.toLocaleDateString([], {month:'short',day:'numeric'}) : ''].filter(Boolean).join(' · ');
    return `<div class="wh-alert ${l && status.key !== 'ok'?'attention':''}"><div>${note ? '<small>'+esc(note)+'</small>' : ''}<h2>${esc(title)}</h2><p>${esc(text)}</p></div>${btn(action,label,'wh-cta')}</div>`;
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
      `<button type="button" class="wh-player" data-hub="player:${esc(d.n)}"><span>${esc(d.n)} <small>${esc([d.s,teamAbbr(d.t),game?.tag].filter(Boolean).join(' · '))}</small></span><strong>${Number.isFinite(num)?num.toFixed(1)+' '+label:'—'}</strong></button>`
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
  function rankingPreview() {
    // Use the rendered order, including real ranks for filtered views. Never
    // expose locked players, or sort the full player pool again on Home.
    const rows = [];
    for (const row of $('tbody').rows) {
      if (row.classList.contains('premium-blur')) break;
      const d = row.dataset.devyIdx != null ? window._devyList?.[+row.dataset.devyIdx] : D[+row.dataset.idx];
      if (!d?.n || row.classList.contains('bye-row')) continue;
      const rank = row.querySelector('.myrank-num')?.textContent.trim() || rows.length+1;
      const team = d.t && teamAbbr(d.t);
      const img = row.querySelector('.player-headshot-sm')?.getAttribute('src');
      const photo = img ? '<img alt="" width="25" height="25" loading="lazy" src="'+esc(img)+'" onerror="this.hidden=true">' : '';
      rows.push('<span class="preview-player"><span class="preview-rank">'+esc(rank)+'</span>'+photo+
        '<span class="preview-name">'+esc(d.n)+'</span><span class="preview-meta">'+esc([d.s,team].filter(Boolean).join(' · '))+'</span></span>');
      if (rows.length === 5) break;
    }
    const view = [modeNames[currentMode],filter !== 'ALL' ? filter : '',currentVersion==='mine'?'My ranks':''].filter(Boolean);
    show('homeRankLabel',esc(view.join(' · ') || 'Players'));
    show('homeRankPreview',rows.join('') || '<span class="preview-note">Open rankings to view players and filters.</span>');
  }
  function teamPreview(lg,status) {
    const starters = status?.l && mine(lg)?.starters;
    if (!starters?.length) {
      const text = !lg ? 'Connect a league to see your starting lineup.' :
        !mine(lg) ? 'Choose your team to see your starting lineup.' :
        draft() ? 'Open your roster and prepare for the draft.' : 'Open your roster to check your starters.';
      show('homeTeamPreview','<span class="preview-note">'+esc(text)+'</span>');
      return;
    }
    const positions=(lg.format?.rosterPositions || []).filter(p=>!['BN','BE','BENCH','IR','TAXI','RESERVE'].includes(p));
    const labels={SUPER_FLEX:'SF',REC_FLEX:'Flex',WRRB_FLEX:'Flex',FLEX:'Flex',DEF:'DST'};
    const slots=starters.map((name,i)=>{
      const slot=positions[i] || (name && find(name)?.s) || '—';
      return '<span class="preview-starter'+(name?'':' empty')+'" title="'+esc(name || 'Empty slot')+'">'+
        '<span class="preview-slot">'+esc(labels[slot] || slot)+'</span><span class="preview-name">'+
        esc(name ? _shortName(name) : 'Empty slot')+'</span></span>';
    });
    show('homeTeamPreview','<span class="preview-lineup" aria-label="Starting lineup">'+slots.join('')+'</span>');
  }
  function front(lg,lgs) {
    const wk=week(), preseason=draft();
    show('homeWeek',preseason?'Draft season':'NFL · '+(wk?'Week '+wk:'Schedule'));
    show('homeTitle',preseason?'Draft room':'This week');
    const select=$('homeSelect');
    show('homeSelect','<option value="">No league</option>'+lgs.map(l=>'<option value="'+indexOf(l)+'">'+esc(l.name||'League')+'</option>').join(''));
    select.hidden=!lgs.length;
    select.value=lg ? String(indexOf(lg)) : '';
    const status=lineup(lg);
    show('homeTeamLabel',lg?esc(lg.name || 'My league')+(status?.l?' · Starters':''):'Leagues');
    rankingPreview();
    teamPreview(lg,status);
    show('whSummary',lg?summary(lg,status):'');
    const state=window._liveWeekState;
    const games=Object.entries(state?.games||{}).filter(([,g])=>g.home);
    const next=games.filter(([,g])=>g.st!=='post').sort(([,a],[,b])=>Number(b.st==='in')-Number(a.st==='in') || Date.parse(a.kick)-Date.parse(b.kick))[0];
    let info='';
    if (!preseason && next) {
      const [tm,g]=next;
      const live=g.st==='in';
      const stale=live && Date.now()-state.at>120000;
      const label=live?(stale?'Last known score':'Live'):'Next kickoff';
      const score=live?g.opp+' '+g.oppPts+' @ '+tm+' '+g.pts:g.opp+' @ '+tm;
      info='<small>'+label+'</small><strong>'+esc(score)+'</strong><span>'+esc(live?g.tag:(g.kickLbl||'')+' ET')+'</span>';
    }
    show('homeKick',info || '<strong>'+(preseason?'Draft prep':'Game center')+'</strong>');
    $('whScores').hidden=preseason;
    if(panel==='scores' && preseason) panel='';
    for(const id of ['whScores','whRecent']) $(id).setAttribute('aria-expanded',panel===$(id).dataset.hub);
    $('whPanel').hidden=!panel;
    show('whPanel',panel==='scores'?gameDay(lg):panel==='recent'?history(10):'');
    show('homeContinue',!panel && recent.length?history(3):'');
  }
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
    show('whWeek', [!draft() && wk && (window._weeklyPublishedWeek || window._weeklyScheduleWeek?.() || currentMode==='weekly') ? 'Week '+wk : '',fmt()].filter(Boolean).join(' · '));
    show('whHeading', (modeNames[currentMode] ? modeNames[currentMode]+' rankings' : 'Player rankings'));
    show('whSelect','<option value="">No league</option>'+lgs.map(l=>`<option value="${indexOf(l)}">${esc(l.name||'League')}</option>`).join(''));
    $('whSelect').hidden = !lgs.length;
    $('whMine').textContent=currentVersion==='mine'?'Consensus':'My ranks';
    $('whMine').hidden=currentVersion==='sim27'||currentVersion==='jacks27';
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
      case 'lineup': case 'myteams': openTeam(lg,action==='lineup'); break;
      case 'startsit': case 'trade': case 'mockdraft': case 'draftstrategy': case 'compare': switchPage(action); break;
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
    navigate(page) { refresh(); if(page==='home') window._liveWeekPoke?.(); },
    scoresOpen:()=>$('pageHome').classList.contains('active') && panel==='scores'
  };
  restore();
  paint();
  window._whenFirebaseReady?.(()=>{
    window.firebase?.auth?.().onAuthStateChanged(user=>{
      const next = user?.uid || '';
      if(uid===next) return;
      uid=next;
      opponents.clear();
      panel='';
      restore();
      refresh();
    });
  });
})();
