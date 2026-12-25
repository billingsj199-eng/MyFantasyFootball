#!/usr/bin/env node
// Deploy-time: full number or 0 in data/sim_proj_2026.json, the file the four helper extensions and the live tracker read.
//
// The export writes every hurt player's number times his chance to play. The site undoes that when it loads (Jack
// 2026-12-25: "we either have them at 0 for out or what their projection is if they play"), the helpers show the file as it
// is: Bijan Robinson read 2.9 at 21% to play while the site said 16.5. Fixing the published copy needs no new helper version.
//   this week:   the number home, My Teams and Start/Sit show. Questionable = in. Doubtful, ruled out, IR, PUP and
//                suspended = 0, and teammates follow. Once his game has started only a pregame ruling counts.
//   later weeks: 50% or more to play = full number, under 50% = 0.
// The rule is not copied here: the text between the //#rule in-or-out fences of app.js runs on the file.
//
// IN THE DEPLOY ARTIFACT ONLY, before app.js is split and minified. The repo file stays as exported (grading, the export's
// own guard and the live tracker's tests read it). Anything unexpected = say so and leave the file whole, never fail the deploy.
//
//   node scripts/in_or_out_json.js            # rewrite in place (deploy: run in the checkout)
//   node scripts/in_or_out_json.js <siteDir>  # same, on a copied site
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const dir = path.resolve(process.argv[2] || path.join(__dirname, '..'));
const read = f => fs.readFileSync(path.join(dir, f), 'utf8');

try {
  const SP = JSON.parse(read('data/sim_proj_2026.json'));
  const rule = /^\/\/#rule in-or-out\s*\n([\s\S]*?)^\/\/#endrule in-or-out/m.exec(read('app.js'));
  if (!rule) throw new Error('no //#rule in-or-out fences in app.js');
  const site = { window: { SIM_PROJ_2026: SP } };
  vm.runInNewContext(rule[1], site);
  const ruled = site.window._simAvailRule;
  if (!ruled) throw new Error('the rule did not run');
  vm.runInNewContext(read('data/injury_updates.js'), site);

  const wk = SP.currentWeek, rows = SP.weeks[wk];
  const norm = n => String(n).toLowerCase().replace(/[.'’-]/g, '').replace(/\s+(jr|sr|ii|iii|iv|v)$/, '').replace(/\s+/g, ' ').trim();
  const tags = {};
  for (const [n, t] of Object.entries(site.window.INJURY_UPDATES.players)) tags[norm(n)] = String(t).toLowerCase();
  const started = new Set(SP.injKd || []);
  const logs = vm.runInNewContext(read('data/weekly_stats_active.js') + '\n;WEEKLY_STATS_ACTIVE');
  const played = n => (((logs[n] || {}).seasons || {})[2026] || []).some(g => g.wk === wk && !g.dnp);
  // same reading as window._weekCall(d, wk, true) in app.js
  const isOut = n => {
    const t = tags[norm(n)] || '', r = (SP.inj || {})[n] || {};
    // ruled out before kickoff; a tag since then is about next week, and a man hurt during the game played it
    if (started.has(SP.teamOf[n])) return (r.gs === 'Out' || r.src === 'out-gameday') && !(r.pd && played(n));
    if (/\bir\b|\bpup\b|suspend|out for season|season.?ending|doubtful/.test(t)) return true;
    return /\bout\b/.test(t) && (r.gs === 'Out' || r.m === 0 || !!(ruled[n] && ruled[n][wk] && ruled[n][wk].out));
  };

  const before = {};
  for (const n of Object.keys(rows)) before[n] = rows[n][0];
  for (const [n, r] of Object.entries(ruled)) if (r[wk] && r[wk].out && rows[n]) rows[n] = r[wk].full;   // nobody ruled him out
  const teams = SP.qs && +SP.qs.wk === +wk ? SP.qs.teams : {};
  for (const T of Object.values(teams)) {
    const m = T.q.reduce((bits, n, i) => bits | (isOut(n) ? 1 << i : 0), 0);
    for (const [n, v] of Object.entries(T.v)) {
      const x = v.slice(m * 3, m * 3 + 3), b = ((T.bb || {})[n] || []).slice(m * 2, m * 2 + 2);
      if (rows[n] && x.length === 3 && x.every(Number.isFinite)) rows[n] = [...x, ...(b.length === 2 ? b : rows[n].slice(3))];
    }
  }
  for (const n of Object.keys(rows)) if (!n.startsWith('DST_') && isOut(n)) rows[n] = [0, 0, 0, null, null];

  if (!Object.values(rows).every(r => r.length === 5 && r.slice(0, 3).every(v => v >= 0 && v < 70))) throw new Error('a number out of range');
  fs.writeFileSync(path.join(dir, 'data/sim_proj_2026.json'), JSON.stringify(SP));
  const moved = Object.keys(rows).filter(n => rows[n][0] !== before[n]);
  console.log('in_or_out_json: week ' + wk + ', ' + moved.length + ' of ' + Object.keys(rows).length + ' players now full or 0');
} catch (e) {
  console.log('in_or_out_json: file left as exported (' + e.message + ')');
}
