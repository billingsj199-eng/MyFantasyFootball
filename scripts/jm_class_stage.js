/**
 * jm_class_stage.js - what past draft classes looked like at the stage the devy class is at today: no picks, no combine, the
 * last college season still to come. Prints the rows of STAGE_MARKS in app.js (computeClassGrades), which a class without picks
 * is ranked against. It leaves no files behind. Run it again when the model changes or a new class has been drafted (about a minute).
 *
 *   node scripts/jm_class_stage.js [--cache <folder with _cfb_pstats_<year>.json>] [--port 8943]
 *
 * Hidden from every drafted player: his pick, his last college season (box score, PFF, backfield), his combine, and teammates
 * drafted in his own year or later. Teammates keep their own seasons.
 * Birthdays stay in. A blank one pulls a grade to the average: with none on file past classes would come out up to 16 points
 * lower at QB, 7 at WR and 15 at TE, so a class with many blanks looks a little worse than it is. On 2026-12-22 that moved no
 * grade: 2028 had one for all of its top quarterbacks, 70% of its receivers and 64% of its tight ends (backs aren't graded on age).
 */
const path = require('path'), fs = require('fs'), os = require('os'), { spawn, execFile, execFileSync } = require('child_process');
const ROOT = path.resolve(__dirname, '..'), NM = path.join(ROOT, 'tests', 'node_modules'), args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(k); return i >= 0 && args[i + 1] ? args[i + 1] : d; };
const PORT = parseInt(opt('--port', '8943'), 10), DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'mff-class-stage-')), file = f => path.join(DIR, f);
process.on('exit', () => fs.rmSync(DIR, { recursive: true, force: true }));
const caches = args.flatMap((v, i) => args[i - 1] === '--cache' ? ['--cache', path.resolve(v)] : []);
const { chromium } = require(path.join(NM, 'playwright'));

// the page's own code, with a switch that hides what nobody knew yet
let app = fs.readFileSync(path.join(ROOT, 'app.js'), 'utf8').replace(/\r\n/g, '\n');
const patch = (a, b) => { if (app.split(a).length !== 2) throw new Error('app.js changed, not found once: ' + a); app = app.replace(a, () => b); };
patch('const draftYr = getDraftYear(name, exactPlayers.get(name));', `const draftYr = getDraftYear(name, exactPlayers.get(name));
      if (window.__early && draftYr < window._NEXT_CLASS && cs && cs.length) {
        const left = cs.filter(s => +s.yr <= draftYr - 2), first = cs[0];
        cs = left.length ? left : [{ yr: draftYr - 2, tm: first.tm, conf: first.conf, gp: 0 }];
        if (cb) cb = Object.assign({}, cb, { school: null, conf: null });   // the school he played for then
      }`);
patch('if (draftYr && t.yr > draftYr + 1) return;', 'if (draftYr && t.yr > draftYr + (window.__early && draftYr < window._NEXT_CLASS ? -1 : 1)) return;');
patch('const pos = p.pos, M = _JM, exp = window._JM_EXP || {};', `const pos = p.pos, M = _JM, exp = window._JM_EXP || {};
    if (window.__early && p.draftYr < window._NEXT_CLASS) {
      p = Object.assign({}, p, { ras: null }); x.forty = x.vert = x.broad = null;
    }`);

