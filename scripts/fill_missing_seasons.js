// One card per player, with every season he played.
//
// Finds each QB / RB / WR / TE with a pass, carry, catch or target since 1999 in the official box
// scores and makes sure the season files hold him once, under one name, with all his seasons:
//   * two men filed under one name are pulled apart (Mike Williams of the Bucs and of the Chargers)
//   * one man filed under two spellings is joined (Ben / Benjamin Watson)
//   * seasons and players the files never had are added, 1970-98 from the site's own totals
//
// Run:  python -I scripts/pull_official_game_stats.py      first: the official box scores
//       node scripts/fill_missing_seasons.js               report only (exit 1 if anything is missing)
//       node scripts/fill_missing_seasons.js --write       repair the files; add --detail to list every change
// Run it again after each season (from February on it includes the season just finished): players who
// leave the rosters lose their d.js row, and with it any season only d.js had.
//
// Only the historical files change: all_players.js, legend_careers.js, ep_retired.js, hp.js (the games' list,
// best season per club), weekly_stats_retired_*.js and all_players_weekly_*.js. d.js and weekly_stats_active.js
// belong to the daily jobs. Names follow d.js, else the spelling the site used already, else the league's; a man who
// shares his name with a better known one gets his club or position in brackets. The second spellings
// go to data/same_player.js, so search and old links still find him.
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const DATA = path.join(__dirname, '..', 'data');
const WRITE = process.argv.includes('--write'), DETAIL = process.argv.includes('--detail');
const PLAYERS_CSV = process.env.MFF_PLAYERS_CSV || 'E:/MyFantasyFootball/pbp_cache/players.csv';
const read = f => fs.readFileSync(path.join(DATA, f), 'utf8');
const r1 = v => Math.round(v * 10) / 10;

// ---------- decisions a script cannot make ----------
// Two men, one name: official id (or 1970-98 id) -> the name of the card. Whoever is not listed keeps the plain name.
const NAME = {
  '00-0027702': 'Mike Williams (TB)', '00-0023452': 'Mike Williams (DET)', '00-0033536': 'Mike Williams', '00-0027125': 'Zach Miller (CHI)',
  '00-0023457': 'Mark Clayton (BAL)', '00-0008704': 'Charlie Jones (LAC)', '00-0015331': 'Troy Smith (WR)', '00-0025561': 'Troy Smith',
  '00-0021242': 'Ron Johnson (WR)', '00-0036482': 'Mike Strachan (WR)', '00-0036377': 'Joe Reed (WR)', '00-0002027': 'Reggie Brown (RB)',
  '00-0018568': 'Clarence Williams (ARI)', '00-0031746': 'George Farmer (RB)', '00-0034427': 'Dave Williams (RB)',
  '00-0027076': 'Mike Thomas', '00-0033114': 'Mike Thomas (CIN)', ThomMi00: 'Mike Thomas (RB)',
  '00-0034970': 'Irv Smith Jr.', '00-0035399': 'Stanley Morgan Jr.', '00-0022922': 'Kellen Winslow Jr.', '00-0027809': 'Mickey Shuler Jr.',
  '00-0015195': 'Irv Smith', ClayMa00: 'Mark Clayton', '00-0017209': 'Chris Warren', '00-0001919': 'Derek Brown (TE)', '00-0029857': 'Ryan Griffin (QB)'
};
// One man, two spellings in the files: the one that stays, where counting files picks the other.
const KEEP = { 'Ronald Jones II': 1, 'Melvin Gordon III': 1, 'Nyheim Hines': 1, 'O.J. Simpson': 1, 'D.J. Chark': 1, 'Karim Abdul-Jabbar': 1 };
// Spellings the league's own list cannot link (letters only) -> how the league spells him.
const ALIAS = {
  michaelvick: 'mikevick', beaniewells: 'chriswells', benwatson: 'benjaminwatson', christopherherndon: 'chrisherndon', olabisijohnson: 'bisijohnson',
  jefferywilson: 'jeffwilson', nyheimmillerhines: 'nyheimhines', chigoziemokonkwo: 'chigokonkwo', kennethgainwell: 'kennygainwell',
  zonovanknight: 'bamknight', rocketismail: 'raghibismail', steviejohnson: 'stevejohnson', robertkelley: 'robkelley', mitchtinsley: 'mitchelltinsley',
  drewogletree: 'andrewogletree', deeeskridge: 'dwayneeskridge', karimabduljabbar: 'abdulkarimaljabbar',
  nathancarter: 'natecarter', irvcharles: 'irvincharles', gregdesrosiers: 'gregorydesrosiers'
};
// 1970-98 id -> official id, where name and PFR id cannot link them.
const SAME = { AbduKa00: '00-0000003', CleeCa00: '00-0003103', IsmaRa00: '00-0008060', StewJa00: '00-0015698', HolmDa00: '00-0007647' };
// Real other people whose name only stood on the wrong man's seasons (the son, a 2018 prospect): never a second spelling.
const OTHERS = { 'Chris Warren III': 1 };
// College seasons stored as NFL ones.
const FALSE_ROWS = { 'Rodney Hampton|1989': 1, 'Ottis Anderson|1978': 1 };

// ---------- site data ----------
const sb = { console: { log() {}, warn() {}, error() {} }, document: { addEventListener() {} }, addEventListener() {} };
sb.window = sb; sb.self = sb; vm.createContext(sb);
const run = f => vm.runInContext(read(f).replace(/^(const|let)\s+/gm, 'var '), sb, { filename: f });
const plainJs = vm.createContext({}), value = text => vm.runInContext(text, plainJs);            // one entry of a file that is not pure JSON
const RETIRED = [1, 2, 3].map(i => 'weekly_stats_retired_' + i + '.js'), WEEKLY = [1, 2, 3, 4, 5].map(i => 'all_players_weekly_' + i + '.js');
['team_abbr_map.js', 'legend_birth_years.js', 'd.js', 'all_players.js', 'legend_careers.js', 'ep_retired.js', 'hp.js', 'season_totals_1970_1998.js', 'weekly_stats_active.js']
  .concat(RETIRED, WEEKLY).forEach(run);

