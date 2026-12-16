#!/usr/bin/env node
// Deploy-time "data diet" for data/combine_data.js (site speed, 2026-12-16).
//
// COMBINE_DATA holds combine/bio rows for ~10,700 players back to 2004 (~180 KB gz) and
// every visit waited for all of it before the first rankings rows. The first render only
// reads rows for players on the board (d.js), devy prospects and recent classes, which
// is ~1/3 of the file. Everything else (old classes, retired players) is only read by
// lazy surfaces: the app.js chunks (prospect, trivia, games, mock, research, ...), the
// retired-player bundle and retired players' cards.
//
// IN THE DEPLOY ARTIFACT ONLY (like scripts/split_props.js): the repo file, every pipeline
// that rewrites it and local dev stay unchanged.
//   - data/combine_data.js keeps: names in d.js, devy rows, rows with no yr or yr >= CUTOFF,
//     and any name written as a string in a data file that patches COMBINE_DATA at load
//     (combine_d_patches.js etc.), so a patch never meets a missing row.
//   - data/combine_data_old.js gets the rest and merges it back in the ORIGINAL key order (a row that exists by then,
//     e.g. made by a Firestore bio edit, keeps its own fields and only gains missing ones).
//   - index.html: window._COMBINE_OLD_SRC = '<that file>?v=<combine_data ?v=>' so
//     window._loadCombineOld() (index.html) fetches it right after first paint, and every
//     app.js chunk, _loadRetiredData and _ensureCollegeStatsData wait for it.
// Anything unexpected = print a warning and leave the files whole (never fails the deploy).
//
//   node scripts/split_combine.js            # rewrite in place (deploy: run in the checkout)
//   node scripts/split_combine.js <siteDir>  # same, on a copied site (local preview)
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const CUTOFF = 2020;   // draft classes from this year on stay in the first-paint file
const SRC = 'data/combine_data.js';
const OLD = 'data/combine_data_old.js';
const PATCHERS = ['combine_d_patches.js', 'college_stats_devy.js', 'college_weekly_devy.js', 'devy_headshots.js',
  'draft_proj.js', 'projected_testing.js'];  // files that WRITE COMBINE_DATA rows at load

const ROOT = path.resolve(__dirname, '..');
const dir = path.resolve(process.argv[2] || ROOT);
const skip = msg => { console.log('split_combine: NOT splitting (' + msg + ')'); process.exit(0); };

const srcPath = path.join(dir, SRC);
const idxPath = path.join(dir, 'index.html');
const src = fs.readFileSync(srcPath, 'utf8');
const m = /^(\s*(?:\/\/[^\n]*\n|\/\*[\s\S]*?\*\/\s*)*)const COMBINE_DATA\s*=\s*(\{[\s\S]*\})\s*;\s*$/.exec(src);
if (!m) skip(SRC + ' is not a single `const COMBINE_DATA = {...};`');
let C;
try { C = JSON.parse(m[2]); } catch (e) { skip(SRC + ' object is not plain JSON: ' + e.message); }

