#!/usr/bin/env node
// Deploy-time "data diet" for data/weekly_stats_active.js (site speed, 2026-12-16).
//
// WEEKLY_STATS_ACTIVE is every active player's game log back to his first season (~2.4 MB raw,
// ~390 KB gz). Phones load it right after first paint (index.html _loadWeeklyCore) only for the
// board's L4 PPG / xFP chip and the points-allowed tables, which read the newest seasons. Career
// tables, splits and game logs on the player card read the older seasons, and the card already
// loads the full weekly bundle on open (_loadWeeklyData) and redraws when it lands.
//
// IN THE DEPLOY ARTIFACT ONLY (like scripts/split_props.js): the repo file, the postgame pull
// and local dev stay unchanged.
//   - data/weekly_stats_active.js keeps the KEEP newest seasons of every player (the current
//     season + last season, so an early-season "last 4 games" still reaches back a year)
//   - data/weekly_stats_active_old.js gets the older seasons and merges them back into the same
//     player objects (players with no recent season are added whole, also to WEEKLY_STATS)
//   - index.html: that file goes first in _loadWeeklyData's list (same ?v= as the active file),
//     so it has merged before 'mff:weeklydata' fires.
// Anything unexpected = print a warning and leave the file whole (never fails the deploy).
//
//   node scripts/split_weekly_active.js            # rewrite in place (deploy)
//   node scripts/split_weekly_active.js <siteDir>  # same, on a copied site (local preview)
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const KEEP = 2;
const SRC = 'data/weekly_stats_active.js';
const OLD = 'data/weekly_stats_active_old.js';

const ROOT = path.resolve(__dirname, '..');
const dir = path.resolve(process.argv[2] || ROOT);
const skip = msg => { console.log('split_weekly_active: NOT splitting (' + msg + ')'); process.exit(0); };

const srcPath = path.join(dir, SRC);
const idxPath = path.join(dir, 'index.html');
const src = fs.readFileSync(srcPath, 'utf8');
const m = /^\s*const WEEKLY_STATS_ACTIVE\s*=\s*(\{[\s\S]*\})\s*;\s*$/.exec(src);
if (!m) skip(SRC + ' is not a single `const WEEKLY_STATS_ACTIVE = {...};`');
let W;
try { W = JSON.parse(m[1]); } catch (e) { skip('object is not plain JSON: ' + e.message); }

const years = new Set();
for (const p of Object.values(W)) {
  if (!p || typeof p !== 'object' || !p.seasons || typeof p.seasons !== 'object') skip('a player row has no seasons object');
  if (Object.keys(p).some(k => k !== 'pos' && k !== 'seasons')) skip('a player row has keys other than pos/seasons');
  for (const y of Object.keys(p.seasons)) { if (!/^\d{4}$/.test(y)) skip('season key ' + y); years.add(+y); }
}
const keepYears = new Set([...years].sort((a, b) => b - a).slice(0, KEEP));
const core = {}, old = {};
for (const [n, p] of Object.entries(W)) {
  const ks = {}, os = {};
  for (const [y, g] of Object.entries(p.seasons)) (keepYears.has(+y) ? ks : os)[y] = g;
  if (Object.keys(ks).length) core[n] = { pos: p.pos, seasons: ks };
  if (Object.keys(os).length) old[n] = Object.keys(ks).length ? { seasons: os } : { pos: p.pos, seasons: os };
  if (p.pos === undefined) { if (core[n]) delete core[n].pos; if (old[n]) delete old[n].pos; }
}
if (!Object.keys(old).length) skip('nothing to move');

const coreSrc = 'const WEEKLY_STATS_ACTIVE = ' + JSON.stringify(core) + ';\n';
const oldSrc = '// Deploy-built by scripts/split_weekly_active.js: seasons before ' + Math.min(...keepYears)
  + ' of WEEKLY_STATS_ACTIVE (the newest ' + KEEP + ' stay in weekly_stats_active.js). Loaded with the lazy weekly bundle.\n'
  + '(function () {\n  if (typeof WEEKLY_STATS_ACTIVE === "undefined") return;\n  var A = WEEKLY_STATS_ACTIVE;\n'
  + '  var WS = (typeof WEEKLY_STATS !== "undefined") ? WEEKLY_STATS : null;\n'
  + '  var H = ' + JSON.stringify(old) + ';\n'
  + '  for (var n in H) { var e = A[n], h = H[n];\n'
  + '    if (!e) { A[n] = h; if (WS) WS[n] = h; continue; }\n'
  + '    for (var y in h.seasons) if (!Object.prototype.hasOwnProperty.call(e.seasons, y)) e.seasons[y] = h.seasons[y]; }\n'
  // positional-average rows (app.js _avgTierEnsure) cache by player count; drop them so they rebuild with the old seasons
  + '  if (WS) for (var k in WS) if (WS[k] && WS[k]._synthetic) delete WS[k];\n'
  + '  window._weeklyActiveOldLoaded = true;\n})();\n';

// core + old together must equal the original.
const c = {}; c.window = c;
vm.runInNewContext(coreSrc.replace('const WEEKLY_STATS_ACTIVE', 'var WEEKLY_STATS_ACTIVE') + 'var WEEKLY_STATS = Object.assign({}, WEEKLY_STATS_ACTIVE);', c);
vm.runInNewContext(oldSrc, c);
const canon = o => JSON.stringify(Object.keys(o).sort().map(k => [k, o[k]]));
if (canon(c.WEEKLY_STATS_ACTIVE) !== canon(W)) skip('core + old do not merge back to the original');
if (canon(c.WEEKLY_STATS) !== canon(W)) skip('WEEKLY_STATS does not match the original after the merge');

let html = fs.readFileSync(idxPath, 'utf8');
const v = /data\/weekly_stats_active\.js\?v=([^"'\s]+)/.exec(html);
if (!v) skip('weekly_stats_active.js?v= not found in index.html');
const anchor = '// (weekly_stats_active + fpa_2026 load first via _loadWeeklyCore above)';
const at = html.indexOf(anchor);
if (at < 0 || html.indexOf(anchor, at + 1) >= 0) skip('expected exactly one "' + anchor + '" in index.html');
html = html.slice(0, at + anchor.length) + "\n    '" + OLD + '?v=' + v[1] + "'," + html.slice(at + anchor.length);

fs.writeFileSync(srcPath, coreSrc);
fs.writeFileSync(path.join(dir, OLD), oldSrc);
fs.writeFileSync(idxPath, html);
const kb = s => Math.round(Buffer.byteLength(s) / 1024);
console.log('split_weekly_active: kept seasons ' + [...keepYears].sort().join(', ') + ' in ' + SRC + ' (' + kb(src) + ' -> ' + kb(coreSrc)
  + ' KB raw); older seasons -> ' + OLD + ' (' + kb(oldSrc) + ' KB raw), first in _loadWeeklyData, ?v=' + v[1]);
