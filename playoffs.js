// NFL playoff projections, the #playoffs page. app.js fetches this file and styles/playoffs.css when the page first opens.
// data/playoff_proj_2026.json comes from Sim Lab (sim_lab/build_playoffs.py, then export_site_proj.js --playoffs):
//   players[name] = { t team, p position, g games, pg points a game, tot total, r points per round (0 = not expected to play) }
//   teams[abbr]   = { rec, made, seed[7], rounds[4] = chance to PLAY each round, title, games, opp[round] = [[team, 1 home / 0 away / 2 neutral, chance]] }
// Points come as [half, ppr, std]. Total = chance his team plays the round x his points in it, added up. A player counts in full or not at all.
(function () {
  'use strict';
  const FILE = 'data/playoff_proj_2026.json', ROUNDS = ['Wild Card', 'Divisional', 'Conference', 'Super Bowl'];
  const FMT = { half: 0, ppr: 1, std: 2 }, LABEL = { half: 'Half PPR', ppr: 'PPR', std: 'Standard' };
  const POS = [['ALL', 'All'], ['QB', 'QB'], ['RB', 'RB'], ['WR', 'WR'], ['TE', 'TE'], ['FLEX', 'Flex'], ['K', 'K'], ['DST', 'D/ST']];
  const S = { view: 'players', round: -1, pos: 'ALL', team: '', sort: '', fmt: '' };
  let data = null, asked = '', rowOf = null;
  const esc = v => String(v == null ? '' : v).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
  const root = () => document.getElementById('poRoot');
  const fmt = () => S.fmt || (typeof rankingScoringFmt === 'string' && rankingScoringFmt in FMT ? rankingScoringFmt : 'ppr');
  const one = v => (Math.round(v * 10) / 10).toFixed(1);
  const pct = v => !(v > 0) ? '–' : v >= 1 ? '100%' : v > 0.995 ? '>99%' : v < 0.005 ? '<1%' : Math.round(v * 100) + '%';
  const teamName = ab => { if (!teamName.map) { teamName.map = {}; Object.entries(TEAM_ABBR_MAP).forEach(([n, a]) => { teamName.map[a] = n; }); } return teamName.map[ab] || ab; };
  const colored = (v, pos) => { const c = posFptsColor(v, pos); return c ? ' style="color:' + c + '"' : ''; };

  // The site's own row of a player: his photo, his name as the rankings spell it (the sims say Ken Walker III,
  // DJ Moore, Chigoziem Okonkwo) and what a click opens.
  function board(name, p) {
    if (!rowOf) {
      rowOf = {};
      for (const d of D) {
        if (d._retired) continue;
        const at = rowOf[d.s] = rowOf[d.s] || {}, key = d.s === 'DST' ? TEAM_ABBR_MAP[d.t] : _campNewsNorm(d.n);
        if (!at[key]) at[key] = d;
      }
      ['QB', 'RB', 'WR', 'TE', 'K'].forEach(s => rowOf[s] && _foldSimAliases(rowOf[s]));
    }
    return (rowOf[p.p] || {})[p.p === 'DST' ? p.t : _campNewsNorm(name)] || null;
  }
  // 'W 27–20' once his team has played the round, '' before
  const result = (tm, k) => { const g = (data.results || []).find(g => g[0] === k && (g[1] === tm || g[2] === tm)), w = g && (g[1] === tm ? [g[3], g[4]] : [g[4], g[3]]); return w ? (w[0] > w[1] ? 'W ' : 'L ') + w.join('–') : ''; };
  const over = k => { const t = Object.entries(data.teams).filter(([, t]) => t.rounds[k] > 0); return t.length > 0 && t.every(([tm]) => result(tm, k)); };   // the whole round has been played
  const when = k => { const d = (data.dates || [])[k] || [], f = x => new Date(x).toLocaleDateString('en-US', { timeZone: 'America/New_York', month: 'short', day: 'numeric' }); return d[0] ? f(d[0]) + (d[1] && f(d[1]) !== f(d[0]) ? '–' + f(d[1]).replace(/^\D+/, '') : '') + ': ' : ''; };
  const set = k => Object.values(data.teams).every(t => t.rounds[k] > 0.995 || t.rounds[k] < 0.005);   // nothing left to chance in this round

  // One row per player: number and chance per round, what the list goes by, and his rank at his position.
  function list() {
    const f = FMT[fmt()], k = S.round, rows = [];
    for (const [name, p] of Object.entries(data.players)) {
      const t = data.teams[p.t]; if (!t) continue;
      const r = p.r.map(x => x ? x[f] : 0), by = k < 0 ? p.tot[f] : r[k] * t.rounds[k];
      if (by > 0) rows.push({ name, p, t, r, by, tot: p.tot[f], g: p.g, pg: p.pg[f] });
    }
    rows.sort((a, b) => b.by - a.by || a.name.localeCompare(b.name));
    const n = {}; rows.forEach(x => { x.rank = n[x.p.p] = (n[x.p.p] || 0) + 1; });
    return rows;
  }
  const inPos = (x, pos) => pos === 'ALL' || (pos === 'FLEX' ? /^(RB|WR|TE)$/.test(x.p.p) : x.p.p === pos);

  // Free: the same part as the other boards made by our model, the top 36 of everybody and the top 12 at a position.
  function open(rows) {
    const mine = rows.filter(x => inPos(x, S.pos) && (!S.team || x.p.t === S.team));
    if (hasPremium()) return { rows: mine, wall: 0 };
    const top = S.pos === 'ALL' || S.pos === 'FLEX' ? 36 : 12;
    const free = S.team ? new Set([...rows.slice(0, 36), ...rows.filter(x => x.rank <= 12)]) : new Set(mine.slice(0, top));
    const seen = mine.filter(x => free.has(x));
    return { rows: seen, wall: mine.length > seen.length ? top : 0 };
  }

  const where = (m, tip) => (m[1] === 0 ? '@' : tip && m[1] === 1 ? 'vs ' : '') + m[0];
  const meets = (t, k) => (t.opp[k] || []).map(m => where(m, true) + ' ' + pct(m[2] / t.rounds[k])).join(', ');
  const bye = t => t.seed[0] > 0.5 && t.rounds[0] < 0.5;
  function roundCell(x, k) {
    const c = x.t.rounds[k], gone = result(x.p.t, k);
    if (k === 0 && bye(x.t)) return '<td class="po-w po-no" title="First-round bye ' + pct(x.t.seed[0]) + '">Bye<small>' + pct(x.t.seed[0]) + '</small></td>';
    if (!x.r[k] || !(c > 0)) return '<td class="po-w po-no"' + (c > 0 ? ' title="Not expected to play"' : '') + '>–</td>';
    return '<td class="po-w po-pt' + (gone ? ' po-gone' : '') + '"' + colored(x.r[k], x.p.p) + ' title="' + esc(gone ? 'Played: ' + gone + '. This was his number before the game' : meets(x.t, k)) + '">' + one(x.r[k]) + '<small>' + (gone ? 'played' : pct(c)) + '</small></td>';
  }
  const rank = x => '<span style="color:' + _POS_COLOR[x.p.p] + '">' + (x.p.p === 'DST' ? 'D/ST' : x.p.p) + x.rank + '</span>';
  function who(x) {
    const d = board(x.name, x.p), n = x.p.p === 'DST' ? teamName(x.p.t) + ' D/ST' : d ? d.n : x.name, full = teamName(x.p.t);
    return '<td class="po-who"><button type="button" class="po-man" data-name="' + esc(x.name) + '">' + (d ? window._mffFaceOf(d, 'lg') : window._mffFace(n, { team: full, cls: 'lg' })) +
      '<span><b class="po-l">' + esc(n) + '</b><b class="po-s">' + esc(window._shortName(n)) + '</b><small class="po-l">' + esc(full) + '</small><small class="po-s">' + x.p.t + ' · ' + rank(x) + '</small></span></button></td>';
  }
  const th = (key, label, tip, cls) => '<th scope="col"' + (cls ? ' class="' + cls + '"' : '') + ' aria-sort="' + (key === (S.sort || (S.round < 0 ? 'tot' : 'by')) ? 'descending' : 'none') + '"><button type="button" data-sort="' + key + '"' + (tip ? ' title="' + esc(tip) + '"' : '') + '>' + label + '</button></th>';

  function players() {
    const all = list(), o = open(all), k = S.round, left = (data.results || []).length > 0, sure = k >= 0 && set(k);
    const val = { tot: x => x.tot, g: x => x.g, pg: x => x.pg, by: x => x.by, pts: x => x.r[k], ch: x => x.t.rounds[k], r0: x => x.r[0], r1: x => x.r[1], r2: x => x.r[2], r3: x => x.r[3] }[S.sort];
    const rows = val ? o.rows.slice().sort((a, b) => val(b) - val(a) || b.by - a.by) : o.rows;
    const head = '<th scope="col" class="po-n">#</th><th scope="col" class="po-who">Player</th><th scope="col" class="po-l">Pos</th>' + (k < 0
      ? th('tot', left ? 'Points left' : 'Total', 'Expected points in all playoff games ' + (left ? 'still to come' : 'together')) + th('g', left ? 'Games left' : 'Games', 'How many playoff games we expect him to play') +
        th('pg', 'Per game', 'Points in a game he plays', 'po-w') + ROUNDS.map((n, i) => th('r' + i, n, 'His points if he plays this round. Below: the chance his team does', 'po-w')).join('')
      : th(sure ? 'by' : 'pts', 'Points', 'His points if he plays this round') + (sure ? '' : th('ch', 'Chance', 'The chance his team plays this round') + th('by', 'Expected', 'Points x chance: what the list goes by', 'po-w')) + '<th scope="col" title="The likeliest opponent">Opp</th>');
    const body = rows.map((x, i) => {
      const m = k >= 0 && x.t.opp[k][0], c = k >= 0 && x.t.rounds[k];
      return '<tr><td class="po-n">' + (i + 1) + '</td>' + who(x) + '<td class="po-rk po-l">' + rank(x) + '</td>' + (k < 0
        ? '<td class="po-tot">' + one(x.tot) + '</td><td class="po-g">' + x.g.toFixed(1) + '</td><td class="po-w po-pt"' + colored(x.pg, x.p.p) + '>' + one(x.pg) + '</td>' + [0, 1, 2, 3].map(i => roundCell(x, i)).join('')
        : '<td class="po-pt"' + colored(x.r[k], x.p.p) + '>' + one(x.r[k]) + '</td>' + (sure ? '' : '<td class="po-g">' + pct(c) + '</td><td class="po-w po-tot">' + one(x.by) + '</td>') +
          '<td class="po-g" title="' + esc(meets(x.t, k)) + '">' + (m ? where(m) + (result(x.p.t, k) || m[2] / c < 0.995 ? '<small>' + (result(x.p.t, k) || pct(m[2] / c)) + '</small>' : '') : '–') + '</td>') + '</tr>';
    }).join('');
    const wall = o.wall ? '<div class="po-wall">' + _premiumWallCardHtml({ cutoff: o.wall, signedIn: !!window._authCurrentUser, what: 'every playoff projection' }) + '</div>' : '';
    if (!rows.length && !wall) return '<p class="po-msg">' + (S.team ? 'Nobody to show for this team here.' : 'No games left in this round.') + '</p>';
    return '<div class="po-wrap"><table class="po-t"><thead><tr>' + head + '</tr></thead><tbody>' + body + '</tbody></table></div>' + wall;
  }

  function teams() {
    const T = Object.entries(data.teams), out = tm => [0, 1, 2, 3].some(k => result(tm, k)[0] === 'L');
    const open = T.some(([, t]) => t.made < 0.995), byes = T.some(([, t]) => t.seed[0] > 0.005 && t.seed[0] < 0.995);
    const cols = [open && ['made', 'Playoffs', 'Chance to make the playoffs', t => t.made, 'po-1'], byes && ['bye', 'Bye', 'Chance to be the No. 1 seed and skip the first round', t => t.seed[0]],
      ['r1', 'Divisional', 'Chance to play in the divisional round', t => t.rounds[1], open ? '' : 'po-1'], ['r2', 'Conference', 'Chance to play for the conference title', t => t.rounds[2]],
      ['r3', 'Super Bowl', 'Chance to play in the Super Bowl', t => t.rounds[3], 'po-1'], ['title', 'Win it', 'Chance to win the Super Bowl', t => t.title, 'po-1']].filter(Boolean);
    const rows = T.map(([tm, t]) => ({ tm, t, out: out(tm) })).sort((a, b) => a.out - b.out || b.t.title - a.t.title || b.t.rounds[3] - a.t.rounds[3] || b.t.made - a.t.made);
    return '<div class="po-wrap"><table class="po-t po-teams"><thead><tr><th scope="col" class="po-who">Team</th>' + cols.map(c => '<th scope="col" class="' + (c[4] || 'po-w') + '" title="' + c[2] + '">' + c[1] + '</th>').join('') + '<th scope="col" class="po-w" title="Playoff games we expect">Games</th></tr></thead><tbody>' +
      rows.map(({ tm, t, out }) => {
        const s = t.seed.indexOf(Math.max(...t.seed)), n = teamName(tm), p = t.seed[s] / (t.made || 1);
        return '<tr' + (out ? ' class="po-out"' : '') + '><td class="po-who"><button type="button" class="po-man" data-team="' + tm + '">' + window._mffFace(n, { src: _teamLogoSrc(tm), team: n, cls: 'lg', contain: true }) +
          '<span><b class="po-l">' + esc(n) + '</b><b class="po-s">' + tm + '</b><small>' + esc(t.rec) + (out ? ' · out' : ' · No. ' + (s + 1) + ' seed' + (p < 0.995 ? ' ' + pct(p) : '')) + '</small></span></button></td>' +
          cols.map(c => { const v = c[3](t); return '<td class="po-pc ' + (c[4] || 'po-w') + '" style="--p:' + Math.round(v * 100) + '">' + pct(v) + '</td>'; }).join('') + '<td class="po-w po-g">' + t.games.toFixed(1) + '</td></tr>';
      }).join('') + '</tbody></table></div>';
  }
  const _teamLogoSrc = ab => { const id = TEAM_LOGO_IDS[teamName(ab)]; return id ? 'https://a.espncdn.com/i/teamlogos/nfl/500/' + id + '.png' : ''; };

  const pills = (name, items, now) => items.map(([k, l]) => '<button type="button" data-' + name + '="' + k + '" aria-pressed="' + (String(k) === String(now)) + '">' + l + '</button>').join('');
  function render() {
    const el = root(); if (!el || !data) return;
    const P = S.view === 'players', at = new Date(data.updated).toLocaleString('en-US', { timeZone: 'America/New_York', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
    const keep = document.activeElement && el.contains(document.activeElement) ? ['view', 'round', 'pos', 'fmt', 'sort'].map(a => [a, document.activeElement.getAttribute('data-' + a)]).find(a => a[1] != null) : null;
    const x = el.querySelector('.po-rounds'), sx = x ? x.scrollLeft : 0;
    el.innerHTML = '<div class="po-head"><div><div class="wh-kicker">NFL playoffs' + (P ? ' · ' + LABEL[fmt()] : '') + '</div><h1>' + (P ? 'Playoff projections' : 'Playoff odds') + '</h1></div>' +
        '<div class="po-seg" role="group" aria-label="View">' + pills('view', [['players', 'Players'], ['teams', 'Teams']], S.view) + '</div>' +
        (P ? '<div class="po-seg" role="group" aria-label="Scoring">' + pills('fmt', [['ppr', 'PPR'], ['half', 'Half'], ['std', 'Std']], fmt()) + '</div>' : '') + '</div>' +
      '<p class="po-sub">' + (P ? (S.round < 0 ? 'Points over the whole playoffs: his number in each round, times the chance his team plays it.'
          : when(S.round) + (over(S.round) ? 'This round is over. These were our numbers before the games.' : 'His points if he plays' + (set(S.round) ? '.' : ', the chance his team does, and the likeliest opponent. Listed by points times chance.')))
        : 'How often each team gets there when we play out the season and the bracket ' + Number(data.sims).toLocaleString('en-US') + ' times.') + ' <span>Updated ' + at + ' ET</span></p>' +
      (P ? '<div class="po-pills po-rounds" role="group" aria-label="Round">' + pills('round', [[-1, 'All rounds'], ...ROUNDS.map((n, i) => [i, n])], S.round) + '</div>' +
        '<div class="po-pills po-pos" role="group" aria-label="Position">' + pills('pos', POS, S.pos) + (S.team ? '<button type="button" class="po-tm" data-team="" aria-label="Show every team">' + esc(teamName(S.team)) + ' ✕</button>' : '') + '</div>' + players() : teams()) +
      '<details class="po-how"><summary>How this works</summary><p>We play out the rest of the season and the playoff bracket ' + Number(data.sims).toLocaleString('en-US') + ' times, with the real tiebreakers. That gives the chance each team plays each round, and against whom.</p>' +
        '<p>A player’s points in a round come from our projections against every opponent he could face there, weighted by how likely each one is. His total is those points times the chance his team plays that round, added up.</p>' +
        '<p>A player counts in full or not at all. If we don’t expect him to play a round, it adds nothing.</p></details>';
    // the round picked stays in view on a phone, where that row scrolls sideways
    const y = el.querySelector('.po-rounds'), on = y && y.querySelector('[aria-pressed=true]'), at0 = on && on.offsetLeft - y.offsetLeft;
    if (y) y.scrollLeft = Math.min(at0, Math.max(sx, at0 + on.offsetWidth - y.clientWidth));
    if (keep) el.querySelector('[data-' + keep[0] + '="' + keep[1] + '"]')?.focus({ preventScroll: true });
  }
  window._poRender = render;

  function click(e) {
    const b = e.target.closest('button'); if (!b || !root().contains(b)) return;
    const d = b.dataset;
    if (d.view) { S.view = d.view; }
    else if (d.round) { S.round = +d.round; S.sort = ''; }
    else if (d.pos) S.pos = d.pos;
    else if (d.fmt) S.fmt = d.fmt;
    else if (d.sort) S.sort = d.sort === (S.round < 0 ? 'tot' : 'by') ? '' : d.sort;
    else if (d.team != null) { S.team = d.team; S.view = 'players'; S.pos = 'ALL'; root().closest('.page').scrollTop = 0; }
    else if (d.name) { const p = data.players[d.name], row = p && board(d.name, p); if (row) window.openPlayerCard(row); return; }
    else return;
    render();
  }

  // Every visit asks for this hour's file, so an open tab catches up with the next update.
  window._poOpen = function () {
    const el = root(); if (!el) return;
    if (!el._on) { el._on = true; el.addEventListener('click', click); }
    const now = new Date(), stamp = now.toISOString().slice(0, 13);
    if (data) render(); else el.innerHTML = '<p class="po-msg" role="status">Loading the playoff numbers…</p>';
    if (asked === stamp && data) return;
    asked = stamp;
    fetch(FILE + '?d=' + stamp).then(r => r.ok ? r.json() : Promise.reject(Error(r.status))).then(j => {
      if (!j || !j.players || !j.teams) throw Error('empty');
      data = j; render();
    }).catch(() => { asked = ''; if (!data) el.innerHTML = '<p class="po-msg">Could not load the playoff numbers. Check your connection and open the page again.</p>'; });
  };
})();