// ---------- the real players ----------
const nm = s => String(s || '').normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\(.*?\)/g, '').replace(/\b(jr|sr|ii|iii|iv|v)\b\.?/g, '').replace(/[^a-z]/g, '');
const grp = p => (p === 'FB' || p === 'HB') ? 'RB' : p;
const SKILL = { QB: 1, RB: 1, WR: 1, TE: 1 };
const STATS = ['pc', 'pa', 'py', 'ptd', 'int', 'ra', 'ry', 'rtd', 'rc', 'rcy', 'rctd', 'fl', 'tgt', 'tp', 'st'];
const points = t => r1(.04 * t.py + 4 * t.ptd - t.int + .1 * t.ry + 6 * t.rtd + .5 * t.rc + .1 * t.rcy + 6 * t.rctd - 2 * t.fl + 2 * t.tp + 6 * t.st);
function sum(games) {
  const t = { gp: games.length, g: games };
  STATS.forEach(k => { t[k] = games.reduce((s, g) => s + (g[k] || 0), 0); });
  t.pts = points(t); t.yd = t.py + t.ry + t.rcy;
  return t;
}
// A season counts once he threw, ran, was thrown to, or scored. Men who only covered kicks stay out.
const real = t => t.pa + t.ra + t.rc + t.tgt > 0 || Math.abs(t.pts) > 0;
function csv(text) {
  const out = []; let row = [], cell = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; }
    else if (c === '"') q = true;
    else if (c === ',') { row.push(cell); cell = ''; }
    else if (c === '\n') { row.push(cell.replace(/\r$/, '')); out.push(row); row = []; cell = ''; }
    else cell += c;
  }
  const head = out.shift();
  return out.map(r => Object.fromEntries(head.map((h, i) => [h, r[i]])));
}
const REF = JSON.parse(read('.nflfastr_cache/official_weekly.json'));
const LACKS = JSON.parse(fs.readFileSync(path.join(__dirname, 'games_nflverse_lacks.json'), 'utf8'));   // the reference has these games by now, the site's files may not
const NOW = new Date(), CUR = Math.max(...Object.keys(REF.b).map(Number));
const THROUGH = NOW.getFullYear() > CUR && NOW.getMonth() >= 1 ? CUR : CUR - 1;   // the season in progress belongs to the weekly jobs
const INFO = {}; csv(fs.readFileSync(PLAYERS_CSV, 'utf8')).forEach(r => { if (r.gsis_id) INFO[r.gsis_id] = r; });
const P = {};                                                                     // id -> {id, n, pos, s: {year: totals}}
for (let yr = 1999; yr <= CUR; yr++) {
  const a = REF.a[yr] || {}, b = REF.b[yr] || {};
  new Set(Object.keys(a).concat(Object.keys(b))).forEach(id => {
    const q = yr <= 2000 ? (a[id] || b[id]) : (b[id] || a[id]), e = P[id] = P[id] || { id, cnt: {}, s: {} };
    e.n = q.n; e.cnt[grp(q.pos)] = (e.cnt[grp(q.pos)] || 0) + q.g.length; e.s[yr] = sum(q.g);
  });
}
const KEYS = {};
const know = (k, p) => { if (k) { const l = KEYS[k] = KEYS[k] || []; if (!l.includes(p)) l.push(p); } };
Object.values(P).forEach(p => {
  const r = INFO[p.id] || {};
  p.pos = Object.entries(p.cnt).sort((x, y) => y[1] - x[1])[0][0];
  p.by = r.birth_date ? +r.birth_date.slice(0, 4) : null; p.pfr = r.pfr_id || null; p.espn = r.espn_id || null; p.rookie = +r.rookie_season || null;
  know(nm(p.n), p); know(nm(r.display_name), p);
  ['common_first_name', 'first_name', 'football_name'].forEach(f => { if (r[f] && r.last_name) know(nm(r[f] + ' ' + r.last_name), p); });
});
// 1970-98: the same man by his PFR id, else by name, position and years.
const OLD = sb.SEASON_TOTALS_7098, oldRow = q => Object.assign({ gp: 0, tm: '', pc: 0, pa: 0, tgt: 0, py: 0, ptd: 0, int: 0, ra: 0, ry: 0, rtd: 0, rc: 0, rcy: 0, rctd: 0, fl: 0 }, q, { pts: q.fpts, yd: (q.py || 0) + (q.ry || 0) + (q.rcy || 0) });
const linked = {}; const report = { linkedByName: [] };
Object.values(P).forEach(p => {
  if (!SKILL[p.pos] || !Object.values(p.s).some(real)) return;
  let k = p.pfr && OLD[p.pfr] ? p.pfr : Object.keys(SAME).find(q => SAME[q] === p.id) || null;
  if (!k && !p.pfr && p.rookie && p.rookie < 1999) {
    const first = Math.min(...Object.keys(p.s));
    const c = Object.keys(OLD).filter(q => nm(OLD[q].n) === nm(p.n) && OLD[q].pos === p.pos && OLD[q].y[1] >= 1994 && first - OLD[q].y[1] <= 5 && Math.abs(OLD[q].y[0] - p.rookie) <= 2 && (!p.by || Math.abs(OLD[q].by - p.by) <= 1));
    if (c.length === 1) { k = c[0]; report.linkedByName.push(p.n + ' ' + p.pos + ' ' + k); }
  }
  if (k) { linked[k] = p; OLD[k].seasons.forEach(q => { p.s[q.yr] = oldRow(q); }); }
});
for (const k in OLD) if (!linked[k]) {
  const o = OLD[k], p = P[k] = { id: k, n: o.n, pos: o.pos, by: o.by, pfr: k, s: {}, old: true };
  o.seasons.forEach(q => { p.s[q.yr] = oldRow(q); }); know(nm(o.n), p);
}
// Before 1970, and what lies under that list's points floor: the official seasons of the old legends with a card.
// .whole = every season since 1950 is known, so any other one on file is made up. .clubs = the halves of a season with two clubs.
const OLDER = JSON.parse(fs.readFileSync(path.join(__dirname, 'old_seasons.json'), 'utf8')).players;
for (const n in OLDER) {
  const o = OLDER[n], p = linked[o.id] || P[o.id] || (P[o.id] = { id: o.id, n, pos: o.pos, by: null, pfr: null, s: {}, old: true });
  o.seasons.forEach(q => { p.s[q.yr] = oldRow(q); }); p.whole = true; know(nm(n), p);
  for (const yr in o.clubs) if (p.s[yr]) p.s[yr].clubs = o.clubs[yr];
}
const people = name => { const k = nm(name); return [...new Set((KEYS[k] || []).concat(KEYS[ALIAS[k]] || []))]; };

