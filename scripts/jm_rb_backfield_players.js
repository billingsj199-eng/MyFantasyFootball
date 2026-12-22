/**
 * jm_rb_backfield_players.js - list every RB (or --pos QB,RB,WR,TE) the prospect model grades, with his college
 * seasons, from the REAL site code (so the names, classes and merged college rows are exactly what calcJM sees).
 * Feeds scripts/build_rb_backfield.py (backs), scripts/build_pff_inputs.py (all four positions) and
 * scripts/sync_nfl_birthdates.py (whoever has no draft age).
 * --raw-class leaves out the corrected classes of undrafted players (_JM_UDFA_CLASS), for the script that works them out.
 *
 *   node scripts/jm_rb_backfield_players.js [--pos RB] [--raw-class] [--out scripts/_rb_backfield_players.json] [--port 8917]
 */
const path = require('path'); const fs = require('fs'); const { spawn } = require('child_process');
const ROOT = path.resolve(__dirname, '..');
const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(k); return i >= 0 && args[i + 1] ? args[i + 1] : d; };
const PORT = parseInt(opt('--port', '8917'), 10);
const POS = opt('--pos', 'RB').split(',');
const RAW_CLASS = args.includes('--raw-class');
const OUT = opt('--out', path.join(ROOT, 'scripts', '_rb_backfield_players.json'));
const { chromium } = require(path.join(ROOT, 'tests', 'node_modules', 'playwright'));
(async () => {
  const hs = path.join(ROOT, 'tests', 'node_modules', 'http-server', 'bin', 'http-server');
  const server = spawn(process.execPath, [hs, ROOT, '-p', String(PORT), '-c-1', '--silent'], { stdio: 'ignore' });
  let browser;
  try {
    for (let i = 0; i < 40; i++) { try { const r = await fetch(`http://127.0.0.1:${PORT}/index.html`); if (r.ok) break; } catch (e) {} await new Promise(r => setTimeout(r, 500)); }
    try { browser = await chromium.launch({ headless: true }); } catch (e) { browser = await chromium.launch({ headless: true, channel: 'msedge' }); }
    const ctx = await browser.newContext({ serviceWorkers: 'block' }); const page = await ctx.newPage();
    await page.addInitScript(() => { try { localStorage.setItem('mff_seen_intro', '1'); } catch (e) {} });
    await page.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => typeof window.buildProspectData === 'function' && window._POS_TIERS && window._JM_WEIGHTS, null, { timeout: 120000 });
    await page.evaluate(async rawClass => {
      const btn = document.querySelector('button.nav-btn[data-page="prospect"]'); if (btn) btn.click();
      const w = []; ['_ensureCollegeStatsData', '_ensureBacktestOutcomes', '_ensurePffData'].forEach(f => { if (window[f]) w.push(window[f]()); });
      await Promise.all(w);
      if (rawClass) window._JM_UDFA_CLASS = null;
    }, RAW_CLASS);
    await page.waitForFunction(() => typeof BACKTEST_OUTCOMES !== 'undefined' && typeof COLLEGE_STATS !== 'undefined', null, { timeout: 120000 });
    await page.waitForFunction(() => window._bioReady, null, { timeout: 45000 }).catch(() => console.log('WARNING: the admin bio edits did not load'));
    const grab = () => page.evaluate(POS => {
      if (window._jmClearCache) window._jmClearCache();
      const nrm = s => String(s || '').toLowerCase().replace(/\b(jr\.?|sr\.?|ii|iii|iv|v)\b/g, '').replace(/[^a-z0-9]/g, '');
      const byNrm = {}; Object.keys(COLLEGE_STATS).forEach(k => { byNrm[nrm(k)] = k; });
      const al = (typeof _CS_ALIASES !== 'undefined') ? _CS_ALIASES : {};
      const rows = n => COLLEGE_STATS[n] || COLLEGE_STATS[al[n]] || COLLEGE_STATS[n.replace(/\./g, '')] || COLLEGE_STATS[byNrm[nrm(n)]] || [];
      return window.buildProspectData().filter(p => POS.includes(p.pos) && p.jm != null).map(p => ({
        name: p.name, pos: p.pos, cls: p.draftYr || p.eligYr || null, dr: p.dr == null ? null : p.dr, age: p.age == null ? null : p.age, college: !!p.isCollege, school: p.lastCollege || null,
        seasons: (Array.isArray(rows(p.name)) ? rows(p.name) : []).filter(s => s && s.yr && s.tm).map(s => ({ yr: +s.yr, tm: s.tm, py: s.py || 0, ra: s.ra || 0, ry: s.ry || 0, rec: s.rec || 0, rcy: s.rcy || 0 })),
      }));
    }, POS);
    let prev = JSON.stringify(await grab()), stable = false;
    for (let i = 0; i < 12 && !stable; i++) { await new Promise(r => setTimeout(r, 3000)); const cur = JSON.stringify(await grab()); stable = cur === prev; prev = cur; }
    const out = JSON.parse(prev);
    fs.writeFileSync(OUT, JSON.stringify(out));
    console.log(POS.join('+'), out.length, 'with college seasons', out.filter(p => p.seasons.length).length, stable ? '' : '(WARNING: data still loading)', '->', OUT);
  } finally { if (browser) await browser.close(); server.kill(); }
})().catch(e => { console.error(e); process.exit(1); });
