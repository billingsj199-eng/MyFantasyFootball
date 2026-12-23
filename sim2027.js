/* 2027 REDRAFT: the data behind the board (2026-11-21 Jack's private view; 2026-11-24 a real, editable
 * board; 2026-12-22 the site's redraft board, laid out like the others and open to visitors).
 *
 * Loaded on demand by the 2027 REDRAFT tab in the rankings Format row (_sim2027Open in app.js). The
 * board itself is the normal rankings table; app.js runs it as two versions (see "2027 REDRAFT"
 * there): `sim27` = the Sim Lab 2027 file (read-only, computed) and `jacks27` = Jack's own 2027 order
 * (his to edit, saved with the normal SAVE button). This file only
 *   - Jack: reads the private sim file (admin_sims/rankings_2027, field `csv`) and his board
 *     (admin_sims/jacks_2027: `data` = the same JSON shape as rankings/jacks-official, `prev` = the
 *     save before it), and writes both,
 *   - everyone else: reads one published copy, rankings_2027/full (premium) or rankings_2027/free
 *     (only the players inside the free cut-offs),
 *   - draws what has to be said above the table: a file preview with SAVE / DISCARD, a problem, and
 *     the empty / loading messages. In normal use there is nothing there, as on every other board.
 *     LINEUP, OPTIONS and the data line under the controls are app.js.
 * This file is public like the rest of the static site, but it contains NO ranking data. The
 * numbers and Jack's order live in Firestore. firestore.rules lets only Jack's verified Google
 * account near admin_sims (isJack()), gives rankings_2027/full to premium and /free to anyone; the
 * server makes both copies after every save (functions redraft27.js) and nobody can write them.
 * Never commit the rankings CSV/JSON to this repo: it would be public.
 *
 * Updating the sims: on the tab, OPTIONS > UPDATE SIM FILE -> choose the CSV the Sim Lab refresh wrote
 * (sim_lab\preseason2027\output\2027_inhouse_early.csv), check the preview board, then SAVE SIM FILE.
 * Updating Jack's ranks: JACK'S RANKS on the Model row, drag / tier as on any board, then the
 * page's SAVE button. Either save reaches visitors by itself.
 *
 * CSV columns read: name, pos, team, age, games, ppg26, p_bench, sf12_rank, provisional / rookie,
 * rec_pg; half-PPR ppg, total, tot_p10, tot_p90, rank, pos_rank; and when present the same six with
 * _ppr / _std suffixes (per-scoring numbers + order). For the provisional rookie class (Sim Lab
 * a15_rookies.py, placed from JM score only until the draft): jm, school, class_status,
 * implied_round, p_drafted. Unknown columns are ignored.
 *
 * API: window.MFFSim2027.mount(containerEl, {
 *          viewer() = asked once the sign-in is known: 'admin' (Jack) | 'full' (premium) | 'free',
 *          onRows(rows|null, {perFmt, preview, facts, pending, error}), onJacks({exists,data,updatedAt}|{error}),
 *          onShared(rows, {perFmt, facts, tier, jacksAt, data, refused}) = a visitor's copy,
 *          onSaved() = the sim file was saved, hasRows() = keep what is on screen while it is read again,
 *          holdFeed() = Jack has unsaved edits, wait = ms before a visitor is told it isn't loading})
 *      .unmount() / .setView('sims'|'jacks', problemText) / .openFile() / .resumeFeed()
 *      .saveJacks(json) -> Promise<updatedAt | false>   (false = declined the newer-save warning)
 */