// ---------- whose season is it? ----------
// Season rows of one file entry -> {year: {pts, yd, rows}}. A traded man can have club rows next to a total row ("2TM").
const allClubs = r => /^\dTM$/.test(r.tm || '');
function perYear(rows) {
  const by = {};
  (rows || []).forEach((r, i) => { if (r && r.yr) (by[r.yr] = by[r.yr] || []).push(i); });
  const out = {};
  for (const yr in by) {
    const l = by[yr].map(i => rows[i]), yd = r => (r.py || 0) + (r.ry || 0) + (r.rcy || 0), add = f => l.reduce((s, r) => s + f(r), 0);
    const total = l.length > 1 && (l.find(allClubs) || l.find(r => Math.abs((r.fpts || 0) * 2 - add(x => x.fpts || 0)) < 1.6 && Math.abs(yd(r) * 2 - add(yd)) < 4));
    out[yr] = { rows: by[yr], pts: total ? total.fpts : add(r => r.fpts || 0), yd: total ? yd(total) : add(yd), gp: total ? total.gp : add(r => r.gp || 0) };
  }
  return out;
}
const regular = (yr, g) => !g.po && g.wk <= (yr >= 2021 || yr === 1993 ? 18 : 17);
function perLog(seasons) {
  const out = {};
  for (const y in seasons || {}) {
    const g = (seasons[y] || []).filter(x => regular(+y, x));
    out[y] = { gp: g.length, pts: r1(g.reduce((s, x) => s + (x.fpts || 0), 0)), yd: g.reduce((s, x) => s + (x.py || 0) + (x.ry || 0) + (x.rcy || 0), 0) };
  }
  return out;
}
const near = (a, b, floor, part) => Math.abs((a || 0) - (b || 0)) <= Math.max(floor, part * Math.max(Math.abs(a || 0), Math.abs(b || 0)));
const fits = (s, t) => near(s.yd, t.yd, 12, .12) && near(s.pts, t.pts, 12, .15);
// {year: person} for one entry; .main = the man most of it is about
function owners(name, S, pos) {
  const c = people(name), votes = new Map(), hit = {}, own = {};
  const vote = (p, n) => votes.set(p, (votes.get(p) || 0) + n);
  for (const yr in S) {
    hit[yr] = c.filter(p => p.s[yr] && fits(S[yr], p.s[yr]));
    if (hit[yr].length === 1) vote(hit[yr][0], Math.abs(S[yr].yd) > 40 ? 3 : 1);
  }
  const rank = l => l.slice().sort((x, y) => (votes.get(y) || 0) - (votes.get(x) || 0) || (y.pos === pos) - (x.pos === pos) || Object.keys(y.s).length - Object.keys(x.s).length)[0] || null;
  const same = c.filter(p => p.pos === pos && Object.keys(S).some(yr => p.s[yr]));                 // no season fits, but only one such man played those years
  const main = votes.size ? rank([...votes.keys()]) : same.length === 1 ? same[0] : null;
  for (const yr in S) {
    const there = c.filter(p => p.s[yr]);
    // only numbers that clearly fit another man make a season his; the rest belongs to the man the entry is about
    own[yr] = hit[yr].length && (Math.abs(S[yr].yd) > 0 || Math.abs(S[yr].pts) > 0) ? rank(hit[yr]) : main || (there.length === 1 ? there[0] : there.length ? rank(there) : null);
  }
  Object.defineProperty(own, 'main', { value: main, enumerable: false });
  return own;
}


// ---------- the season files ----------
const FILES = {};   // file -> {kind, list: [{name, pos, rows | seasons, ...}], write()}
// text files: every entry stays where the entry it came from (e.line) stood, new ones go to the end; untouched ones keep their text
function relist(parts, list, put) {
  const from = new Map(), last = parts.reduce((k, x, i) => typeof x === 'string' ? k : i, 0), out = [];
  list.forEach(e => { const l = e.touched ? e.line : e; from.set(l, (from.get(l) || []).concat(e)); });
  parts.forEach((x, i) => { if (typeof x === 'string') out.push(x); else (from.get(x) || []).forEach(e => out.push(put(e))); if (i === last) (from.get(undefined) || []).forEach(e => out.push(put(e))); });
  return out.join('\n');
}
{ // all_players.js / legend_careers.js: plain JSON after the "="
  const t = read('all_players.js'), i = t.indexOf('['), j = t.lastIndexOf(']');
  const F = FILES['all_players.js'] = { kind: 'ap', list: JSON.parse(t.slice(i, j + 1)).map(p => ({ name: p.name, pos: p.pos, rows: p.career, src: p })) };
  F.write = () => t.slice(0, i) + JSON.stringify(F.list.map(e => { if (!e.touched) return e.src;
    const o = { name: e.name, pos: e.pos, debut: e.rows[0].yr, last: e.rows[e.rows.length - 1].yr };
    if (e.birth) o.birthYear = e.birth;
    o.career = e.rows; return o;
  })) + t.slice(j + 1);
}
{
  const t = read('legend_careers.js'), i = t.indexOf('{'), j = t.lastIndexOf('}'), o = JSON.parse(t.slice(i, j + 1));
  const F = FILES['legend_careers.js'] = { kind: 'lc', list: Object.keys(o).map(n => ({ name: n, pos: '', rows: o[n] })) };
  F.write = () => t.slice(0, i) + JSON.stringify(Object.fromEntries(F.list.map(e => [e.name, e.rows]))) + t.slice(j + 1);
}
{ // ep_retired.js: hand-made text, one season per line; only entries that change are written again
  const parts = []; let cur = null, depth = 0;
  read('ep_retired.js').split('\n').forEach(line => {
    if (!cur && !/^\s*\{(name:|"name":)/.test(line)) { parts.push(line); return; }
    if (!cur) { cur = { text: [] }; depth = 0; }
    cur.text.push(line);
    const bare = line.replace(/"(?:[^"\\]|\\.)*"/g, '');
    depth += (bare.match(/[[{]/g) || []).length - (bare.match(/[\]}]/g) || []).length;
    if (depth === 0) {
      const p = value('(' + cur.text.join('\n').replace(/,\s*$/, '') + ')');
      parts.push(Object.assign(cur, { name: p.name, pos: p.pos, src: p, rows: (p.career || []).filter(r => r.yr).map(r => Object.assign({}, r)), broken: (p.career || []).some(r => !r.yr) }));
      cur = null;
    }
  });
  const F = FILES['ep_retired.js'] = { kind: 'ep', list: parts.filter(x => typeof x === 'object') };
  const js = r => '{' + Object.entries(r).map(([k, v]) => k + ':' + JSON.stringify(v)).join(',') + '}';
  F.write = () => relist(parts, F.list, x => !x.touched ? x.text.join('\n')
    : '    {name:' + JSON.stringify(x.name) + ',pos:"' + x.pos + '",debut:' + x.debut + ',last:' + x.last + ',career:[\n' + x.rows.map(js).join(',\n') + ']},');
}
RETIRED.forEach(f => {
  const t = read(f), at = t.indexOf('WEEKLY_STATS_RETIRED,{') + 'WEEKLY_STATS_RETIRED,'.length, end = t.lastIndexOf('}'), o = JSON.parse(t.slice(at, end + 1));
  const F = FILES[f] = { kind: 'wr', list: Object.keys(o).map(n => ({ name: n, pos: o[n].pos, seasons: o[n].seasons || {}, src: o[n] })) };
  F.write = () => t.slice(0, at) + JSON.stringify(Object.fromEntries(F.list.map(e => [e.name, Object.assign({}, e.src, { seasons: e.seasons })]))) + t.slice(end + 1);
});
const bare = v => Array.isArray(v) ? '[' + v.map(bare).join(',') + ']'
  : v && typeof v === 'object' ? '{' + Object.entries(v).map(([k, x]) => (/^([A-Za-z_]\w*|[1-9]\d*)$/.test(k) ? k : JSON.stringify(k)) + ':' + bare(x)).join(',') + '}' : JSON.stringify(v);