// Names on the board (d.js `n`).
const ctx = { window: {} }; ctx.window = ctx;
try { vm.runInNewContext(fs.readFileSync(path.join(dir, 'data/d.js'), 'utf8').replace(/\bconst D\s*=/, 'var D ='), ctx); }
catch (e) { skip('could not read data/d.js: ' + e.message); }
if (!Array.isArray(ctx.D) || ctx.D.length < 100) skip('data/d.js D looks wrong');
const keepNames = new Set(ctx.D.map(p => p && p.n).filter(Boolean));
// Every string literal in the files that patch COMBINE_DATA at load.
for (const f of PATCHERS) {
  const p = path.join(dir, 'data', f);
  if (!fs.existsSync(p)) continue;
  for (const mm of fs.readFileSync(p, 'utf8').matchAll(/(['"])((?:(?!\1)[^\\\n]){2,60})\1/g)) keepNames.add(mm[2]);
}

const keep = {}, old = {};
for (const [k, v] of Object.entries(C)) {
  const recent = !v || typeof v !== 'object' || v.devy || v.yr == null || !(v.yr < CUTOFF);
  (recent || keepNames.has(k) ? keep : old)[k] = v;
}
if (!Object.keys(old).length) skip('nothing to move');

if (Object.keys(C).some(k => /^\d+$/.test(k))) skip('a numeric key (object key order would not hold)');

// Key order matters to readers that walk COMBINE_DATA (stable-sort ties, first-wins name
// lookups), so the old file puts every row back in the ORIGINAL order: P = run lengths over
// the original keys, alternating recent / old, starting with recent.
const P = [];
{ let wantRecent = true, n = 0;
  for (const k of Object.keys(C)) {
    const isRecent = Object.prototype.hasOwnProperty.call(keep, k);
    if (isRecent === wantRecent) n++;
    else { P.push(n); wantRecent = !wantRecent; n = 1; }
  }
  P.push(n); }

const core = m[1] + 'const COMBINE_DATA = ' + JSON.stringify(keep) + ';\n';
const hist = '// Deploy-built by scripts/split_combine.js: COMBINE_DATA rows for ' + Object.keys(old).length
  + ' older players (draft class < ' + CUTOFF + ', not on the board). Loaded after first paint.\n'
  + '(function () {\n  if (typeof COMBINE_DATA === "undefined") return;\n'
  + '  var C = COMBINE_DATA, own = Object.prototype.hasOwnProperty;\n'
  + '  var H = ' + JSON.stringify(old) + ';\n'
  + '  var P = ' + JSON.stringify(P) + ';\n'
  // Rows that exist by now (made by a Firestore bio edit) keep their fields and gain missing ones.
  + '  for (var k in H) { var e = C[k], h = H[k];\n'
  + '    if (!e) continue;\n'
  + '    for (var f in h) if (!own.call(e, f)) e[f] = h[f];\n'
  + '    H[k] = e; }\n'
  // Original order: recent runs take the current keys in order (old names skipped, they go in
  // their own runs); keys added at run time that are not old rows stay at the end, as before.
  + '  var cur = Object.keys(C), ok = Object.keys(H), order = [], ci = 0, oi = 0;\n'
  + '  for (var r = 0; r < P.length; r++) { var n = P[r];\n'
  + '    if (r % 2 === 0) { while (n > 0 && ci < cur.length) { var c = cur[ci++]; if (own.call(H, c)) continue; order.push(c); n--; } }\n'
  + '    else { while (n-- > 0 && oi < ok.length) order.push(ok[oi++]); } }\n'
  + '  while (ci < cur.length) { var c2 = cur[ci++]; if (!own.call(H, c2)) order.push(c2); }\n'
  + '  while (oi < ok.length) order.push(ok[oi++]);\n'
  + '  var vals = {}; for (var i = 0; i < cur.length; i++) vals[cur[i]] = C[cur[i]];\n'
  + '  for (var j = 0; j < cur.length; j++) delete C[cur[j]];\n'
  + '  for (var q = 0; q < order.length; q++) { var key = order[q]; C[key] = own.call(H, key) ? H[key] : vals[key]; }\n'
  + '  window._combineOldLoaded = true;\n})();\n';

// core + hist together must equal the original EXACTLY, key order included.
const run = code => { const c = {}; c.window = c; vm.runInNewContext(code.replace(/\bconst COMBINE_DATA\s*=/, 'var COMBINE_DATA ='), c); return c; };
const c2 = run(core); vm.runInNewContext(hist, c2);
if (!c2._combineOldLoaded) skip('old file did not run');
if (JSON.stringify(c2.COMBINE_DATA) !== JSON.stringify(C)) skip('core + old do not merge back to the original (values or order)');
// Same with a run-time row added before the merge (a recent name and an old name), as the page does.
{ const oldName = Object.keys(old)[0], newName = '__runtime_test__';
  const c3 = run(core); c3.COMBINE_DATA[newName] = { x: 1 }; c3.COMBINE_DATA[oldName] = { edited: 1 };
  vm.runInNewContext(hist, c3);
  const want = Object.keys(C).concat([newName]);
  if (JSON.stringify(Object.keys(c3.COMBINE_DATA)) !== JSON.stringify(want)) skip('run-time rows break the original order');
  if (c3.COMBINE_DATA[oldName].edited !== 1 || JSON.stringify(Object.assign({}, old[oldName], { edited: 1 })) !== JSON.stringify(Object.assign({}, old[oldName], c3.COMBINE_DATA[oldName])))
    skip('a run-time edited old row lost its edit or its base fields'); }

// index.html: point the loader at the old file, same ?v= as combine_data.js.
let html = fs.readFileSync(idxPath, 'utf8');
const vm1 = /data\/combine_data\.js\?v=([^"'\s]+)/.exec(html);
if (!vm1) skip('combine_data.js?v= not found in index.html');
const anchor = 'window._COMBINE_OLD_SRC = null;';
const at = html.indexOf(anchor);
if (at < 0 || html.indexOf(anchor, at + 1) >= 0) skip('expected exactly one "' + anchor + '" in index.html');
html = html.slice(0, at) + "window._COMBINE_OLD_SRC = '" + OLD + '?v=' + vm1[1] + "';" + html.slice(at + anchor.length);

fs.writeFileSync(srcPath, core);
fs.writeFileSync(path.join(dir, OLD), hist);
fs.writeFileSync(idxPath, html);
const kb = s => Math.round(Buffer.byteLength(s) / 1024);
console.log('split_combine: kept ' + Object.keys(keep).length + ' rows in ' + SRC + ' (' + kb(src) + ' -> ' + kb(core) + ' KB raw); '
  + Object.keys(old).length + ' -> ' + OLD + ' (' + kb(hist) + ' KB raw), ?v=' + vm1[1]);
