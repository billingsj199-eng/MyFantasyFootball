#!/usr/bin/env node
/* add_pool_players.js — add in-season fill-ins to the site pool (data/d.js).
 *
 * The pool is built pre-season, so a player who earns a role in-season
 * (Drew Lock 09-16, Raheim Sanders 09-30, Brycen Tremayne 10-04) is not
 * rankable until he has a D row. This appends the same minimal object the
 * hand recipe used and bakes his ESPN headshot id:
 *
 *   node scripts/add_pool_players.js --suggest            # who is missing?
 *   node scripts/add_pool_players.js "Brycen Tremayne" "Cody White"
 *   node scripts/add_pool_players.js --all                # add every --suggest hit
 *   (--dry-run on either add form prints the rows without writing)
 *   node scripts/add_pool_players.js --all --roster --bump --max-add 120
 *                                                         # the daily run (sync_rosters.py)
 *
 * --roster (2026-12-21, Jack: "it says khalil herbert is retired, make sure all
 * rosters are always correct and cycling with the nfl"): widens the list from
 * players with a ROLE to every QB / RB / WR / TE on an NFL team. A player missing
 * from d.js is filled in from the historical pools (ep_retired / all_players / hp),
 * which stamp him "Retired" - so Herbert (ATL RB3) read as retired all season.
 *   - 53-man roster + injured list: always in
 *   - practice squad, and everyone on a 65+ man offseason / camp roster: only when he
 *     sits in a historical pool (= would read as retired); the ~110 never-played
 *     practice-squad names (~400 in camp) stay off the boards
 * update_rosters.py keeps the team of everyone added here in step (cut -> FA).
 * --max-add N: abort, writing nothing, when more than N would be added (a bad ESPN
 * payload). --bump: stamp the ?v= tags of the files this run changed in index.html.
 *
 * Names are matched against the 32 live ESPN rosters (id, team, position,
 * age, experience) plus the ESPN athlete record (draft round); careers come
 * from data/all_players.js with 2024+ seasons filled from Sleeper season
 * totals, the season points from Clay when he has a row.
 * New rows go to the END of D with a = 240 and the next free position rank,
 * so they land last on every saved board until Jack ranks them.
 *
 * Missing school / height / weight on the player's COMBINE_DATA row (the card
 * bio) is filled from the roster too.
 *
 * After a run: python scripts/pull_postgame_stats.py (2026 game logs for the
 * new names; earlier seasons' weekly logs arrive with Tuesday's
 * data/fetch_weekly_stats.py, or run it by hand from data/), then bump ?v= on
 * d.js (preload + tag), headshot_espn_ids.js, combine_data.js (preload + tag)
 * and weekly_stats_active.js in index.html.
 *
 * --suggest rule (RB / WR / TE not in D, alias-checked by last name + team):
 * consensus weekly projection >= 1.5, or a Sim Lab week >= 2.0, or >= 6
 * half-PPR points this season, or ESPN depth chart RB1-2 / WR1-3. QBs: every
 * depth-chart QB2, plus anyone with >= 10 points this season.
 */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.join(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
// Data files declare top-level const/var, which a vm context does not expose —
// append the expression to read back.
const evalData = (f, expr) => vm.runInNewContext(read(f) + '\n;' + expr, { window: {} });

const SUFFIX_RE = /\s+(jr|sr|ii|iii|iv|v)$/;
const norm = (s) => s.toLowerCase().replace(/[.'‘’]/g, '').replace(/\s+/g, ' ').trim();
const bare = (s) => norm(s).replace(SUFFIX_RE, '');
const lastName = (s) => bare(s).split(' ').pop();

const TEAM_IDS = [1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24,25,26,27,28,29,30,33,34];
const POS_MAP = { QB: 'QB', RB: 'RB', FB: 'RB', WR: 'WR', TE: 'TE', PK: 'K', K: 'K' };   // PK -> K: chart K1s added daily by fix_kickers_k1_only.py (2026-10-14)

async function loadRosters() {
  const out = {};   // bare name -> [{name,id,pos,team,abbr,age,exp}]
  for (let i = 0; i < TEAM_IDS.length; i += 8) {
    await Promise.all(TEAM_IDS.slice(i, i + 8).map(async (tid) => {
      const r = await fetch('https://site.api.espn.com/apis/site/v2/sports/football/nfl/teams/' + tid + '/roster');
      if (!r.ok) throw new Error('ESPN roster ' + tid + ' HTTP ' + r.status);
      const j = await r.json();
      const size = (re) => (j.athletes || []).reduce((t, g) => t + (re.test(g.position) ? (g.items || []).length : 0), 0);
      const n = size(/./), camp = size(/offense|defense|specialTeam/) > 64;   // 52-61 in season
      for (const g of j.athletes || []) for (const a of g.items || []) {
        const pos = POS_MAP[a.position && a.position.abbreviation];
        if (!pos || !a.fullName) continue;
        (out[bare(a.fullName)] = out[bare(a.fullName)] || []).push({
          name: a.fullName, id: String(a.id), pos, team: j.team.displayName, abbr: j.team.abbreviation, grp: g.position || '', camp,
          age: a.age != null ? a.age : null, exp: a.experience && a.experience.years != null ? a.experience.years : null,
          school: a.college && a.college.name || null, ht: a.height ? Math.floor(a.height / 12) + '-' + Math.round(a.height % 12) : null,
          wt: a.weight || null, debut: a.debutYear || null,
        });
      }
      if (n < 40) throw new Error('ESPN roster ' + (j.team && j.team.abbreviation || tid) + ' has only ' + n + ' players - not trusted');
    }));
  }
  return out;
}

// D.dr = draft round, 'U' for undrafted. The roster feed has no draft block; the athlete record does.
async function draftRound(id) {
  const r = await fetch('https://sports.core.api.espn.com/v2/sports/football/leagues/nfl/athletes/' + id);
  if (!r.ok) throw new Error('ESPN athlete ' + id + ' HTTP ' + r.status);
  const j = await r.json();
  return j.draft && j.draft.round ? j.draft.round : 'U';
}
// all_players.js is not league-complete for recent seasons (2025 was appended for pool players
// only), so a fill-in's missing 2024+ seasons come from Sleeper season totals (half-PPR, same basis).
const SEASON = 2026;
const BACKFILL_YEARS = [];
for (let y = 2024; y < SEASON; y++) BACKFILL_YEARS.push(y);

async function getJson(url) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(url + ' HTTP ' + r.status);
  return r.json();
}

async function loadSleeper() {
  const [db, ...seasons] = await Promise.all([getJson('https://api.sleeper.app/v1/players/nfl')]
    .concat(BACKFILL_YEARS.map((y) => getJson('https://api.sleeper.app/v1/stats/nfl/regular/' + y))));
  const byName = {};
  for (const [sid, p] of Object.entries(db)) {
    const pos = POS_MAP[p.position];
    const full = p.full_name || ((p.first_name || '') + ' ' + (p.last_name || '')).trim();
    if (pos && full) (byName[bare(full)] = byName[bare(full)] || []).push({ sid, pos, team: p.team === 'WAS' ? 'WSH' : p.team, active: !!p.active, exp: p.years_exp });
  }
  // Same name + position; the one on his ESPN team wins, then the active one.
  const manFor = (e) => (byName[bare(e.name)] || []).filter((x) => x.pos === e.pos)
    .sort((a, b) => (b.team === e.abbr) - (a.team === e.abbr) || b.active - a.active)[0] || {};
  const sidFor = (e) => manFor(e).sid || null;
  // ESPN leaves experience blank for some practice-squad players (Samori Toure).
  const expFor = (e) => e.exp != null ? e.exp : manFor(e).exp != null ? manFor(e).exp : null;
  // ESPN keeps some released players on a roster page for months (Justin Jackson DET, Xavier Weaver ARI: cut in
  // week 1). Sleeper knows the man and has him on no team = he is not on a roster. Unknown to Sleeper = a nickname
  // ("Irv" / Irvin Charles): ESPN's word stands.
  const unsigned = (e) => { const c = (byName[bare(e.name)] || []).filter((x) => x.active && x.pos === e.pos); return c.length > 0 && !c.some((x) => x.team); };
  const seasonRow = (sid, i) => {
    const s = seasons[i][sid];
    if (!s || !s.gp) return null;
    // Sleeper's total also pays 1 for a fumble forced / recovered on kick coverage; the site's seasons do not.
    const fpts = Math.round(((s.pts_half_ppr || 0) - (s.st_ff || 0) - (s.st_fum_rec || 0)) * 10) / 10;
    return { yr: BACKFILL_YEARS[i], gp: s.gp, fpts, ppg: Math.round(fpts / s.gp * 10) / 10, py: s.pass_yd || 0, ptd: s.pass_td || 0, int: s.pass_int || 0,
      ra: s.rush_att || 0, ry: s.rush_yd || 0, rtd: s.rush_td || 0, rc: s.rec || 0, rcy: s.rec_yd || 0, rctd: s.rec_td || 0, fl: s.fum_lost || 0 };
  };
  return { sidFor, expFor, seasonRow, unsigned };
}

// [start, end) of the top-level D row whose name is `name` — brace scan of the array literal, strings skipped.
function rowSpan(src, name) {
  const open = src.indexOf('[', src.indexOf('D'));
  const spans = [];
  let depth = 0, start = -1, inStr = false;
  for (let i = open + 1; i < src.length; i++) {
    const c = src[i];
    if (inStr) { if (c === '\\') i++; else if (c === '"') inStr = false; continue; }
    if (c === '"') inStr = true;
    else if (c === '{' || c === '[') { if (depth++ === 0 && c === '{') start = i; }
    else if (c === '}' || c === ']') { if (--depth === 0 && c === '}') spans.push([start, i + 1]); if (depth < 0) break; }
  }
  const hits = spans.filter(([s, e]) => vm.runInNewContext('(' + src.slice(s, e) + ')').n === name);
  if (hits.length !== 1) throw new Error('d.js: ' + hits.length + ' rows named ' + name);
  return hits[0];
}

const CAREER_KEYS = ['yr', 'gp', 'fpts', 'ppg', 'py', 'ptd', 'int', 'ra', 'ry', 'rtd', 'rc', 'rcy', 'rctd', 'fl'];

// Names the site would show as a retired / historical card (app.js appends these pools to D by name).
// Suffix variants count too, but only when it can be the same man - 21 or older in that pool row's last
// season: "Pierre Strong" 2022-24 is Pierre Strong Jr., "Frank Gore" 2005-20 is not Frank Gore Jr. (18 then).
// Age first: ESPN's experience is blank or short for journeymen (Samori Toure none, Michael Bandy 3 of 5).
function historicalNames() {
  const out = {};
  const put = (n, pos, last) => { if (n && last) (out[bare(n)] = out[bare(n)] || []).push({ n: norm(n), pos, last: +last }); };
  for (const p of evalData('data/ep_retired.js', 'EP_RETIRED')) put(p.name, p.pos, p.last);
  for (const p of evalData('data/all_players.js', 'ALL_PLAYERS_DB')) if (p.last < 2024) put(p.name, p.pos, p.last);
  for (const p of evalData('data/hp.js', 'HP')) put(p.n, p.s, ((p._yrs || '').match(/-(\d{4})/) || [])[1]);
  return (e) => {
    const first = e.age ? SEASON - e.age + 21 : e.debut || (e.exp != null ? SEASON - e.exp : SEASON);
    return (out[bare(e.name)] || []).some((h) => h.last >= first);
  };
}

function suggest(D, rosters, full) {
  const have = new Set(D.map((d) => bare(d.n)));
  const dTeamLast = new Set(D.map((d) => lastName(d.n) + '|' + d.t + '|' + d.s + '|' + norm(d.n)[0]));
  const cand = {};
  const add = (n, k, v) => {
    const key = bare(n);
    if (have.has(key)) return;
    const c = cand[key] = cand[key] || {};
    if (c[k] == null || v > c[k] || typeof v === 'string') c[k] = v;
  };
  const depth = evalData('data/depth_charts_2026.js', 'window.DEPTH_2026').teams;
  for (const t of Object.values(depth)) for (const [pos, arr] of Object.entries(t)) arr.forEach((n, i) => add(n, 'dc', pos + (i + 1)));
  const adv = evalData('data/adv_stats_2026.js', 'window.ADV_STATS[2026]');
  for (const pos of ['QB', 'RB', 'WR', 'TE']) {
    const fi = adv[pos].f.indexOf('fpt');
    for (const r of adv[pos].r) add(r[0], 'fpt', r[fi] || 0);
  }
  const wp = JSON.parse(read('data/weekly_projections.json')).players;
  for (const [n, v] of Object.entries(wp)) add(n, 'wp', v.h || 0);
  const sim = JSON.parse(read('data/sim_proj_2026.json'));
  for (const w of Object.values(sim.weeks)) for (const [n, v] of Object.entries(w)) if (Array.isArray(v)) add(n, 'sim', v[0] || 0);

  const rows = [];
  for (const [key, c] of Object.entries(cand)) {
    const hits = rosters[key];
    if (!hits || hits.length !== 1) continue;   // not on an active roster (or ambiguous) — add by hand
    const e = hits[0];
    // Same last name + team + position + first initial already in D = a spelling alias (Kenny/Kenneth Gainwell).
    if (dTeamLast.has(lastName(e.name) + '|' + e.team + '|' + e.pos + '|' + norm(e.name)[0])) continue;
    if (e.pos === 'K') continue;   // kickers never --suggest: the board is chart-K1-only (fix_kickers_k1_only.py adds them by name)
    const dcN = c.dc && c.dc.startsWith(e.pos) ? +c.dc.replace(/\D/g, '') : 99;
    const ok = e.pos === 'QB'
      ? dcN === 2 || (c.fpt || 0) >= 10
      : (c.wp || 0) >= 1.5 || (c.sim || 0) >= 2 || (c.fpt || 0) >= 6 || (e.pos === 'RB' && dcN <= 2) || (e.pos === 'WR' && dcN <= 3);
    if (ok) rows.push(Object.assign({ name: e.name, pos: e.pos, abbr: e.abbr, why: 'role' }, c));
  }
  if (full) {
    const inRows = new Set(rows.map((r) => bare(r.name)));
    const wasHere = historicalNames();
    for (const [key, hits] of Object.entries(rosters)) {
      if (have.has(key) || inRows.has(key)) continue;
      const skill = hits.filter((e) => e.pos !== 'K');
      if (skill.length !== 1) continue;   // two rostered players share the name - add by hand
      const e = skill[0];
      if (dTeamLast.has(lastName(e.name) + '|' + e.team + '|' + e.pos + '|' + norm(e.name)[0])) continue;
      const ps = /practice/i.test(e.grp), hist = wasHere(e);
      if ((ps || e.camp) && !hist) continue;
      rows.push(Object.assign({ name: e.name, pos: e.pos, abbr: e.abbr,
        why: (ps ? 'practice squad' : /injur/i.test(e.grp) ? 'injured list' : e.camp ? 'camp roster' : '53-man') + (hist ? ', read as retired' : '') }, cand[key] || {}));
    }
  }
  const ord = { QB: 0, RB: 1, WR: 2, TE: 3 };
  return rows.sort((a, b) => ord[a.pos] - ord[b.pos] || Math.max(b.wp || 0, b.sim || 0) - Math.max(a.wp || 0, a.sim || 0));
}

// Minute-stamp the ?v= of each data file whose text changed (same format and data/ anchor as
// fix_kickers_k1_only.py bump_tag). index.html is read right before the write: other jobs bump it too.
function bumpTags(before) {
  const d = new Date(), z = (n) => String(n).padStart(2, '0');
  const v = d.getFullYear() + '-' + z(d.getMonth() + 1) + '-' + z(d.getDate()) + '-' + z(d.getHours()) + z(d.getMinutes());
  let html = read('index.html');
  const start = html;
  for (const [f, old] of Object.entries(before)) {
    if (read('data/' + f) === old) continue;
    const re = new RegExp('(data/' + f.replace(/\./g, '\\.') + '\\?v=)[\\w.-]+', 'g');
    if (!re.test(html)) { console.log('  WARN: no ?v= tag for ' + f); continue; }
    html = html.replace(re, '$1' + v);
    console.log('  bump ' + f + ' ?v= ' + v);
  }
  if (html !== start) fs.writeFileSync(path.join(ROOT, 'index.html'), html);
}

async function main() {
  const args = process.argv.slice(2);
  const flag = (f) => args.includes(f);
  const optVal = (f, dflt) => { const i = args.indexOf(f); return i >= 0 && args[i + 1] != null ? +args[i + 1] : dflt; };
  const maxAdd = optVal('--max-add', Infinity);
  const names = args.filter((a, i) => !a.startsWith('--') && args[i - 1] !== '--max-add');
  if (!names.length && !flag('--suggest') && !flag('--all')) {
    console.error('usage: node scripts/add_pool_players.js --suggest | --all | "Name" ["Name" ...]  [--dry-run]');
    process.exit(1);
  }

  const dRaw = read('data/d.js');
  const D = evalData('data/d.js', 'D');
  const rosters = await loadRosters();
  // The same man under a nickname ("Kenny" / Kenneth Gainwell, "Nate" / Nathan Carter): his ESPN id is already
  // baked for a d.js row with the same last name. Drop him from the roster list so no path below adds him twice.
  // (Same last name required: a 2026-08-04 bake put wrong ids on ~40 rows.)
  const idOwner = {};
  const baked = evalData('data/headshot_espn_ids.js', 'window.BAKED_ESPN_IDS');
  for (const d of D) { const m = /\/full\/(\d+)\.png/.exec(d._slImg || ''); const id = baked[d.n] || (m && m[1]); if (id) idOwner[String(id)] = d; }
  for (const k of Object.keys(rosters)) {
    rosters[k] = rosters[k].filter((e) => { const o = idOwner[e.id]; return !(o && bare(o.n) !== k && lastName(o.n) === lastName(e.name)); });
    if (!rosters[k].length) delete rosters[k];
  }

  let targets = names, sleeper = null;
  if (flag('--suggest') || flag('--all')) {
    let rows = suggest(D, rosters, flag('--roster'));
    if (flag('--roster') && rows.length) {
      sleeper = await loadSleeper();
      const stale = rows.filter((r) => sleeper.unsigned(rosters[bare(r.name)].find((e) => e.pos === r.pos)));
      if (stale.length) console.log('not on a team per Sleeper, left out: ' + stale.map((r) => r.name + ' (ESPN: ' + r.abbr + ')').join(', '));
      rows = rows.filter((r) => !stale.includes(r));
    }
    for (const r of rows) {
      console.log([r.pos, r.abbr.padEnd(3), r.name.padEnd(24), 'depth ' + (r.dc || '-').padEnd(4), 'pts ' + String(r.fpt != null ? r.fpt : '-').padEnd(5),
        'wk proj ' + String(r.wp != null ? r.wp : '-').padEnd(4), 'sim ' + String(r.sim != null ? r.sim : '-').padEnd(4), r.why].join('  '));
    }
    console.log(rows.length + ' candidates');
    if (!flag('--all') || !rows.length) return;
    if (rows.length > maxAdd) throw new Error(rows.length + ' players to add exceeds --max-add ' + maxAdd + ' - nothing written (rerun by hand if real)');
    targets = rows.map((r) => r.name);
  }

  const allPlayers = evalData('data/all_players.js', 'ALL_PLAYERS_DB');
  const clay = evalData('data/mike_clay_projections.js', 'MIKE_CLAY_PROJ');
  if (!sleeper) sleeper = await loadSleeper();
  const clayByName = {};
  for (const [n, v] of Object.entries(clay)) clayByName[bare(n)] = v;

  const have = new Set(D.map((d) => bare(d.n)));
  const nextRank = {};
  for (const d of D) {
    const m = /^([A-Z]+)(\d+)$/.exec(d.r || '');
    if (m) nextRank[m[1]] = Math.max(nextRank[m[1]] || 0, +m[2]);
  }

  // Draft rounds up front, 8 at a time: a full roster fill is ~185 athlete lookups.
  const drOf = {};
  const ids = [...new Set(targets.map((t) => rosters[bare(t)] || []).filter((h) => h.length === 1 && !(have.has(bare(h[0].name)) && !names.length)).map((h) => h[0].id))];
  for (let i = 0; i < ids.length; i += 8) await Promise.all(ids.slice(i, i + 8).map(async (id) => { drOf[id] = await draftRound(id); }));

  const added = [];
  for (const raw of targets) {
    const key = bare(raw);
    // A player named on the command line can already sit in D as an unranked stub (no r / a / p,
    // e.g. the contracts-only Joe Fagnano row 11-04): fill that row in place instead of skipping.
    const stub = names.length ? D.find((d) => bare(d.n) === key && !d.r && !d._retired) : null;
    if (have.has(key) && !stub) { console.log('SKIP (already in pool): ' + raw); continue; }
    const hits = rosters[key] || [];
    if (hits.length !== 1) { console.log('SKIP (' + (hits.length ? 'ambiguous on' : 'not on') + ' ESPN rosters): ' + raw); continue; }
    const e = hits[0];
    // all_players.js can hold two players with one name — take the position match that played most recently.
    const ap = allPlayers.filter((p) => bare(p.name) === key && p.pos === e.pos && p.last >= 2020).sort((a, b) => b.last - a.last)[0];
    const career = (ap ? ap.career : []).map((c) => { const o = {}; for (const k of CAREER_KEYS) o[k] = c[k] != null ? c[k] : 0; return o; });
    const sid = sleeper.sidFor(e);
    BACKFILL_YEARS.forEach((yr, i) => {
      const row = sid && !career.some((c) => c.yr === yr) && sleeper.seasonRow(sid, i);
      if (row) career.push(row);
    });
    career.sort((a, b) => a.yr - b.yr);
    const ppg = (yr) => { const c = career.find((x) => x.yr === yr); return c ? c.ppg : 0; };
    const s25 = career.find((c) => c.yr === 2025) || { yr: 2025, gp: 0, fpts: 0, ppg: 0, py: 0, ptd: 0, int: 0, ra: 0, ry: 0, rtd: 0, rc: 0, rcy: 0, rctd: 0, fl: 0 };
    const cl = clayByName[key];
    // d.js counts years since his first season; ESPN counts accrued ones (Carlos Washington Jr.: 0 after playing in 2024 + 2025 = a "rookie").
    const exp = career.length ? Math.max(sleeper.expFor(e) || 0, SEASON - career[0].yr) : sleeper.expFor(e);
    nextRank[e.pos] = (nextRank[e.pos] || 0) + 1;
    const row = {
      n: e.name, a: 240, p: cl && cl.pts > 1 ? cl.pts : 1, s: e.pos, r: e.pos + nextRank[e.pos], t: e.team,
      p25: ppg(2025), p24: ppg(2024), p23: ppg(2023), age: e.age, cyr: null, out: null, sal: null,
      dr: drOf[e.id] != null ? drOf[e.id] : await draftRound(e.id), exp, role: null, inj: null,
      s25: Object.assign({}, s25), career, da: null, sa: null, slDy: null, slDsf: null,
    };
    added.push({ row, id: e.id, bio: e, stub });
    have.add(key);
    console.log((stub ? 'FILL ' : 'ADD ') + row.n.padEnd(24) + row.r.padEnd(6) + e.abbr.padEnd(4) + 'age ' + row.age + '  exp ' + row.exp + '  dr ' + row.dr +
      '  clay ' + row.p + '  career ' + (career.length ? career[0].yr + '-' + career[career.length - 1].yr : 'none') + '  espn ' + e.id);
  }
  if (!added.length) { console.log('Nothing to add.'); return; }
  if (flag('--dry-run')) { console.log('--dry-run: ' + added.length + ' rows not written'); return; }

  // d.js: splice the new objects in front of the closing `];` — every other byte is untouched.
  // Stub rows are rewritten in place first: the stub's non-null fields (contract, ADP ranks, image)
  // win and the new row fills the blanks. The row's span is found by a brace scan (stub rows can carry
  // duplicate keys, so their JSON never byte-matches).
  let dCur = dRaw;
  for (const a of added.filter((x) => x.stub)) {
    const span = rowSpan(dCur, a.stub.n);
    const merged = Object.assign({}, a.stub);
    for (const [k, v] of Object.entries(a.row)) if (merged[k] == null || (k === 'career' && !merged[k].length)) merged[k] = v;
    dCur = dCur.slice(0, span[0]) + JSON.stringify(merged) + dCur.slice(span[1]);
  }
  const fresh = added.filter((x) => !x.stub);
  const end = dCur.lastIndexOf('}];');
  if (end < 0) throw new Error('d.js: closing }]; not found');
  const dNew = dCur.slice(0, end + 1) + fresh.map((a) => ',' + JSON.stringify(a.row)).join('') + dCur.slice(end + 1);
  if (vm.runInNewContext(dNew + '\n;D', { window: {} }).length !== D.length + fresh.length) throw new Error('d.js: row count mismatch after splice');
  fs.writeFileSync(path.join(ROOT, 'data/d.js'), dNew);

  const hsFile = 'data/headshot_espn_ids.js';
  const hsRaw = read(hsFile);
  const m = /\};?(\r?\nwindow\.BAKED_ESPN_MISSES)/.exec(hsRaw);
  if (!m) throw new Error('headshot_espn_ids.js: end of BAKED_ESPN_IDS not found');
  const known = evalData(hsFile, 'window.BAKED_ESPN_IDS');
  const ins = added.filter((a) => !known[a.row.n]).map((a) => ',' + JSON.stringify(a.row.n) + ':' + JSON.stringify(a.id)).join('');
  fs.writeFileSync(path.join(ROOT, hsFile), hsRaw.slice(0, m.index) + ins + hsRaw.slice(m.index));

  // Card bio (PROSPECT tab: school / height / weight) reads COMBINE_DATA. Undrafted players often
  // have a bare {yr, ras} row there — fill the blanks from the ESPN roster; drilled values are never
  // overwritten. No row at all: create one only for a past class with a known debut year (a current
  // rookie row would switch on the site's rookie-class logic).
  const cbFile = 'data/combine_data.js';
  let cbRaw = read(cbFile);
  const cbBefore = cbRaw;
  const combine = evalData(cbFile, 'COMBINE_DATA');
  const cbKeys = {};
  for (const k of Object.keys(combine)) if (!combine[k].devy) (cbKeys[bare(k)] = cbKeys[bare(k)] || []).push(k);
  const bioNotes = [];
  for (const a of added) {
    const b = a.bio;
    const fill = { school: b.school, ht: b.ht, wt: b.wt };
    const keys = combine[a.row.n] ? [a.row.n] : (cbKeys[bare(a.row.n)] || []);
    if (keys.length === 1) {
      const cur = combine[keys[0]];
      const miss = Object.keys(fill).filter((k) => fill[k] && !cur[k]);
      if (!miss.length) continue;
      const at = cbRaw.indexOf(JSON.stringify(keys[0]) + ':' + JSON.stringify(cur));
      if (at < 0) { bioNotes.push(a.row.n + ' (row not byte-matched)'); continue; }
      const next = Object.assign({}, cur);
      for (const k of miss) next[k] = fill[k];
      cbRaw = cbRaw.slice(0, at) + JSON.stringify(keys[0]) + ':' + JSON.stringify(next) + cbRaw.slice(at + (JSON.stringify(keys[0]) + ':' + JSON.stringify(cur)).length);
      console.log('BIO ' + a.row.n + ': ' + miss.map((k) => k + ' ' + fill[k]).join(', '));
    } else if (!keys.length && b.debut && b.debut < SEASON && b.school) {
      const end = cbRaw.lastIndexOf('}');
      cbRaw = cbRaw.slice(0, end) + ',' + JSON.stringify(a.row.n) + ':' + JSON.stringify({ yr: b.debut, school: b.school, ht: b.ht, wt: b.wt }) + cbRaw.slice(end);
      console.log('BIO ' + a.row.n + ': new row (' + b.debut + ' ' + b.school + ')');
    } else bioNotes.push(a.row.n + (keys.length ? ' (ambiguous combine rows)' : ' (no combine row)'));
  }
  const cbCount = Object.keys(vm.runInNewContext(cbRaw + '\n;COMBINE_DATA', { window: {} })).length;
  if (cbCount < Object.keys(combine).length) throw new Error('combine_data.js: rows lost after bio patch');
  if (cbRaw !== read(cbFile)) fs.writeFileSync(path.join(ROOT, cbFile), cbRaw);
  if (bioNotes.length) console.log('No bio written for: ' + bioNotes.join(', '));

  if (flag('--bump')) bumpTags({ 'd.js': dRaw, 'headshot_espn_ids.js': hsRaw, 'combine_data.js': cbBefore });
  console.log('Wrote ' + added.length + ' rows to data/d.js + headshot ids. Next: python scripts/pull_postgame_stats.py' + (flag('--bump') ? '.' : ', then bump ?v= in index.html.'));
}

main().catch((e) => { console.error(e.message || e); process.exit(1); });
