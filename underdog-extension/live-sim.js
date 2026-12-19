/* MFF Underdog Helper - LIVE tab (v0.19.0, 2026-12-19)
 *
 * Jack: "add the sims onto it and have it update live like our mff site now so I can
 * see in real time ... my team advancing".
 *
 * For every playoff group Jack has a team in (Round 2+ of any best-ball tournament),
 * this simulates the rest of the week and shows each team's chance to advance (or to
 * win a final), re-run as games move.
 *
 * Inputs (no new permissions):
 *  - Groups: injected.js gpPull ("Pull my playoff groups") - every entry's roster in
 *    each of Jack's groups, read from the Underdog pages he is signed in to. Stored in
 *    chrome.storage.local 'mff_live_groups'.
 *  - Pre-game projection per player: the site's Sim Lab export (sim_proj_2026.json,
 *    weeks[wk][name][0] = half PPR = Underdog scoring) via background 'mff-live-proj'.
 *  - Live: NFL scoreboard + per-player half-PPR totals (the site's fallback feeds) via
 *    background 'mff-live-board' / 'mff-live-stats'.
 *  - Remaining points during a game: the site's own live model, ported from app.js
 *    _liveProjectedPoints (liveModel table + the late-game trees in
 *    data/live_situations.js), width = liveVar (sd = sqrt(c0 + c1*rem^2)), same-game
 *    links = liveCorr. Nothing here changes a sim number; see LIVE_MODEL_NOTES below.
 *
 * Sim: N draws per player (shared by every roster he is on, like Sim Lab's THIS WEEK),
 * remaining points ~ gamma(mean, sd) through a Gaussian copula with a one-factor
 * same-game link (QB <-> his receivers / backs, the two QBs of a game), best-ball
 * lineup per draw (QB, 2 RB, 3 WR, TE, FLEX; superflex: QB, 2 RB, 2 WR, TE, FLEX, SF),
 * place in the group per draw. Fixed random numbers per player/week, so the numbers
 * only move when the games do.
 */
