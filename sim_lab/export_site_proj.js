// ============================================================================
// export_site_proj.js — headless Sim Lab -> site weekly projections export.
//
// Runs the Sim Lab engine (engine.js) under Node with a window shim, computes
// every player's per-week projection (all 18 weeks, h/p/s scoring) plus
// boom/bust % from 1,000 correlated Monte Carlo draws per week, and writes
//   <repo>/data/sim_proj_2026.js    (window.SIM_PROJ_2026 — consumed by the
//                                    player-card LOGS tab 2026 view)
//   <repo>/data/sim_proj_2026.json  (state file: same payload + teamOf map,
//                                    used for the freeze merge on later runs)
//
// FREEZE RULE (per team, per week): once a team's kickoff for week W has
// passed (ESPN scoreboard timestamps, cached in data/kickoffs_2026.json),
// that team's player rows for week W are carried forward from the previous
// state file verbatim — later runs never rewrite a started game's PROJ.
// No kickoff data (fetch failed, no cache) -> fallback: week W freezes at
// its Thursday 8:00 PM ET (first kickoff of the week).
//
// IN-SEASON INJURY LAYER (engine E.applyInSeasonInjuries, shared with the Sim
// Lab week sim + the auto-lock; armed from 4 days before the current week's
// first kickoff — August camp tags stay with the engine's start-of-season windows):
//   Out            -> 0 for the current week
//   Doubtful       -> x0.5 for the current week
//   IR/PUP/NFI     -> 0 for current week .. current+3 (4-game IR minimum)
//   Sus(pended)    -> 0 for the current week
//   IN_SEASON_OUT_OVERRIDES['Name'] = [fromWk, toWk]  (overrides.js) wins
//   over all of the above — set it when the news has a real timeline
//   ("out 2 weeks"), clear it (delete / set null) when they're back.
// Teammate redistribution: a zeroed player's projected points are partially
// redistributed within his team position group for those weeks — QB: 85% to
// the next QB; RB/WR/TE: 60% spread proportional to the healthy group's
// projections. Redistribution scales mean AND sd together (meanScale), so
// boom/bust % for the bumped players price the bigger role.
//
// Usage: node export_site_proj.js [--repo "E:/MyFantasyFootball/MyFantasyFootball Files"] [--sims 1000]
// ============================================================================
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ARGS = process.argv.slice(2);
function argOf(flag, dflt) {
  const i = ARGS.indexOf(flag);
  return i >= 0 && ARGS[i + 1] ? ARGS[i + 1] : dflt;
}
const REPO = argOf('--repo', 'E:/MyFantasyFootball/MyFantasyFootball Files');
const SIMS = parseInt(argOf('--sims', '1000'), 10);
const OUT_JS = path.join(REPO, 'data', 'sim_proj_2026.js');
const OUT_JSON = path.join(REPO, 'data', 'sim_proj_2026.json');
const KICKOFF_CACHE = path.join(__dirname, 'data', 'kickoffs_2026.json');
const SEASON = 2026;
const WEEKS = 18;
// Test hooks (2026-09-09): --now <ISO> pretends the clock reads that instant
// (freeze merge + auto-lock), --snapdir <dir> redirects the auto-lock files.
const NOW_OVERRIDE = argOf('--now', null);
const SNAP_DIR = argOf('--snapdir', path.join(__dirname, 'data', 'snapshots'));

// ---------- load Sim Lab data + engine under a window shim ----------
global.window = global;
[
  'data/mike_clay_projections.js',
  'data/player_weekly_sigma.js',
  'data/betting_lines_2026.js',
  'data/sim_future_totals.js',
  'data/clay_team_grades_2026.js',
  'data/sleeper_players.js',
  'data/sleeper_meta.js', 'data/ridge_prior.js', 'data/jm_scores.js',
  'data/sim_snaps.js',
  'data/sim_team_weeks.js',
  'data/sim_routes.js',
  'data/sim_weather.js',
  'data/sim_practice.js',
  'data/sim_injury_signals.js',
  'data/sim_news.js',
  'data/sim_context.js',
  'data/opp_prior_2026.js',
  'data/learned_shadow_model.js',
  'data/sim_depth.js',
  'data/sim_depth_pool.js',
  'data/sim_stat_shape.js',   // per-player stat split from own game logs (build_stat_shape.py, 2026-10-09)   // depth-chart players not on Clay's sheet (build_depth_pool.py, 2026-10-09)
  'data/sim_2026.js',
  'data/sim_actuals_2026.js',
  'data/pace_2026.js',
  'data/sim_tuning.js',
  'data/sim_dst.js',
  'data/sim_kickers.js',
  'kicker_model.js',
  'data/sim_prior_health.js',
  'data/sim_fpa_prior.js',   // last season's FPA by position (refresh_data.py) - QB opportunity leg opponent prior (2026-10-27)
  'overrides.js',
  'data/sim_own_weekly.js',   // new weekly model (2026-12-23); optional, without it the engine runs as before
  'engine.js'
].forEach(f => {
  if (f === 'data/sim_own_weekly.js' && !fs.existsSync(path.join(__dirname, f))) return;
  if (f === 'data/sim_dst.js' && !fs.existsSync(path.join(__dirname, f))) {
    console.warn('D/ST matchup file unavailable, using opponent totals only');
    return;
  }
  vm.runInThisContext(fs.readFileSync(path.join(__dirname, f), 'utf8'), { filename: f });
});
const E = global.SimEngine;

// Separate expected event counts for the matchup view. The points forecast
// already prices the matchup, so these never enter means, VOR or simulations.
// Poisson fits from opponent/inputs.csv, 3,998 defense-games in 2018–25.
// Model "rates" in opp_components.py, L2 500/500/700, on the original scale.
function dstEventsForGame(team, wk, slot) {
  const profiles = global.SIM_DST_MATCHUPS;
  if (profiles?.season !== SEASON || !slot || slot.bye) return null;
  const prior = profiles.weeks[Math.min(wk, profiles.through + 1)];
  const offense = prior?.[slot.opp], defense = prior?.[team];
  if (!offense || !defense || !Number.isFinite(offense[4])) return null;
  const x = [1, slot.oppImplied, slot.implied - slot.oppImplied, Number(slot.home),
    offense[0] - offense[4], defense[2], defense[3], offense[4], offense[1]];
  if (!x.every(Number.isFinite)) return null;
  const count = beta => Math.exp(beta.reduce((sum, b, i) => sum + b * x[i], 0));
  const sacks = count([1.2567567867, -0.0169720843, 0.0051205357, -0.0093883915, 0.1228978771, 0.0600792465, -0.0131516587, 0.3045529647, 0.085411717]);
  const picks = count([-0.0991617088, -0.0067395293, 0.0125711155, -0.0308667313, 0.1619222653, -0.0199241542, 0.2603945455, -0.1558718409, 0.0401965002]);
  const recoveries = count([-0.5688429556, -0.003750389, 0.0058551662, -0.0092937449, 0.1046444346, 0.0592141960, 0.1594372087, -0.0116621255, 0.0335624531]);
  return {opp: slot.opp, sacks: +sacks.toFixed(5), takeaways: +(picks + recoveries).toFixed(5)};
}
if (!E) { console.error('SimEngine failed to load'); process.exit(1); }

// ---------- kickoff times (ESPN scoreboard, cached 24h) ----------
async function loadKickoffs() {
  try {
    const st = fs.statSync(KICKOFF_CACHE);
    if (Date.now() - st.mtimeMs < 24 * 3600 * 1000) {
      return JSON.parse(fs.readFileSync(KICKOFF_CACHE, 'utf8'));
    }
  } catch (_) {}
  const out = {};
  try {
    for (let wk = 1; wk <= WEEKS; wk++) {
      const url = `https://site.api.espn.com/apis/site/v2/sports/football/nfl/scoreboard?seasontype=2&week=${wk}&dates=${SEASON}`;
      const r = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0' } });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const j = await r.json();
      const wkMap = {};
      (j.events || []).forEach(ev => {
        const comp = ev.competitions && ev.competitions[0];
        if (!comp) return;
        (comp.competitors || []).forEach(c => {
          const ab = E.normTeam((c.team && c.team.abbreviation || '').toUpperCase());
          if (ab) wkMap[ab] = ev.date; // ISO kickoff
        });
      });
      if (Object.keys(wkMap).length) out[wk] = wkMap;
      await new Promise(res => setTimeout(res, 250));
    }
    fs.writeFileSync(KICKOFF_CACHE, JSON.stringify(out));
    console.log('kickoffs: fetched fresh from ESPN (' + Object.keys(out).length + ' weeks)');
    return out;
  } catch (e) {
    console.warn('kickoffs: ESPN fetch failed (' + e.message + ')');
    try { return JSON.parse(fs.readFileSync(KICKOFF_CACHE, 'utf8')); } catch (_) { return {}; }
  }
}

// Fallback week-start when no kickoff data: Thursday 8:00 PM ET of week W.
// Week 1 Thursday = 2026-09-10. ET fixed at UTC-4 (EDT covers Sep-Oct;
// Nov+ is 1h early, which only makes the freeze conservative).
function weekFallbackStart(wk) {
  return new Date(Date.UTC(2026, 8, 11, 0, 0)).getTime() + (wk - 1) * 7 * 24 * 3600 * 1000;
}

function kickoffMs(kicks, wk, tm) {
  const w = kicks[wk];
  if (w && w[tm]) return new Date(w[tm]).getTime();
  return weekFallbackStart(wk);
}

