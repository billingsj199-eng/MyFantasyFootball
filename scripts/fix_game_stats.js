// Games stats audit + repair: every NFL season / game row the Games page reads, checked
// against the official box scores (scripts/pull_official_game_stats.py, run that first).
//
// Run:  node scripts/fix_game_stats.js            report only (exit 1 if anything is off)
//       node scripts/fix_game_stats.js --write    repair the data files
//       add --detail N to list the N biggest changes per file
//
// Scoring basis for every stored fpts: half PPR, INT -1, FL -2, 2-pt conversions +2,
// return / fumble-recovery TDs +6 (what weekly_stats_active, the trivia boards and the 1970-98 totals use;
// games add 0.5 per catch on top for PPR). The audit of 2026-12-16 found three bases mixed
// together (INT -2 seasons, retired game logs with no reception points at all), 2025 rows
// stamped with 2026 teams, and the cancelled 2022 W17 BUF-CIN game counted.
//
// A stored stat is only replaced when the references agree against it: both nflverse
// releases, or the PFR season leaders (data/season_leaders.js) for that category. Small
// yardage differences (under 10) are left alone, sources disagree on those.
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const DATA = path.join(__dirname, '..', 'data');
const WRITE = process.argv.includes('--write');
const DETAIL = process.argv.includes('--detail') ? +process.argv[process.argv.indexOf('--detail') + 1] || 20 : 0;
const r1 = v => Math.round(v * 10) / 10;
const read = f => fs.readFileSync(path.join(DATA, f), 'utf8');

// ---------- site data ----------
const sb = { console: { log() {}, warn() {}, error() {} }, document: { addEventListener() {} }, addEventListener() {} };
sb.window = sb; sb.self = sb; vm.createContext(sb);
const run = f => vm.runInContext(read(f).replace(/^(const|let)\s+/gm, 'var '), sb, { filename: f });
['team_abbr_map.js', 'season_leaders.js', 'd.js', 'all_players.js', 'legend_careers.js', 'hp.js', 'ep_retired.js', 'weekly_stats_active.js',
  'weekly_stats_retired_1.js', 'weekly_stats_retired_2.js', 'weekly_stats_retired_3.js',
  'all_players_weekly_1.js', 'all_players_weekly_2.js', 'all_players_weekly_3.js', 'all_players_weekly_4.js', 'all_players_weekly_5.js'].forEach(run);

// ---------- names / teams ----------
const nm = s => String(s || '').toLowerCase().replace(/\(.*?\)/g, '').replace(/\b(jr|sr|ii|iii|iv|v)\b\.?/g, '').replace(/[^a-z]/g, '');
const ALIAS = {
  michaelvick: 'mikevick', beaniewells: 'chriswells', benwatson: 'benjaminwatson', christopherherndon: 'chrisherndon',
  olabisijohnson: 'bisijohnson', jefferywilson: 'jeffwilson', nyheimmillerhines: 'nyheimhines',
  chigoziemokonkwo: 'chigokonkwo', kennethgainwell: 'kennygainwell', zonovanknight: 'bamknight', rocketismail: 'raghibismail', steviejohnson: 'stevejohnson', robertkelley: 'robkelley', mitchtinsley: 'mitchelltinsley'
};
const key = n => ALIAS[nm(n)] || nm(n);
const CANON = {
  LA: 'LAR', LARams: 'LAR', STL: 'LAR', RAM: 'LAR', SD: 'LAC', SDG: 'LAC', OAK: 'LV', RAI: 'LV', LVR: 'LV', WSH: 'WAS', JAC: 'JAX',
  GNB: 'GB', KAN: 'KC', SFO: 'SF', TAM: 'TB', NWE: 'NE', NOR: 'NO', PHO: 'ARI', ARZ: 'ARI', CRD: 'ARI', BLT: 'BAL', CLV: 'CLE', HST: 'HOU', SL: 'LAR'
};
const canon = t => { t = (sb.TEAM_ABBR_MAP && sb.TEAM_ABBR_MAP[t]) || t || ''; return CANON[t] || t; };
const FULL = {};
Object.entries(sb.TEAM_ABBR_MAP).forEach(([full, ab]) => { if (!FULL[canon(ab)]) FULL[canon(ab)] = full; });
Object.assign(FULL, { LAR: 'Los Angeles Rams', LAC: 'Los Angeles Chargers', LV: 'Las Vegas Raiders', WAS: 'Washington Commanders', ARI: 'Arizona Cardinals', TEN: 'Tennessee Titans', IND: 'Indianapolis Colts', NE: 'New England Patriots' });
const grp = p => (p === 'FB' || p === 'HB') ? 'RB' : p;
const SKILL = { QB: 1, RB: 1, WR: 1, TE: 1 };

