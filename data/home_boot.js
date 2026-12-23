/* Home, and Rankings on phones, while app.js is still downloading: this week's top players, from the small weekly file.
   Same recipe as app.js _computeConsensusWeekly (rank average inside each position, then the
   FantasyPros flex order), minus the sportsbook source. The real board replaces it. */
(() => {
  'use strict';
  const W = window.WEEKLY_PROJ, D = window.D, S = window.NFL_SCHEDULE_2026, abbr = window.TEAM_ABBR_MAP || {};
  if (!W || !D || !S) return;
  // Leave the placeholders when the file is older than a day and a half (offseason, or the daily pull failed),
  // or from before this week's roll: the site moves on Tuesdays at 7am ET, the file about an hour later.
  const now = Date.now(), made = Date.parse(W.updated), roll = new Date(now);
  roll.setUTCHours(11, 0, 0, 0);
  roll.setUTCDate(roll.getUTCDate() - (roll.getUTCDay() + 5) % 7 - (roll.getUTCDay() === 2 && now < roll ? 7 : 0));
  if (!(now - made < 36 * 36e5) || made < roll) return;
  const PPR = 1, queue = { RB: [], WR: [], TE: [] }, flex = [], seen = new Set();
  for (const d of D) {
    const r = W.players[d.n];
    if (!r || !queue[d.s] || d._retired || seen.has(d.n)) continue;
    seen.add(d.n);
    const e = { d, flex: r.fx?.[PPR], pts: [r.p, r.e?.[PPR], r.f?.[PPR], r.c?.[PPR]], ranks: r.fe?.[PPR] == null ? [] : [r.fe[PPR]] };
    queue[d.s].push(e);
    if (e.flex != null) flex.push(e);
  }
  for (const s in queue) {
    const list = queue[s];
    for (let i = 0; i < 4; i++) list.filter(e => e.pts[i] != null).sort((a, b) => b.pts[i] - a.pts[i]).forEach((e, n) => e.ranks.push(n + 1));
    for (const e of list) e.avg = e.ranks.length ? e.ranks.reduce((a, b) => a + b) / e.ranks.length : Infinity;
    list.sort((a, b) => a.avg - b.avg).forEach((e, n) => e.pos = s + (n + 1));
    queue[s] = list.filter(e => e.flex != null);   // ruled out: FantasyPros drops the player before every source does
  }
  const top = flex.sort((a, b) => a.flex - b.flex).slice(0, 11).map(e => queue[e.d.s].shift());

  const page = document.documentElement.classList, list = document.getElementById('homeRankPreview');
  if (!list || !page.contains('mff-starting') || !page.contains('boot')) return;
  const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
  const opp = t => {
    const g = (S[W.week] || []).find(g => g.includes(t));
    return !g ? 'BYE' : g[1] === t ? 'vs ' + g[0] : '@' + g[1];
  };
  const team = d => abbr[d.t] || d.t;

  document.getElementById('homeTitle').textContent = 'Week ' + W.week;
  document.getElementById('homePositions').innerHTML = ['FLEX', 'QB', 'RB', 'WR', 'TE', 'K', 'DST'].map((p, i) =>
    `<button type="button" data-hub="position:${p}" aria-pressed="${!i}">${p === 'DST' ? 'D/ST' : p}</button>`).join('');
  list.dataset.boot = 1;
  list.innerHTML = '<div class="home-player home-cols"><span>#</span><span>Consensus · PPR</span><span>Pos</span><span>Opp</span><span>Our proj</span></div>' +
    top.slice(0, 10).map(({ d }, i) => {
      const t = team(d);
      return `<button type="button" class="home-player preview-player" data-hub="player:${esc(d.n)}"><span class="preview-rank">${i + 1}</span>` +
        `<span class="home-person"><span class="boot-face"></span><span><span class="preview-name">${esc(d.n)}</span><small>${esc(t)}</small></span></span>` +
        `<span class="home-pos">${d.s}</span><span class="home-opp">${opp(t)}</span><strong>…</strong></button>`;
    }).join('');

  // Rankings, phones only. Same rule as app.js prefersWeeklyBoard: who opens on Redraft keeps the plain outline.
  let weekly = false;
  try {
    const saved = localStorage.getItem('mff_board_mode'), visits = +localStorage.getItem('mff_visits') || 0;
    weekly = saved ? saved === 'weekly' : visits + (sessionStorage.getItem('mff_visit') ? 0 : 1) <= 1;
  } catch (_) {}
  const body = document.getElementById('tbody');
  if (!weekly || !body || !matchMedia('(max-width:600px)').matches) return;
  const short = n => { const [first, ...rest] = n.split(' '); return /[a-z]/.test(first) && !first.includes('.') ? first[0] + '. ' + rest.join(' ') : n; };
  const points = e => { const p = e.pts.filter(x => x != null); return p.length ? Math.round(p.reduce((a, b) => a + b) / p.length * 10) / 10 : '–'; };
  const box = document.createElement('div');
  box.id = 'bootRank';
  box.innerHTML = `<header><div><small>Week ${W.week} · PPR</small><b>Weekly rankings</b></div><i></i><i></i><i></i></header><div>` +
    top.map((e, i) => `<p><b>${i + 1}</b><span class="boot-face"></span><span>${esc(short(e.d.n))}<small>${esc(team(e.d))}</small></span>` +
      `<em class="${e.d.s}">${e.pos}</em><strong>${points(e)}<small>Proj</small></strong><strong>${opp(team(e.d)).replace('vs ', '')}<small>Opp</small></strong></p>`).join('') + '</div>';
  document.getElementById('pageRankings').append(box);
  page.add('boot-rows');
  const watch = new MutationObserver(() => {
    if (!body.querySelector('tr[data-idx],#waitWeekly')) return;
    watch.disconnect(); box.remove();
  });
  watch.observe(body, { childList: true });
})();