(async () => {
  execFileSync(process.execPath, [path.join(__dirname, 'jm_rb_backfield_players.js'), '--pos', 'QB,RB,WR,TE', '--out', file('players.json'), '--port', String(PORT + 1)], { stdio: 'inherit' });
  fs.writeFileSync(file('backs.json'), JSON.stringify(JSON.parse(fs.readFileSync(file('players.json'), 'utf8')).filter(p => p.pos === 'RB')));
  const build = (script, ...more) => new Promise((ok, no) => execFile('python', ['-I', path.join(__dirname, script), '--season-early', ...more],
    { env: Object.assign({}, process.env, { PYTHONUTF8: '1' }), maxBuffer: 1 << 26 }, (e, out, err) => e ? no(new Error(script + ': ' + (err || e))) : ok(out)));
  await Promise.all([build('build_rb_backfield.py', '--players', file('backs.json'), '--out', file('backfield.js'), ...caches),
    build('build_pff_inputs.py', '--players', file('players.json'), '--fresh', '--out', file('pff.js'))]);

  const server = spawn(process.execPath, [path.join(NM, 'http-server', 'bin', 'http-server'), ROOT, '-p', String(PORT), '-c-1', '--silent'], { stdio: 'ignore' });
  let browser;
  try {
    for (let i = 0; i < 40; i++) { try { if ((await fetch(`http://127.0.0.1:${PORT}/index.html`)).ok) break; } catch (e) {} await new Promise(r => setTimeout(r, 500)); }
    try { browser = await chromium.launch(); } catch (e) { browser = await chromium.launch({ channel: 'msedge' }); }
    const page = await (await browser.newContext({ serviceWorkers: 'block' })).newPage();
    await page.route('**/app.js*', r => r.fulfill({ body: app, contentType: 'application/javascript; charset=utf-8' }));
    await page.addInitScript(() => { try { localStorage.setItem('mff_seen_intro', '1'); } catch (e) {} });
    await page.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => typeof window.buildProspectData === 'function' && window._POS_TIERS && window._JM_WEIGHTS, null, { timeout: 120000 });
    await page.evaluate(async () => {
      const b = document.querySelector('button.nav-btn[data-page="prospect"]'); if (b) b.click();
      await Promise.all(['_ensureCollegeStatsData', '_ensureProspectStats', '_ensurePffData', '_ensureDraftPicksData'].map(f => window[f] && window[f]()));
    });
    const grades = () => page.evaluate(() => { window._jmClearCache(); return JSON.stringify(window.buildProspectData().map(p => [p.name, p.jm, p.age])); });
    await page.waitForFunction(() => window._bioReady, null, { timeout: 45000 }).catch(() => console.log('WARNING: the admin bio edits did not load'));
    let prev = await grades(), stable = false;
    for (let i = 0; i < 12 && !stable; i++) { await new Promise(r => setTimeout(r, 3000)); const cur = await grades(); stable = cur === prev; prev = cur; }
    if (!stable) console.log('WARNING: data still loading');

    const now = await page.evaluate(() => { window._jmClearCache(); window.__classes = window._JM_UDFA_CLASS;
      const g = window._pmClassGrades(window.buildProspectData()); return Object.keys(g).filter(y => g[y].noPicks).map(y => [y, g[y].overall].concat(['QB', 'RB', 'WR', 'TE'].map(pos => g[y].positions[pos] && `${pos} ${g[y].positions[pos].rawGrade} -> ${g[y].positions[pos].grade}`))); });
    for (const f of ['pff.js', 'backfield.js']) await page.addScriptTag({ path: file(f) });
    const res = await page.evaluate(() => {
      window._JM_UDFA_CLASS = window.__classes; window._JM_EXP = { asDevy: true }; window.__early = true; window._jmClearCache();
      const g = window._pmClassGrades(window.buildProspectData()), years = Object.keys(g).map(Number).filter(y => y < window._NEXT_CLASS && g[y].playerCount >= 8);
      return { years, rows: ['QB', 'RB', 'WR', 'TE'].map(pos => [pos, years.map(y => g[y].positions[pos].rawGrade)]) };
    });
    console.log(`\nclasses ${res.years[0]}-${res.years[res.years.length - 1]}, for STAGE_MARKS in app.js:`);
    res.rows.forEach(([pos, marks]) => console.log(`      ${pos}: [${marks.map(v => v.toFixed(1)).join(', ')}],`));
    now.forEach(([y, overall, ...pos]) => console.log(`class ${y} on the page now, with the table in app.js: overall ${overall} | ${pos.join(' | ')}`));
  } finally { if (browser) await browser.close(); server.kill(); }
})().catch(e => { console.error(e); process.exit(1); });