WEEKLY.forEach(f => {
  const lines = read(f).split('\n').map(line => {
    const m = line.match(/^ALL_PLAYERS_WEEKLY\[("(?:[^"\\]|\\.)*")\]=(\{.*\})(;?\s*)$/);
    return m ? { text: line, name: value(m[1]), get seasons() { return this._s || (this._s = value('(' + m[2] + ')').seasons || {}); }, set seasons(v) { this._s = v; }, end: m[3] } : line;
  });
  const F = FILES[f] = { kind: 'ww', list: lines.filter(x => typeof x === 'object') };
  F.write = () => relist(lines, F.list, x => !x.touched ? x.text : 'ALL_PLAYERS_WEEKLY[' + JSON.stringify(x.name) + ']=' + bare({ seasons: x.seasons }) + ';');
});
const careerFiles = ['all_players.js', 'legend_careers.js', 'ep_retired.js'], isLog = F => F.kind === 'wr' || F.kind === 'ww';

// ---------- one name per man ----------
const POS = {}; sb.D.forEach(d => { POS[d.n] = d.s; });
careerFiles.forEach(f => FILES[f].list.forEach(e => { if (e.pos && !POS[e.name]) POS[e.name] = e.pos; }));
const shape = (F, e) => isLog(F) ? perLog(e.seasons) : perYear(e.rows);
const WEIGHT = { ep: 3, ap: 2, lc: 2, wr: 2, ww: 1 };
const dName = {}, nameOf = {}, uses = {}, bodies = {};      // person -> d.js name; exact name -> person; person -> {name: weight}; name -> points per person
sb.D.forEach(d => {
  if (!SKILL[d.s]) return;
  // no season on file there: the man of that name who played last, in that position if there is one
  const late = p => Math.max(...Object.keys(p.s)) + (p.pos === d.s ? .5 : 0);
  const m = owners(d.n, perYear(d.career), d.s).main || people(d.n).filter(p => SKILL[p.pos] && late(p) >= CUR - 3).sort((x, y) => late(y) - late(x))[0];
  nameOf[d.n] = m || null; if (m) dName[m.id] = d.n;
});
Object.values(FILES).forEach(F => F.list.forEach(e => {
  const S = shape(F, e); e.own = owners(e.name, S, e.pos || POS[e.name]); e.S = S;
  const b = bodies[e.name] = bodies[e.name] || {};
  for (const y in e.own) if (e.own[y]) b[e.own[y].id] = (b[e.own[y].id] || 0) + 1 + Math.abs(S[y].pts);
}));
for (const n in bodies) if (!(n in nameOf)) {
  const top = Object.entries(bodies[n]).sort((x, y) => y[1] - x[1])[0];
  nameOf[n] = top ? P[top[0]] : null;                       // null: before 1970, nobody to check against
}
for (const id in NAME) { nameOf[NAME[id]] = P[id]; }
Object.values(FILES).forEach(F => F.list.forEach(e => {
  new Set(Object.values(e.own).filter(p => p && nameOf[e.name] === p)).forEach(p => { const u = uses[p.id] = uses[p.id] || {}; u[e.name] = (u[e.name] || 0) + WEIGHT[F.kind]; });
}));
const named = {}, given = {}, sameLetters = {};                // person -> card name; letters of the names given out / of the names on file
for (const n in nameOf) (sameLetters[nm(n)] = sameLetters[nm(n)] || []).push(nameOf[n]);
report.brackets = [];
function kept(p) {
  if (named[p.id]) return named[p.id];
  let n = NAME[p.id] || dName[p.id];
  if (!n && uses[p.id]) n = Object.entries(uses[p.id]).sort((x, y) => (KEEP[y[0]] || 0) - (KEEP[x[0]] || 0) || y[1] - x[1] || y[0].length - x[0].length)[0][0];
  if (!n) {
    n = (INFO[p.id] && INFO[p.id].display_name) || p.n;
    const clash = (sameLetters[nm(n)] || []).some(q => q !== p) || given[nm(n)];
    if (clash) { const g = [].concat(...Object.values(p.s).map(t => t.g || [])); n += ' (' + (g.length ? club(g) : p.pos) + ')'; report.brackets.push(n + ' ' + p.id); }
  }
  given[nm(n)] = 1;
  return named[p.id] = n;
}
// The club of a season = the one he played most games for.
function club(games) {
  const c = {}; games.forEach(g => { if (g.tm) c[g.tm] = (c[g.tm] || 0) + 1; });
  const most = Math.max(...Object.values(c)); let t = '';
  games.forEach(g => { if (c[g.tm] === most) t = g.tm; });
  return t;
}

const clubOf = (p, yr) => p && p.s[yr] ? p.s[yr].g ? club(p.s[yr].g) : p.s[yr].tm : '';           // for rows that came without a club

// ---------- rows in each file's own format ----------
function seasonRow(kind, p, yr) {
  const t = p.s[yr], r = { yr: +yr, gp: t.gp };
  if (kind !== 'ep') r.tm = clubOf(p, yr) || '';
  ['py', 'ptd', 'int', 'ra', 'ry', 'rtd', 'rc', 'rcy', 'rctd', 'fl'].forEach(k => { r[k] = t[k]; });
  r.fpts = t.pts; r.ppg = t.gp ? r1(t.pts / t.gp) : 0;
  if (kind === 'ap') { r.pc = t.pc; r.pa = t.pa; r.tgt = t.tgt; }
  return r;
}
const LOG = {
  QB: ['py', 'ptd', 'int', 'pa', 'pc', 'ra', 'ry', 'rtd', 'fl'], RB: ['ra', 'ry', 'rtd', 'rec', 'rcy', 'rctd', 'tgt', 'fl'],
  WR: ['tgt', 'rec', 'rcy', 'rctd', 'ry', 'rtd', 'fl'], ww: ['pc', 'pa', 'py', 'ptd', 'int', 'ra', 'ry', 'rtd', 'tgt', 'rec', 'rcy', 'rctd', 'fl']
};
function logRows(kind, pos, p, yr) {
  return p.s[yr].g.map(g => {
    const r = { wk: g.wk, tm: g.tm, opp: g.opp, fpts: points(sum([g])) }, put = k => { r[k] = g[k === 'rec' ? 'rc' : k] || 0; };
    (kind === 'ww' ? LOG.ww : LOG[pos] || LOG.WR).forEach(put);
    ['py', 'ptd', 'int', 'ra'].forEach(k => { if (g[k] && !(k in r)) put(k); });   // a receiver's own pass or carry
    return r;
  });
}

// ---------- repair ----------
const log = [], did = (kind, f, name, text, p) => log.push({ kind, f, name, text, id: p ? p.id : null });
const clearlyOff = (s, t) => Math.abs(s.yd - t.yd) > Math.max(40, .25 * Math.max(s.yd, t.yd)) && Math.abs(s.pts - t.pts) > Math.max(8, .25 * Math.max(s.pts, t.pts));
const otherLeague = r => r.tm !== 'LARams' && /[a-z]/.test(r.tm || '');   // USFL years, club name written out
const seasonsOf = (F, e, yr) => isLog(F) ? e.seasons[yr] : e.S[yr].rows.map(i => e.rows[i]);
// One number per season, so a card shows the same totals whichever list it reads: from 1999 on the row of all_players.js
// (that file is checked game by game), for 1970-98 the site's own season totals. The legends list had hundreds of
// quarterback seasons without their rushing, and counted every fumble as lost.
const inLegends = {};                                          // name -> years of that list
const best = {};                                               // name -> {year: his only row that year}, filled file by file
const COUNTS = ['py', 'ptd', 'int', 'ra', 'ry', 'rtd', 'rc', 'rcy', 'rctd', 'fl'];
function match(n, p, yr, rows, kind) {
  const to = +yr < 1999 && p && p.s[yr] ? seasonRow('lc', p, yr) : (best[n] || {})[yr], i = rows.length > 1 ? rows.findIndex(allClubs) : 0, r = rows[i];
  const tm = kind === 'lc' && r && !r.tm && clubOf(p, yr), same = to && r && Math.abs((r.fpts || 0) - to.fpts) < .15 && COUNTS.every(k => (r[k] || 0) === (to[k] || 0));
  if (!to || !r || otherLeague(r) || (!tm && same && (r.gp || 0) >= to.gp)) return null;
  const x = Object.assign({}, r, { gp: to.gp, fpts: to.fpts, ppg: to.ppg }, tm ? { tm } : {}); COUNTS.forEach(k => { x[k] = to[k] || 0; });
  if (same || rows.length > 1) { x.gp = Math.max(r.gp || 0, to.gp); x.ppg = r1(x.fpts / x.gp); }              // the lower count left out games without a stat
  return rows.map((q, j) => j === i ? x : q);
}

function remember(F, e) {
  if (F.kind !== 'ap' && F.kind !== 'lc') return;
  const b = best[e.name] = best[e.name] || {}, c = {}; e.rows.forEach(r => { c[r.yr] = (c[r.yr] || 0) + 1; });
  e.rows.forEach(r => { if (!b[r.yr] && c[r.yr] === 1) b[r.yr] = r; });
  if (F.kind === 'lc') inLegends[e.name] = c;
}

function repair(f, F) {
  const at = {}; F.list.forEach((e, i) => { at[e.name] = i; });
  // 1. every season goes to its own man, every man goes under his one name
  const men = new Map(), untouched = [];                        // name -> {p, first, at, by: {year: {rows, s, score}}, changed}
  F.list.forEach((e, i) => {
    if (!Object.keys(e.S).length && !e.broken) { untouched.push([i, e]); return; }             // a name without seasons
    const me = e.own.main && SKILL[e.own.main.pos] ? e.own.main : null, home = me ? kept(me) : e.name;
    if (home !== e.name) did('renamed', f, e.name, '-> ' + home, me);
    for (const yr in e.S) {
      const q = e.own[yr], other = q && q !== me && SKILL[q.pos], n = other ? kept(q) : home;
      if (n !== home) did('moved', f, e.name, yr + ' -> ' + n, q);
      if (!men.has(n)) men.set(n, { p: other ? q : me, first: e, at: n in at ? at[n] : i + .5, by: {} });
      const m = men.get(n), s = e.S[yr], ref = m.p && m.p.s[yr];
      if (e.name === n) m.first = e; else m.changed = true;
      const score = (ref && fits(s, ref) ? 4 : 0) + (e.name === n ? 2 : 0);
      if (m.by[yr]) { m.changed = true; if (score <= m.by[yr].score) continue; }
      m.by[yr] = { rows: seasonsOf(F, e, yr), s, score };
      if (n !== home && men.has(home)) men.get(home).changed = true;
      if (n !== home) e.split = true;
    }
  });
  // 2. seasons that are wrong, invented or missing
  F.next = untouched.slice();
  men.forEach((m, n) => {
    const { p, first, by } = m, official = p && SKILL[p.pos];
    let touched = !!m.changed || !!first.broken || !!first.split || first.name !== n;
    const add = yr => { by[yr] = { rows: (by[yr] ? by[yr].rows : []).concat(seasonRow(F.kind, p, yr)) }; touched = true; did('season added', f, n, yr + ': ' + p.s[yr].gp + ' games, ' + p.s[yr].pts + ' pts', p); };
    for (const yr in by) {
      const { rows, s } = by[yr], ref = official && p.s[yr] && real(p.s[yr]) ? p.s[yr] : null;
      const drop = () => { delete by[yr]; touched = true; did('false season dropped', f, n, yr + ': ' + s.gp + ' games, ' + s.pts + ' pts', p); };
      if (FALSE_ROWS[n + '|' + yr]) drop();
      else if (!isLog(F) && rows.some(otherLeague)) { if (ref && rows.every(otherLeague)) add(yr); }
      else if (ref) {
        const off = clearlyOff(s, ref) || (!isLog(F) && (!s.gp && ref.gp || F.kind === 'ep' && +yr < 1999 && !fits(s, ref)));
        if (!off || (isLog(F) && !s.gp)) continue;
        by[yr].rows = isLog(F) ? logRows(F.kind, first.pos || POS[n] || p.pos, p, yr) : [seasonRow(F.kind, p, yr)]; touched = true;
        did('season corrected', f, n, yr + ': ' + s.gp + ' games, ' + s.pts + ' pts -> ' + ref.gp + ' games, ' + ref.pts + ' pts', p);
      } else if (official && !p.old && +yr >= 1999 && +yr <= THROUGH && !(p.s[yr] && p.s[yr].gp) && (s.yd || s.pts)) drop();      // he did not play that year
      else if (F.kind === 'lc' && official && p.whole && !p.s[yr] && +yr >= 1950 && !rows.some(r => r.tm)) drop();                 // a guess
      else if (F.kind === 'ep' && +yr < 1999 && official && !(inLegends[n] || {})[yr]) drop();                                    // half of that file's 1990s rows are invented
    }
    if (official && !isLog(F)) for (const yr in p.s) if (!by[yr] && +yr <= THROUGH && (F.kind !== 'ap' || +yr >= 1999) && real(p.s[yr])) add(yr);
    // 1999 and 2000: the box scores lack a few games. The season stats on file have them, their points did not.
    if (F.kind === 'ap' && official) for (const yr in by) if (by[yr].rows.length === 1 && !by[yr].rows[0].tm && clubOf(p, yr)) {
      const r = Object.assign({}, by[yr].rows[0], { tm: clubOf(p, yr) }); by[yr] = { rows: [r] }; touched = true; did('club filled in', f, n, yr + ': ' + r.tm, p);
    }
    if (official) for (const yr in LACKS) if (by[yr] && LACKS[yr][p.id]) {
      const g = LACKS[yr][p.id].g[0], ref = p.s[yr], rows = by[yr].rows; let now = null;
      if (isLog(F)) { if (!rows.some(x => x.wk === g.wk)) now = rows.concat(logRows(F.kind, first.pos || POS[n] || p.pos, p, yr).filter(x => x.wk === g.wk)).sort((x, y) => x.wk - y.wk); }
      else if (F.kind === 'ap' && rows.length === 1 && rows[0].gp < ref.gp) {
        const r = Object.assign({}, rows[0], { gp: ref.gp }); STATS.forEach(k => { if (k in r && r[k] === ref[k] - (g[k] || 0)) r[k] = ref[k]; });   // other numbers there are the league's season totals already
        r.fpts = points(Object.assign({}, r, { tp: ref.tp, st: ref.st })); r.ppg = r1(r.fpts / r.gp); now = [r];
      }
      if (!now) continue;
      did('missing game added', f, n, yr + ' week ' + g.wk + (isLog(F) ? '' : ': ' + rows[0].gp + ' games, ' + rows[0].fpts + ' pts -> ' + now[0].gp + ' games, ' + now[0].fpts + ' pts'), p); by[yr] = { rows: now }; touched = true;
    }
    if (F.kind === 'ap') for (const yr in by) {
      const r = by[yr].rows[0], ref = +yr <= 2000 && official && p.s[yr]; if (!ref || !['py', 'ptd', 'ry', 'rtd', 'rc', 'rcy', 'rctd'].some(k => r[k] > ref[k])) continue;
      const pts = points(Object.assign({}, r, { tp: ref.tp, st: ref.st })); if (Math.abs(pts - r.fpts) < .15) continue;
      did('points worked out again', f, n, yr + ': ' + r.fpts + ' -> ' + pts, p); by[yr] = { rows: [Object.assign({}, r, { fpts: pts, ppg: r1(pts / r.gp) })] }; touched = true;
    }
    // Two clubs in one season: the season itself comes first ("2TM"), then the halves. Every sum over a career relies on that row.
    if (F.kind === 'lc') for (const yr in by) {
      const l = by[yr].rows; if (l.length < 2 || l.some(allClubs) || l.some(otherLeague) || !l.some(r => r.gp || r.fpts)) continue;
      const his = official && p.s[yr] && real(p.s[yr]) ? +yr < 1999 ? seasonRow('lc', p, yr) : (best[n] || {})[yr] : null, all = { yr: +yr, gp: 0, tm: '' };
      if (his) Object.assign(all, his); else { ['gp', 'fpts'].concat(COUNTS).forEach(k => { all[k] = r1(l.reduce((s, r) => s + (r[k] || 0), 0)); }); all.ppg = all.gp ? r1(all.fpts / all.gp) : 0; }
      const halves = l.filter(r => r.tm); all.tm = halves.length ? halves.length + 'TM' : clubOf(p, yr);
      by[yr] = { rows: [all].concat(halves) }; touched = true; did('total of a season with two clubs added', f, n, yr + ': ' + l.map(r => (r.tm || '?') + ' ' + r.fpts).join(', ') + ' -> ' + all.tm + ' ' + all.gp + ' games, ' + all.fpts, p);
    }
    if (F.kind === 'lc' || F.kind === 'ep') for (const yr in by) {
      const now = match(n, official ? p : null, yr, by[yr].rows, F.kind); if (!now) continue;
      const show = (l, k) => l.map(r => r[k]).join('+'), k = show(by[yr].rows, 'fpts') === show(now, 'fpts') && show(by[yr].rows, 'gp') !== show(now, 'gp') ? 'gp' : 'fpts';
      did(k === 'gp' ? 'games played raised' : 'season matched to the official total', f, n, yr + ': ' + show(by[yr].rows, k) + ' -> ' + show(now, k), p); by[yr] = { rows: now }; touched = true;
    }
    if (!touched) { F.next.push([m.at, first]); return; }
    const years = Object.keys(by).sort((x, y) => x - y);
    if (years.length) F.next.push([m.at, make(F, n, p, first, years.map(y => [y, by[y].rows]), !m.changed && !first.split)]);
  });
  F.next = F.next.sort((x, y) => x[0] - y[0]).map(x => x[1]);
  F.next.forEach(e => remember(F, e));
}
// A changed or new entry. sameSpan: the first and last year on file still count (seasons without a stat).
function make(F, n, p, first, years, sameSpan) {
  const his = first && first.pos && !(p && first.own && first.own.main && first.own.main !== p);           // split off another man's entry: nothing of it is his, not even the position
  const e = { name: n, touched: true, p, pos: p && (NAME[p.id] || !his) ? p.pos : first.pos, line: first ? first.touched ? first.line : first : undefined };
  if (isLog(F)) { e.seasons = Object.fromEntries(years); e.src = Object.assign({}, first && first.src, { pos: e.pos }); return e; }
  e.rows = [].concat(...years.map(y => y[1]));
  const all = e.rows.map(r => +r.yr), src = first && first.name === n ? first.src : null;
  e.debut = Math.min(...all, sameSpan && src && src.debut || 9999); e.last = Math.max(...all, sameSpan && src && src.last || 0);
  e.birth = p && INFO[p.id] && (NAME[p.id] || !src) ? INFO[p.id].birth_date : src && src.birthYear;
  return e;
}
// ---------- players no list has ----------
const recent = Object.values(P).filter(p => SKILL[p.pos] && !p.old && Object.keys(p.s).some(y => +y >= 1999 && +y <= THROUGH && real(p.s[y])));
const strength = p => Object.values(p.s).reduce((s, t) => s + t.pts, 0);
recent.sort((x, y) => strength(y) - strength(x));
function addPlayers(f, F) {
  const there = new Set(F.next.map(e => e.name)), from = F.kind === 'ap' ? 1999 : 0;                                   // all_players.js starts in 1999
  recent.forEach(p => {
    const n = kept(p), ys = Object.keys(p.s).filter(y => +y >= from && +y <= THROUGH && real(p.s[y]));
    if (there.has(n) || (F.kind === 'lc' && !ys.some(y => +y < 1999))) return;                                           // the legends list only needs who played before 1999
    const e = make(F, n, p, null, ys.map(y => { const row = [seasonRow(F.kind, p, y)]; return [y, match(n, p, y, row, F.kind) || row]; }));
    F.next.push(e); remember(F, e); did('player added', f, n, e.rows.length + ' seasons, ' + r1(e.rows.reduce((s, r) => s + r.fpts, 0)) + ' pts, ' + p.pos + ' ' + e.debut + '-' + e.last, p);
  });
}
Object.keys(FILES).forEach(f => { repair(f, FILES[f]); if (FILES[f].kind === 'ap' || FILES[f].kind === 'lc') addPlayers(f, FILES[f]); });
// The page lays the numbered files over each other: a name in two of them would lose the first one's seasons.
[RETIRED, WEEKLY].forEach(group => {
  const at = {};
  group.forEach(f => FILES[f].next.slice().forEach(e => {
    if (!at[e.name]) { at[e.name] = [f, e]; return; }
    const [g, old] = at[e.name], F = FILES[g], p = old.p || e.p || nameOf[e.name], years = Object.assign({}, e.seasons, old.seasons);
    for (const y in e.seasons) if (old.seasons[y] && p && p.s[y] && !fits(perLog(old.seasons)[y], p.s[y]) && fits(perLog(e.seasons)[y], p.s[y])) years[y] = e.seasons[y];
    const all = make(F, e.name, p, old, Object.keys(years).sort((x, y) => x - y).map(y => [y, years[y]]));
    F.next[F.next.indexOf(old)] = all; at[e.name] = [g, all]; FILES[f].next.splice(FILES[f].next.indexOf(e), 1);
    did('joined from two files', g, e.name, 'with ' + Object.keys(e.seasons).join(', '), p);
  }));
});

// ---------- game logs no file has ----------
const active = sb.WEEKLY_STATS_ACTIVE, home = {}, logs = {};
RETIRED.concat(WEEKLY).forEach(f => FILES[f].next.forEach(e => { if (!home[e.name] || FILES[f].kind === 'ww' && active[e.name]) home[e.name] = [f, e]; if (FILES[f].kind === 'ww' || !active[e.name]) Object.keys(e.seasons).forEach(y => { (logs[e.name] = logs[e.name] || {})[y] = 1; }); }));   // a name in the active file never gets the retired file's seasons
recent.forEach(p => {
  const n = kept(p), have = Object.assign({}, logs[n], active[n] && active[n].seasons);
  const miss = Object.keys(p.s).filter(y => +y >= 1999 && +y <= THROUGH && real(p.s[y]) && !(have[y] && (have[y] === 1 || have[y].length)));
  if (!miss.length) return;
  let h = home[n]; if (h && FILES[h[0]].kind === 'wr' && active[n]) h = null;                 // a name in the active file: only the all_players logs fill it up
  const f = h ? h[0] : WEEKLY[WEEKLY.length - 1], F = FILES[f], old = h && h[1];
  const seasons = Object.assign({}, old && old.seasons); miss.forEach(y => { seasons[y] = logRows(F.kind, old && old.pos || p.pos, p, y); did('games added', f, n, y + ': ' + p.s[y].gp + ' games', p); });
  const e = make(F, n, p, old, Object.keys(seasons).sort((x, y) => x - y).map(y => [y, seasons[y]]));
  if (old) F.next[F.next.indexOf(old)] = e; else F.next.push(e);
});

// ---------- the games' list of old players ----------
// hp.js: his best season for every club he played for. One entry per man, under the name of his card. For men who retired
// long ago it is also the only list that gives them a card, so whoever loses the plain name to a namesake gets an entry here.
const MODERN = {
  'St. Louis Rams': 'Los Angeles Rams', 'San Diego Chargers': 'Los Angeles Chargers', 'Oakland Raiders': 'Las Vegas Raiders', 'Los Angeles Raiders': 'Las Vegas Raiders',
  'Houston Oilers': 'Tennessee Titans', 'Tennessee Oilers': 'Tennessee Titans', 'Phoenix Cardinals': 'Arizona Cardinals', 'St. Louis Cardinals': 'Arizona Cardinals',
  'Baltimore Colts': 'Indianapolis Colts', 'Boston Patriots': 'New England Patriots', 'Washington Redskins': 'Washington Commanders'
};
const FULL = { LA: 'Los Angeles Rams' }, today = t => MODERN[t] || t; for (const t in sb.TEAM_ABBR_MAP) if (!FULL[sb.TEAM_ABBR_MAP[t]]) FULL[sb.TEAM_ABBR_MAP[t]] = today(t);
const fullClub = (c, yr) => { if (c === 'BAL' && yr <= 1950) return null;   // the first Baltimore Colts folded: no club of today
  const s = yr < 1999 && (sb.SEASON_TOTALS_7098_TEAMS[c] || []).find(x => Math.max(yr, 1970) >= x[0] && yr <= x[1]); return s ? today(s[2]) : FULL[c]; };
const bestRow = (yr, r) => { const o = { yr: +yr, gp: r.gp || 0 }; COUNTS.forEach(k => { o[k] = r[k] || 0; }); o.fpts = r.fpts; o.ppg = r.gp ? r1(r.fpts / r.gp) : 0; ['pc', 'pa', 'tgt'].forEach(k => { o[k] = r[k] || 0; }); return o; };
function byClub(p, n) {                                         // club -> {year: row}, seasons with two clubs split where the box scores allow it
  const out = {}, put = (t, yr, r) => { if (t) (out[t] = out[t] || {})[yr] = bestRow(yr, r); }, years = Object.assign({}, p.s, best[n]);
  for (const yr in years) {
    if (+yr > THROUGH || p.s[yr] && !real(p.s[yr])) continue;
    const row = (best[n] || {})[yr], s = p.s[yr], clubs = {}; ((s && s.g) || []).forEach(g => { const t = fullClub(g.tm, +yr); (clubs[t] = clubs[t] || []).push(g); });
    if (s && s.clubs) { s.clubs.forEach(q => put(fullClub(q.tm, +yr), yr, q)); continue; }
    if (Object.keys(clubs).length > 1) { for (const t in clubs) { const q = sum(clubs[t]); if (real(q)) put(t, yr, Object.assign(q, { fpts: q.pts })); } continue; }
    const r = row && !allClubs(row) && !otherLeague(row) ? row : s && !allClubs(s) ? Object.assign({}, s, { fpts: s.pts }) : null;
    if (r) put(s && s.g ? Object.keys(clubs)[0] : fullClub(s && s.tm && !allClubs(s) ? s.tm : r.tm, +yr), yr, r);                // the official club first: many old rows have none
  }
  return out;
}
const HPF = { text: read('hp.js'), next: [] };
{
  const men = {}, differs = (x, y) => x.yr !== y.yr || Math.abs(x.fpts - y.fpts) >= .15 || COUNTS.some(k => (x[k] || 0) !== (y[k] || 0));
  const add = (h, p, n) => {                                      // h: the entry on file, or null
    const mine = byClub(p, n), was = h ? h._bestByTeam || {} : {}, now = {}, own = h ? owners(h.n, perYear(Object.values(was)), h.s) : {}, gone = [];
    const under = (OLD[p.pfr] || OLD[p.id] || {}).tms || {}, small = new Set(Object.entries(under).map(([y, c]) => fullClub(c, +y)));   // clubs of years below that file's points floor
    for (const t in was) {
      const r = was[t], q = own[r.yr], c = today(t), seasons = Object.values(mine[c] || {}), alien = q && q !== p, known = p.s[r.yr] && real(p.s[r.yr]) && !allClubs(p.s[r.yr]), madeUp = p.whole && (p.s[r.yr] ? p.s[r.yr].clubs : r.yr >= 1950 && !(best[n] || {})[r.yr]);
      let top = seasons.concat(!alien && !known && !madeUp && !(+r.yr >= 1999 && !p.old) ? [r] : []).sort((x, y) => y.fpts - x.fpts)[0];
      const same = (mine[c] || {})[r.yr]; if (same && top && same.fpts > top.fpts - .05) top = same;
      if (!top || madeUp && !(top.fpts > 0)) { if (!top && !small.has(c)) gone.push(c); did(alien ? 'season of a namesake dropped' : 'wrong season dropped', 'hp.js', n, t + ' ' + r.yr + ': ' + r.fpts, p); continue; }
      if (differs(top, r)) { did('best season corrected', 'hp.js', n, t + ' ' + r.yr + ': ' + r.fpts + ' -> ' + top.yr + ': ' + top.fpts, p); now[t] = top; } else now[t] = r;
    }
    for (const c in mine) if (!Object.keys(was).some(t => today(t) === c) && Object.values(mine[c]).some(r => r.fpts > 0)) {
      now[c] = Object.values(mine[c]).sort((x, y) => y.fpts - x.fpts)[0]; if (h) did('club added', 'hp.js', n, c + ' ' + now[c].yr + ': ' + now[c].fpts, p);
    }
    const years = [].concat(Object.keys(p.s).filter(y => real(p.s[y])), Object.keys(best[n] || {}), Object.keys(under), Object.values(now).map(r => r.yr)).map(Number).filter(y => y <= THROUGH);
    if (!years.length) return h;
    let [from, to] = h ? h._yrs.split('-').map(Number) : [9999, 0]; const lo = Math.min(...years), hi = Math.max(...years);
    if (from > lo || from >= 1970 && lo - from > 2) from = lo; if (to < hi || to - hi > 2) to = hi;                              // up to two years without a stat may stay
    if (p.whole) { const l = Object.keys(p.s).map(Number); if (from >= 1950) from = Math.min(...l); to = Math.max(...l); }
    const clubs = ((h && h._teams) || []).filter(t => !gone.includes(today(t))), yrs = from + '-' + to;
    Object.keys(now).forEach(t => { if (!clubs.some(x => today(x) === today(t))) clubs.push(t); });
    if (h && h._yrs !== yrs) did('years corrected', 'hp.js', n, h._yrs + ' -> ' + yrs, p);
    return { n, s: h ? h.s : p.pos, _teams: clubs, _yrs: yrs, _retired: true, _bestByTeam: now };
  };
  sb.HP.forEach(h => {
    const own = SKILL[h.s] ? owners(h.n, perYear(Object.values(h._bestByTeam || {})), h.s) : {}, here = nameOf[h.n];
    const p = here && Object.values(own).includes(here) ? here : own.main;
    if (!p || !SKILL[p.pos]) { HPF.next.push(h); return; }        // before 1970, nobody to check against
    const n = kept(p), twin = men[p.id];
    if (twin) { did('double dropped', 'hp.js', h.n, 'he is ' + n, p); return; }
    men[p.id] = 1; if (n !== h.n) did('renamed', 'hp.js', h.n, '-> ' + n, p);
    HPF.next.push(add(h, p, n));
  });
  const cards = new Set([].concat(sb.D.map(d => d.n), FILES['all_players.js'].next.map(e => e.name), FILES['ep_retired.js'].next.map(e => e.name), HPF.next.map(h => h.n)));
  for (const id in NAME) {
    const n = NAME[id].replace(/ (\(.*\)|Jr\.)$/, ''), e = !cards.has(n) && FILES['legend_careers.js'].next.find(x => x.name === n), p = e && owners(n, perYear(e.rows), '').main;
    if (!p || !SKILL[p.pos]) continue;
    const h = add(null, p, n); HPF.next.push(h); cards.add(n); did('player added', 'hp.js', n, h.s + ' ' + h._yrs + ', ' + h._teams.join(', '), p);
  }
}

// ---------- birthdays ----------
// The page takes a birthday by name, from a list new college players join every Monday (and a second list in app.js).
// all_players.js carries the right one where that is a namesake's, where two men share a name, where its own is wrong,
// and for men who left the league lately and are on neither list.
const listed = {}; for (const x of read('../app.js').matchAll(/LEGEND_BIRTH_YEARS\["([^"]+)"\] = "([\d-]+)"/g)) listed[x[1]] = x[2];
Object.assign(listed, sb.LEGEND_BIRTH_YEARS);
FILES['all_players.js'].next.forEach((e, i, l) => {
  const p = e.p || e.own && e.own.main, born = p && INFO[p.id] && INFO[p.id].birth_date; if (!born) return;
  const said = listed[e.name], has = e.touched ? e.birth : e.src.birthYear, last = Math.max(...Object.keys(perYear(e.rows)));
  const wrong = has && (String(has).length > 4 ? Math.abs(new Date(has) - new Date(born)) > 40 * 864e5 : +has !== parseInt(born));
  if (e.name === 'Sean Bennett') return;                                   // sources disagree: 1975-11-09 or 1977-03-17
  if (has === born || !(NAME[p.id] || wrong || (said ? Math.abs(parseInt(said) - parseInt(born)) > 1 : !has && last >= CUR - 2))) return;
  did('birthday corrected', 'all_players.js', e.name, (has || said || 'none') + ' -> ' + born, p);
  l[i] = Object.assign({}, e, { touched: true, birth: born });
});

// ---------- second spellings, for search and old links ----------
const spelling = {}, stands = new Set([].concat(...Object.values(FILES).map(F => F.next.map(e => e.name)), sb.D.map(d => d.n)));
try { const t = read('same_player.js'); Object.assign(spelling, JSON.parse(t.slice(t.indexOf('{'), t.lastIndexOf('}') + 1))); } catch (e) { /* first run */ }
log.forEach(x => { if (x.kind === 'renamed') spelling[x.name] = x.text.slice(3); });
sb.HP.forEach(h => { const m = SKILL[h.s] && owners(h.n, perYear(Object.values(h._bestByTeam || {})), h.s).main; if (m && SKILL[m.pos] && kept(m) !== h.n) spelling[h.n] = kept(m); });
for (const n in active) if (SKILL[active[n].pos]) { const m = owners(n, perLog(active[n].seasons), active[n].pos).main; if (m && SKILL[m.pos] && kept(m) !== n) spelling[n] = kept(m); }
for (const n in spelling) while (!stands.has(spelling[n]) && spelling[spelling[n]]) spelling[n] = spelling[spelling[n]];
for (const n in spelling) if (stands.has(n) || !stands.has(spelling[n]) || OTHERS[n]) delete spelling[n];

// ---------- report ----------
const kinds = {}; log.forEach(x => { const k = x.f.replace(/_\d\.js$/, '').replace('.js', '') + ': ' + x.kind; (kinds[k] = kinds[k] || []).push(x); });
Object.keys(kinds).sort().forEach(k => {
  console.log(k.padEnd(48), String(kinds[k].length).padStart(5), ' on ' + new Set(kinds[k].map(x => x.name)).size + ' names');
  if (DETAIL) kinds[k].forEach(x => console.log('    ' + x.name + ' ' + x.text));
});
console.log('second spellings on file:', Object.keys(spelling).length, report.brackets.length ? '| new names in brackets: ' + report.brackets.join(', ') : '');
if (WRITE && log.length) {
  for (const f in FILES) { FILES[f].list = FILES[f].next; const t = FILES[f].write(); if (t !== read(f)) fs.writeFileSync(path.join(DATA, f), t, 'utf8'); }
  { const t = HPF.text, i = t.indexOf('['), j = t.lastIndexOf(']'), now = t.slice(0, i) + JSON.stringify(HPF.next) + t.slice(j + 1); if (now !== t) fs.writeFileSync(path.join(DATA, 'hp.js'), now, 'utf8'); }
  fs.writeFileSync(path.join(DATA, 'same_player.js'), '/* second spelling -> name of the card; written by scripts/fill_missing_seasons.js */\nwindow.SAME_PLAYER=' + JSON.stringify(spelling) + ';\n', 'utf8');
}
console.log(log.length ? (WRITE ? 'WROTE ' : 'would change ') + log.length + ' things on ' + new Set(log.map(x => x.id || x.name)).size + ' players' : 'Every player has one card with all his seasons.');
process.exitCode = !WRITE && log.length ? 1 : 0;
if (require.main !== module) module.exports = { sb, P, OLD, INFO, people, nm, owners, perYear, perLog, fits, real, points, sum, NAME, ALIAS, THROUGH, CUR, SKILL, report, RETIRED, WEEKLY, read, DATA, r1, near, regular, log, FILES, kept, spelling, nameOf, seasonRow };