// ---------- official reference ----------
const REF = JSON.parse(read('.nflfastr_cache/official_weekly.json'));
const CUR = Math.max(...Object.keys(REF.b).map(Number));
const STATS = ['pc', 'pa', 'py', 'ptd', 'int', 'ra', 'ry', 'rtd', 'rc', 'rcy', 'rctd', 'fl'];
const YARDS = { py: 1, ry: 1, rcy: 1 };
const rec = r => (r.rc != null ? r.rc : r.rec) || 0;
const val = (r, k) => k === 'rc' ? rec(r) : (r[k] || 0);
const basis = r => 0.04 * (r.py || 0) + 4 * (r.ptd || 0) - (r.int || 0) + 0.1 * (r.ry || 0) + 6 * (r.rtd || 0)
  + 0.5 * rec(r) + 0.1 * (r.rcy || 0) + 6 * (r.rctd || 0) - 2 * (r.fl || 0);
const bonus = o => 2 * (o.tp || 0) + 6 * (o.st || 0);
function sumGames(games) {
  const t = { gp: games.length, tp: 0, st: 0 };
  STATS.forEach(k => { t[k] = 0; });
  games.forEach(g => STATS.concat('tp', 'st').forEach(k => { t[k] += g[k] || 0; }));
  return t;
}
// name + year -> [{id, pos, a:{games,tot}, b:{games,tot}}]
const IDX = {};
for (const side of ['a', 'b']) for (const yr in REF[side]) for (const id in REF[side][yr]) {
  const p = REF[side][yr][id], k = key(p.n) + yr;
  const list = IDX[k] = IDX[k] || [];
  let e = list.find(x => x.id === id);
  if (!e) list.push(e = { id, n: p.n, pos: grp(p.pos), yr: +yr });
  e[side] = { g: p.g, tot: sumGames(p.g) };
}
const main = e => (e.yr <= 2000 && e.a) ? e.a : (e.b || e.a);
const away = (r, e) => Math.min(...[e.a, e.b].filter(Boolean).map(s => Math.abs((r.py || 0) - s.tot.py) + Math.abs((r.ry || 0) - s.tot.ry) + Math.abs((r.rcy || 0) - s.tot.rcy)));
const vol = r => Math.abs(r.py || 0) + Math.abs(r.ry || 0) + Math.abs(r.rcy || 0);
function find(name, pos, yr, r) {
  const list = IDX[key(name) + yr];
  if (!list) return { none: true };
  pos = grp(pos);
  const same = SKILL[pos] ? list.filter(e => e.pos === pos) : [];
  const near = es => es.slice().sort((x, y) => away(r, x) - away(r, y))[0];
  const close = e => away(r, e) <= Math.max(60, 0.15 * vol(r));
  if (same.length === 1) return { e: same[0] };
  const best = near(same.length ? same : list);
  return close(best) ? { e: best } : { skip: true };   // two namesakes, or another position: need the numbers to match
}
// PFR season leaders: player + year -> official category totals
const PFR = {};
const PF = { passing: { pass_cmp: 'pc', pass_att: 'pa', pass_yds: 'py', pass_td: 'ptd', pass_int: 'int' }, rushing: { rush_att: 'ra', rush_yds: 'ry', rush_td: 'rtd' }, receiving: { rec: 'rc', rec_yds: 'rcy', rec_td: 'rctd' } };
for (const yr in sb.SEASON_LEADERS) for (const cat in PF) (sb.SEASON_LEADERS[yr][cat] || []).forEach(r => {
  const k = key(r.name) + yr, o = PFR[k] = PFR[k] || {};
  for (const c in PF[cat]) if (r[c] != null) { const f = PF[cat][c]; o[f] = (f in o && o[f] !== r[c]) ? null : r[c]; }  // null = namesakes
});
// The play-by-play feed drops the yards after a lateral, so it can run a little SHORT of the
// official total (Josh Allen 2018: 2,074 real, 2,044 in the feed; Rodgers 2009 rushing 316 / 304).
// A stored total slightly above it stays. 2022 is the exception: that was the cancelled BUF-CIN game.
const lateral = (yr, cur, ref) => yr !== 2022 && yr >= 2001 && cur > ref && cur - ref <= 35;
// The value a stored stat should have, or undefined when the references don't settle it.
function truth(e, k, cur, pfr) {
  const tol = YARDS[k] ? 9 : (k === 'pc' || k === 'pa' || k === 'ra') ? 2 : k === 'fl' ? 1 : 0;
  const ok = v => Math.abs(v - cur) <= tol;
  if (pfr && pfr[k] != null) return ok(pfr[k]) ? undefined : pfr[k];
  const a = e.a && e.a.tot[k], b = e.b && e.b.tot[k];
  if ((a != null && ok(a)) || (b != null && ok(b))) return undefined;
  if (YARDS[k] && lateral(e.yr, cur, Math.max(a || 0, b || 0))) return undefined;
  if (a == null || b == null) return a == null ? b : a;
  return Math.abs(a - b) <= tol ? b : (e.yr <= 2000 ? a : b);
}