(function () {
  'use strict';
  var ADMIN_EMAILS = ['billingsj199@gmail.com']; // shown-or-hidden only; the real lock is firestore.rules
  var COLL = 'admin_sims', DOC = 'rankings_2027', JACKS_DOC = 'jacks_2027', SHARED = 'rankings_2027';
  var MAX_CSV_BYTES = 900000; // a Firestore document tops out near 1 MB

  var CSS = [
    '.s27-bar{display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding:8px 2rem 10px;font-family:"DM Sans",sans-serif}',
    '.s27-bar[hidden],.s27-bar [hidden]{display:none!important}',
    '.s27-bar *{box-sizing:border-box}',
    '.s27-tag{font-size:.6875rem;font-weight:700;letter-spacing:.04em;text-transform:uppercase;padding:2px 8px;border-radius:4px;white-space:nowrap}',
    '.s27-tag.prev{color:var(--red);background:rgba(239,68,68,.12);border:1px solid rgba(239,68,68,.4)}',
    '.s27-btn{padding:3px 9px;font-family:"DM Sans",sans-serif;font-weight:600;text-transform:uppercase;font-size:.6875rem;letter-spacing:.04em;border-radius:4px;cursor:pointer;border:1px solid var(--accent);background:transparent;color:var(--accent);white-space:nowrap;min-height:26px}',
    '.s27-btn.go{border-color:#22c55e;color:#22c55e}',
    '.s27-btn.no{border-color:var(--border-strong);color:var(--text2)}',
    '.s27-btn:disabled{opacity:.45;cursor:default}',
    '.s27-msg{font-size:.75rem;line-height:1.4;color:var(--text2)}',
    '.s27-msg:empty{display:none}',
    '.s27-msg.err{color:var(--red)}',
    '.s27-empty{width:100%;padding:2.5rem 1rem;text-align:center;color:var(--text2);font-size:.85rem;line-height:1.5}',
    '.s27-empty b{display:block;color:var(--text);font-size:.95rem;margin-bottom:4px}',
    /* Rookie class chip on the Proj PPG cell: JM = pre-draft, placed from JM score only; JM+ = final JM with the pick and landing spot. */
    '.s27-stage{display:inline-block;margin-left:5px;padding:0 4px;border-radius:3px;font-family:"DM Sans",sans-serif;font-size:.5625rem;font-weight:700;letter-spacing:.04em;line-height:1.55;vertical-align:middle;color:var(--text2);border:1px solid var(--border-strong)}',
    '.s27-stage.pre{color:var(--accent);border:1px dashed rgba(245,158,11,.6)}',
    /* While the 2027 board is on (body.sim2027-on, set by _sim2027Open in app.js): the columns with
       no 2027 meaning (SOS, P-SOS) and the STATS views other than FANTASY are hidden (they are this
       season's). The reference column (Cons) stays: it carries the other 2027 model's rank (SIM on
       Jack's board, JACK'S on the sim board). */
    'body.sim2027-on #pageRankings .rnk-statmode-btn:not([data-rnkstatmode="fantasy"]),' +
    'body.sim2027-on #pageRankings #psosHeader,body.sim2027-on #pageRankings td.psos-cell,' +
    'body.sim2027-on #pageRankings #ppsosHeader,body.sim2027-on #pageRankings td.ppsos-cell{display:none!important}',
    /* Sim board with no file (not saved / locked / loading): the message instead of the table. */
    'body.sim2027-on.s27-nodata #pageRankings .table-wrap,body.sim2027-on.s27-nodata #pageRankings #empty{display:none!important}',
    '@media (max-width:600px){.s27-bar{padding:8px 10px 10px}}'
  ].join('\n');

  var HTML =
    '<div class="s27-bar" hidden>' +
      '<span class="s27-tag prev" data-s="previewTag" hidden>Preview, not saved</span>' +
      '<span class="s27-msg" data-s="msg"></span>' +
      '<span class="s27-msg err" data-s="problem"></span>' +
      '<input type="file" data-s="file" accept=".csv,text/csv" hidden aria-label="Sim Lab rankings file">' +
      '<button type="button" class="s27-btn go" data-s="btnSave" hidden>Save sim file</button>' +
      '<button type="button" class="s27-btn no" data-s="btnDiscard" hidden>Discard</button>' +
      '<div class="s27-empty" data-s="empty" hidden><b data-s="emptyTitle"></b><span data-s="emptyBody"></span></div>' +
    '</div>';

  var root = null, db = null, mountId = 0, opts = {}, stopFeed = null, slow = 0;
  var state = null;
  // view: which 2027 model is on screen ('sims' | 'jacks'); empty: the message instead of a table;
  // problem: app.js's line on Jack's board; own: Jack himself, whose own board always has rows.
  function fresh() { return { rows: [], saved: null, pending: null, meta: null, view: 'sims', empty: null, problem: '', own: false }; }
  // Jack's 2027 doc as this tab last read or wrote it (newer-save check on the next save).
  var jacksBase = { updatedAt: '' };
  function $(k) { return root ? root.querySelector('[data-s="' + k + '"]') : null; }

  function currentUser() { try { return (window.firebase && firebase.auth) ? firebase.auth().currentUser : null; } catch (e) { return null; } }
  function isAdminUser(u) {
    return !!(u && u.email && u.emailVerified === true && ADMIN_EMAILS.indexOf(u.email.toLowerCase()) !== -1);
  }

  // ---------- CSV ----------
  function parseCsv(text) {
    var rows = [], row = [], cur = '', inQ = false, i, c;
    text = text.replace(/^﻿/, '');
    for (i = 0; i < text.length; i++) {
      c = text[i];
      if (inQ) {
        if (c === '"') { if (text[i + 1] === '"') { cur += '"'; i++; } else inQ = false; }
        else cur += c;
      } else if (c === '"') inQ = true;
      else if (c === ',') { row.push(cur); cur = ''; }
      else if (c === '\n' || c === '\r') {
        if (c === '\r' && text[i + 1] === '\n') i++;
        row.push(cur); cur = '';
        if (row.length > 1 || row[0] !== '') rows.push(row);
        row = [];
      } else cur += c;
    }
    if (cur !== '' || row.length) { row.push(cur); rows.push(row); }
    return rows;
  }
  function num(v) { if (v === '' || v == null) return null; var n = Number(v); return isFinite(n) ? n : null; }
  function truthy(v) { if (v == null) return false; var s = String(v).trim().toLowerCase(); return !(s === '' || s === '0' || s === '0.0' || s === 'false' || s === 'no' || s === 'nan'); }
  // One scoring's six numbers ('' = the half-PPR base columns, '_ppr' / '_std').
  function fmtCols(o, sfx) {
    return { ppg: num(o['ppg' + sfx]), total: num(o['total' + sfx]), p10: num(o['tot_p10' + sfx]), p90: num(o['tot_p90' + sfx]),
      rank: num(o['rank' + sfx]), posRank: num(o['pos_rank' + sfx]), blend: num(o['blend' + sfx]),
      vor: num(o['base_vor' + sfx]), score: num(o['score' + sfx]) };
  }
  // Fill any missing ranks of one scoring from its season total so every order is complete.
  function fillRanks(out, k) {
    var have = out.filter(function (p) { return p.fmt[k]; });
    have.slice().sort(function (a, b) { return (b.fmt[k].total || 0) - (a.fmt[k].total || 0); })
      .forEach(function (p, i) { if (p.fmt[k].rank == null) p.fmt[k].rank = i + 1; });
    ['QB', 'RB', 'WR', 'TE'].forEach(function (pos) {
      have.filter(function (p) { return p.pos === pos; })
        .sort(function (a, b) { return a.fmt[k].rank - b.fmt[k].rank; })
        .forEach(function (p, i) { if (p.fmt[k].posRank == null) p.fmt[k].posRank = i + 1; });
    });
  }

  // Turns the Sim Lab CSV into rows: { name, pos, team, age, games, prev (ppg26), bench, sfRank,
  // rookie, recPg, fmt: { half, ppr|null, std|null } } plus, for the provisional rookie class,
  // { jm, school, cls (class_status), rd (implied_round), pDraft }. perFmt = the file has PPR and STD columns.
  function toRows(csvText) {
    var t = parseCsv(csvText);
    if (t.length < 2) throw new Error('The file has no rows.');
    var head = t[0].map(function (h) { return h.trim(); });
    ['name', 'pos', 'total'].forEach(function (k) {
      if (head.indexOf(k) === -1) throw new Error('This doesn\'t look like the Sim Lab rankings file (no "' + k + '" column).');
    });
    var has = function (k) { return head.indexOf(k) !== -1; };
    var perFmt = has('ppg_ppr') && has('total_ppr') && has('ppg_std') && has('total_std');
    var out = [];
    for (var r = 1; r < t.length; r++) {
      var o = {};
      for (var c = 0; c < head.length; c++) o[head[c]] = t[r][c];
      var name = String(o.name || '').trim();
      if (!name) continue;
      var prov = truthy(o.provisional) || truthy(o.rookie) || /provisional/i.test(name) || /provisional/i.test(o.status || '');
      var fmt = { half: fmtCols(o, ''), ppr: null, std: null };
      if (perFmt) {
        var pp = fmtCols(o, '_ppr'), ps = fmtCols(o, '_std');
        if (pp.total != null || pp.ppg != null) fmt.ppr = pp;
        if (ps.total != null || ps.ppg != null) fmt.std = ps;
      }
      out.push({
        name: name.replace(/\s*[\[(]?\s*provisional\s*[\])]?\s*/i, ' ').trim(),
        pos: String(o.pos || '').trim().toUpperCase(),
        team: String(o.team || '').trim(),
        games: num(o.games), prev: num(o.ppg26), age: num(o.age),
        bench: num(o.p_bench), sfRank: num(o.sf12_rank), recPg: num(o.rec_pg),
        rookie: prov, fmt: fmt,
        sfBlend: num(o.blend_sf), skill: num(o.skill), risk: num(o.risk), upside: num(o.upside),
        sfVor: num(o.base_vor_sf), sfScore: num(o.score_sf), tilt: num(o.tilt),
        context: { year: num(o.nfl_year), priorJM: num(o.prior_jm), games: num(o.prior_games),
          deal: o.deal_label, dealAt: o.deal_at, save: num(o.cap_save), dead: num(o.cap_dead),
          flag: o.health_watch, healthAt: o.health_at, form: num(o.late_delta), share: num(o.late_share),
          snaps: num(o.snap_delta), routes: num(o.routes_pg), why: o.why,
          gain: num(o.gain), loss: num(o.loss) },
        pick: o.pick === 'U' ? 'U' : num(o.pick), pickSource: String(o.pick_source || ''),
        week: num(o.through_week), jmAt: String(o.jm_at || ''), picksAt: String(o.picks_at || ''),
        stage: String(o.board_stage || ''), curve: o.rookie_method === 'curve',
        jm: num(o.jm), school: String(o.school || '').trim(), cls: String(o.class_status || '').trim(),
        rd: String(o.implied_round || '').trim(), pDraft: num(o.p_drafted)
      });
    }
    if (!out.length) throw new Error('No players found in the file.');
    ['half', 'ppr', 'std'].forEach(function (k) { fillRanks(out, k); });
    return { rows: out, perFmt: perFmt };
  }

  // ---------- above the table ----------
  // What the rows were built from, for app.js's data line.
  function facts(isPreview) {
    var first = state.rows[0] || {}, meta = state.meta || {};
    return { stage: { pre_fa: 'before free agency', post_fa: 'after free agency', post_draft: 'after the draft' }[first.stage] || '',
      week: first.week, picksAt: first.picksAt, jmAt: String(first.jmAt || '').slice(0, 10),
      savedAt: meta.savedAt || '', fileName: meta.fileName || '', fileDate: meta.fileDate || null, preview: !!isPreview };
  }
  function showData(parsed, meta, isPreview) {
    if (!root) return;
    state.rows = parsed.rows; state.meta = meta;
    state.empty = null;
    draw();
    if (opts.onRows) opts.onRows(parsed.rows, { perFmt: parsed.perFmt, preview: !!isPreview, facts: facts(isPreview) });
  }
  // flag: true = still reading the saved file (not an answer yet); 'error' = it could not be read.
  // Either way app.js keeps Jack's board view-only: it needs the file to place the 2027-only players.
  function showEmpty(title, body, flag) {
    if (!root) return;
    state.rows = [];
    state.empty = { title: title, body: body };
    draw();
    if (opts.onRows) opts.onRows(null, { pending: flag === true, error: flag === 'error' });
  }
  // Nothing to say = nothing above the table. The big message replaces the table, except on Jack's
  // board for Jack: that always has rows, so a problem there is one line above it.
  function draw() {
    if (!root) return;
    var on = !!state.empty && !(state.own && state.view === 'jacks'), pre = !!state.pending;
    $('empty').hidden = !on;
    $('emptyTitle').textContent = on ? state.empty.title : '';
    $('emptyBody').textContent = on ? state.empty.body : '';
    $('problem').textContent = state.view === 'jacks' ? state.problem : '';
    $('previewTag').hidden = $('btnSave').hidden = $('btnDiscard').hidden = !pre;
    root.hidden = !(on || pre || $('msg').textContent || $('problem').textContent);
  }
  function setMsg(text, kind) {
    clearTimeout(slow);
    var m = $('msg'); if (!m) return;
    m.textContent = text || ''; m.className = 's27-msg' + (kind ? ' ' + kind : '');
    draw();
  }
  // The answer to something he just did: gone by itself, or (a problem) until he has read it.
  function tell(text, bad) {
    if (bad && typeof window.mffAlert === 'function') window.mffAlert(text);
    else if (typeof window.toast === 'function') window.toast(text);
    else setMsg(text, bad ? 'err' : '');
  }
  var NO_SAVED = ['No 2027 sim file saved yet.', 'Press OPTIONS › UPDATE SIM FILE and choose sim_lab\\preseason2027\\output\\2027_inhouse_early.csv. Jack\'s own 2027 board is under JACK\'S RANKS.'];

  // ---------- data ----------
  function loadSaved() {
    var my = mountId;
    if (!db) return;
    if (stopFeed) stopFeed();
    // Only confirmed server snapshots can place players on a saved board.
    stopFeed = db.collection(COLL).doc(DOC).onSnapshot({ includeMetadataChanges: true }, function (snap) {
      if (my !== mountId || !root) return;
      if (snap.metadata && (snap.metadata.fromCache || snap.metadata.hasPendingWrites)) {
        // Normal for a moment; only worth a line when the answer stays away.
        clearTimeout(slow);
        if (!state.pending) slow = setTimeout(function () { setMsg('Waiting for the server to confirm the latest projections…'); }, 4000);
        return;
      }
      clearTimeout(slow);
      if (!state.pending && !state.deferred) setMsg('');
      if (!snap.exists) { state.saved = null; if (!state.pending) showEmpty(NO_SAVED[0], NO_SAVED[1]); return; }
      var d = snap.data();
      if (state.saved && d.savedAt === state.saved.savedAt && d.csv === state.saved.csv) return;
      state.saved = d;
      if (state.pending) return; // a file preview is on screen; don't replace it
      if (state.rows.length && opts.holdFeed && opts.holdFeed()) {
        state.deferred = true;
        setMsg('New projections received. They’ll load once you save your ranking edits.');
        return;
      }
      try { showData(toRows(d.csv || ''), d, false); }
      catch (e) { showEmpty('The saved file couldn\'t be read.', e.message, 'error'); }
    }, function (e) {
      if (my !== mountId || !root || state.pending) return;
      setMsg('');
      if (e && e.code === 'permission-denied') {
        showEmpty('The 2027 rankings database is locked for this account.',
          'The admin_sims rule in firestore.rules hasn\'t been deployed yet. You can still preview a file with OPTIONS › UPDATE SIM FILE.', 'error');
      } else {
        showEmpty('Couldn\'t load the 2027 rankings.', (e && e.message) || 'Check your connection and try again.', 'error');
      }
    });
  }

  // Jack's 2027 board. Read from the server, never the offline cache: app.js lets him edit and
  // save only after this answers, so a stale or empty cache can't be saved over the real board.
  function jacksRef() { return db.collection(COLL).doc(JACKS_DOC); }
  function loadJacks() {
    var my = mountId;
    if (!db || !opts.onJacks) return;
    jacksRef().get({ source: 'server' }).then(function (snap) {
      if (my !== mountId || !root) return;
      var d = snap.exists ? snap.data() : null;
      // Unsaved edits stay on screen (app.js), so the next save is still checked against the save they started from.
      if (!(opts.holdFeed && opts.holdFeed())) jacksBase = { updatedAt: (d && d.updatedAt) || '' };
      opts.onJacks(d && d.data ? { exists: true, data: d.data, updatedAt: d.updatedAt || '' } : { exists: false });
    }).catch(function (e) {
      if (my !== mountId || !root) return;
      opts.onJacks({ error: e && e.code === 'permission-denied' ? 'locked for this account' : e && e.code === 'unavailable' ? 'offline' : ((e && e.message) || 'unknown error') });
    });
  }
  // Writes Jack's 2027 board and reads it back from the server. Resolves the new updatedAt, or
  // false when a newer save from another tab / device was found and he chose not to replace it.
  function saveJacks(json) {
    var u = currentUser();
    if (!db || !isAdminUser(u)) return Promise.reject(new Error('The admin sign-in is needed to save.'));
    if (new Blob([json]).size > 450000) return Promise.reject(new Error('The board is too large to save.'));
    var ref = jacksRef(), at = new Date().toISOString();
    return ref.get({ source: 'server' }).then(function (snap) {
      var cur = snap.exists ? snap.data() : null;
      var cloudAt = (cur && cur.updatedAt) || '';
      if (cloudAt && cloudAt !== jacksBase.updatedAt) {
        var ask = "SAFETY CHECK: Jack's 2027 board was saved from another tab or device at " + new Date(cloudAt).toLocaleString() +
          '.\n\nSaving now REPLACES that newer save with what is on screen here. Overwrite it?';
        var yes = (typeof window.mffConfirm === 'function') ? window.mffConfirm(ask) : Promise.resolve(window.confirm(ask));
        return Promise.resolve(yes).then(function (okay) { return okay ? cur : false; });
      }
      return cur;
    }).then(function (cur) {
      if (cur === false) return false;
      var doc = { data: json, season: 2027, updatedAt: at, updatedBy: u.email,
        prev: (cur && cur.data) || null, prevAt: (cur && cur.updatedAt) || null };   // one step of undo, kept in the doc
      return ref.set(doc).then(function () { return ref.get({ source: 'server' }); }).then(function (ver) {
        if (!ver.exists || ver.data().updatedAt !== at) throw new Error('the save was not confirmed by the server, check the connection and save again');
        jacksBase = { updatedAt: at };
        return at;
      });
    });
  }

  // ---------- visitors ----------
  // One read of the published copy. Premium the server can't confirm gets the free one and a line about it.
  function loadShared(full) {
    var my = mountId, refused = false, here = function () { return my === mountId && !!root; };
    var read = function (id) { return db.collection(SHARED).doc(id).get(); };
    var got = !full ? read('free') : read('full').catch(function (e) {
      if (!e || e.code !== 'permission-denied') throw e;
      refused = true;
      return read('free');
    });
    got.then(function (snap) {
      if (!here()) return;
      var d = snap.exists ? snap.data() : null;
      if (!d) { noShared('The 2027 rankings aren\'t up yet.', 'Check back soon.'); return; }
      var parsed = toRows(d.csv || ''), data = JSON.parse(d.data || '{}');
      clearTimeout(slow);
      state.rows = parsed.rows; state.meta = { savedAt: d.simAt }; state.empty = null;
      setMsg(refused ? 'We couldn\'t confirm your premium, so this is the free version. Reload the page, or sign out and back in.' : '');
      opts.onShared(parsed.rows, { perFmt: parsed.perFmt, facts: facts(false), tier: d.tier, jacksAt: d.jacksAt || '', data: data, refused: refused });
    }).catch(function (e) {
      console.warn('[2027] visitor copy:', e);
      if (here()) noShared();
    });
  }
  // Read again with rows from earlier in the visit still on screen: those stay.
  function noShared(title, body) {
    clearTimeout(slow);
    if (opts.hasRows && opts.hasRows()) return;
    showEmpty(title || 'Couldn\'t load the 2027 rankings.', body || 'Check your connection and reload the page.', 'error');
  }

  function onFile() {
    var f = this.files && this.files[0];
    if (!f) return;
    var rd = new FileReader();
    rd.onload = function () {
      if (!root) return;
      try {
        var text = String(rd.result);
        var parsed = toRows(text);
        var bytes = new Blob([text]).size;
        if (bytes > MAX_CSV_BYTES) throw new Error('The file is too large to save (' + Math.round(bytes / 1024) + ' KB; the limit is ' + Math.round(MAX_CSV_BYTES / 1024) + ' KB).');
        state.pending = { csv: text, fileName: f.name, fileDate: f.lastModified || null, rowCount: parsed.rows.length };
        var canSave = !!db && isAdminUser(currentUser());
        $('btnSave').disabled = !canSave;
        setMsg('Previewing ' + parsed.rows.length + ' rows from ' + f.name + '. ' + (canSave ? 'Nothing is saved until you press SAVE SIM FILE.' : 'Saving needs the admin sign-in and the database.'));
        showData(parsed, state.pending, true);
      } catch (e) {
        $('file').value = '';   // so the same file can be picked again once it is fixed
        tell(e.message, true);
      }
    };
    rd.onerror = function () { tell('Couldn\'t read that file.', true); };
    rd.readAsText(f);
  }
  function onDiscard() {
    state.deferred = false;
    state.pending = null; $('file').value = ''; setMsg('');
    if (state.saved) { try { showData(toRows(state.saved.csv || ''), state.saved, false); } catch (e) { showEmpty('The saved file couldn\'t be read.', e.message); } }
    else if (db) loadSaved();
    else showEmpty(NO_SAVED[0], NO_SAVED[1]);
  }
  function onSave() {
    var p = state.pending, btn = $('btnSave'), u = currentUser(), my = mountId;
    if (!p || !db || !isAdminUser(u)) return;
    btn.disabled = true; setMsg('Saving…');
    var doc = { csv: p.csv, fileName: p.fileName, fileDate: p.fileDate, rowCount: p.rowCount, savedAt: new Date().toISOString(), savedBy: u.email };
    db.collection(COLL).doc(DOC).set(doc).then(function () {
      if (my !== mountId || !root) return;
      state.saved = doc; state.pending = null; $('file').value = ''; setMsg('');
      showData(toRows(doc.csv), doc, false);
      tell('2027 sim file saved: ' + doc.rowCount + ' players');
      if (opts.onSaved) opts.onSaved();
    }).catch(function (e) {
      if (my !== mountId || !root) return;
      btn.disabled = false;
      setMsg(e && e.code === 'permission-denied'
        ? 'Not saved: the admin_sims database rule isn\'t deployed yet, or this account isn\'t the admin.'
        : 'Not saved: ' + ((e && e.message) || 'unknown error'), 'err');
    });
  }

  function mount(container, o) {
    if (!container) return;
    unmount();
    if (!document.getElementById('s27Style')) {
      var st = document.createElement('style'); st.id = 's27Style'; st.textContent = CSS; document.head.appendChild(st);
    }
    mountId++;
    state = fresh();
    opts = o || {};
    container.innerHTML = HTML;
    root = container.querySelector('.s27-bar');
    $('file').addEventListener('change', onFile);
    $('btnDiscard').addEventListener('click', onDiscard);
    $('btnSave').addEventListener('click', onSave);

    state.own = !!opts.own;
    if (!(opts.hasRows && opts.hasRows())) showEmpty('Loading the 2027 rankings…', '', true);
    if (!state.own && opts.wait) slow = setTimeout(function () { noShared(); }, opts.wait);
    var my = mountId;
    whenKnown(function () {
      if (my !== mountId || !root) return;
      var who = opts.viewer();
      state.own = who === 'admin';
      if (!state.own) {
        if (db) loadShared(who === 'full'); else noShared();
        return;
      }
      clearTimeout(slow);
      if (!db) {
        showEmpty('The database isn\'t available right now.', 'Reload the site and open 2027 REDRAFT again. You can still preview a file with OPTIONS › UPDATE SIM FILE.', 'error');
        if (opts.onJacks) opts.onJacks({ error: 'database not available' });
        return;
      }
      loadSaved();
      loadJacks();
    });
  }
  // Runs cb once the database is there and the sign-in is known (a restored one takes a moment), after
  // the site's own sign-in listener.
  function whenKnown(cb) {
    var go = function () {
      var auth = null, stop = null, done = false;
      try { db = firebase.firestore(); auth = firebase.auth(); } catch (e) { db = null; }
      if (!db || !auth) { cb(); return; }
      stop = auth.onAuthStateChanged(function () {
        if (done) return;
        done = true;
        setTimeout(function () { if (stop) stop(); cb(); }, 0);
      });
    };
    if (typeof window._whenFirebaseReady === 'function') window._whenFirebaseReady(go); else go();
  }
  function unmount() {
    mountId++;
    clearTimeout(slow);
    if (stopFeed) { stopFeed(); stopFeed = null; }
    if (root && root.parentNode) root.parentNode.innerHTML = '';
    root = null; state = fresh(); opts = {};
  }
  // app.js: which 2027 model is on screen, and what is wrong with Jack's board ('' = nothing).
  function setView(view, problem) {
    if (!root || !state) return;
    state.view = view === 'jacks' ? 'jacks' : 'sims';
    state.problem = problem || '';
    draw();
  }
  // OPTIONS > UPDATE SIM FILE.
  function openFile() { if (root && state.own) $('file').click(); }

  function resumeFeed() {
    if (root && state.deferred && !state.pending && state.saved) {
      state.deferred = false;
      setMsg('');
      try { showData(toRows(state.saved.csv || ''), state.saved, false); }
      catch (e) { setMsg('Unable to load the new projections. Open 2027 REDRAFT again.', 'err'); }
    }
  }
  window.MFFSim2027 = { mount: mount, unmount: unmount, setView: setView, openFile: openFile, saveJacks: saveJacks, resumeFeed: resumeFeed };
})();