(function () {
  'use strict';
  if (window.__mffLiveLoaded) return;
  window.__mffLiveLoaded = true;

  // ------------------------------------------------------------------ names
  function norm(n) {
    let s = String(n || '').toLowerCase().trim();
    for (const suf of [' jr.', ' jr', ' sr.', ' sr', ' iii', ' ii', ' iv', ' v']) {
      if (s.endsWith(suf)) s = s.slice(0, -suf.length).trim();
    }
    s = s.replace(/['\u2019`]/g, '').replace(/[.,]/g, '').replace(/-/g, ' ');
    return s.replace(/\s+/g, ' ').trim();
  }
  const ALIAS_PAIRS = [
    ['kenneth gainwell', 'kenny gainwell'], ['kenneth walker', 'ken walker'], ['cameron ward', 'cam ward'],
    ['chigoziem okonkwo', 'chig okonkwo'], ['marquise brown', 'hollywood brown'], ['joshua palmer', 'josh palmer'],
    ['dj moore', 'd j moore'], ['gabriel davis', 'gabe davis'], ['joshua downs', 'josh downs'],
    ['nathaniel dell', 'tank dell'], ['devonta smith', 'devonta smith'], ['hunter henry', 'hunter henry'],
  ];
  const ALIASES = Object.create(null);
  for (const [a, b] of ALIAS_PAIRS) {
    if (a === b) continue;
    (ALIASES[a] || (ALIASES[a] = [])).push(b);
    (ALIASES[b] || (ALIASES[b] = [])).push(a);
  }
  function lookup(map, key) {
    if (!map) return undefined;
    if (map[key] !== undefined) return map[key];
    const alts = ALIASES[key];
    if (alts) for (const a of alts) if (map[a] !== undefined) return map[a];
    return undefined;
  }
  const TEAM_FIX = { WSH: 'WAS', JAC: 'JAX', LA: 'LAR', OAK: 'LV', SD: 'LAC' };
  const fixTeam = (t) => { const a = String(t || '').toUpperCase(); return TEAM_FIX[a] || a; };
  const FULL_TO_ABBR = {
    'arizona cardinals': 'ARI', 'atlanta falcons': 'ATL', 'baltimore ravens': 'BAL', 'buffalo bills': 'BUF',
    'carolina panthers': 'CAR', 'chicago bears': 'CHI', 'cincinnati bengals': 'CIN', 'cleveland browns': 'CLE',
    'dallas cowboys': 'DAL', 'denver broncos': 'DEN', 'detroit lions': 'DET', 'green bay packers': 'GB',
    'houston texans': 'HOU', 'indianapolis colts': 'IND', 'jacksonville jaguars': 'JAX', 'kansas city chiefs': 'KC',
    'las vegas raiders': 'LV', 'los angeles chargers': 'LAC', 'los angeles rams': 'LAR', 'miami dolphins': 'MIA',
    'minnesota vikings': 'MIN', 'new england patriots': 'NE', 'new orleans saints': 'NO', 'new york giants': 'NYG',
    'new york jets': 'NYJ', 'philadelphia eagles': 'PHI', 'pittsburgh steelers': 'PIT', 'san francisco 49ers': 'SF',
    'seattle seahawks': 'SEA', 'tampa bay buccaneers': 'TB', 'tennessee titans': 'TEN', 'washington commanders': 'WAS',
  };
  const POS_CODE = { QB: 0, RB: 1, FB: 1, WR: 2, TE: 3 };
  const esc = (s) => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

  // ------------------------------------------------- site live model (ported)
  // parseScoreboard = app.js _liveWeek parseScoreboard (same f, tag, margin, possession
  // and timeout fields the late-game trees read).
  function kickLbl(iso) {
    try {
      const d = new Date(iso);
      if (isNaN(d)) return '';
      return new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', weekday: 'short', hour: 'numeric', minute: '2-digit' })
        .format(d).replace(',', '').replace(':00', '').replace(' AM', 'a').replace(' PM', 'p');
    } catch (_) { return ''; }
  }
  function parseScoreboard(sb) {
    const out = {};
    for (const ev of (sb && sb.events) || []) {
      const c = ev.competitions && ev.competitions[0];
      if (!c) continue;
      const st = (c.status && c.status.type) || {};
      const nm = String(st.name || '');
      const s = st.state === 'in' ? 'in' : (st.state === 'post' || st.completed) ? 'post' : 'pre';
      const period = +(c.status && c.status.period) || 0;
      const clock = String((c.status && c.status.displayClock) || '0:00');
      const half = /HALFTIME/i.test(nm);
      let f = 0;
      if (s === 'post') f = 1;
      else if (s === 'in') {
        if (half) f = 0.5;
        else if (period >= 5) f = 0.97;
        else {
          const mm = clock.match(/^(\d+):(\d+)/);
          const left = mm ? (+mm[1] * 60 + +mm[2]) : 0;
          f = Math.min(0.99, Math.max(0.01, ((Math.max(1, period) - 1) * 900 + (900 - left)) / 3600));
        }
      }
      const comps = c.competitors || [];
      const home = comps.find((x) => x.homeAway === 'home'), away = comps.find((x) => x.homeAway === 'away');
      const abbr = (x) => fixTeam(x && x.team && x.team.abbreviation);
      const sc = (x) => (x && x.score != null && x.score !== '') ? +x.score : null;
      const h = abbr(home), a = abbr(away);
      const tag = s === 'in' ? (half ? 'HALF' : period >= 5 ? 'OT ' + clock : 'Q' + period + ' ' + clock) : s === 'post' ? 'FINAL' : '';
      const kl = kickLbl(ev.date);
      const sit = c.situation;
      const owner = (!sit || sit.possession == null) ? null : comps.find((x) =>
        String(x.id != null ? x.id : (x.team && x.team.id)) === String(sit.possession) || (x.team && x.team.abbreviation) === sit.possession);
      const offense = owner ? abbr(owner) : '';
      const mm = c.status && c.status.displayClock && String(c.status.displayClock).match(/^(\d+):(\d+)/);
      const secs = half ? 1800 : (mm && period >= 1 && period <= 4) ? (4 - period) * 900 + Number(mm[1]) * 60 + Number(mm[2]) : undefined;
      const side = (team, opp, own, other) => {
        const pts = sc(own), oppPts = sc(other);
        const game = { st: s, f, tag, opp, home: own === home, pts, oppPts, kick: ev.date || null, kickLbl: kl };
        if (s === 'in' && Number.isFinite(secs) && pts != null && oppPts != null) {
          game.secs = secs;
          game.margin = pts - oppPts;
          if (offense && !half) {
            game.ball = +(team === offense);
            game.down = sit.down;
            game.dist = sit.distance;
            game.goal = typeof sit.isGoalToGo === 'boolean' ? +sit.isGoalToGo : undefined;
            game.otos = offense === h ? sit.homeTimeouts : sit.awayTimeouts;
            game.dtos = offense === h ? sit.awayTimeouts : sit.homeTimeouts;
          }
        }
        return game;
      };
      if (h) out[h] = side(h, a, home, away);
      if (a) out[a] = side(a, h, away, home);
    }
    return out;
  }
  function liveTrees(model, x) {
    let bias = model[0];
    for (const tree of model[1]) {
      let i = 0;
      while (Array.isArray(tree[i])) {
        const index = tree[i][0], threshold = tree[i][1], right = tree[i][2], v = x[index];
        const left = Number.isFinite(v) ? v <= threshold : right < 0;
        i = left ? i + 1 : Math.abs(right);
      }
      bias += tree[i];
    }
    return bias;
  }
  function liveCurve(grid, rows, f, col) {
    let h = grid.findIndex((x) => x >= f);
    if (h < 0) h = grid.length - 1;
    const l = Math.max(0, h - 1), t = h === l ? 0 : (f - grid[l]) / (grid[h] - grid[l]);
    const a = col == null ? rows[l] : rows[l][col], b = col == null ? rows[h] : rows[h][col];
    return a + t * (b - a);
  }
  // = app.js _liveProjectedPoints for QB/RB/WR/TE at half PPR (Underdog scoring).
  // Returns the player's expected FINAL points (actual + remaining).
  function liveProjected(pos, game, actual, pregame, usage, liveModel, sit) {
    if (game && game.st === 'post') return actual;
    if (!game || game.st !== 'in' || !Number.isFinite(actual) || !Number.isFinite(game.f) || !Number.isFinite(pregame)) return pregame;
    const f = Math.min(1, Math.max(0, game.f));
    const baseline = pregame;
    const grid = liveModel && liveModel.grid;
    const rows = liveModel && liveModel.pos && liveModel.pos[pos === 'WR' || pos === 'TE' ? 'REC' : pos];
    if (!rows || !rows.length || !grid || grid.length !== rows.length || !Number.isFinite(game.pts) || !Number.isFinite(game.oppPts)) {
      return actual + baseline * (1 - f);
    }
    let hi = grid.findIndex((x) => x >= f);
    if (hi < 0) hi = grid.length - 1;
    const lo = Math.max(0, hi - 1);
    const t = hi === lo ? 0 : Math.min(1, (f - grid[lo]) / (grid[hi] - grid[lo]));
    const co = rows[lo].map((x, i) => x + t * (rows[hi][i] - x));
    const base = co[0], pace = co[1], margin = co[2], allowed = co[3] || 0;
    const rate = base * pregame + pace * actual / Math.max(f, 0.1) +
      margin * pregame * (game.pts - game.oppPts) / 10 + allowed * game.oppPts / 10;
    const blend = Math.min(1, f / grid[0]);
    const remaining = (1 - f) * (baseline + blend * (rate - baseline));
    const prior = Math.max(0, remaining);
    if (sit && sit.points && ['WR', 'TE', 'RB', 'QB'].indexOf(pos) >= 0 && pregame >= 3 &&
        game.secs > 0 && game.secs <= 3300 && Number.isFinite(game.margin)) {
      const stats = usage && [usage.off_snp, usage.rec_tgt, usage.rush_att, usage.pass_att].some(Number.isFinite) ? usage : null;
      const plays = stats && stats.tm_off_snp;
      const valid = plays > 0 && stats.off_snp > 0 && stats.off_snp <= plays;
      if (stats) {
        const ppr = 0.5;
        const tgt = stats.rec_tgt || 0, rush = stats.rush_att || 0;
        const g = game;
        const x = ['QB', 'RB', 'WR', 'TE'].map((p) => +(pos === p)).concat([
          g.secs, pregame, actual, prior, ppr, g.margin, g.ball, g.ball * g.margin, g.down, g.dist, g.goal, g.otos, g.dtos,
          tgt, rush, stats.pass_att || 0, tgt + rush, valid ? plays : NaN, valid ? stats.off_snp / plays : NaN,
          valid ? tgt / plays : NaN, valid ? rush / plays : NaN
        ]);
        if (valid || pregame >= 10) return actual + Math.max(0, prior + liveTrees(sit.points, x));
      }
    }
    return actual + prior;
  }
  // = app.js _matchupRisk: sd of the points still to come
  function remainingSd(pos, f, rem, liveVar) {
    const cls = pos === 'WR' || pos === 'TE' ? 'REC' : pos;
    const rows = liveVar && liveVar.pos && liveVar.pos[cls];
    if (!rows || !Number.isFinite(rem)) return null;
    const ff = Math.min(0.99, Math.max(0, f));
    const v = liveCurve(liveVar.grid, rows, ff, 0) + liveCurve(liveVar.grid, rows, ff, 1) * rem * rem;
    return Math.sqrt(Math.max(0.001, v));
  }
  function corrRho(liveCorr, key, f) {
    const r = liveCorr && liveCorr.pairs && liveCorr.pairs[key];
    if (!r || !r.rho) return 0;
    return liveCurve(liveCorr.grid, r.rho, Math.min(1, Math.max(0, f)));
  }

  // ----------------------------------------------------------- random numbers
  function hash32(str) {
    let h = 0x811c9dc5;
    for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193); }
    return h >>> 0;
  }
  function mulberry(seed) {
    let t = seed >>> 0;
    return function () {
      t = (t + 0x6D2B79F5) >>> 0;
      let r = Math.imul(t ^ (t >>> 15), 1 | t);
      r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
      return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
    };
  }
  const _zCache = new Map(); // key -> Float32Array(N) of standard normals, fixed for the week
  let _zN = 0;
  function normals(key, N) {
    if (_zN !== N) { _zCache.clear(); _zN = N; }
    let z = _zCache.get(key);
    if (z) return z;
    z = new Float32Array(N);
    const r = mulberry(hash32(key));
    for (let i = 0; i < N; i += 2) {
      const u1 = Math.max(1e-12, r()), u2 = r();
      const m = Math.sqrt(-2 * Math.log(u1));
      z[i] = m * Math.cos(6.283185307179586 * u2);
      if (i + 1 < N) z[i + 1] = m * Math.sin(6.283185307179586 * u2);
    }
    _zCache.set(key, z);
    return z;
  }
  // Gamma(k) with unit mean through the Wilson-Hilferty cube (fast, takes a normal z so
  // the copula keeps the same-game links). Below k ~ 1 the cube's clamp at 0 loses a
  // little mean; GCORR puts it back (table built once, by quadrature over z).
  const GK_LO = Math.log(0.005), GK_HI = Math.log(200), GK_N = 160;
  const GCORR = (function () {
    const out = new Float64Array(GK_N + 1);
    const zs = [], ws = [];
    for (let i = 0; i <= 2400; i++) { const z = -8 + i * 16 / 2400; zs.push(z); ws.push(Math.exp(-z * z / 2)); }
    const wsum = ws.reduce((a, b) => a + b, 0);
    for (let j = 0; j <= GK_N; j++) {
      const k = Math.exp(GK_LO + (GK_HI - GK_LO) * j / GK_N), a = 1 - 1 / (9 * k), b = 1 / (3 * Math.sqrt(k));
      let m = 0;
      for (let i = 0; i < zs.length; i++) { const c = a + b * zs[i]; if (c > 0) m += ws[i] * c * c * c; }
      m /= wsum;
      out[j] = m > 1e-9 ? 1 / m : 1;
    }
    return out;
  })();
  function gcorr(k) {
    const x = (Math.log(Math.min(200, Math.max(0.005, k))) - GK_LO) / (GK_HI - GK_LO) * GK_N;
    const i = Math.min(GK_N - 1, Math.max(0, Math.floor(x))), t = x - i;
    return GCORR[i] + t * (GCORR[i + 1] - GCORR[i]);
  }

  // ------------------------------------------------------------ tournament rules
  // How many advance from a group: the round text Underdog shows first ("Round Advancement:
  // 2/12 - 1/14 - 1/12 - 667 Seat Final", the same read as Sim Lab's pwRule), then the
  // site's bracket table for the known formats, else top 1 (marked as assumed).
  const PRESETS = [
    [/bigger\s*board/i, [null, null, 2, 1]], [/big\s*board|little\s*board|field\s*general/i, [null, null, 1, 1]],
    [/best\s*ball\s*mania|bbm/i, [null, null, 1, 1]], [/puppy/i, [null, null, 1, 1]], [/mastiff/i, [null, null, 1, 1]],
    [/big\s*dog/i, [null, null, 1, 1]], [/frenchie/i, [null, null, 1, 1]],
  ];
  function groupRule(g, size, roundInfo) {
    const rd = +(g.round && g.round.number) || 0;
    const info = roundInfo && roundInfo.info ? String(roundInfo.info) : '';
    const ai = info && /advancement\s*:?\s*(.+)/i.exec(info);
    const part = ai && rd ? ai[1].split(/\s+[-\u2013\u2014]\s+/)[rd - 1] : null;
    const fr = part && /(\d+)\s*\/\s*(\d+)/.exec(part);
    if (fr) return { k: Math.max(1, Math.min(Math.max(1, size - 1), +fr[1])), final: false, sure: true };
    if ((part && /final/i.test(part)) || size > 60) return { k: 1, final: true, sure: !!part };
    if (/eliminator/i.test(g.tournament || '')) return { k: size <= 2 ? 1 : Math.floor(size / 2), final: false, sure: size <= 2 };
    for (const p of PRESETS) {
      if (p[0].test(g.tournament || '') && p[1][rd] != null) return { k: Math.min(Math.max(1, size - 1), p[1][rd]), final: false, sure: true };
    }
    return { k: 1, final: false, sure: false };
  }
  // NFL week a group is played in: 4-round formats play Round 2/3/4 in Weeks 15/16/17;
  // weekly formats (Eliminators, 10+ rounds) play Round N in Week N.
  function groupWeek(g, roundsOf) {
    const n = +(g.round && g.round.number) || 0;
    if (!n) return null;
    const tot = roundsOf[g.tournamentId] || 0;
    if (tot >= 8) return n;
    return n >= 2 ? 13 + n : null;
  }

  // --------------------------------------------------------------------- state
  const L = {
    groups: null,      // stored pull (slim)
    proj: null,        // { currentWeek, weeks, teamOf, liveModel, updated }
    projIx: null,      // { wk: {norm: half}, team: {norm: abbr} }
    sit: null,         // late-game trees
    sitTried: 0,
    games: {}, sbWeek: null, sbSeason: 2026, sbAt: 0, nextBoardAt: 0, boardErr: null,
    stats: null, statsWeek: null, statsAt: 0, nextStatsAt: 0, statsPhase: '',
    lastSig: '', running: false, rerun: false,
    res: null, preRes: null, preKey: '',
    open: new Set(), timer: null, lastHtml: '', pullMsg: '', pulling: false,
    autoOpened: false, perf: [],
  };
  window.__mffLive = {
    _L: L, parseScoreboard, liveProjected, remainingSd, corrRho, liveTrees, gcorr, groupRule,
    runOnce: () => tick(true),
    // harness / test hooks
    setGroups: (out) => storeGroups(out),
  };

  function bg(type, extra) {
    return new Promise((resolve) => {
      try {
        if (!chrome || !chrome.runtime || !chrome.runtime.id) { resolve(null); return; }
        chrome.runtime.sendMessage(Object.assign({ type }, extra || {}), (res) => {
          if (chrome.runtime.lastError) { resolve(null); return; }
          resolve(res || null);
        });
      } catch (_) { resolve(null); }
    });
  }

  // ---------------------------------------------------------------- groups
  function slimGroups(out) {
    const rounds = [];
    const roundsOf = {};
    ((out.structure && out.structure.rounds) || []).forEach((r) => {
      if (!r || !r.id) return;
      const tid = (r.tournament && r.tournament.id) || r.tournament_id || null;
      rounds.push({ id: r.id, number: r.number || null, tid, info: (r.tournament && r.tournament.additional_info) || null,
                    title: (r.tournament && r.tournament.title) || r.title || null });
      if (tid) roundsOf[tid] = (roundsOf[tid] || 0) + 1;
    });
    return {
      v: 1, pulledAt: out.pulledAt || new Date().toISOString(), me: out.me || null, apps: out.apps || [],
      groups: (out.groups || []).map((g) => ({ tournament: g.tournament, tournamentId: g.tournamentId, round: g.round,
        draftId: g.draftId, myEntryId: g.myEntryId, sf: !!g.sf, entries: g.entries })),
      rounds, roundsOf, failed: out.failed || 0,
    };
  }
  function storeGroups(out) {
    if (!out || !Array.isArray(out.groups)) return;
    const slim = slimGroups(out);
    if (!slim.groups.length && L.groups && L.groups.groups.length) {
      L.pullMsg = 'Underdog listed no playoff groups for you this time. The groups already loaded are kept.';
      render(true);
      return;
    }
    L.groups = slim;
    L.res = null; L.preRes = null; L.preKey = ''; L.lastSig = '';
    try { chrome.storage.local.set({ mff_live_groups: slim }); } catch (_) {}
    tick(true);
  }
  function pullGroups() {
    if (L.pulling) return;
    L.pulling = true;
    L.pullMsg = 'Loading your playoff groups from Underdog...';
    render(true);
    window.postMessage({ source: 'mff-lbpull', cmd: 'start', mode: 'groups', noFile: true }, '*');
  }
  window.addEventListener('message', (ev) => {
    if (ev.source !== window || !ev.data) return;
    if (ev.data.source === 'mff-gp-result') { L.pulling = false; storeGroups(ev.data.out); return; }
    if (ev.data.source === 'mff-lbpull-status' && (L.pulling || ev.data.done)) {
      L.pullMsg = String(ev.data.text || '').replace(/\s*Load it in Sim Lab.*$/, '');
      if (ev.data.done) L.pulling = false;
      render(true);
    }
  });

  // ------------------------------------------------------------- data loads
  function indexProj(p) {
    const ix = { wk: {}, team: Object.create(null) };
    Object.keys(p.weeks || {}).forEach((w) => {
      const m = Object.create(null);
      Object.keys(p.weeks[w]).forEach((n) => { m[norm(n)] = p.weeks[w][n]; });
      ix.wk[w] = m;
    });
    Object.keys(p.teamOf || {}).forEach((n) => { ix.team[norm(n)] = fixTeam(p.teamOf[n]); });
    return ix;
  }
  async function loadProj(force) {
    const r = await bg('mff-live-proj', force ? { force: true } : null);
    if (r && r.ok && r.data && r.data.weeks) {
      if (!L.proj || L.proj.updated !== r.data.updated || L.proj.fetchedAt !== r.data.fetchedAt) {
        L.proj = r.data; L.projIx = indexProj(r.data);
      }
      L.projAt = Date.now();
      return true;
    }
    return !!L.proj;
  }
  async function loadSit() {
    if (L.sit || Date.now() - L.sitTried < 10 * 60 * 1000) return;
    L.sitTried = Date.now();
    const r = await bg('mff-live-sit');
    if (r && r.ok && r.data && r.data.points) L.sit = r.data;
  }
  async function refreshBoard(force) {
    const now = Date.now();
    if (!force && now < L.nextBoardAt) return;
    L.nextBoardAt = now + 30000;
    const r = await bg('mff-live-board');
    if (!r || !r.ok || !r.data) { L.boardErr = (r && r.error) || 'no connection'; return; }
    const sb = r.data;
    const yr = Number(sb.season && sb.season.year), wk = Number(sb.week && sb.week.number);
    const games = parseScoreboard(sb);
    if (!(wk >= 1 && wk <= 18) || !Object.keys(games).length) { L.boardErr = 'no games this week'; return; }
    L.boardErr = null;
    if (L.sbWeek !== wk) { L.stats = null; L.statsWeek = null; L.statsPhase = ''; }
    L.games = games; L.sbWeek = wk; L.sbSeason = yr || 2026; L.sbAt = r.at || now;
    const vals = Object.values(games);
    const active = vals.some((g) => g.st === 'in');
    const soon = vals.some((g) => g.st === 'pre' && g.kick && Date.parse(g.kick) - now < 20 * 60 * 1000);
    if (!active && !soon) L.nextBoardAt = now + 5 * 60 * 1000;
  }
  function phaseOf() {
    return Object.keys(L.games).sort().filter((t) => L.games[t].st !== 'pre').map((t) => t + ':' + L.games[t].st).join(',');
  }
  async function refreshStats(force) {
    const vals = Object.values(L.games);
    if (!L.sbWeek || !vals.some((g) => g.st !== 'pre')) return;
    const now = Date.now(), phase = phaseOf();
    if (!force && L.statsWeek === L.sbWeek && phase === L.statsPhase && now < L.nextStatsAt) return;
    const anyIn = vals.some((g) => g.st === 'in');
    L.nextStatsAt = now + (anyIn ? 60000 : 15 * 60000);
    const r = await bg('mff-live-stats', { season: L.sbSeason, week: L.sbWeek });
    if (!r || !r.ok || !Array.isArray(r.data) || r.week !== L.sbWeek) return;
    const map = Object.create(null);
    for (const row of r.data) {
      const k = norm(row[0]);
      const prev = map[k];
      // two players with one name: keep both, team decides at lookup
      const e = { half: +row[3] || 0, pos: row[1], team: fixTeam(row[2]), usage: row[4] || null };
      if (prev) { (prev.alt || (prev.alt = [])).push(e); } else map[k] = e;
    }
    L.stats = map; L.statsWeek = L.sbWeek; L.statsAt = r.at || now; L.statsPhase = phase;
  }
  function statFor(key, team) {
    const e = lookup(L.stats, key);
    if (!e) return null;
    if (!team || !e.team || e.team === team) return e;
    return (e.alt || []).find((x) => x.team === team) || null;
  }

  // ------------------------------------------------------------- the model
  // Everything that only depends on the groups + week: players, rosters, groups.
  function buildModel(wk) {
    const G = L.groups, ix = L.projIx;
    const pw = (ix && ix.wk[wk]) || null;
    const roundById = {};
    (G.rounds || []).forEach((r) => { roundById[r.id] = r; });
    const plist = [], pIx = new Map();
    const sbPlayers = (window.__mffSidebar && window.__mffSidebar.players) || [];
    let sbTeam = null;
    const teamFromBoard = (k) => {
      if (!sbTeam) {
        sbTeam = Object.create(null);
        sbPlayers.forEach((p) => { if (p && p.n && p.t) { const a = FULL_TO_ABBR[String(p.t).toLowerCase()] || (String(p.t).length <= 3 ? fixTeam(p.t) : null); if (a) sbTeam[norm(p.n)] = a; } });
      }
      return lookup(sbTeam, k) || null;
    };
    const pidOf = (appIdx) => {
      const ap = G.apps[appIdx] || ['?', ''];
      let pos = String(ap[1] || '').toUpperCase();
      if (pos === 'FB') pos = 'RB';
      const key = norm(ap[0]), id = key + '|' + pos;
      if (pIx.has(id)) return pIx.get(id);
      const pre = pw ? lookup(pw, key) : undefined;
      const team = (ix && lookup(ix.team, key)) || teamFromBoard(key) || null;
      const p = { name: ap[0], pos, code: POS_CODE[pos] != null ? POS_CODE[pos] : 4, key, team,
                  pre: typeof pre === 'number' ? Math.max(0, pre) : 0, hasProj: typeof pre === 'number' };
      pIx.set(id, plist.length);
      plist.push(p);
      return plist.length - 1;
    };
    const teams = [], groups = [];
    G.groups.forEach((g, gi) => {
      const size = (g.entries || []).length;
      if (!size) return;
      const rule = groupRule(g, size, g.round && roundById[g.round.id]);
      const gwk = groupWeek(g, G.roundsOf || {});
      const grp = { gi, g, size, rule, wk: gwk, teams: [] };
      g.entries.forEach((e) => {
        const idxs = (e[1] || []).map(pidOf);
        const mine = e[0] === g.myEntryId;
        const label = (e[1] || []).slice(0, 3).map((a) => {
          const nm = String((G.apps[a] || ['?'])[0]);
          const parts = nm.split(' ');
          return parts.length > 1 ? parts.slice(1).join(' ') : nm;
        }).join(' \u00b7 ') || ('team ' + String(e[0]).slice(0, 6));
        const t = { q: teams.length, gi, entryId: e[0], user: e[2] || '', mine, sf: !!g.sf, label, idx: idxs };
        const by = [[], [], [], []];
        idxs.forEach((i) => { const c = plist[i].code; if (c < 4) by[c].push(i); });
        t.by = by;
        teams.push(t);
        grp.teams.push(t.q);
      });
      groups.push(grp);
    });
    return { wk, plist, teams, groups };
  }

  // Per-player state now: actual so far, mean + sd of what is still to come, game link.
  function playerStates(M, mode) {
    const lm = L.proj && L.proj.liveModel;
    const lv = lm && lm.liveVar, lc = lm && lm.liveCorr;
    const live = mode === 'live' && L.sbWeek === M.wk;
    const sameWk = L.sbWeek === M.wk;
    return M.plist.map((p) => {
      const g = (live && p.team && L.games[p.team]) || null;
      // the game link (who he plays) also holds for the before-kickoff run
      const gAny = (sameWk && p.team && L.games[p.team]) || null;
      let st = 'pre', f = 0, actual = 0, rem = p.pre, usage = null, tag = g ? (g.st === 'pre' ? g.kickLbl : g.tag) : '';
      if (live && p.team && !L.games[p.team] && Object.keys(L.games).length) {
        // no game for his team this week (bye): nothing to come
        return { st: 'bye', f: 1, actual: 0, rem: 0, sd: 0, final: 0, tag: 'BYE', opp: null, g: null };
      }
      if (g && g.st !== 'pre') {
        const s = statFor(p.key, p.team);
        actual = s ? s.half : 0;
        usage = s ? s.usage : null;
        if (g.st === 'post') { st = 'post'; f = 1; rem = 0; }
        else {
          st = 'in'; f = g.f;
          const fin = liveProjected(p.pos, g, actual, p.pre, usage, lm, L.sit);
          rem = Math.max(0, fin - actual);
        }
      }
      let sd = 0;
      if (st !== 'post' && rem > 0.05) {
        const s0 = remainingSd(p.pos, f, rem, lv);
        sd = s0 != null ? s0 : rem * 0.6;
      }
      return { st, f, actual, rem, sd, final: actual + rem, tag, opp: gAny ? gAny.opp : null, g };
    });
  }

  async function drawPlayersChunked(M, S, N, wk) {
    const out = new Array(M.plist.length);
    let t0 = performance.now();
    for (let from = 0; from < M.plist.length; from += 40) {
      drawPlayers(M, S, N, wk, from, Math.min(M.plist.length, from + 40), out);
      if (performance.now() - t0 > 12) { await pause(); t0 = performance.now(); }
    }
    return out;
  }
  // N draws of each player's week total (players from..to-1 into out)
  function drawPlayers(M, S, N, wk, from, to, out) {
    const lc = L.proj && L.proj.liveModel && L.proj.liveModel.liveCorr;
    const qbFactor = new Map(); // team -> Float32Array: that team's passing-game factor
    const teamQ = (team, opp, f) => {
      const k = team + '|' + f.toFixed(2);
      let q = qbFactor.get(k);
      if (q) return q;
      const pair = team < opp ? team + '@' + opp : opp + '@' + team;
      const gz = normals('G:' + pair + ':' + wk, N), uz = normals('T:' + team + ':' + wk, N);
      const a = Math.sqrt(Math.max(0, Math.min(0.81, corrRho(lc, 'opp:QB|QB', f))));
      const b = Math.sqrt(1 - a * a);
      q = new Float32Array(N);
      for (let s = 0; s < N; s++) q[s] = a * gz[s] + b * uz[s];
      qbFactor.set(k, q);
      return q;
    };
    for (let i = from; i < to; i++) {
      const p = M.plist[i], s = S[i], a = new Float32Array(N);
      if (!(s.rem > 0.05) || !(s.sd > 0.05)) { a.fill(s.actual + Math.max(0, s.rem)); out[i] = a; continue; }
      const k = (s.rem * s.rem) / (s.sd * s.sd), c1 = 1 - 1 / (9 * k), c2 = 1 / (3 * Math.sqrt(k));
      const scale = s.rem * gcorr(k);
      const e = normals('P:' + p.key + '|' + p.pos + ':' + wk, N);
      let load = 0, q = null;
      if (lc && p.team && s.opp) {
        if (p.code === 0) load = 1;
        else if (p.code === 2 || p.code === 3) load = corrRho(lc, 'same:QB|REC', s.f);
        else if (p.code === 1) load = corrRho(lc, 'same:QB|RB', s.f);
        load = Math.max(-0.9, Math.min(1, load));
        if (load) q = teamQ(p.team, s.opp, Math.round(s.f * 20) / 20);
      }
      const li = Math.sqrt(Math.max(0, 1 - load * load));
      for (let j = 0; j < N; j++) {
        const z = q ? load * q[j] + li * e[j] : e[j];
        const cu = c1 + c2 * z;
        a[j] = s.actual + (cu > 0 ? scale * cu * cu * cu : 0);
      }
      out[i] = a;
    }
    return out;
  }
  // best-ball lineup total per draw; use[i] counts starts for each roster spot
  function teamTotals(t, D, N, use) {
    const by = t.by, tot = new Float32Array(N);
    const need = [1, 2, t.sf ? 2 : 3, 1];
    const all = [].concat(by[0], by[1], by[2], by[3]);
    const n = all.length, v = new Float64Array(n), code = new Int8Array(n), taken = new Uint8Array(n);
    const cols = all.map((i) => D[i]);
    for (let i = 0; i < n; i++) code[i] = i < by[0].length ? 0 : i < by[0].length + by[1].length ? 1 : i < by[0].length + by[1].length + by[2].length ? 2 : 3;
    for (let s = 0; s < N; s++) {
      let sum = 0;
      for (let i = 0; i < n; i++) { v[i] = cols[i][s]; taken[i] = 0; }
      for (let c = 0; c < 4; c++) {
        for (let r = 0; r < need[c]; r++) {
          let bi = -1, bv = -1e9;
          for (let i = 0; i < n; i++) if (code[i] === c && !taken[i] && v[i] > bv) { bv = v[i]; bi = i; }
          if (bi < 0) break;
          taken[bi] = 1; sum += bv;
        }
      }
      // FLEX (RB/WR/TE), then SUPERFLEX (anyone)
      for (let fx = 0; fx < (t.sf ? 2 : 1); fx++) {
        let bi = -1, bv = -1e9;
        for (let i = 0; i < n; i++) if (!taken[i] && (code[i] > 0 || fx === 1) && v[i] > bv) { bv = v[i]; bi = i; }
        if (bi >= 0) { taken[bi] = 1; sum += bv; }
      }
      tot[s] = sum;
      if (use) for (let i = 0; i < n; i++) if (taken[i]) use[all[i]] = (use[all[i]] || 0) + 1;
    }
    return tot;
  }
  // Same lineup, one pass per draw (no start counts): keep each position's best few,
  // then FLEX = best leftover RB/WR/TE and SUPERFLEX = best of QB2 / next leftover.
  function teamTotalsFast(t, D, N) {
    const tot = new Float32Array(N);
    const Q = t.by[0].map((i) => D[i]), R = t.by[1].map((i) => D[i]), W = t.by[2].map((i) => D[i]), E = t.by[3].map((i) => D[i]);
    const sf = t.sf, nw = sf ? 2 : 3;
    const q = [0, 0], r = [0, 0, 0, 0], w = [0, 0, 0, 0, 0], e = [0, 0, 0];
    const ins = (arr, len, v) => { if (v <= arr[len - 1]) return; let k = len - 1; while (k > 0 && arr[k - 1] < v) { arr[k] = arr[k - 1]; k--; } arr[k] = v; };
    for (let s = 0; s < N; s++) {
      q[0] = q[1] = 0; r[0] = r[1] = r[2] = r[3] = 0; w[0] = w[1] = w[2] = w[3] = w[4] = 0; e[0] = e[1] = e[2] = 0;
      for (let i = 0; i < Q.length; i++) ins(q, 2, Q[i][s]);
      for (let i = 0; i < R.length; i++) ins(r, 4, R[i][s]);
      for (let i = 0; i < W.length; i++) ins(w, 5, W[i][s]);
      for (let i = 0; i < E.length; i++) ins(e, 3, E[i][s]);
      let sum = q[0] + r[0] + r[1] + e[0];
      for (let k = 0; k < nw; k++) sum += w[k];
      // leftovers, best two: RB3/RB4, WRnw+1/+2, TE2/TE3 (each list already sorted)
      let a = 0, b = 0, ri = 2, wi = nw, ei = 1;
      for (let k = 0; k < 2; k++) {
        const cr = ri < 4 ? r[ri] : 0, cw = wi < 5 ? w[wi] : 0, ce = ei < 3 ? e[ei] : 0;
        let v;
        if (cr >= cw && cr >= ce) { v = cr; ri++; } else if (cw >= ce) { v = cw; wi++; } else { v = ce; ei++; }
        if (k === 0) a = v; else b = v;
      }
      sum += a; // FLEX
      if (sf) sum += Math.max(q[1], b); // SUPERFLEX
      tot[s] = sum;
    }
    return tot;
  }
  const pause = () => new Promise((r) => setTimeout(r, 0));

  async function simulate(M, mode) {
    const S = playerStates(M, mode);
    const nTeams = M.teams.length;
    // draws per group: 2000, fewer when the portfolio is big (about 800k team-weeks per run)
    const N = Math.max(500, Math.min(2000, Math.round(8e5 / Math.max(1, nTeams) / 100) * 100));
    let t0 = performance.now();
    const D = await drawPlayersChunked(M, S, N, M.wk);
    const res = { mode, N, S, groups: [], teams: {} };
    const nowOf = (t) => { // best-ball lineup on the points already scored
      const D1 = {}; t.idx.forEach((i) => { D1[i] = [S[i].actual]; });
      return teamTotals(t, D1, 1)[0];
    };
    for (const grp of M.groups) {
      if (performance.now() - t0 > 12) { await pause(); t0 = performance.now(); }
      const qs = grp.teams, n = qs.length, k = grp.rule.k;
      const T = new Array(n), use = {};
      const mineAny = qs.some((q) => M.teams[q].mine);
      for (let j = 0; j < n; j++) {
        const t = M.teams[qs[j]];
        T[j] = t.mine && mode === 'live' ? teamTotals(t, D, N, (use[qs[j]] = {})) : teamTotalsFast(t, D, N);
        if (performance.now() - t0 > 12) { await pause(); t0 = performance.now(); }
      }
      const small = n <= 40;
      const rows = [];
      for (let j = 0; j < n; j++) {
        const t = M.teams[qs[j]];
        if (!small && !t.mine) continue;
        let adv = 0, win = 0, place = 0, mean = 0;
        const x = T[j];
        for (let s = 0; s < N; s++) {
          const v = x[s];
          let ab = 0;
          for (let o = 0; o < n; o++) if (o !== j && T[o][s] > v) ab++;
          if (ab < k) adv++;
          if (!ab) win++;
          place += ab + 1;
          mean += v;
        }
        rows.push({ q: qs[j], mine: t.mine, adv: adv / N, win: win / N, place: place / N, proj: mean / N,
                    now: mode === 'live' ? nowOf(t) : 0, use: use[qs[j]] || null });
      }
      res.groups.push({ gi: grp.gi, rows, mineAny });
      rows.forEach((r) => { res.teams[r.q] = r; });
    }
    return res;
  }

  // ------------------------------------------------------------------ run
  function liveSig() {
    const g = L.games, keys = Object.keys(g).sort();
    return [L.sbWeek, keys.map((k) => { const t = g[k]; return [k, t.st, t.tag, t.pts, t.ball, t.down, t.dist].join('/'); }).join(','),
            L.statsAt, L.proj && L.proj.updated, L.sit ? 1 : 0, L.groups && L.groups.pulledAt].join('|');
  }
  function curWeek() { return L.sbWeek || (L.proj && L.proj.currentWeek) || null; }
  async function runSims() {
    if (L.running) { L.rerun = true; return; }
    if (!L.groups || !L.groups.groups.length || !L.proj) return;
    L.running = true;
    try {
      do {
        L.rerun = false;
        const wk = curWeek();
        const t0 = performance.now();
        const groupsWk = L.groups.groups.map((g) => groupWeek(g, L.groups.roundsOf || {}));
        // groups of another week stay listed but are not simulated with this week's games
        const M = buildModel(wk);
        M.groups = M.groups.filter((grp) => grp.wk == null || grp.wk === wk);
        M.otherWeeks = groupsWk.filter((w) => w != null && w !== wk);
        // the before-the-games run needs the week's schedule (same-game links), so it waits for the board
        const preKey = wk + '|' + (L.proj.updated || '') + '|' + L.groups.pulledAt + '|' + (L.sbWeek === wk ? Object.keys(L.games).length : 0);
        if (L.preKey !== preKey) { L.preRes = await simulate(M, 'pre'); L.preKey = preKey; }
        const res = await simulate(M, 'live');
        res.M = M; res.wk = wk; res.at = Date.now(); res.ms = Math.round(performance.now() - t0);
        L.perf.push(res.ms); if (L.perf.length > 20) L.perf.shift();
        L.res = res;
        render();
      } while (L.rerun);
    } catch (e) {
      try { console.warn('[MFF/live] sim failed', e); } catch (_) {}
      L.err = (e && e.message) || String(e);
      render(true);
    } finally { L.running = false; }
  }

  // ------------------------------------------------------------- scheduler
  function wrapEl() { return document.getElementById('mff-live-wrap'); }
  function shown() {
    const w = wrapEl(), sb = document.getElementById('mff-sidebar');
    return !!(w && w.style.display !== 'none' && sb && sb.style.display !== 'none' && !sb.classList.contains('collapsed') && !document.hidden);
  }
  async function tick(force) {
    clearTimeout(L.timer);
    if (!shown()) return;
    // one tick at a time: a second caller (tab click + storage + visibility) waits for this one
    if (L.ticking) { L.tickAgain = L.tickAgain || (force ? 2 : 1); return; }
    L.ticking = true;
    try {
      if (!L.proj || Date.now() - (L.projAt || 0) > 15 * 60 * 1000) await loadProj(false);
      await refreshBoard(force);
      await refreshStats(force);
      if (Object.values(L.games).some((g) => g.st === 'in')) await loadSit();
      const sig = liveSig();
      if (force || sig !== L.lastSig || !L.res) { L.lastSig = sig; await runSims(); }
      render();
    } catch (e) { try { console.warn('[MFF/live] tick', e); } catch (_) {} }
    L.ticking = false;
    if (L.tickAgain) { const f = L.tickAgain === 2; L.tickAgain = 0; tick(f); return; }
    if (shown()) L.timer = setTimeout(() => tick(false), 30000);
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden && shown()) tick(false); });
  // test hooks (harness + node checks): pure pieces only
  window.__mffLive._t = { drawPlayersChunked, slimGroups, indexProj, buildModel, simulate, playerStates, statFor, refreshStats, refreshBoard, runSims };

  // ------------------------------------------------------------------ UI
  const pct = (x) => x == null ? '-' : x >= 0.995 ? '>99%' : x > 0 && x < 0.005 ? '<1%' : Math.round(x * 100) + '%';
  const pts1 = (x) => (x == null || !isFinite(x)) ? '-' : (Math.round(x * 10) / 10).toFixed(1);
  const ord = (n) => { const s = ['th', 'st', 'nd', 'rd'], v = n % 100; return n + (s[(v - 20) % 10] || s[v] || s[0]); };
  function ago(t) {
    if (!t) return '';
    const s = Math.max(0, Math.round((Date.now() - t) / 1000));
    return s < 60 ? s + 's ago' : s < 3600 ? Math.round(s / 60) + ' min ago' : new Date(t).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  }
  function stateCard(h, p, btn) {
    return '<div class="mff-ux-state mff-live-empty"><div class="mff-ux-h">' + h + '</div><div class="mff-ux-p">' + p + '</div>' +
      (btn ? '<button type="button" class="mff-ux-btn" data-live-act="pull"' + (L.pulling ? ' disabled' : '') + '>' + btn + '</button>' : '') +
      (L.pullMsg ? '<div class="mff-live-pullmsg">' + esc(L.pullMsg) + '</div>' : '') + '</div>';
  }
  function gameLine() {
    const vals = Object.values(L.games);
    if (!vals.length) return '';
    const seen = new Set(); let fin = 0, liv = 0, tot = 0;
    Object.keys(L.games).forEach((t) => { const g = L.games[t]; const k = [t, g.opp].sort().join('@'); if (seen.has(k)) return; seen.add(k); tot++; if (g.st === 'post') fin++; else if (g.st === 'in') liv++; });
    return 'Week ' + L.sbWeek + ' \u00b7 ' + fin + ' of ' + tot + ' games final' + (liv ? ' \u00b7 <span class="mff-live-dot"></span>' + liv + ' live' : '');
  }
  function teamTitle(grp, M) {
    const g = grp.g, r = grp.rule;
    const rn = g.round && g.round.number ? 'Round ' + g.round.number : 'Playoffs';
    const how = r.final ? 'final of ' + grp.size : (r.k === 1 ? 'top 1' : 'top ' + r.k) + ' of ' + grp.size + ' advance' + (r.sure ? '' : ' (assumed)');
    return esc(g.tournament || 'Tournament') + ' \u00b7 ' + rn + ' \u00b7 ' + how;
  }
  function playerRows(t, M, res) {
    const r = res.teams[t.q], S = res.S, N = res.N;
    const rows = t.idx.slice().sort((a, b) => (S[b].final - S[a].final));
    return rows.map((i) => {
      const p = M.plist[i], s = S[i];
      const st = s.st === 'post' ? '<span class="mff-live-fin">FINAL</span>'
        : s.st === 'in' ? '<span class="mff-live-in"><span class="mff-live-dot"></span>' + esc(s.tag) + '</span>'
        : s.st === 'bye' ? '<span class="mff-live-pre">BYE</span>'
        : '<span class="mff-live-pre">' + esc(s.tag || 'not started') + '</span>';
      const usePct = r && r.use ? (r.use[i] || 0) / N : null;
      const ptsTxt = s.st === 'post' ? pts1(s.actual) : s.st === 'in' ? pts1(s.actual) + ' \u2192 ' + pts1(s.final) : pts1(s.final);
      return '<tr' + (s.st === 'post' && !(usePct > 0.5) ? ' class="mff-live-dim"' : '') + '><td class="mff-live-pn"><div class="mff-live-pnm">' + esc(p.name) + '</div><div class="mff-live-psub">' +
        '<span class="mff-live-pos">' + esc(p.pos) + (p.team ? ' ' + esc(p.team) : '') + '</span> ' + st +
        (p.hasProj ? '' : ' <span class="mff-live-pos" title="Not in this week\'s site projections: counted at his live points only">no proj</span>') +
        '</div></td><td class="mff-live-num">' + ptsTxt + '</td><td class="mff-live-num" title="Share of sims where he is in the best-ball lineup">' + (usePct == null ? '' : pct(usePct)) + '</td></tr>';
    }).join('');
  }
  function groupTable(grp, M, res) {
    const rs = (res.groups.find((x) => x.gi === grp.gi) || {}).rows || [];
    if (!rs.length) return '';
    const sorted = rs.slice().sort((a, b) => b.now - a.now || b.proj - a.proj);
    const advHead = grp.rule.final ? 'WIN' : 'ADV';
    return '<table class="mff-live-gt"><thead><tr><th></th><th>Team</th><th class="mff-live-num">NOW</th><th class="mff-live-num">PROJ</th><th class="mff-live-num">' + advHead + '</th></tr></thead><tbody>' +
      sorted.map((r, i) => {
        const t = M.teams[r.q];
        const who = t.mine ? 'You' : (t.user || 'Team ' + (i + 1));
        return '<tr class="' + (t.mine ? 'mff-live-me' : '') + '"><td>' + (i + 1) + '</td><td class="mff-live-tn"><div class="mff-live-u" title="' + esc(who) + '">' + esc(who) + '</div><div class="mff-live-lb">' + esc(t.label) + '</div>' +
          '</td><td class="mff-live-num">' + pts1(r.now) + '</td><td class="mff-live-num">' + pts1(r.proj) + '</td><td class="mff-live-num">' + pct(grp.rule.final ? r.win : r.adv) + '</td></tr>';
      }).join('') + '</tbody></table>';
  }
  function build() {
    const sbOk = !!L.sbWeek;
    let h = '<div class="mff-live-head"><div class="mff-live-title">Live playoff chances</div>' +
      '<div class="mff-live-sub" id="mff-live-sub">' + (gameLine() || (L.boardErr ? 'Scores not loading (' + esc(L.boardErr) + ')' : 'Loading scores...')) + '</div></div>';
    if (!L.groups || !L.groups.groups.length) {
      return h + stateCard('No playoff groups loaded', 'Load every playoff group you have a team in. It reads them from Underdog one request at a time (a few minutes with lots of teams; keep this tab open) and only needs doing once a week, after Underdog posts the new round.', 'Load my playoff groups');
    }
    if (!L.proj) return h + stateCard('Loading this week\'s projections...', 'The pre-game projections come from myfantasyfootball.co.', null);
    const res = L.res;
    if (!res) return h + '<div class="mff-live-wait">Simulating your groups...</div>';
    const M = res.M;
    const mineRows = [];
    M.groups.forEach((grp) => grp.teams.forEach((q) => { if (M.teams[q].mine) mineRows.push({ grp, t: M.teams[q], r: res.teams[q], pre: L.preRes && L.preRes.teams[q] }); }));
    if (!M.groups.length) {
      const wks = Array.from(new Set(M.otherWeeks || [])).sort().join(', ');
      return h + stateCard('These groups are for Week ' + esc(wks || '?'), 'Underdog posts the next round\'s groups after the week ends. Load them again to follow Week ' + esc(res.wk) + '.', 'Load my playoff groups');
    }
    // order by the before-the-games chance so cards do not jump around while games move
    const key = (x) => { const r = x.pre || x.r; return x.grp.rule.final ? r.win : r.adv; };
    mineRows.sort((a, b) => key(b) - key(a) || a.t.q - b.t.q);
    const started = Object.values(L.games).some((g) => g.st !== 'pre') && L.sbWeek === res.wk;
    const expAdv = mineRows.reduce((s, x) => s + (x.grp.rule.final ? 0 : x.r.adv), 0);
    const nAdvNow = mineRows.filter((x) => !x.grp.rule.final && x.r.adv >= 0.5).length;
    h += '<div class="mff-live-sum"><div><b>' + mineRows.length + '</b> team' + (mineRows.length === 1 ? '' : 's') + ' alive</div>' +
      '<div title="Sum of your teams\' chances to advance"><b>' + expAdv.toFixed(1) + '</b> expected to advance</div>' +
      '<div><b>' + nAdvNow + '</b> at 50%+</div></div>';
    mineRows.forEach((x) => {
      const isF = x.grp.rule.final, v = isF ? x.r.win : x.r.adv, pv = x.pre ? (isF ? x.pre.win : x.pre.adv) : null;
      const d = pv == null ? null : v - pv;
      const open = L.open.has(String(x.t.q));
      const sorted = res.groups.find((g) => g.gi === x.grp.gi);
      let place = null;
      if (started && sorted && sorted.rows.length === x.grp.size) { const nowV = x.r.now; place = 1 + sorted.rows.filter((r) => r.now > nowV).length; }
      const S = res.S, yet = x.t.idx.filter((i) => S[i].st === 'pre' || S[i].st === 'in').filter((i) => S[i].rem > 0.5).length;
      h += '<div class="mff-live-card' + (open ? ' open' : '') + '">' +
        '<div class="mff-live-meta">' + teamTitle(x.grp, M) + '</div>' +
        '<div class="mff-live-row"><div class="mff-live-team">' + esc(x.t.label) + '</div>' +
        '<div class="mff-live-pct" title="' + (isF ? 'Chance to finish 1st' : 'Chance to advance') + ' (' + res.N + ' sims)">' + pct(v) + '</div></div>' +
        '<div class="mff-live-bar"><span style="width:' + Math.round(Math.max(0, Math.min(1, v)) * 100) + '%"></span></div>' +
        '<div class="mff-live-stats"><span>Now <b>' + pts1(x.r.now) + '</b>' + (place ? ' (' + ord(place) + ' of ' + x.grp.size + ')' : '') + '</span>' +
        '<span>Proj <b>' + pts1(x.r.proj) + '</b></span><span>' + yet + ' still to play</span>' +
        (isF ? '<span>Avg finish ' + ord(Math.round(x.r.place)) + '</span>' : '') + '</div>' +
        (pv != null && started ? '<div class="mff-live-pre-line">Before the week\u2019s games ' + pct(pv) + (Math.abs(d) >= 0.005 ? ' <span class="' + (d > 0 ? 'mff-live-up' : 'mff-live-down') + '">(' + (d > 0 ? '+' : '\u2212') + Math.round(Math.abs(d) * 100) + ')</span>' : '') + '</div>' : '') +
        '<button type="button" class="mff-live-tog" data-live-q="' + x.t.q + '" aria-expanded="' + open + '">' + (open ? 'Hide group' : 'Show group + players') + '</button>' +
        (open ? groupTable(x.grp, M, res) + '<table class="mff-live-pt"><thead><tr><th>Players</th><th class="mff-live-num">PTS</th><th class="mff-live-num" title="Share of sims where he is in the best-ball lineup">START</th></tr></thead><tbody>' + playerRows(x.t, M, res) + '</tbody></table>' : '') +
        '</div>';
    });
    const unm = M.plist.filter((p) => !p.hasProj && p.code < 4).length;
    h += '<div class="mff-live-foot">' +
      '<span id="mff-live-upd">Updated ' + ago(res.at) + '</span> \u00b7 ' + res.N + ' sims per group' +
      (unm ? ' \u00b7 ' + unm + ' players not in the site projections' : '') +
      ' \u00b7 groups loaded ' + esc(new Date(L.groups.pulledAt).toLocaleString([], { weekday: 'short', hour: 'numeric', minute: '2-digit' })) +
      '<div class="mff-live-actions"><button type="button" class="mff-ux-btn" data-live-act="refresh">Refresh now</button> ' +
      '<button type="button" class="mff-ux-btn" data-live-act="pull"' + (L.pulling ? ' disabled' : '') + '>Reload groups</button></div>' +
      (L.pullMsg ? '<div class="mff-live-pullmsg">' + esc(L.pullMsg) + '</div>' : '') +
      '<div class="mff-live-how">Rest of the week simulated ' + res.N + ' times from the site\'s projections and its live in-game model. Games already final count at real points.</div>' +
      '</div>';
    return h;
  }
  function render(force) {
    const w = wrapEl();
    if (!w || (!force && w.style.display === 'none')) return;
    const html = build();
    if (html !== L.lastHtml) { w.innerHTML = html; L.lastHtml = html; }
    else {
      const u = document.getElementById('mff-live-upd');
      if (u && L.res) u.textContent = 'Updated ' + ago(L.res.at);
    }
  }

  // ------------------------------------------------------------ wiring
  function onClick(ev) {
    const b = ev.target && ev.target.closest && ev.target.closest('[data-live-q],[data-live-act]');
    if (!b || !wrapEl() || !wrapEl().contains(b)) return;
    if (b.dataset.liveQ != null) {
      const k = String(b.dataset.liveQ);
      if (L.open.has(k)) L.open.delete(k); else L.open.add(k);
      render(true);
    } else if (b.dataset.liveAct === 'pull') pullGroups();
    else if (b.dataset.liveAct === 'refresh') { L.nextBoardAt = 0; L.nextStatsAt = 0; tick(true); }
  }
  function isDraftRoute() {
    const path = (location && location.pathname) || '';
    return /\/draft(?:\/|$)/i.test(path) || /\/draft-/i.test(path);
  }
  // sidebar.js calls this from its tab handler (and on lock) with the LIVE tab's visibility
  window.__mffLive.setVisible = function (on) {
    if (on) { render(true); tick(false); } else clearTimeout(L.timer);
  };
  let _initTries = 0;
  function init() {
    const w = wrapEl();
    if (!w) { if (++_initTries < 240) setTimeout(init, 500); return; } // sidebar mounts after players.json loads
    w.addEventListener('click', onClick);
    // sidebar collapsed / closed / reopened: stop or restart the 30 s loop
    try {
      const sb = document.getElementById('mff-sidebar');
      if (sb) new MutationObserver(() => {
        const on = shown();
        if (on && !L.timer_on) { L.timer_on = true; tick(false); } else if (!on && L.timer_on) { L.timer_on = false; clearTimeout(L.timer); }
      }).observe(sb, { attributes: true, attributeFilter: ['class', 'style'] });
    } catch (_) {}
    try {
      chrome.storage.local.get(['mff_live_groups'], (res) => {
        const sg = res && res.mff_live_groups;
        if (sg && Array.isArray(sg.groups)) L.groups = sg.rounds ? sg : slimGroups(sg);
        // Off a draft room with groups loaded: open on LIVE once (the default tab there is the lobby card)
        if (!isDraftRoute() && L.groups && L.groups.groups.length && !L.autoOpened) {
          L.autoOpened = true;
          const tabs = document.getElementById('mff-tabs');
          const btn = document.querySelector('#mff-tabs .mff-tab[data-tab="live"]');
          const active = document.querySelector('#mff-tabs .mff-tab.active');
          if (btn && tabs && tabs.style.display !== 'none' && active && active.dataset.tab === 'rankings') btn.click();
        }
        if (shown()) tick(false);
      });
    } catch (_) {}
  }
  // groups loaded in another Underdog tab show up here too
  try {
    chrome.storage.onChanged.addListener((ch, area) => {
      if (area && area !== 'local') return;
      const nv = ch && ch.mff_live_groups && ch.mff_live_groups.newValue;
      if (nv && Array.isArray(nv.groups) && !nv.rounds) return;
      if (!nv || !Array.isArray(nv.groups) || (L.groups && L.groups.pulledAt === nv.pulledAt && L.groups.groups.length === nv.groups.length)) return;
      L.groups = nv; L.res = null; L.preRes = null; L.preKey = ''; L.lastSig = '';
      render(true);
      if (shown()) tick(true);
    });
  } catch (_) {}
  init();
})();