// ---------- repair ----------
const rep = {};
const note = (f, kind, row) => { const x = rep[f] = rep[f] || { rows: 0, kinds: {}, list: [] }; x.kinds[kind] = (x.kinds[kind] || 0) + 1; if (row) x.list.push(row); };
const count = f => { (rep[f] = rep[f] || { rows: 0, kinds: {}, list: [] }).rows++; };
const PHANTOM = { 'Ryan Fitzpatrick|2007': 1, 'Tommy Maddox|2000': 1, 'Dan Orlovsky|2004': 1, 'Arrelious Benn|2009': 1,
  'Todd Gurley|2012': 1, 'Todd Gurley|2013': 1, 'Todd Gurley|2014': 1, 'Todd Gurley|2021': 1, 'Ryan Grant|2004': 1,
  'Steve Beuerlein|2001': 1, 'Charlie Batch|2008': 1, 'Jon Kitna|2009': 1, 'Darren Sproles|2006': 1, 'Matt Moore|2008': 1 };   // college / XFL numbers, or years he never played
const keepTm = (like, t) => (like === 'WSH' && t === 'WAS') ? 'WSH' : t;

function setPpg(r) { if (r.ppg != null && r.gp > 0) r.ppg = r1(r.fpts / r.gp); }

// One career-season row. opts.team: limit the reference to games for that club (trade splits).
function fixSeason(f, name, pos, r, opts) {
  opts = opts || {};
  const yr = +r.yr;
  if (!yr || r.fpts == null) return false;
  count(f);
  const before = r.fpts;
  if (yr < 1999) {   // no box-score reference: only convert an INT -2 total
    if ((r.int || 0) > 0 && Math.abs(r.fpts - (basis(r) - r.int)) < 0.45) { r.fpts = r1(r.fpts + r.int); setPpg(r); note(f, 'basis'); return true; }
    return false;
  }
  const hit = find(name, pos, yr, r);
  if (!hit.e) { if (hit.none && (r.fpts || 0) >= 20) note(f, 'unmatched', [name, yr, r.fpts, 'no official row']); else if (hit.skip) note(f, 'namesake-skipped'); return false; }
  let e = hit.e, changed = {};
  const split = opts.team;
  if (split) {
    const cut = s => { const g = s.g.filter(x => canon(x.tm) === split); return { g, tot: sumGames(g) }; };
    e = { id: e.id, yr: e.yr, pos: e.pos, a: e.a && cut(e.a), b: e.b && cut(e.b) };
    if (!main(e).g.length) return false;
  }
  const pfr = split ? null : PFR[key(name) + yr];
  const one = (IDX[key(name) + yr] || []).filter(x => SKILL[x.pos]).length === 1;
  STATS.forEach(k => {
    const fld = k === 'rc' && r.rc == null ? 'rec' : k;
    if (r[fld] == null) return;
    const t = truth(e, k, r[fld] || 0, one ? pfr : null);
    if (t !== undefined) { changed[fld] = [r[fld], t]; r[fld] = t; }
  });
  const m = main(e);
  if (r.gp != null && r.gp < m.g.length) { changed.gp = [r.gp, m.g.length]; r.gp = m.g.length; }
  if (r.gp != null && opts.hardGp && r.gp > m.g.length + 4 && Object.keys(changed).length > 3) { changed.gp = [r.gp, m.g.length]; r.gp = m.g.length; }
  let want = r1(basis(r) + bonus(m.tot));
  if ([e.a, e.b].some(s => s && Math.abs(basis(s.tot) + bonus(s.tot) - r.fpts) <= 0.6)) want = r.fpts;   // already the full official score
  if (Math.abs(r.fpts - want - 6) < 0.3) want = r.fpts;   // a fumble-recovery TD the reference files under defense
  if (Math.abs(want - r.fpts) > 0.6) { changed.fpts = [r.fpts, want]; r.fpts = want; }
  if (opts.tm && r.tm && !/\dTM|\//.test(r.tm)) {
    const teams = [...new Set(m.g.map(g => canon(g.tm)).filter(Boolean))];
    if (teams.length && !teams.includes(canon(r.tm))) {
      const main1 = teams.sort((x, y) => m.g.filter(g => canon(g.tm) === y).length - m.g.filter(g => canon(g.tm) === x).length)[0];
      changed.tm = [r.tm, main1]; r.tm = keepTm(r.tm, main1); note(f, 'team');
    }
  }
  const ks = Object.keys(changed);
  if (!ks.length) return false;
  setPpg(r);
  if (ks.some(k => STATS.includes(k) || k === 'rec')) note(f, 'stats');
  if (changed.fpts) note(f, Math.abs(changed.fpts[0] - changed.fpts[1]) > 10 ? 'fpts>10' : 'fpts');
  rep[f].list.push([name, pos, yr, before, r.fpts, JSON.stringify(changed)]);
  return true;
}
// A whole career: split seasons (2TM / CAR / SFO) compare each club row to that club's games.
function fixCareer(f, name, pos, rows, opts) {
  if (!Array.isArray(rows)) return false;
  let any = false;
  for (let i = rows.length - 1; i >= 0; i--) if (PHANTOM[name + '|' + rows[i].yr]) { note(f, 'phantom-removed', [name, rows[i].yr, rows[i].fpts, 'removed']); rows.splice(i, 1); any = true; }
  const per = {};
  rows.forEach(r => { per[r.yr] = (per[r.yr] || 0) + 1; });
  rows.forEach(r => {
    const part = per[r.yr] > 1 && r.tm && !/\dTM/.test(r.tm);
    if (fixSeason(f, name, pos, r, Object.assign({}, opts, part ? { team: canon(r.tm) } : null))) any = true;
  });
  return any;
}
const regular = (yr, g) => !g.po && g.wk <= (yr >= 2021 ? 18 : 17);
// Weekly logs: {name:{pos,seasons:{yr:[games]}}}
function fixWeekly(f, name, pos, seasons) {
  let any = false;
  for (const y in seasons) {
    const yr = +y, rows = seasons[y];
    if (yr < 1999 || !Array.isArray(rows)) continue;
    const reg = rows.filter(g => regular(yr, g));
    if (!reg.length) continue;
    const tot = sumGames(reg.map(g => Object.assign({}, g, { rc: rec(g) })));
    const hit = find(name, pos, yr, tot);
    if (!hit.e) {
      // still put reception points back on a standard-scoring row
      rows.forEach(g => { count(f); const d = (g.fpts || 0) - basis(g); if (rec(g) > 0 && Math.abs(d + 0.5 * rec(g)) < 0.3) { g.fpts = r1(g.fpts + 0.5 * rec(g)); note(f, 'basis'); any = true; } });
      continue;
    }
    // Stats whose weekly sum already equals the PFR season total: the box-score feed is the one that is off.
    const pfr = (IDX[key(name) + yr] || []).filter(x => SKILL[x.pos]).length === 1 ? PFR[key(name) + yr] || {} : {};
    const settled = {};
    STATS.forEach(k => { if (pfr[k] != null && Math.abs(pfr[k] - tot[k]) <= (YARDS[k] ? 3 : 0)) settled[k] = 1; });
    const e = hit.e, at = (s, wk) => s && s.g.find(x => x.wk === wk);
    for (let i = rows.length - 1; i >= 0; i--) {
      const g = rows[i];
      count(f);
      const A = at(e.a, g.wk), B = at(e.b, g.wk), m = B || A;
      if (!regular(yr, g) || !m) {
        if (yr === 2022 && g.wk === 17 && !m && /^(BUF|CIN)$/.test(canon(main(e).g[0].tm)) && (g.fpts || vol(g))) {   // cancelled game: never counted
          rows.splice(i, 1); any = true; note(f, 'cancelled-game', [name, yr, 17, g.fpts, 'removed']); continue;
        }
        const d = (g.fpts || 0) - basis(g);
        if (Math.abs(d + 0.5 * rec(g)) < 0.3 && rec(g) > 0) { g.fpts = r1(g.fpts + 0.5 * rec(g)); note(f, 'basis'); any = true; }
        else if ((g.int || 0) > 0 && Math.abs(d + g.int) < 0.3) { g.fpts = r1(g.fpts + g.int); note(f, 'basis'); any = true; }
        continue;
      }
      const before = g.fpts || 0, ch = {};
      let pick = null;
      STATS.forEach(k => {
        const fld = k === 'rc' && g.rc == null ? 'rec' : k, cur = g[fld] || 0;
        const a = A && (A[k] || 0), b = B && (B[k] || 0);
        if (settled[k]) return;
        let t = B ? b : a;
        if (A && B && a !== b) {   // the two feeds disagree: use the one whose season adds up to the official total
          const ta = e.a.tot[k], tb = e.b.tot[k];
          if (pfr[k] == null || (ta === pfr[k]) === (tb === pfr[k])) return;
          t = tb === pfr[k] ? b : a;
          if (Math.abs(t - cur) > 0) pick = t === b ? B : A;
        }
        const tol = YARDS[k] ? 9 : (k === 'pc' || k === 'pa' || k === 'ra' || k === 'fl') ? 1 : 0;
        if (YARDS[k] && lateral(yr, cur, t)) return;
        if (Math.abs(t - cur) > tol) { ch[fld] = [cur, t]; g[fld] = t; }
      });
      let want = r1(basis(g) + bonus(m));
      if ((pick ? [pick] : [A, B]).some(s => s && Math.abs(basis(s) + bonus(s) - before) <= 0.3)) want = before;   // already the full official score
      if (Math.abs(before - want - 6) < 0.3) want = before;   // fumble-recovery TD
      if (Math.abs(want - before) > 0.45) { ch.fpts = [before, want]; g.fpts = want; }
      if (g.tm && m.tm && canon(g.tm) !== canon(m.tm)) { ch.tm = [g.tm, canon(m.tm)]; g.tm = keepTm(g.tm, canon(m.tm)); if ('opp' in g) g.opp = canon(m.opp); note(f, 'team'); }
      if (Object.keys(ch).length) {
        any = true;
        if (Object.keys(ch).some(k => STATS.includes(k) || k === 'rec')) note(f, 'stats');
        if (ch.fpts) note(f, 'fpts');
        rep[f].list.push([name, pos, yr + ' W' + g.wk, before, g.fpts, JSON.stringify(ch)]);
      }
    }
    // Games the log left out (Alex Smith 2013 had 7 of 15). The season in progress belongs to the weekly puller.
    if (yr < CUR) main(e).g.forEach(m => {
      if (!vol(m) || rows.some(g => g.wk === m.wk) || m.wk > (yr >= 2021 ? 18 : 17)) return;
      const like = reg[0], g = {};
      Object.keys(like).forEach(k => { g[k] = k === 'wk' ? m.wk : k === 'tm' ? keepTm(like.tm, canon(m.tm)) : k === 'opp' ? canon(m.opp) : k === 'rec' ? (m.rc || 0) : typeof like[k] === 'number' ? (m[k] || 0) : like[k]; });
      g.fpts = r1(basis(g) + bonus(m));
      rows.push(g); rows.sort((x, y) => x.wk - y.wk); any = true;
      note(f, 'missing-game', [name, pos, yr + ' W' + m.wk, 'missing', g.fpts, 'added']);
    });
  }
  return any;
}