// ---------- in-season injury layer ----------
// Lives in the engine since 2026-09-09 (E.applyInSeasonInjuries / E.injAdj):
// Out/Sus -> 0, Doubtful -> x0.5, IR/PUP/NFI -> 0 for 4 weeks,
// IN_SEASON_OUT_OVERRIDES wins, vacated share redistributed within the
// team position group. Armed in main() from 4 days before the current
// week's first kickoff so game-week designations count and camp tags don't.

// ---------- main ----------
(async function main() {
  const kicks = await loadKickoffs();
  const now = NOW_OVERRIDE ? Date.parse(NOW_OVERRIDE) : Date.now();
  if (NOW_OVERRIDE) console.log('NOW override:', new Date(now).toISOString());
  const seasonStart = kickoffMs(kicks, 1, Object.keys(kicks[1] || { _: 1 })[0]) || weekFallbackStart(1);
  const seasonStarted = now >= Math.min(seasonStart, weekFallbackStart(1));
  // current week = first week whose LAST kickoff (+6h) is still in the future
  let currentWeek = 1;
  for (let wk = 1; wk <= WEEKS; wk++) {
    const w = kicks[wk];
    const last = w ? Math.max(...Object.values(w).map(d => new Date(d).getTime())) : weekFallbackStart(wk) + 4.5 * 24 * 3600 * 1000;
    if (now < last + 6 * 3600 * 1000) { currentWeek = wk; break; }
    currentWeek = wk;
  }
  console.log('season started:', seasonStarted, '| current week:', currentWeek, '| sims:', SIMS);
  const kData = global.SIM_KICKERS_2026;
  if (!global.KickerSim || kData?.season !== SEASON) throw Error('Missing kicker model or inputs');
  console.log('K weights', global.KickerSim.weights, '| history through week', kData.through);
  if (kData.through < currentWeek - 1) console.warn('K: waiting on completed play-by-play through week ' + (currentWeek - 1));

  // Never carry a one-game promotion into another week.
  const depth = global.SIM_DEPTH_2026 || {};
  const weeklyKickers = depth.weeklyKickers?.week === currentWeek
    ? depth.weeklyKickers : {week: currentWeek, teams: {}};
  // previous state for the freeze merge
  let prev = null;
  try { prev = JSON.parse(fs.readFileSync(OUT_JSON, 'utf8')); } catch (_) {}
  // Refresh and export can straddle kickoff. Freeze the identity along with the score.
  const lockedK = prev?.weeklyKickers?.week === currentWeek ? prev.weeklyKickers.teams : {};
  for (const tm of new Set([...Object.keys(weeklyKickers.teams), ...Object.keys(lockedK)])) {
    if (now < kickoffMs(kicks, currentWeek, tm)) continue;
    if (lockedK[tm]) weeklyKickers.teams[tm] = lockedK[tm];
    else delete weeklyKickers.teams[tm];
  }
  depth.weeklyKickers = weeklyKickers;
  const schedule = E.buildSchedule();
  const players = E.buildPlayers(schedule);
  const scH = E.PRESETS.half, scP = E.PRESETS.ppr, scS = E.PRESETS.std;
  // In-season availability + vacated opportunity now lives in the engine
  // (E.applyInSeasonInjuries — shared with the Sim Lab week sim and the
  // auto-lock). Designations count from 4 days before the current week's
  // first kickoff (game-week statuses), never for August camp tags.
  const wkFirstKick = (() => { const w = kicks[currentWeek]; return w ? Math.min(...Object.values(w).map(d => new Date(d).getTime())) : weekFallbackStart(currentWeek); })();
  const injActive = now >= wkFirstKick - 4 * 24 * 3600 * 1000;
  // P-20261014-2 (2026-10-14): the engine's out-unconfirmed tiers need each team's kickoff and this run's clock
  global.SIM_KICKOFFS_2026 = kicks; global.SIM_NOW_MS = now;
  const injState = E.applyInSeasonInjuries(players, currentWeek, { active: injActive });
  // Capture the real lineup before running any hypothetical injury scenarios.
  const weeklySkills = {week: currentWeek, teams: {}};
  const skillTeam = tm => weeklySkills.teams[tm] ||= {out:[], moves:{}};
  for (const [n,tm] of Object.entries(injState.skillOut || {})) skillTeam(tm).out.push(n);
  for (const [n,r] of Object.entries(injState.skillMoves || {})) skillTeam(r.tm).moves[n] = r.names;
  const savedSkills = prev?.weeklySkills?.week === currentWeek ? prev.weeklySkills.teams : {};
  for (const tm of new Set([...Object.keys(weeklySkills.teams), ...Object.keys(savedSkills)])) {
    if (now < kickoffMs(kicks, currentWeek, tm)) continue;
    if (savedSkills[tm]) weeklySkills.teams[tm] = savedSkills[tm];
    else delete weeklySkills.teams[tm];
  }
  const weeklyQBs = {week: currentWeek, teams: {...injState.weeklyQBs}};
  const lockedQB = prev?.weeklyQBs?.week === currentWeek ? prev.weeklyQBs.teams : {};
  for (const tm of new Set([...Object.keys(weeklyQBs.teams), ...Object.keys(lockedQB)])) {
    if (now < kickoffMs(kicks, currentWeek, tm)) continue;
    if (lockedQB[tm]) weeklyQBs.teams[tm] = lockedQB[tm];
    else delete weeklyQBs.teams[tm];
  }
  // --state <file> (2026-12-23): this engine's own half for the current week (no new model, no Sleeper lean). Input for the new
  // weekly model (preseason2027/best2027/code/wk_live.py). Writes that one file and stops.
  const STATE_OUT = argOf('--state', null);
  if (STATE_OUT) {
    global.SIM_OWN_MODEL = false; global.SIM_WEEK_REFERENCE = false;
    const rows = [];
    players.list.forEach(p => {
      if (p.isDST || !/^(QB|RB|WR|TE)$/.test(p.pos)) return;
      const q = weeklyQBs.teams[p.tm], ch = q && q.out === p.name ? 0 : Math.min(1, E.injAdj(p, currentWeek));
      const v = [scH, scP, scS].map(sc => { const wp = ch > 0 ? E.weeklyProjection(p, currentWeek, sc, schedule) : null; return wp ? +E.effMean(wp).toFixed(4) : 0; });
      rows.push([p.name, p.norm, p.pos, p.tm, +ch.toFixed(4), ...v]);
    });
    fs.writeFileSync(STATE_OUT, JSON.stringify({ week: currentWeek, at: new Date(now).toISOString(), rows }));
    console.log('state: week ' + currentWeek + ', ' + rows.length + ' players');
    return;
  }
  {
    const n = players.list.filter(p => { const wp = p.isDST ? null : E.weeklyProjection(p, currentWeek, scH, schedule); return wp && wp.own; }).length;
    console.log('new weekly model: ' + (n ? n + ' players, numbers from ' + global.SIM_OWN_WEEKLY.updated : 'NOT IN USE for week ' + currentWeek + ' (no fresh numbers), current engine only'));
  }
  if (injState.zeros.length) console.log('in-season injury layer (wk ' + currentWeek + ', active ' + injActive + '):', injState.zeros.map(z => z.name + ' wk' + z.from + '-' + z.to + (z.mult ? ' x' + z.mult : '') + ' [' + z.src + ']').join('; '));
  else console.log('in-season injury layer: ' + (injActive ? 'no designations' : 'inactive until ' + new Date(wkFirstKick - 4 * 24 * 3600 * 1000).toISOString()));

  // PREFLIGHT (2026-10-07): which engine layers are actually active this week, and on how many players. Every layer shipped
  // today reads a data file another job refreshes (pace vol, prior health, practice archive, snaps); if one comes up empty the
  // layer silently does nothing. Warnings only - the export still runs - but they land in the task log.
  try {
    const W = global, warn = [];
    const pace = W.SIM_PACE_2026, teams = pace && pace.teams ? Object.keys(pace.teams) : [];
    const volTeams = teams.filter(t => pace.teams[t].cur && pace.teams[t].cur.vol && pace.teams[t].cur.vol.games >= 2).length;
    const PH = W.SIM_PRIOR_HEALTH, phP = PH && PH.p ? Object.keys(PH.p).length : 0, phH = PH && PH.h ? Object.keys(PH.h).length : 0;
    const SIG = W.SIM_INJ_SIGNALS, pracWeeks = SIG && SIG.prac ? Object.keys(SIG.prac).map(Number).sort((a, b) => a - b) : [];
    const snapsN = W.SIM_SNAPS_2026 ? Object.keys(W.SIM_SNAPS_2026).length : 0, xfpN = W.SIM_XFP_2026 ? Object.keys(W.SIM_XFP_2026).length : 0, routesN = W.SIM_ROUTES_2026 ? Object.keys(W.SIM_ROUTES_2026).length : 0;
    const kills = ['SIM_BASE_BLEND', 'SIM_VOLUME_CTX', 'SIM_HEALTH_PRIOR', 'SIM_HURT_USAGE', 'SIM_TE_USE_G1', 'SIM_NC_HEALTHY', 'SIM_NC_VOL', 'SIM_LIVE_USAGE', 'SIM_FILLIN', 'SIM_PECK_DOCK', 'SIM_PROP_ANCHOR'].filter(k => W[k] === false);
    let c = { rows: 0, blend: 0, shadow: 0, vol: 0, health: 0, hurt: 0, teUse: 0, wrUse: 0, peck: 0, line: 0, rate: 0 };
    players.list.forEach(p => { if (p.isDST) return; const wp = E.weeklyProjection(p, currentWeek, scH, schedule); if (!wp || !(E.effMean(wp) >= 2)) return;
      c.rows++; if (wp.bb) c.blend++; if (wp.ncMean != null) c.shadow++; if (wp.vol != null && Math.abs(wp.vol - 1) > 0.005) c.vol++; if (wp.health > 0) c.health++;
      if (wp.use && wp.use.hurtG > 0) c.hurt++; if (wp.teWorkload) c.teUse++; if (wp.bb && /\+xfp/.test(wp.ncSrc || '') && p.pos === 'WR') c.wrUse++; if (wp.peck != null && wp.peck !== 1) c.peck++;
      if (wp.propSrc === 'line') c.line++; else if (wp.propSrc === 'rate') c.rate++; });
    console.log(`PREFLIGHT week ${currentWeek}: rows ${c.rows} | base blend on ${c.blend} (shadow available ${c.shadow}) | volume mult on ${c.vol} (teams with vol ${volTeams}/${teams.length}) | health lift ${c.health} (file p ${phP}, h ${phH}) | hurt-usage games ${c.hurt} (practice weeks ${pracWeeks.join(',') || 'none'}, snaps ${snapsN}, xFP ${xfpN}, routes ${routesN}) | usage WR ${c.wrUse} TE ${c.teUse} | peck ${c.peck} | lines ${c.line} rate ${c.rate}` + (kills.length ? ` | KILL SWITCHES SET: ${kills.join(', ')}` : ''));
    if (c.rows && !c.blend) warn.push('base blend inactive (no bb on any row)'); if (c.shadow < c.rows * 0.5) warn.push(`shadow on only ${c.shadow} of ${c.rows} rows`);
    if (volTeams < 16) warn.push(`volume context: only ${volTeams} teams carry cur.vol (build_pace_vol.py)`); if (!phP || !phH) warn.push('prior health file empty (sim_prior_health.js)');
    if (!pracWeeks.length || pracWeeks[pracWeeks.length - 1] < currentWeek - 1) warn.push(`practice archive stops at week ${pracWeeks[pracWeeks.length - 1] || 'none'}`);
    if (!snapsN || !xfpN || !routesN) warn.push('usage inputs missing (snaps / xFP / routes)'); if (c.rows && !c.wrUse) warn.push('WR usage evidence inactive'); if (c.rows && !c.teUse) warn.push('TE usage evidence inactive');
    if (c.rows && !c.line) warn.push('no prop lines anchored this week'); if (kills.length) warn.push('kill switches set in the export environment');
    warn.forEach(w => console.log('PREFLIGHT WARN: ' + w));
    if (!warn.length) console.log('PREFLIGHT OK');
  } catch (e) { console.log('PREFLIGHT failed: ' + (e && e.message)); }

  const weeksOut = {};
  // Weekly D/ST rankings use these means only to order equal one-decimal rows.
  const dstMeans = {};
  const dstEvents = {};
  const teamOf = {};
  const round1 = v => Math.round(v * 10) / 10;
  // Sim season PPG per format: mean of the player's weekly sim means across
  // his playable weeks (QB-window backups average over their starts only).
  // Feeds the rankings PROJ PPG column — a projection, so always fresh
  // (injury-zeroed weeks are excluded; absence risk lives in seasonSim).
  const seasonAgg = {};
  const rosAgg = {};   // REST-OF-SEASON LOCK (2026-10-08): per player, every future week's model mean / Clay-form (jsPre) / shadow (ncMean), half frame

  const debutOut = {};   // {player: {wk, tm}}: the week his first game for a new team is docked x.7 (site NEW TEAM DEBUT label)
  for (let wk = 1; wk <= WEEKS; wk++) {
    const rows = {};
    // per-player weekly projections in all three formats
    const pool = [];
    players.list.forEach(p => {
      const wpH = E.weeklyProjection(p, wk, scH, schedule);
      if (!wpH) return;
      // Zeroed by the engine's injury layer: keep an explicit 0 row so the
      // site's PROJ reads 0 (a missing row would fall back to consensus).
      if (!p.isDST && E.injAdj(p, wk) === 0) {
        const zkey = p.name;
        rows[zkey] = [0, 0, 0, null, null];
        teamOf[zkey] = p.tm;
        return;
      }
      const mH = E.effMean(wpH);
      if (!(mH > (p.isDST ? 0 : 0.4))) return;
      if (!p.isDST && /\+debut/.test(wpH.ncSrc || '') && debutOut[p.name] == null) debutOut[p.name] = { wk, tm: p.tm };   // NEW TEAM DEBUT label (engine newTeamDebutMult)
      if (wk > currentWeek && !p.isDST) { const ra = rosAgg[p.name] || (rosAgg[p.name] = { pos: p.pos, tm: p.tm, w: {} }); ra.w[wk] = [+mH.toFixed(2), wpH.jsPre != null ? +wpH.jsPre.toFixed(2) : null, wpH.ncMean != null ? +wpH.ncMean.toFixed(2) : null, wpH.ncQbf != null && wpH.ncQbf !== 1 ? +wpH.ncQbf.toFixed(4) : 1];   /* [3] = shadow QB floor multiplier inside ncMean (2026-10-09, grade_ros_lock.py) */ }
      const wpP = E.weeklyProjection(p, wk, scP, schedule);
      const wpS = E.weeklyProjection(p, wk, scS, schedule);
      pool.push({
        p, wpH,
        mH, mP: wpP ? E.effMean(wpP) : mH, mS: wpS ? E.effMean(wpS) : mH,
        adj: 1 // availability/redistribution already inside the projection (engine injAdj)
      });
    });

    // Monte Carlo (half frame, correlated env, deterministic seed per week).
    // Boom/bust are MEDIAN-RELATIVE (Jack's spec 2026-08-26): boom = share of
    // draws >= 150% of the player's own median outcome that week, bust =
    // share <= 50% of it — a per-player volatility read (steady QBs low on
    // both; wide-range TEs/DSTs high on both), not a positional bar.
    const BOOM_MULT = 1.5, BUST_MULT = 0.5;
    const rng = E.makeRng(20260000 + wk);
    const games = schedule.byWeek[wk] || [];
    const draws = pool.map(r => r.adj > 0 ? new Float64Array(SIMS) : null);
    for (let s = 0; s < SIMS; s++) {
      const env = E.drawWeekEnv(games, rng, players);
      for (let i = 0; i < pool.length; i++) {
        const r = pool[i];
        if (r.adj <= 0) continue;
        draws[i][s] = E.samplePlayerScore(r.p, r.wpH, env, rng, r.adj);
      }
    }

    pool.forEach((r, i) => {
      const key = r.p.isDST ? 'DST_' + r.p.tm : r.p.name;
      teamOf[key] = r.p.tm;
      if (r.p.isDST) {
        (dstMeans[wk] ||= {})[r.p.tm] = r.mH * r.adj;
        const counts = dstEventsForGame(r.p.tm, wk, r.wpH.slot);
        if (counts) (dstEvents[wk] ||= {})[r.p.tm] = counts;
      }
      // REST-OF-SEASON only (Jack's spec): in week 5 the PPG is the mean of
      // weeks 5-18, not the games already played. Preseason = all weeks.
      if (wk >= currentWeek) {
        const ag = seasonAgg[key] || (seasonAgg[key] = { h: 0, p: 0, s: 0, n: 0 });
        // availability-curve weeks (a player probably still out): the mean is already scaled by P(plays), so
        // count the week as P(plays) of a game - the PPG stays a per-game rate, the season total keeps the risk
        const av = r.p.isDST ? 1 : E.injAvail(r.p, wk);
        ag.h += r.mH; ag.p += r.mP; ag.s += r.mS; ag.n += av;
      }
      if (r.adj <= 0) { rows[key] = [0, 0, 0, null, null]; return; }
      const a = draws[i].sort();
      const med = a[Math.floor(SIMS / 2)];
      let boomN = 0, bustN = 0;
      if (med > 0) {
        const hi = med * BOOM_MULT, lo = med * BUST_MULT;
        for (let s = 0; s < SIMS; s++) {
          if (a[s] >= hi) boomN++;
          if (a[s] <= lo) bustN++;
        }
      }
      // Keep close kicker ranks distinct. The site still displays one decimal.
      const format = r.wpH.kick ? v => +v.toFixed(5) : round1;
      rows[key] = [
        format(r.mH * r.adj), format(r.mP * r.adj), format(r.mS * r.adj),
        Math.round(100 * boomN / SIMS), Math.round(100 * bustN / SIMS)
      ];
    });

    // freeze merge: teams whose week-wk kickoff has passed keep previous rows
    if (prev && prev.weeks && prev.weeks[wk]) {
      const prevRows = prev.weeks[wk];
      const prevTeam = prev.teamOf || {};
      let frozen = 0;
      Object.keys(prevRows).forEach(key => {
        const tm = prevTeam[key] || teamOf[key];
        if (!tm) return;
        if (now >= kickoffMs(kicks, wk, tm)) {
          rows[key] = prevRows[key];
          teamOf[key] = tm;
          if (key.startsWith('DST_')) {
            const locked = prev.dstMeans?.[wk]?.[tm];
            if (Number.isFinite(locked)) (dstMeans[wk] ||= {})[tm] = locked;
            else if (dstMeans[wk]) delete dstMeans[wk][tm];
            const lockedCounts = prev.dstEvents?.[wk]?.[tm];
            if (lockedCounts) (dstEvents[wk] ||= {})[tm] = lockedCounts;
            else if (dstEvents[wk]) delete dstEvents[wk][tm];
          }
          frozen++;
        }
      });
      if (frozen) console.log('wk ' + wk + ': ' + frozen + ' rows frozen (games started)');
    }

    if (wk === currentWeek) {
      for (const [tm, lineup] of Object.entries(weeklySkills.teams)) {
        if (now >= kickoffMs(kicks, wk, tm)) continue;
        for (const name of lineup.out) {
          if (teamOf[name] !== tm || rows[name]?.[0] !== 0)
            throw Error('Invalid weekly injury row: ' + tm + ' ' + name);
        }
        for (const [name, subs] of Object.entries(lineup.moves)) {
          lineup.moves[name] = subs.filter(n => teamOf[n] === tm && rows[n]?.[0] > 0);
          if (!lineup.moves[name].length) delete lineup.moves[name];
        }
      }
      for (const [tm, {name, out}] of Object.entries(weeklyQBs.teams)) {
        if (now >= kickoffMs(kicks, wk, tm)) continue;
        if (!out || name === out || teamOf[out] !== tm || (name && (!(rows[name]?.[0] > 0) || teamOf[name] !== tm)))
          throw Error('Invalid weekly QB replacement for ' + tm + ': ' + out + ' -> ' + name);
        rows[out] = [0, 0, 0, null, null];
        if (name) console.log('QB: ' + tm + ' ' + out + ' -> ' + name);
        else console.warn('QB: ' + tm + ' ' + out + ' ruled out, replacement pending');
      }
      for (const [tm, change] of Object.entries(weeklyKickers.teams)) {
        const {name, out} = change;
        if (!out || name === out) throw Error('Invalid weekly kicker change for ' + tm);
        rows[out] = [0, 0, 0, null, null];
        teamOf[out] = tm;
        if (name && (!(rows[name]?.[0] > 0) || teamOf[name] !== tm))
          throw Error('Missing replacement kicker projection for ' + tm + ': ' + name);
        if (!name) console.warn('K: ' + tm + ' ' + out + ' ruled out, replacement pending');
      }
    }
    weeksOut[wk] = rows;
    if (dstMeans[wk] && !Object.keys(dstMeans[wk]).length) delete dstMeans[wk];
    if (dstEvents[wk] && !Object.keys(dstEvents[wk]).length) delete dstEvents[wk];
    if (wk === 1 || wk === WEEKS) console.log('wk ' + wk + ': ' + Object.keys(rows).length + ' players');
  }

  // ---------- QUESTIONABLE SCENARIOS (2026-10-08, Jack) ----------
  // "Can the weekly proj update based on who I have out vs in - if I put Chase back in it changes Gesicki and Meyers; with
  // Terry and Diggs both in the injured tier can it project Antonio Williams without them?" For the current week, per team
  // whose game has not kicked off: the questionable / doubtful / unconfirmed-Out players (healthy half >= QS_MIN, the QS_MAX
  // biggest per team) are forced IN or OUT in every combination (E.applyInSeasonInjuries opts.force), and every teammate
  // whose number moves gets one [half, ppr, std] per combination. The site reads the combination matching Jack's ASSUMED OUT
  // list (in the list = out, otherwise in) so PROJ, the weekly order and the player card follow his toggles.
  // Mask bit i = q[i] OUT. Teammates' values are absolute projections (effMean, same as the weekly rows).
  const qsOut = { wk: currentWeek, teams: {} };
  try {
    const SKILL = { QB: 1, RB: 1, WR: 1, TE: 1 };
    const projOf = p => {
      const h = E.weeklyProjection(p, currentWeek, scH, schedule), pp = E.weeklyProjection(p, currentWeek, scP, schedule), st = E.weeklyProjection(p, currentWeek, scS, schedule);
      return [h ? E.effMean(h) : 0, pp ? E.effMean(pp) : 0, st ? E.effMean(st) : 0];
    };
    // candidates from the shared engine rule (E.qsCandidates - the Sim Lab page uses the same one)
    const skipTeam = tm => now >= kickoffMs(kicks, currentWeek, tm);
    const byTm = E.qsCandidates(players, currentWeek, schedule, { skipTeam, restore: { active: true } }).byTm;
    // SETTLED (2026-12-25, Jack: "we either have them at 0 for out or what their projection is if they play"): a player with
    // in-between odds on no questionable list is in or out in every run too (E.settledForce). His teammates used to keep a mix of
    // both: Jacoby Brissett read 14.0 while Lamar Jackson, on IR, still counted for 25%. st = 1: nobody in the team's runs
    // carries his own odds, so the site shows the numbers as they are.
    const settled = E.settledForce(players, currentWeek, injState, byTm, { skipTeam });
    players.list.forEach(p => { if (settled[p.name]) byTm[p.tm] ||= []; });
    if (Object.keys(settled).length) console.log('settled for the runs: ' + Object.entries(settled).map(([n, s]) => n + ' ' + s).join(', '));
    if (Object.keys(byTm).length) {
      const tms = Object.keys(byTm), maxK = Math.max(0, ...tms.map(t => byTm[t].length));
      const vals = {};   // tm -> name -> [mask][3]
      const bbs = {};    // tm -> name -> [mask] = [boom%, bust%] | null (scenario sims)
      const QS_SIMS = SIMS;
      for (let m = 0; m < (1 << maxK); m++) {
        const force = { ...settled }, live = [];
        tms.forEach(t => { const qs = byTm[t]; if (m >= (1 << qs.length)) return; live.push(t); qs.forEach((q, i) => { force[q.name] = (m >> i) & 1 ? 'out' : 'in'; }); });
        E.applyInSeasonInjuries(players, currentWeek, { active: true, force });
        live.forEach(t => {
          const V = vals[t] || (vals[t] = {});
          players.list.forEach(p => { if (p.isDST || p.tm !== t || !SKILL[p.pos]) return; (V[p.name] || (V[p.name] = []))[m] = projOf(p); });
          // SCENARIO SIMS (Jack 2026-10-08: "make sure it sims completely with and without - I don't want a player in between, I
          // want the 2 or 3 etc different scenarios"): this combination simmed on its own - same correlated Monte Carlo as the
          // weekly rows (team env from this game only), median-relative boom / bust per player. A player OUT in it gets null.
          const BB = bbs[t] || (bbs[t] = {});
          const team = players.list.filter(p => !p.isDST && p.tm === t && SKILL[p.pos]);
          const wps = team.map(p => (E.injAdj(p, currentWeek) === 0) ? null : E.weeklyProjection(p, currentWeek, scH, schedule));
          const g = (schedule.byWeek[currentWeek] || []).filter(x => x.home === t || x.away === t);
          const rngQ = E.makeRng(20265000 + currentWeek * 1000 + m * 37 + t.charCodeAt(0) * 7 + (t.charCodeAt(1) || 0));
          const dr = team.map(() => new Float64Array(QS_SIMS));
          for (let s = 0; s < QS_SIMS; s++) {
            const env = E.drawWeekEnv(g, rngQ, players);
            for (let i = 0; i < team.length; i++) { const w = wps[i]; if (w && E.effMean(w) > 0) dr[i][s] = E.samplePlayerScore(team[i], w, env, rngQ, 1); }
          }
          team.forEach((p, i) => {
            const arr = BB[p.name] || (BB[p.name] = []);
            const w = wps[i];
            if (!w || !(E.effMean(w) > 0)) { arr[m] = null; return; }
            const a = dr[i].sort(), med = a[Math.floor(QS_SIMS / 2)];
            let bo = 0, bu = 0;
            if (med > 0) { const hi = med * 1.5, lo = med * 0.5; for (let s2 = 0; s2 < QS_SIMS; s2++) { if (a[s2] >= hi) bo++; if (a[s2] <= lo) bu++; } }
            arr[m] = [Math.round(100 * bo / QS_SIMS), Math.round(100 * bu / QS_SIMS)];
          });
        });
      }
      tms.forEach(t => {
        const qs = byTm[t], n = 1 << qs.length, v = {}, bbv = {};
        Object.keys(vals[t] || {}).forEach(nm => {
          const a = vals[t][nm], self = qs.findIndex(q => q.name === nm);
          // MONOTONE GUARD: one more teammate out never lowers anyone. The pool shares are by rank among the HEALTHY
          // receivers (fit on one-absence weeks: the top remaining WR gets the smallest share), so a second absence
          // promotes a WR3 into the low-share slot - Williams 7.2 with Terry out fell to 6.8 with Terry + Diggs out.
          // Each combination takes the max of itself and every combination with one fewer teammate out.
          // A QB out is NOT guarded: it SHOULD lower his receivers (v2.20 backup-QB dock - Olave 14.3 -> 13.0 PPR with Shough out).
          for (let m = 1; m < n; m++) {
            if (self >= 0 && ((m >> self) & 1)) continue;   // he is out himself: 0
            for (let i = 0; i < qs.length; i++) if (((m >> i) & 1) && qs[i].pos !== 'QB') { const sub = a[m & ~(1 << i)]; for (let f = 0; f < 3; f++) if (sub[f] > a[m][f]) a[m][f] = sub[f]; }
          }
          let lo = 1e9, hi = -1e9;
          for (let m = 0; m < n; m++) { lo = Math.min(lo, a[m][0]); hi = Math.max(hi, a[m][0]); }
          const base = (weeksOut[currentWeek][nm] || [0])[0];
          if (hi < 1 || (hi - lo < 0.15 && Math.abs(a[0][0] - base) < 0.15)) return;   // nothing moves (or a deep reserve) - the weekly row stands
          const flat = []; for (let m = 0; m < n; m++) flat.push(round1(a[m][0]), round1(a[m][1]), round1(a[m][2]));
          v[nm] = flat;
          const bq = (bbs[t] || {})[nm] || [], fb = [];
          for (let m = 0; m < n; m++) { const x = bq[m]; fb.push(x ? x[0] : null, x ? x[1] : null); }
          bbv[nm] = fb;
        });
        if (Object.keys(v).length) qsOut.teams[t] = { q: qs.map(q => q.name), v, bb: bbv, st: 1 };
      });
      console.log('questionable scenarios wk ' + currentWeek + ': ' + Object.keys(qsOut.teams).map(t => t + ' [' + qsOut.teams[t].q.join(', ') + '] ' + Object.keys(qsOut.teams[t].v).length + ' rows').join('; '));
    } else console.log('questionable scenarios: no candidates');
  } catch (e) { console.log('questionable scenarios failed: ' + (e && e.stack || e)); qsOut.teams = {}; }
  // The site displays the selected lineup's points and boom/bust on top
  // of weeks[wk]. Keep those inputs with the frozen base rows until rollover.
  if (prev?.currentWeek === currentWeek && prev.qs?.wk === currentWeek) {
    for (const [tm, scenarios] of Object.entries(prev.qs.teams || {})) {
      if (now >= kickoffMs(kicks, currentWeek, tm)) qsOut.teams[tm] = scenarios;
    }
  }
  // ---------- SEASON SCENARIOS (2026-10-09, Jack) ----------
  // "Season sims in and out for very weird situations like the Packers backfield so we can see Lloyd with and without Jacobs."
  // overrides.js SEASON_SCENARIOS lists the players; each gets two full rest-of-season worlds through the same injury layer
  // (E.applyInSeasonInjuries opts.force): WITH = out until `back`, full strength from then on; WITHOUT = out every remaining
  // week. Per world, every same-team QB/RB/WR/TE/K whose numbers move (>= .15 half in some week) gets weekly [h,p,s] rows for
  // the weeks his team has not kicked off yet + a full season-sim row (same layout as seasonSim). The site's player card reads
  // seasonScen[name].players[player].in / .out; the normal rows stay the blended read.
  const seasonScenOut = {};
  try {
    const SCN = global.SEASON_SCENARIOS || {};
    const SKILLK = { QB: 1, RB: 1, WR: 1, TE: 1, K: 1 };
    Object.keys(SCN).forEach(sName => {
      const sp = players.list.find(p => !p.isDST && p.name === sName);
      if (!sp) { console.log('season scenario: ' + sName + ' not in the pool - skipped'); return; }
      const cfg = SCN[sName] || {}, tm = sp.tm;
      E.applyInSeasonInjuries(players, currentWeek, { active: injActive });
      let back = cfg.back != null ? +cfg.back : null;
      if (back == null) { back = currentWeek; while (back <= WEEKS && E.injAdj(sp, back) === 0) back++; }
      const open = wk => wk >= currentWeek && now < kickoffMs(kicks, wk, tm);
      const team = players.list.filter(p => !p.isDST && p.tm === tm && SKILLK[p.pos]);
      const world = {};
      [['in', { [sName]: { back } }], ['out', { [sName]: 'season-out' }]].forEach(([lab, force]) => {
        E.applyInSeasonInjuries(players, currentWeek, { active: true, force });
        const W = {};
        team.forEach(p => {
          const w = {};
          for (let wk = currentWeek; wk <= WEEKS; wk++) {
            if (!open(wk) || !(schedule.byTeam[tm] && schedule.byTeam[tm][wk])) continue;
            if (E.injAdj(p, wk) === 0) { w[wk] = [0, 0, 0]; continue; }
            const h = E.weeklyProjection(p, wk, scH, schedule), pp = E.weeklyProjection(p, wk, scP, schedule), st = E.weeklyProjection(p, wk, scS, schedule);
            w[wk] = [h ? round1(E.effMean(h)) : 0, pp ? round1(E.effMean(pp)) : 0, st ? round1(E.effMean(st)) : 0];
          }
          W[p.name] = { w };
        });
        const ss = E.simSeason({ schedule, players, sims: 400, seed: 20269999, scoring: scH });
        ss.forEach(r => {
          if (r.player.isDST || r.player.tm !== tm || !W[r.player.name]) return;
          W[r.player.name].s = [Math.round(r.p50), Math.round(r.p10), Math.round(r.p90), r.seasonBoom != null ? Math.round(100 * r.seasonBoom) : null,
            r.seasonBust != null ? Math.round(100 * r.seasonBust) : null, r.top12 != null ? Math.round(100 * r.top12) : null, r.games, Math.round(r.banked || 0), r.gamesSim != null ? r.gamesSim : null];
        });
        world[lab] = W;
      });
      const outP = {};
      team.forEach(p => {
        const a = world.in[p.name], b = world.out[p.name]; if (!a || !b) return;
        let moved = p.name === sName, hi = 0;
        Object.keys(a.w).forEach(wk => { const x = a.w[wk], y = b.w[wk] || [0, 0, 0]; hi = Math.max(hi, x[0], y[0]); if (Math.abs(x[0] - y[0]) >= 0.15) moved = true; });
        if (!moved || hi < 1) return;
        outP[p.name] = { in: a, out: b };
      });
      seasonScenOut[sName] = { tm, note: cfg.note || '', back, from: currentWeek, players: outP };
      const lines = Object.keys(outP).filter(n => n !== sName).map(n => {
        const si = outP[n].in.s, so = outP[n].out.s; return n + ' ' + (si ? si[0] - si[7] : '?') + '/' + (so ? so[0] - so[7] : '?');
      });
      console.log('season scenario ' + sName + ' (' + tm + ', back wk ' + back + '): rest-of-season median with/without - ' + lines.join('; '));
    });
  } catch (e) { console.log('season scenarios failed: ' + (e && e.stack || e)); }

  // ---------- IF THE STARTER SITS (2026-10-09, Jack: "add the starter sits line") ----------
  // Handcuff value is real (backups score ~1.6x their own projection in weeks the starter misses, backtest_option_vor.py) but
  // which starter gets hurt is unpredictable, so it is not in any ranking value - the card shows it as information instead.
  // Per team: starter = the RB with the highest rest-of-season half PPG (seasonAgg); his next 3 RBs get their per-game
  // projection [h, p, s] over the open weeks in the world where he is out for the rest of the season (same injury layer as
  // the season scenarios). Teams whose starter is already out for the season are skipped (the normal rows are that world).
  const ifSitsOut = {};
  try {
    const byTm = {};
    players.list.forEach(p => {
      if (p.isDST || p.pos !== 'RB') return;
      const ag = seasonAgg[p.name]; const ppg = ag && ag.n > 0 ? ag.h / ag.n : 0;
      if (ppg > 0) (byTm[p.tm] || (byTm[p.tm] = [])).push({ p, ppg });
    });
    E.applyInSeasonInjuries(players, currentWeek, { active: injActive });
    const openWks = tm => { const o = []; for (let wk = currentWeek; wk <= WEEKS; wk++) if (now < kickoffMs(kicks, wk, tm) && schedule.byTeam[tm] && schedule.byTeam[tm][wk]) o.push(wk); return o; };
    const live = {};
    Object.keys(byTm).forEach(tm => { live[tm] = openWks(tm).some(wk => E.injAdj(byTm[tm].slice().sort((a, b) => b.ppg - a.ppg)[0].p, wk) > 0); });
    Object.keys(byTm).forEach(tm => {
      const rbs = byTm[tm].sort((a, b) => b.ppg - a.ppg);
      if (rbs.length < 2 || !live[tm]) return;
      const S = rbs[0].p, wks = openWks(tm);
      E.applyInSeasonInjuries(players, currentWeek, { active: true, force: { [S.name]: 'season-out' } });
      rbs.slice(1, 4).forEach(x => {
        const t = [0, 0, 0]; let n = 0;
        wks.forEach(wk => {
          if (E.injAdj(x.p, wk) === 0) return;
          const h = E.weeklyProjection(x.p, wk, scH, schedule), pp = E.weeklyProjection(x.p, wk, scP, schedule), st = E.weeklyProjection(x.p, wk, scS, schedule);
          if (!h) return;
          t[0] += E.effMean(h); t[1] += pp ? E.effMean(pp) : 0; t[2] += st ? E.effMean(st) : 0; n++;
        });
        if (n) ifSitsOut[x.p.name] = { s: S.name, v: t.map(v => round1(v / n)), n };
      });
    });
    console.log('if-starter-sits rows: ' + Object.keys(ifSitsOut).length + ' backups' + (ifSitsOut['Braelon Allen'] ? ' (Braelon Allen if ' + ifSitsOut['Braelon Allen'].s + ' sits: ' + ifSitsOut['Braelon Allen'].v[1] + ' PPR/g)' : ''));
  } catch (e) { console.log('if-starter-sits failed: ' + (e && e.stack || e)); }

  // restore the live injury state for everything below (auto-lock, ROS lock)
  E.applyInSeasonInjuries(players, currentWeek, { active: injActive });

  // ---------- AUTO PER-GAME LOCK (Sim Lab tracking snapshots, 2026-09-09) ----------
  // Mirrors the Sim Lab UI's "Lock" button (app.js lockGames): for every
  // current-week game that has kicked off or kicks off within LOCK_LEAD_MIN,
  // freeze the week sim's per-player rows (mean / p10 / p50 / p90, Clay / JS /
  // prop-anchor means, stat comps, the prop lines on the board) into
  //   data/snapshots/simlab_snapshot_w<wk>.json   (+ index.json listing weeks)
  // — the same shape the UI downloads — so the TRACKING tab can grade the
  // week after the games without anyone clicking Lock. A game already in the
  // file is never re-locked. The pre-kickoff export runs (~35 min before
  // every kickoff slot) make this fire once per game on the freshest lines;
  // sim_proj_task.ps1 redeploys Sim Lab whenever a snapshot file changed and
  // the UI merges the files into its localStorage snapshots on boot.
  try {
    const LOCK_LEAD_MIN = 75;
    const snapDir = SNAP_DIR;
    const lwk = currentWeek;
    const lgames = schedule.byWeek[lwk] || [];
    const due = lgames.filter(g => {
      const k = Math.min(kickoffMs(kicks, lwk, g.home) || Infinity, kickoffMs(kicks, lwk, g.away) || Infinity);
      return isFinite(k) && now >= k - LOCK_LEAD_MIN * 60000;
    });
    const snapPath = path.join(snapDir, 'simlab_snapshot_w' + lwk + '.json');
    let snap = null;
    try { snap = JSON.parse(fs.readFileSync(snapPath, 'utf8')); } catch (_) {}
    if (!snap || typeof snap !== 'object') snap = { week: lwk, season: SEASON, preset: 'half', sims: 2000, lockedGames: {}, players: [], auto: true };
    snap.lockedGames = snap.lockedGames || {};
    snap.players = snap.players || [];
    const todo = due.map(g => g.key).filter(k => !snap.lockedGames[k]);
    // REST-OF-SEASON LOCK (2026-10-08, Jack: 'add the weekly ros lock for testing'): once per week, at the week's first game lock (or
    // --ros-lock-now), freeze every player's rest-of-season per-game number from the NEXT week on - the model mean, the Clay-form
    // number (jsPre) and the shadow (ncMean) per future week - into simlab_ros_w<wk>.json so grade_ros_lock.py can grade the season
    // projection against the games as they are played. Never re-written for a week that has one.
    try {
      const rosPath = path.join(snapDir, 'simlab_ros_w' + lwk + '.json');
      if ((todo.length || process.argv.includes('--ros-lock-now')) && !fs.existsSync(rosPath)) {
        const rp = []; Object.keys(rosAgg).forEach(nm => { const ra = rosAgg[nm]; const wks = Object.keys(ra.w).map(Number).filter(w => w > lwk).sort((a, b) => a - b); if (!wks.length) return;
          const avg = i => { const v = wks.map(w => ra.w[w][i]).filter(x => typeof x === 'number'); return v.length ? +(v.reduce((a, b) => a + b, 0) / v.length).toFixed(2) : null; };
          const ros = avg(0); if (!(ros >= 1)) return; rp.push({ name: nm, pos: ra.pos, tm: ra.tm, n: wks.length, ros, rosClay: avg(1), rosShadow: avg(2), rosQbf: avg(3), w: ra.w }); });
        fs.writeFileSync(rosPath, JSON.stringify({ week: lwk, from: lwk + 1, season: SEASON, preset: 'half', lockedAt: new Date(now).toISOString(), base: 'shadow', players: rp }));
        console.log('ros-lock wk ' + lwk + ': ' + rp.length + ' players, weeks ' + (lwk + 1) + '-' + WEEKS + ' -> ' + path.basename(rosPath));
      }
    } catch (e) { console.warn('ros-lock skipped: ' + e.message); }
    // Keep a private, deterministic pregame comparison even if the scheduled
    // 75-minute lock is missed. Never replace an official lock or site data.
    // Test clocks and custom repos must explicitly supply their own snapdir.
    const privateRun = !NOW_OVERRIDE && path.resolve(REPO) === path.resolve(__dirname, '../MyFantasyFootball Files')
      && path.resolve(snapDir) === path.resolve(__dirname, 'data/snapshots');
    const auditDir = privateRun ? path.resolve(__dirname,'../_archive/usage_pairs') :
      path.resolve(snapDir) !== path.resolve(__dirname,'data/snapshots') ? path.join(snapDir,'usage_pairs') : null;
    let auditRows;
    if (auditDir && injActive) {
      try {
        // Forecast and component means are exact. Sampled points are not stored here.
        auditRows = E.simWeek({week:lwk, sims:todo.length ? snap.sims || 2000 : 1, scoring:scH,
          schedule, players, seed:20261000+lwk, outlook:todo.length ? 'snapshot' : false, usageAudit:true});
        const stamp = NOW_OVERRIDE ? now : Date.now();
        const auditFile = path.join(auditDir,'paired_w'+lwk+'.json');
        const audit = fs.existsSync(auditFile) ? JSON.parse(fs.readFileSync(auditFile,'utf8')) :
          {season:SEASON,week:lwk,preset:'half',teams:{}};
        if (audit.season!==SEASON || audit.week!==lwk) throw new Error('Wrong pregame archive');
        const teams = {};
        for (const r of auditRows) {
          const p = r.player, kickoff = Date.parse(kicks[lwk]?.[p.tm]);
          if (!/^(QB|WR|RB|TE)$/.test(p.pos) || !(stamp < kickoff) || !(r.forecast>=2)) continue;
          (teams[p.tm] ||= []).push({name:p.name,tm:p.tm,pos:p.pos,lockedAt:new Date(stamp).toISOString(),
            forecast:+r.forecast.toFixed(5),comps:r.comps,usagePair:r.usagePair,backup:true});
        }
        for (const [tm,rows] of Object.entries(teams)) {
          if (!audit.teams[tm] || Date.parse(audit.teams[tm][0].lockedAt)<stamp) audit.teams[tm]=rows;
        }
        if (Object.keys(teams).length) {
          fs.mkdirSync(auditDir,{recursive:true});
          const tmp=auditFile+'.'+process.pid+'.tmp';
          fs.writeFileSync(tmp,JSON.stringify(audit));
          fs.renameSync(tmp,auditFile);
        }
      } catch(e) { console.warn('Pregame comparison backup skipped: '+e.message); }
    }
    if (todo.length) {
      const lockSc = E.PRESETS[snap.preset] || scH;
      const lres = auditRows && lockSc === scH ? auditRows :
        E.simWeek({ week: lwk, sims: snap.sims || 2000, scoring: lockSc, schedule, players, seed: 20261000 + lwk, outlook: 'snapshot', usageAudit: true });
      const lprops = (global.BETTING_2026 && global.BETTING_2026.weeklyProps && global.BETTING_2026.weeklyProps[String(lwk)]) || {};
      const propByNorm = {};
      Object.keys(lprops).forEach(nm => { propByNorm[E.norm(nm)] = lprops[nm]; });
      const nowIso = new Date(now).toISOString();
      let added = 0;
      lres.forEach(r => {
        if (todo.indexOf(r.slot.gameKey) < 0) return;
        if (!(r.player.isDST || r.mean >= 2 || propByNorm[r.player.norm])) return;
        snap.players.push({
          name: r.player.name, sid: r.player.sid, pos: r.player.pos, tm: r.player.tm,
          opp: r.slot.opp, implied: +r.slot.implied.toFixed(1), game: r.slot.gameKey, lockedAt: nowIso,
          mean: +r.mean.toFixed(2), p10: +r.p10.toFixed(2), p50: +r.p50.toFixed(2), p90: +r.p90.toFixed(2),
          // Separate scenario tails for prospective grading. Preserve the original lock and site projections.
          outlook: { play: +r.outlook.play.toFixed(4), floor: +r.outlook.floor.toFixed(2), ceiling: +r.outlook.ceiling.toFixed(2),
            boom: +r.outlook.boom.toFixed(4), bust: +r.outlook.bust.toFixed(4) },
          jsMean: r.jsProj != null ? +r.jsProj.toFixed(2) : null,
          clayMean: r.proj != null ? +r.proj.toFixed(2) : null,
          propMean: r.propProj != null ? +r.propProj.toFixed(2) : null,
          propSrc: r.propSrc || null,
          luck: r.luck != null ? +r.luck.toFixed(3) : 0,   // TD-luck points inside jsMean at lock (luck_scorecard.py grades the layer live)
          forecast: +r.forecast.toFixed(5), usagePair: r.usagePair, rangeAudit: r.rangeAudit,
          peck: r.peck != null && r.peck !== 1 ? +r.peck.toFixed(3) : undefined, peckRank: r.peckRank != null ? r.peckRank : undefined, ncPeck: r.ncPeck != null && r.ncPeck !== 1 ? +r.ncPeck.toFixed(3) : undefined, compsSrc: r.player && r.player.compsSrc ? r.player.compsSrc : undefined,   /* 'gamelog' = comps split from own game logs (build_stat_shape.py), absent = Clay's sheet */ ncPeckRank: r.ncPeckRank != null ? r.ncPeckRank : undefined,   /* SHADOW pecking dock inside ncMean (shipped base) + rank, 2026-10-09 */   // pecking-order dock inside jsMean at lock + rank on his team (peck_scorecard.py)
          vol: r.vol != null && r.vol !== 1 ? +r.vol.toFixed(3) : undefined, health: r.health ? +r.health.toFixed(2) : undefined, useHurt: r.useHurt || undefined,
          bb: r.bb || undefined, jsPre: r.jsPre != null ? +r.jsPre.toFixed(2) : undefined,   // weeks-ahead / all-weeks base blend: jsMean = bb x shadow + (1 - bb) x jsPre (the Clay-blend model before the blend)   // 2026-10-07 layers (volume context / banged-up prior / hurt usage games) for per-layer grading
          ret: r.ret != null && r.ret !== 1 ? +r.ret.toFixed(3) : undefined,   // return ramp inside the number at lock (return_scorecard.py)
          qbf: r.qbf != null && r.qbf !== 1 ? +r.qbf.toFixed(3) : undefined,   // QB starter floor inside the number at lock (return_scorecard.py)
          ncMean: r.ncProj != null ? +r.ncProj.toFixed(2) : null, ncSrc: r.ncSrc || null,   // SHADOW: Clay-free base (own 3-yr PPG prior)
          lcCorr: r.lcCorr != null ? +r.lcCorr.toFixed(2) : null, lcMean: r.lcCorr != null ? +Math.max(0, r.mean + r.lcCorr).toFixed(2) : null,   // SHADOW: learned correction on the hand stack (build_learned_shadow.py)
          rep: (function () { var nf = E.newsFlags(r.player); return nf ? nf.riser - nf.faller : 0; })(),   // SHADOW: beat-report riser minus faller, last 10 days
          asc: E.ascendingFlag(r.player, currentWeek) ? 1 : 0,   // SHADOW: young + snaps/routes trending up
          comps: r.comps, compsU: r.compsU || null, lines: propByNorm[r.player.norm] || null,
          // tuner values LIVE at lock (tune_weekly.py divides them back out so
          // next week's evidence is measured against the raw prior)
          tun: global.SIM_TUNING ? {
            wa: r.propW != null ? +r.propW.toFixed(3) : undefined,   // market weight actually applied (belowW may differ from propW)
            w: (global.SIM_TUNING.propW || {})[r.player.pos], s: (global.SIM_TUNING.sigmaMult || {})[r.player.pos],
            td: (global.SIM_TUNING.tdMult || {})[r.player.pos] || null,
            k: r.player.pos === 'K' ? ((r.player.kSrc === 'vegas' && global.SIM_TUNING.kBase !== 'vegas') ? 1.0 : global.SIM_TUNING.kLevel) : undefined,   // the level actually applied (vegas base takes kLevel only once kBase says so)
            kSrc: r.player.pos === 'K' ? (r.player.kSrc || 'clay') : undefined,   // 2026-10-08 Clay-free kicker base tag (tune_weekly.py re-fits kLevel on it)
            d: r.player.pos === 'DST' ? global.SIM_TUNING.dstShift : undefined,
            dv: r.player.isDST && global.SIM_DST_POINT_SD !== false ? 2 : undefined, asOf: global.SIM_TUNING.asOf
          } : null
        });
        added++;
      });
      todo.forEach(k => { snap.lockedGames[k] = nowIso; });
      snap.lockedAt = snap.lockedAt || nowIso;
      snap.auto = true;
      fs.mkdirSync(snapDir, { recursive: true });
      fs.writeFileSync(snapPath, JSON.stringify(snap));
      // Capture the matching WR forecast before kickoff. Replays never touch the live comparison.
      if (!NOW_OVERRIDE && path.resolve(SNAP_DIR) === path.resolve(__dirname, 'data', 'snapshots') &&
          path.resolve(REPO) === path.resolve(__dirname, '../MyFantasyFootball Files')) {
        try {
          require('child_process').execFileSync('python', [path.join(__dirname, 'build_wr_comparison.py')],
            { windowsHide: true, timeout: 15000, stdio: 'inherit' });
        } catch (e) { console.warn('WR comparison skipped: ' + e.message); }
      }
      const idxPath = path.join(snapDir, 'index.json');
      let idx = null;
      try { idx = JSON.parse(fs.readFileSync(idxPath, 'utf8')); } catch (_) {}
      if (!idx || !Array.isArray(idx.weeks)) idx = { weeks: [] };
      if (idx.weeks.indexOf(lwk) < 0) idx.weeks.push(lwk);
      idx.weeks.sort((a, b) => a - b);
      idx.updated = nowIso;
      fs.writeFileSync(idxPath, JSON.stringify(idx));
      console.log('auto-lock wk ' + lwk + ': ' + todo.join(', ') + ' (' + added + ' player rows) -> ' + path.basename(snapPath));
    } else {
      console.log('auto-lock wk ' + lwk + ': nothing due (' + Object.keys(snap.lockedGames).length + '/' + lgames.length + ' games locked)');
    }
  } catch (e) { console.warn('auto-lock skipped: ' + e.message); }

  // Full-season sim (season shock + games-played layers): per-player median /
  // floor(p10) / ceiling(p90) season totals (half frame), median-relative
  // season boom/bust (+/-25% of own median), and top-12 positional finish
  // odds. Always recomputed fresh — no per-game freeze semantics apply.
  console.log('season sim (400 seasons)...');
  const seasonRes = E.simSeason({ schedule, players, sims: 400, seed: 20269999, scoring: scH });
  const seasonSim = {};
  const pc = v => v != null ? Math.round(100 * v) : null;
  seasonRes.forEach(r => {
    const key = r.player.isDST ? 'DST_' + r.player.tm : r.player.name;
    seasonSim[key] = [
      Math.round(r.p50), Math.round(r.p10), Math.round(r.p90),
      pc(r.seasonBoom), pc(r.seasonBust), pc(r.top12), r.games,
      // 2026-10-08: banked real points so far + games still simulated, so the site can
      // show "so far + rest" instead of a whole-season figure (Jack).
      Math.round(r.banked || 0), r.gamesSim != null ? r.gamesSim : null
    ];
  });
  console.log('season sim: ' + Object.keys(seasonSim).length + ' players');

  const seasonPpg = {};
  Object.keys(seasonAgg).forEach(key => {
    const ag = seasonAgg[key];
    if (ag.n > 0) seasonPpg[key] = [round1(ag.h / ag.n), round1(ag.p / ag.n), round1(ag.s / ag.n)];
  });

  // Released players (engine CUT PLAYERS, 2026-12-21) have no sim row: 0 for the rest of the season, or the site's
  // adjProjPpg falls back to Clay's preseason line. Their xFP / luck history is written below like everyone's.
  const cut = players.cutOff || [];
  cut.forEach(p => { seasonPpg[p.name] = [0, 0, 0]; });
  if (cut.length) console.log('released, no projection: ' + cut.map(p => p.name + ' (' + p.tm + ')').join(', '));
  // Original (preseason) PPG — tracks seasonPpg until the season's first
  // kickoff, then frozen forever: the "what we said before Week 1" baseline
  // for the in-season accuracy tracking.
  const baselinePpg = (seasonStarted && prev && prev.baselinePpg) ? prev.baselinePpg : seasonPpg;

  // LIVE in-game remaining model (backtest_live_remaining.py -> data/live_model.json):
  // per-position-class [a, b, m] over the game-fraction grid. The helpers'
  // live projections read it off this export; absent file = helpers keep
  // their built-in heuristic.
  let liveModel = null;
  try {
    const lmPath = path.join(__dirname, 'data', 'live_model.json');
    if (fs.existsSync(lmPath)) {
      const lm = JSON.parse(fs.readFileSync(lmPath, 'utf8'));
      if (lm && lm.grid && lm.pos) liveModel = { version: lm.version, built: lm.built, grid: lm.grid, pos: lm.pos, form: lm.form,
        liveVar: lm.liveVar || null,    // v3: win-odds variance table (backtest_live_variance.py)
        liveCorr: lm.liveCorr || null }; // v4: same-game correlation table (backtest_live_corr.py)
    }
  } catch (e) { console.warn('live_model.json skipped: ' + e.message); }

  // TD / FG luck for the site's player card (2026-09-15): season-to-date
  // expected TDs from touch locations vs actual (RB/WR/TE/QB) with the points
  // the engine's tdLuckAdj adds to THIS week's half-PPR mean; kickers carry
  // expected-vs-actual kicking points (intel only, no adjustment). Maps come
  // from sim_routes.js (pull_pace_tracker.py). Row = [pos, expected, actual, g, adjHalf|null].
  const luck = {};
  (players.list || []).concat(cut).forEach(p => {
    if (p.isDST) return;
    if (p.pos === 'QB' || p.pos === 'RB' || p.pos === 'WR' || p.pos === 'TE') {
      const m = p.pos === 'QB' ? global.SIM_QB_TDLUCK_2026 : (p.pos === 'RB' ? global.SIM_RB_TDLUCK_2026 : global.SIM_REC_TDLUCK_2026);
      const r = m && m[p.norm];
      if (r && r.g) luck[p.name] = [p.pos, +(+r.xtd).toFixed(2), r.td, r.g, cut.includes(p) ? null : +E.tdLuckAdj(p, scH).toFixed(2), r.w || null];   // [5] = {wk: [xtd, td]} for the card's xFP column
    } else if (p.pos === 'K') {
      const r = global.SIM_K_LUCK_2026 && global.SIM_K_LUCK_2026[p.norm];
      if (r && r.g) luck[p.name] = ['K', +(+r.xpts).toFixed(1), r.pts, r.g, null];
    }
  });
  console.log('luck rows for the card: ' + Object.keys(luck).length);
  // Standard expected-fantasy-point components per game (SIM_XFP_2026, pull_pace_tracker.py):
  // RB/WR/TE [tg, xrec, xrecyd, xrectd, car, xruyd, xrutd]; QB [att, xpyd, xptd, car, xruyd, xrutd].
  // Board players only, keyed like the weeks rows; the site scores them in the viewer's format.
  const xfp = {};
  const XM = global.SIM_XFP_2026 || {};
  (players.list || []).concat(cut).forEach(p => { if (!p.isDST && XM[p.norm] && XM[p.norm].w) xfp[p.name] = XM[p.norm].w; });
  console.log('xFP rows for the card: ' + Object.keys(xfp).length);

  // INJURY BOARD for the site's rankings INJ view (2026-10-05, Jack: "an injuries filter in rankings ... the
  // estimate return week it can be a range"). The injury layer's own read per player, so the return estimate
  // the site shows is the one inside the projections. inj[name] = { f, t: the zeroed / docked window (weeks),
  // m: multiplier inside it, pl: the P(plays) part of a one-week dock, src, g: injury group, c: {wk: P(plays)}
  // for the game weeks after the window (availability curve / news soft landing), k: games missed in a row
  // including the window, pm: team games already missed in a row before this week, nx: first game week after
  // the window, rr: first-game-back multiplier (return ramp) at nx, sq / gs: this week's practice sequence and
  // NFL game status, nt: the news line behind a news window, kd: 1 = his team's game this week has kicked off,
  // pd: 1 = he has a game row this week }. Non-fatal: a failure here never blocks the projections.
  const inj = {};
  // teams whose game this week has kicked off (engine team codes, as in teamOf) - tells the site that a
  // designation with no row above speaks for a game already played
  const injKd = [];
  try {
    Object.keys((schedule.gameWeeks) || {}).forEach(tm => {
      if (schedule.gameWeeks[tm].indexOf(currentWeek) >= 0 && now >= kickoffMs(kicks, currentWeek, tm)) injKd.push(tm);
    });
    const J26 = (global.SIM_2026 && global.SIM_2026.players) || {};
    const byNm = {};
    (players.list || []).forEach(p => { if (!p.isDST) byNm[p.name] = p; });
    injState.zeros.forEach(z => {
      const p = byNm[z.name];
      if (!p) return;
      const gw = (schedule.gameWeeks && schedule.gameWeeks[p.tm]) || [];
      const wks = (J26[p.norm] && J26[p.norm].wks) || [];
      let pm = 0;
      for (let gi = gw.length - 1; gi >= 0; gi--) {
        if (gw[gi] >= currentWeek) continue;
        if (wks.indexOf(gw[gi]) >= 0) break;
        pm++;
      }
      const nx = gw.find(w => w > z.to) || null;
      const sig = E.injSignalInfo(p, currentWeek) || {};
      const o = { f: z.from, t: z.to, m: z.mult, src: z.src, pm: pm, nx: nx };
      if (z.play != null) o.pl = z.play;
      if (z.g || sig.g) o.g = z.g || sig.g;
      if (z.curve && Object.keys(z.curve).length) o.c = z.curve;
      if (z.missed != null) o.k = z.missed;
      if (nx != null) { const rr = E.returnDock(p, nx, schedule); if (rr !== 1) o.rr = rr; }
      if (sig.seq) o.sq = sig.seq;
      if (sig.gs) o.gs = sig.gs;
      if (z.note && /^(news|prac-model|ir-closed|ir$)/.test(z.src)) o.nt = String(z.note).slice(0, 160);   // 2026-12-16: + the practice-model / IR-zero why line
      if (gw.indexOf(currentWeek) >= 0 && now >= kickoffMs(kicks, currentWeek, p.tm)) o.kd = 1;
      if (wks.indexOf(currentWeek) >= 0) o.pd = 1;
      inj[p.name] = o;
    });
    // The site divides a pregame probability-weighted row by its play
    // probability. After kickoff it ignores a new injury estimate (kd).
    // Carry the original probability in this week's curve slot so the frozen
    // row still displays identically. Leave later return estimates live.
    if (prev?.currentWeek === currentWeek) {
      for (const [name, old] of Object.entries(prev.inj || {})) {
        const tm = prev.teamOf?.[name];
        if (!tm || !injKd.includes(tm) || !prev.weeks?.[currentWeek]?.[name]) continue;
        const prob = old.c?.[currentWeek] ??
          (!old.kd && old.f === currentWeek && old.m === old.pl ? old.pl : null);
        if (!(prob > 0 && prob < 1)) continue;
        const entry = inj[name] ||= {...old, kd: 1, c: {}};
        entry.c = {...entry.c, [currentWeek]: prob};
      }
    }
    console.log('injury board rows for the rankings INJ view: ' + Object.keys(inj).length);
  } catch (e) { console.warn('injury board skipped: ' + e.message); }
  // The research tables behind the layer, for the INJ view's TIMELINE column ("typical" absence length / play
  // odds): data/avail_curve_v2.json (backtest_avail_recency.py: P(misses the next game | missed k) pooled and by
  // position, logit shift by injury group at k = 1 / 2 / 3+) and data/injury_type_play.json
  // (backtest_injury_type_play.py: Questionable play odds by practice level x position, logit shift by injury).
  let injRes = null;
  try {
    const av = JSON.parse(fs.readFileSync(path.join(__dirname, 'data', 'avail_curve_v2.json'), 'utf8'));
    const pl = JSON.parse(fs.readFileSync(path.join(__dirname, 'data', 'injury_type_play.json'), 'utf8'));
    const arr = o => [1, 2, 3, 4, 5, 6, 7, 8].map(k => o[k]);
    const pos = {}; Object.keys(av.pos || {}).forEach(p => { pos[p] = arr(av.pos[p]); });
    const grp = {}; Object.keys(av.grpShift || {}).forEach(g => { grp[g] = [1, 2, 3].map(k => av.grpShift[g][k] || 0); });
    injRes = { asOf: av.asOf, cont: arr(av.cont), pos: pos, grp: grp, play: pl.play, playAll: pl.classRate, shift: pl.shift };
  } catch (e) { console.warn('injury research tables skipped: ' + e.message); }

  for (const {name, out} of Object.values(weeklyKickers.teams)) {
    if (!inj[out] || inj[out].m !== 0) inj[out] = {f: currentWeek, t: currentWeek, m: 0, src: 'out', gs: 'Out'};
    if (name && inj[name]?.f === currentWeek && inj[name].t === currentWeek) delete inj[name];
  }
  const payload = {
    weeklyKickers,
    weeklyQBs,
    weeklySkills,
    // These times travel with the exact input files even if a failed pull retained older data.
    gameDayInputs: {
      rosterAt: global.SIM_ROSTER_SAMPLE?.at || null,
      roster: global.SIM_ROSTER_SAMPLE?.teams || {},
      practiceAt: global.SIM_PRACTICE_2026?.updated || null,
      practiceWeek: global.SIM_PRACTICE_2026?.week || null,
      reports: global.SIM_PRACTICE_2026?.reportSignatures || {},
      injuriesAt: global.SIM_DEPTH_2026?.injuriesAt || null,
    },
    updated: new Date().toISOString(),
    season: SEASON,
    sims: SIMS,
    currentWeek: currentWeek,
    liveModel: liveModel,
    qs: qsOut,
    boomBust: { basis: 'median', boomMult: 1.5, bustMult: 0.5 },
    seasonBoomBust: { basis: 'median', boomMult: 1.25, bustMult: 0.75, sims: 400 },
    weeks: weeksOut,
    dstMeans,
    dstEvents,
    seasonSim: seasonSim,
    seasonPpg: seasonPpg,
    baselinePpg: baselinePpg,
    teamOf: teamOf,
    luck: luck,
    xfp: xfp,
    inj: inj,
    injKd: injKd,
    injRes: injRes,
    seasonScen: seasonScenOut,
    ifSits: ifSitsOut,
    debut: debutOut
  };
  fs.writeFileSync(OUT_JSON, JSON.stringify(payload));
  const jsHeader =
    '// Auto-generated by sim_lab/export_site_proj.js — do not hand-edit.\n' +
    '// Per-week Sim Lab projections + boom/bust % for the 2026 LOGS view.\n' +
    '// weeks[wk][name] = [half, ppr, std, boom%, bust%]; DST keyed DST_<abbr>.\n' +
    '// Rows for teams whose game already kicked off are FROZEN at their\n' +
    '// pre-kickoff values by the exporter (never recomputed).\n' +
    '// luck[name] = [pos, expectedTD|expectedKickPts, actual, games, adjThisWeekHalf|null, weekly xtd/td map|null] (card TD/FG LUCK box).\n' +
    '// xfp[name][wk] = expected components: RB/WR/TE tg,xrec,xrecyd,xrectd,car,xruyd,xrutd; QB att,xpyd,xptd,car,xruyd,xrutd,xint (card xFP column; targets via nflfastR cp/xYAC, xint = expected INTs).\n' +
    '// qs = {wk, teams: {TM: {q: [questionable names], v: {name: [h,p,s per mask]}, bb: {name: [boom%,bust% per mask]}}}}: this week\'s in/out combinations (mask bit i = q[i] OUT), each simmed on its own, for the site ASSUMED OUT toggles.\n' +
    '// inj[name] = the injury layer\'s read (rankings INJ view): f,t window; m mult; pl P(plays); src; g group; c {wk: P(plays)} after the window; k / pm games missed; nx first game week back; rr first-game-back multiplier; sq practice; gs game status; nt news line; kd kicked off; pd played.\n';
  fs.writeFileSync(OUT_JS, jsHeader + 'window.SIM_PROJ_2026 = ' + JSON.stringify(payload) + ';\n');
  const kb = Math.round(fs.statSync(OUT_JS).size / 1024);
  console.log('wrote ' + OUT_JS + ' (' + kb + ' KB)');
})().catch(e => { console.error(e); process.exit(1); });
