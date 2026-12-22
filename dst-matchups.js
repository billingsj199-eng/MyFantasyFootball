// Weekly D/ST cards and the comparison shared by Rankings and Research.
// Work from completed team games instead of calendar-week windows (byes).
(function () {
  'use strict';
  const SEASON = 2026;
  const code = team => team === 'LA' ? 'LAR' : /^[A-Z]{2,3}$/.test(team || '') ? team : '';
  const fmt = (v, places = 1, unit = '') => Number.isFinite(v) ? v.toFixed(places) + unit : '—';
  const week = n => n >= 1 && n <= 18 ? +n : 0;
  const schedule = team => window.getNflScheduleForTeam?.(team);
  const sim = () => window.SIM_PROJ_2026?.season === SEASON ? window.SIM_PROJ_2026 : null;
  function defaultWeek() {
    return week(window._weeklyScheduleWeek?.()) || week(sim()?.currentWeek) || 1;
  }
  let source, history;
  function indexGames() {
    if (history && source === window.DST_WEEKLY) return history;
    source = window.DST_WEEKLY;
    history = { defense: {}, allowed: {} };
    for (const [team, seasons] of Object.entries(source || {})) {
      for (const game of seasons[SEASON] || []) {
        const offense = code(game.opp.replace(/^@/, ''));
        if (!offense) continue;
        // A fumble lost through the end zone has no individual recovery.
        // Use the offense's own giveaways when available.
        (history.defense[team] ||= []).push(game);
        (history.allowed[offense] ||= []).push(game);
      }
    }
    for (const group of Object.values(history)) {
      for (const games of Object.values(group)) games.sort((a, b) => a.wk - b.wk);
    }
    return history;
  }
  function summarize(games, offense) {
    const n = games.length;
    if (!n) return { games: 0 };
    let sacks = 0, turnovers = 0, dropbacks = 0, pressured = 0, blitzed = 0, complete = true;
    for (const g of games) {
      sacks += g.sck;
      turnovers += offense && Number.isFinite(g.giveaways) ? g.giveaways : g.itc + g.fr;
      // Any uncharted game makes the whole window incomplete.
      const [db, pr, bl] = g.chart || [];
      if (![db, pr, bl].every(Number.isFinite) || db <= 0 || pr < 0 || bl < 0 || pr > db || bl > db) {
        complete = false;
        continue;
      }
      dropbacks += db;
      pressured += pr;
      blitzed += bl;
    }
    return {
      games: n, sacks: sacks / n, turnovers: turnovers / n,
      pressure: complete ? 100 * pressured / dropbacks : null,
      blitz: complete ? 100 * blitzed / dropbacks : null,
    };
  }
  function windows(games, wk, offense = false) {
    const prior = (games || []).filter(g => g.wk < wk);
    return { season: summarize(prior, offense), recent: summarize(prior.slice(-4), offense), through: prior.at(-1)?.wk };
  }
  // Full precision and competition ranks (1, 2, 2, 4). Only assign a rank
  // when the metric is available for every team in the comparison.
  function rankField(rows, key, read = row => row[key]) {
    if (!rows.every(row => Number.isFinite(read(row)))) return;
    const sorted = rows.slice().sort((a,b) => read(b) - read(a));
    let rank;
    sorted.forEach((row, i) => {
      if (!i || read(row) !== read(sorted[i-1])) rank = i + 1;
      const tied = rank !== i + 1 || (i+1 < sorted.length && read(row) === read(sorted[i+1]));
      (row.ranks ||= {})[key] = { rank, tied, total: sorted.length };
    });
  }
  // Historical ranks include teams currently on bye.
  function leagueSplits(logs, wk, keys, offense = false) {
    const splits = Object.fromEntries(Object.entries(logs).map(([team,games]) => [team, windows(games, wk, offense)]));
    for (const period of ['season', 'recent']) {
      const rows = Object.values(splits).map(s => s[period]);
      if (rows.length !== 32) continue;
      for (const key of keys) rankField(rows, key);
    }
    return splits;
  }
  function league(wk) {
    const { defense, allowed } = indexGames();
    return {
      defense: leagueSplits(defense, wk, ['sacks','turnovers','pressure','blitz']),
      allowed: leagueSplits(allowed, wk, ['sacks','turnovers','pressure'], true)
    };
  }
  function matchup(team, wk, splits) {
    team = code(team);
    if (!team || !week(wk)) return null;
    const game = schedule(team)?.[wk];
    const opp = game && !game.bye && code(game.opp);
    const { defense, allowed } = splits || league(wk);
    const data = sim();
    const events = data?.dstEvents?.[wk]?.[team];
    const valid = opp && events?.opp === opp;
    return {
      team, wk, opp, home: game?.home, bye: !!game?.bye,
      points: opp ? data?.weeks?.[wk]?.['DST_' + team]?.[0] : null,
      mean: opp ? data?.dstMeans?.[wk]?.[team] : null,
      expSacks: valid ? events.sacks : null,
      expTake: valid ? events.takeaways : null,
      defense: defense[team] || windows([], wk),
      offense: allowed[opp] || windows([], wk)
    };
  }

  const other = row => row.opp ? (row.home ? 'vs ' : '@ ') + row.opp : row.bye ? 'Bye' : 'TBD';
  const groups = [
    ['Projections', [
      ['points', 'Pts', 'Fantasy points', 'Projected D/ST fantasy points'],
      ['expSacks', 'Sacks', 'Sacks', 'Projected sacks'],
      ['expTake', 'Takeaways', 'Takeaways', 'Projected interceptions plus fumbles recovered']
    ]],
    ['Defense', [
      ['sacks', 'Sacks', 'Sacks / game', 'Sacks per game'],
      ['turnovers', 'Takeaways', 'Takeaways / game', 'Interceptions and opponent fumbles recovered per game'],
      ['pressure', 'Pressure', 'Pressure rate', 'Share of opposing dropbacks under pressure'],
      ['blitz', 'Blitz', 'Blitz rate', 'Share of opposing dropbacks against a blitz']
    ]],
    ['Opponent', [
      ['sacks', 'Sacks allowed', 'Sacks allowed / game', 'Sacks allowed per game'],
      ['turnovers', 'Giveaways', 'Giveaways / game', 'Interceptions thrown and fumbles lost per game'],
      ['pressure', 'Pressure allowed', 'Pressure allowed', 'Share of offensive dropbacks under pressure']
    ]]
  ];
  const metric = (k, v) => k === 'pressure' || k === 'blitz' ? fmt(v, 1, '%') : fmt(v, 2);
  const info = 'Takeaways include interceptions and fumble recoveries. Pressure and blitz rates use PFF charted dropbacks.';
  function rankBadge(place) {
    if (!place) return '';
    const {rank, tied, total} = place;
    const band = rank <= 8 ? 'high' : rank > total-8 ? 'low' : 'mid';
    const label = (tied ? 'Tied for ' : '') + 'NFL rank ' + rank + ' of ' + total;
    return '<span class="dsm-rank" data-band="' + band + '" title="' + label + '" aria-label="' + label + '">' +
      (tied ? 'T-' : '#') + rank + '</span>';
  }
  function rankedMetric(sample, key) {
    const badge = rankBadge(sample.ranks?.[key]);
    return '<b' + (badge ? ' class="dsm-value"' : '') + '>' + metric(key, sample[key]) + badge + '</b>';
  }
  function periods(title, series, fields) {
    const a = series.season, b = series.recent;
    const last = b.games && b.games < 4 ? 'Last ' + b.games : 'Last 4';
    return '<div class="dsm-period"><div class="dsm-line dsm-head"><strong>' + title + '</strong><span>Season</span><span>' + last + '</span></div>' +
      fields.map(([k, , label, tip]) => '<div class="dsm-line"><span title="' + tip + '">' + label + '</span>' +
        rankedMetric(a, k) + rankedMetric(b, k) + '</div>').join('') + '</div>';
  }
  function options(wk, team) {
    const sched = team && schedule(team);
    return Array.from({length:18}, (_,i) => {
      const n = i+1, g = sched?.[n];
      const suffix = !g ? '' : g.bye ? ' · Bye' : (g.home ? ' vs ' : ' @ ') + code(g.opp);
      return '<option value="' + n + '"' + (wk === n ? ' selected' : '') + '>Week ' + n + suffix + '</option>';
    }).join('');
  }
  function card(team, selected) {
    const wk = week(selected) || defaultWeek();
    const row = matchup(team, wk);
    if (!row) return '';
    const d = row.defense, o = row.offense;
    const series = row.opp ? [d, o] : [d];
    const count = series.map((s,i) => (i ? row.opp : row.team) + ' · ' + s.season.games +
      (s.season.games === 1 ? ' game' : ' games') + (s.through ? ' through W' + s.through : '')).join('  /  ');
    const pending = series.some(s => s.season.games && s.season.pressure == null);
    const stats = !source ? '<p class="dsm-info">Game logs unavailable.</p>' :
      '<div class="dsm-splits">' + periods(row.team + ' defense', d, groups[1][1]) +
      (row.opp ? periods(row.opp + ' offense', o, groups[2][1]) : '') + '</div>' +
      '<p class="dsm-info dsm-rank-key">NFL ranks · #1 means most, including sacks and pressure allowed. T means tied.</p>' +
      '<p class="dsm-info">' + count + (pending ? ' · Charting incomplete' : '') +
      (d.season.games && !d.season.ranks?.pressure ? ' · Ranks require data for all 32 teams.' : '') + '</p>';
    return '<section class="card-section dsm-card" data-dsm-team="' + row.team + '">' +
      '<div class="card-section-title">D/ST matchup<select aria-label="D/ST matchup week" class="dsm-week">' + options(wk, team) + '</select></div>' +
      (row.opp ? '<div class="dsm-forecast">' + groups[0][1].map(([k, , label, tip]) =>
        '<div title="' + tip + '"><span>Proj. ' + label.toLowerCase() + '</span><strong>' + fmt(row[k]) + '</strong></div>').join('') + '</div>'
      : '<p class="dsm-info">Week ' + wk + ' · ' + other(row) + '</p>') + stats +
      '<p class="dsm-info">' + info + (row.opp && !Number.isFinite(row.expSacks) ? ' No sack or takeaway forecast for this week.' : '') + '</p></section>';
  }
  document.addEventListener('change', e => {
    if (!e.target.matches('.dsm-card .dsm-week')) return;
    const panel = e.target.closest('.dsm-card');
    const parent = panel.parentElement;
    panel.outerHTML = card(panel.dataset.dsmTeam, +e.target.value);
    parent.querySelector('.dsm-card .dsm-week')?.focus({preventScroll:true});
  });

  const projectionPoints = row => row.mean ?? row.points;
  function weeklyBoard(wk) {
    const splits = league(wk);
    // Rank projections across the whole slate before any search, display
    // cutoff or user rank order is applied. Byes have no weekly projection.
    const teams = Object.keys(source || {});
    const all = teams.map(team => matchup(team, wk, splits));
    const active = all.filter(row => row.opp);
    if (all.length === 32 && all.every(row => row.opp || row.bye)) {
      rankField(active, 'points', projectionPoints);
      rankField(active, 'expSacks');
      rankField(active, 'expTake');
    }
    const byTeam = new Map(all.map(row => [row.team, row]));
    return {
      get: team => byTeam.get(team) || matchup(team, wk, splits),
      count: active.length
    };
  }
  function boardCell(row, field) {
    const value = field.value(row);
    const display = field.i ? metric(field.key, value) : fmt(value);
    const badge = Number.isFinite(value) ? rankBadge(field.place(row)) : '';
    return '<span role="cell" class="dsm-g'+field.i+'"><span class="dsm-stat">'+display+badge+'</span></span>';
  }
  function rankKey(count, pending) {
    const slate = count && count < 32 ? ' Weekly ranks cover '+count+' active teams.' : '';
    return '<div class="dsm-key dsm-info">' +
      '<div class="dsm-legend"><strong>NFL ranks</strong>' +
      '<span class="dsm-rank" data-band="high">Top 8</span>' +
      '<span class="dsm-rank" data-band="mid">Middle</span>' +
      '<span class="dsm-rank" data-band="low">Bottom 8</span>' +
      '<span>#1 = most · T = tied</span></div>' +
      '<div>Higher opponent stats favor the D/ST. Blitz shows frequency.'+slate+'</div>' +
      (pending ? '<div>Missing data appears as a dash. Ranks wait for all teams.</div>' : '')+'</div>';
  }
  function comparison(root, research) {
    let rows = [], expanded = research, period = 'season', group = 0;
    let activeWeek, sortKey = research ? '0-points' : 'rank', desc = research;
    const buttons = (items, attr, choice) => items.map(([k, label]) =>
      '<button type="button" data-dsm-' + attr + '="' + k + '" aria-pressed="' + (choice === k) + '">' + label + '</button>').join('');
    function render() {
      if (root.hidden) return;
      const controls = '<div class="dsm-bar">' + (research
        ? '<strong>D/ST matchups</strong><select class="dsm-week" aria-label="Research matchup week">' + options(activeWeek) + '</select>'
        : '<div class="dsm-tabs" aria-label="D/ST view">' + buttons([[false,'Rankings'],[true,'D/ST stats']],'show',expanded) + '</div>') +
        (!expanded ? '<span class="dsm-info">Week ' + activeWeek + ' · Sacks, takeaways &amp; pressure</span>' : '') +
        (expanded ? '<div class="dsm-tabs" aria-label="Game sample">' + buttons([['season','Season'],['recent','Last 4']],'period',period) + '</div>' : '') + '</div>';
      root.classList.toggle('dsm-expanded',expanded);
      if (!expanded) { root.innerHTML = controls; return; }
      const board = weeklyBoard(activeWeek);
      const data = rows.map(({team, player, rank}) => ({...board.get(team),player,rank}));
      const fields = groups.flatMap(([,cols],i) => {
        const sample = r => i ? r[i===1?'defense':'offense'][period] : r;
        return cols.map(([key, short, , description]) => ({
          key, id:i+'-'+key, short, description, i,
          value:r => sample(r)[key], place:r => sample(r).ranks?.[key]
        }));
      });
      const sort = fields.find(f => f.id === sortKey);
      const val = !sort ? r=>r.rank : sort.key === 'points' ? projectionPoints : sort.value;
      data.sort((a,b) => {
        const x = val(a), y = val(b);
        if (!Number.isFinite(x) || !Number.isFinite(y)) return Number.isFinite(y)-Number.isFinite(x) || a.rank-b.rank;
        return (desc ? y-x : x-y) || a.rank-b.rank;
      });
      const header = (id,label,tip,cls) => {
        const on = id === sortKey;
        const compact = { '1-turnovers':'Take&shy;aways', '1-pressure':'Press.', '2-turnovers':'Give&shy;aways' }[id];
        if (compact) label = '<span class="dsm-full">' + label + '</span><span class="dsm-short">' + compact + '</span>';
        return '<div role="columnheader" class="' + cls + '"' + (on ? ' aria-sort="' + (desc?'descending':'ascending') + '"' : '') +
          '><button type="button" data-dsm-sort="' + id + '" title="' + tip + '" aria-label="' + tip + '">' + label +
          (on ? (desc ? ' ↓' : ' ↑') : '') + '</button></div>';
      };
      const prefix = period === 'season' ? 'Season' : 'Last 4';
      const labels = ['Week '+activeWeek+' projections','Defense · '+prefix,'Opponent offense · '+prefix];
      root.dataset.group = group;
      const top = '<div class="dsm-row dsm-bands" role="row"><span role="columnheader">Week ' + activeWeek + '</span>' +
        labels.map((l,i)=>'<span role="columnheader" class="dsm-g'+i+'">'+l+'</span>').join('') + '</div>' +
        '<div class="dsm-row dsm-labels" role="row">' + header('rank',research?'Team':'Rank',research?'Team order':'Ranking order','dsm-first') +
        fields.map(f=>header(f.id, f.short,groups[f.i][0]+' · '+f.description,'dsm-g'+f.i)).join('') + '</div>';
      const body = data.map(r => '<div role="row" class="dsm-row dsm-team">' +
        '<div role="cell" class="dsm-first"><button type="button" data-dsm-open="'+r.team+'" aria-label="Open '+r.team+' D/ST card">' +
        (research ? '' : '<span>'+r.rank+'</span>')+'<b>'+r.team+'</b><span>'+other(r)+'</span></button></div>' +
        fields.map(f=>boardCell(r, f)).join('')+'</div>').join('');
      const pending = data.some(r => r.opp && fields.some(f => !Number.isFinite(f.value(r)) || !f.place(r)));
      root.innerHTML = controls+'<div class="dsm-tabs dsm-mobile" aria-label="Stat group">'+buttons(groups.map(([name],i)=>[i,name]),'group',group)+'</div>' +
        rankKey(board.count, pending) +
        '<div class="dsm-grid" role="table" aria-label="D/ST matchups for Week '+activeWeek+'">'+top+body+'</div>' +
        '<p class="dsm-info">'+(data.length ? data.length+' D/ST · Ranks use unrounded values. Defense and opponent counts are per game. Rates use PFF charted dropbacks.' : 'No defenses match these filters.')+'</p>';
    }
    function update(entries, wk) {
      rows = entries || [];
      root.hidden = !entries;
      if (!entries) {expanded = research; root.classList.remove('dsm-expanded'); root.replaceChildren(); return;}
      activeWeek = week(wk) || (research && activeWeek) || defaultWeek();
      render();
    }
    root.addEventListener('click',e=>{
      const btn = e.target.closest('button');
      if (!btn) return;
      const {dsmShow,dsmPeriod,dsmGroup,dsmSort,dsmOpen} = btn.dataset;
      if (dsmOpen) {
        const r = rows.find(x=>x.team===dsmOpen);
        if (r) r.open(activeWeek);
        return;
      }
      if (dsmShow) expanded = dsmShow === 'true';
      if (dsmPeriod) period = dsmPeriod;
      if (dsmGroup) {
        group=+dsmGroup;
        sortKey=group+'-'+groups[group][1][0][0];
        desc=true;
      }
      if (dsmSort) {
        desc = dsmSort===sortKey ? !desc : dsmSort!=='rank';
        sortKey=dsmSort;
      }
      const selector=Array.from(btn.attributes).find(a=>a.name.startsWith('data-dsm-'));
      render();
      if(selector) root.querySelector('['+selector.name+'="'+selector.value+'"]')?.focus({preventScroll:true});
    });
    root.addEventListener('change',e=>{
      if(!e.target.matches('.dsm-week')) return;
      activeWeek=+e.target.value;
      render();
      root.querySelector('.dsm-week')?.focus({preventScroll:true});
    });
    document.addEventListener('mff:latedata',()=>{if(expanded)render();});
    return update;
  }
  window.MffDstStats = {
    card, matchup,
    rankings: comparison(document.getElementById('dstRankingStats'),false),
    research: comparison(document.getElementById('dstResearchStats'),true)
  };
})();