const out = {};
// all_players.js
sb.ALL_PLAYERS_DB.forEach(p => fixCareer('all_players.js', p.name, p.pos, p.career, { tm: true, hardGp: true }));
out['all_players.js'] = () => read('all_players.js').match(/^const ALL_PLAYERS_DB = /)[0] + JSON.stringify(sb.ALL_PLAYERS_DB) + (/;\s*$/.exec(read('all_players.js')) || [''])[0];
// legend_careers.js (no position on file: borrow it)
const POS = {};
sb.EP_RETIRED.forEach(p => { POS[p.name] = p.pos; });
sb.HP.forEach(p => { POS[p.n] = p.s; });
sb.D.forEach(p => { POS[p.n] = p.s; });
sb.ALL_PLAYERS_DB.forEach(p => { POS[p.name] = p.pos; });
for (const n in sb.LEGEND_CAREERS) fixCareer('legend_careers.js', n, POS[n] || '', sb.LEGEND_CAREERS[n], { tm: true, hardGp: true });
out['legend_careers.js'] = () => 'const LEGEND_CAREERS=' + JSON.stringify(sb.LEGEND_CAREERS) + ';';
// d.js: careers + the 2025 line (rankings, projections and teams are not touched)
sb.D.forEach(p => {
  if (!SKILL[p.s]) return;
  fixCareer('d.js', p.n, p.s, p.career, { tm: true });
  if (p.s25 && p.s25.gp > 0) fixSeason('d.js', p.n, p.s, p.s25, {});
});
out['d.js'] = () => { const t = read('d.js'), i = t.indexOf('['), j = t.lastIndexOf(']'); return t.slice(0, i) + JSON.stringify(sb.D) + t.slice(j + 1); };
// ep_retired.js: one season per line
out['ep_retired.js'] = (() => {
  let cur = null;
  const lines = read('ep_retired.js').split('\n').map(line => {
    const whole = line.match(/^(\s*)(\{"name":.*\})(,?)\s*$/);   // a few players sit on one JSON line
    if (whole) {
      const p = JSON.parse(whole[2]);
      return fixCareer('ep_retired.js', p.name, p.pos, p.career, { hardGp: true }) ? whole[1] + JSON.stringify(p) + whole[3] : line;
    }
    const h = line.match(/^\s*\{name:"([^"]+)",pos:"(\w+)"/);
    if (h) cur = h;
    const m = line.match(/^(\{yr:[^{}]*\})(.*)$/);
    if (!m || !cur) return line;
    const r = vm.runInNewContext('(' + m[1] + ')');
    if (PHANTOM[cur[1] + '|' + r.yr]) { note('ep_retired.js', 'phantom-removed', [cur[1], r.yr, r.fpts, 'removed']); return null; }
    if (!fixSeason('ep_retired.js', cur[1], cur[2], r, { hardGp: true })) return line;
    return '{' + Object.entries(r).map(([k, v]) => k + ':' + JSON.stringify(v)).join(',') + '}' + m[2];
  });
  return () => lines.filter(l => l !== null).join('\n');
})();
// hp.js: best season per club, rebuilt from the official games (1999 on). A season with the number of his career file
// (checked above) stands: scripts/fill_missing_seasons.js fills this file from there, so games and card agree.
const CARD = new Map(sb.ALL_PLAYERS_DB.map(p => [p.name, p.career || []]));
sb.HP.forEach(p => {
  if (!SKILL[p.s] || !p._bestByTeam) return;
  const f = 'hp.js', best = {};
  const span = String(p._yrs || '').match(/(\d{4})\D+(\d{4})/);
  const ids = new Set();
  for (let yr = 1999; yr < CUR; yr++) {
    if (span && (yr < +span[1] || yr > +span[2])) continue;
    (IDX[key(p.n) + yr] || []).filter(e => e.pos === p.s).forEach(e => ids.add(e.id));
  }
  if (ids.size !== 1) {   // namesakes: basis-only repair on the rows on file
    Object.entries(p._bestByTeam).forEach(([t, r]) => fixSeason(f, p.n, p.s, r, { team: r.yr >= 1999 ? canon(t) : null }));
    return;
  }
  const id = [...ids][0];
  for (let yr = 1999; yr < CUR; yr++) {
    const e = (IDX[key(p.n) + yr] || []).find(x => x.id === id);
    if (!e) continue;
    const m = main(e), by = {};
    m.g.forEach(g => { (by[canon(g.tm)] = by[canon(g.tm)] || []).push(g); });
    for (const t in by) {
      const full = FULL[t]; if (!full) continue;
      const s = sumGames(by[t]), pts = r1(basis(s) + bonus(s));
      if (!best[full] || pts > best[full].fpts) {
        const row = { yr, gp: s.gp };
        ['py', 'ptd', 'int', 'ra', 'ry', 'rtd', 'rc', 'rcy', 'rctd', 'fl'].forEach(k => { row[k] = s[k]; });
        best[full] = Object.assign(row, { fpts: pts, ppg: r1(pts / s.gp), pc: s.pc, pa: s.pa, tgt: by[t].reduce((x, g) => x + (g.tgt || 0), 0) });
      }
    }
  }
  const alias = { 'St. Louis Rams': 'Los Angeles Rams', 'San Diego Chargers': 'Los Angeles Chargers', 'Oakland Raiders': 'Las Vegas Raiders' };
  const left = {};
  Object.entries(p._bestByTeam).forEach(([t, r]) => {
    count(f);
    const full = alias[t] || t, b = best[full];
    if (r.yr >= 1999 && (CARD.get(p.n) || []).some(c => c.yr === r.yr && c.fpts === r.fpts)) { left[t] = r; if (b) b.used = 1; return; }
    if (r.yr >= 1999 && !b) { note(f, 'wrong-club-removed', [p.n, p.s, r.yr, r.fpts, 0, t]); return; }
    if (r.yr < 1999) { fixSeason(f, p.n, p.s, r, {}); if (!b || r.fpts >= b.fpts) { left[t] = r; if (b) b.used = 1; return; } }
    b.used = 1;
    // same season and within a couple of points: keep the stored line
    if (r.yr === b.yr && Math.abs(r.fpts - b.fpts) <= 0.6) { left[t] = r; return; }
    const near = r.yr === b.yr && STATS.every(k => k === 'fl' || Math.abs(val(r, k) - b[k]) <= (YARDS[k] ? 60 : 5));
    if (near) { const was = r.fpts; fixSeason(f, p.n, p.s, r, { team: canon(full) }); left[t] = r; return; }
    note(f, r.yr === b.yr ? 'stats' : 'best-season-changed', [p.n, p.s, r.yr + '->' + b.yr, r.fpts, b.fpts, t]);
    left[t] = b;
  });
  Object.entries(best).forEach(([t, b]) => {
    if (b.used || b.fpts <= 0) return;
    left[t] = b;
    note(f, 'club-added', [p.n, p.s, b.yr, 0, b.fpts, t]);
  });
  Object.values(left).forEach(b => { delete b.used; });
  p._bestByTeam = left;
  if (Array.isArray(p._teams)) {
    const real = new Set(Object.keys(best).concat(Object.keys(left)));
    Object.keys(left).forEach(t => { if (!p._teams.some(x => (alias[x] || x) === (alias[t] || t))) p._teams.push(t); });
    if (span && +span[1] >= 1999) p._teams = p._teams.filter(t => real.has(alias[t] || t));   // clubs he never had a game for
  }
});
out['hp.js'] = () => read('hp.js').slice(0, read('hp.js').indexOf('[')) + JSON.stringify(sb.HP) + (/;\s*$/.exec(read('hp.js')) || [''])[0];
// weekly logs
for (const n in sb.WEEKLY_STATS_ACTIVE) { const o = sb.WEEKLY_STATS_ACTIVE[n]; fixWeekly('weekly_stats_active.js', n, o.pos || POS[n], o.seasons || {}); }
out['weekly_stats_active.js'] = () => { const t = read('weekly_stats_active.js'); return t.slice(0, t.indexOf('{')) + JSON.stringify(sb.WEEKLY_STATS_ACTIVE) + ';'; };
[1, 2, 3].forEach(i => {
  const f = 'weekly_stats_retired_' + i + '.js', t = read(f), at = t.indexOf('WEEKLY_STATS_RETIRED,{') + 'WEEKLY_STATS_RETIRED,'.length, end = t.lastIndexOf('}');
  const obj = JSON.parse(t.slice(at, end + 1));
  for (const n in obj) fixWeekly(f, n, obj[n].pos || POS[n], obj[n].seasons || {});
  out[f] = () => t.slice(0, at) + JSON.stringify(obj) + t.slice(end + 1);
});
const bare = v => Array.isArray(v) ? '[' + v.map(bare).join(',') + ']'
  : v && typeof v === 'object' ? '{' + Object.entries(v).map(([k, x]) => (/^([A-Za-z_]\w*|[1-9]\d*)$/.test(k) ? k : JSON.stringify(k)) + ':' + bare(x)).join(',') + '}' : JSON.stringify(v);
[1, 2, 3, 4, 5].forEach(i => {
  const f = 'all_players_weekly_' + i + '.js';
  const lines = read(f).split('\n').map(line => {
    const m = line.match(/^ALL_PLAYERS_WEEKLY\[("(?:[^"\\]|\\.)*")\]=(\{.*\})(;?\s*)$/);
    if (!m) return line;
    const n = vm.runInNewContext(m[1]), o = vm.runInNewContext('(' + m[2] + ')');
    return fixWeekly(f, n, POS[n], o.seasons || {}) ? 'ALL_PLAYERS_WEEKLY[' + m[1] + ']=' + bare(o) + m[3] : line;
  });
  out[f] = () => lines.join('\n');
});

// ---------- report ----------
let off = 0;
for (const f in out) {
  const x = rep[f] || { rows: 0, kinds: {}, list: [] };
  const fixes = Object.entries(x.kinds).filter(([k]) => k !== 'unmatched' && k !== 'namesake-skipped');
  off += fixes.reduce((s, [, n]) => s + n, 0);
  console.log(f.padEnd(28), String(x.rows).padStart(6), 'rows  ', Object.entries(x.kinds).map(([k, n]) => k + ' ' + n).join(' · ') || 'clean');
  if (DETAIL) x.list.slice().sort((p, q) => Math.abs((q[4] || 0) - q[3]) - Math.abs((p[4] || 0) - p[3])).slice(0, DETAIL).forEach(l => console.log('    ' + l.join(' | ').slice(0, 230)));
  if (WRITE && fixes.length) fs.writeFileSync(path.join(DATA, f), out[f](), 'utf8');
}
console.log(off ? (WRITE ? 'WROTE ' : 'would fix ') + off + ' values' : 'All game stats match the official numbers.');
process.exitCode = !WRITE && off ? 1 : 0;
