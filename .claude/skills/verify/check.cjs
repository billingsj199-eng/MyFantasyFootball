// Checks a change to the site in a real browser. How to use it: SKILL.md, next to this file.
//
//   node .claude/skills/verify/check.cjs look rankings trade     open pages, report NEW problems, save screenshots
//   node .claude/skills/verify/check.cjs tests smoke layout      run those Playwright specs (no names = all)
//   node .claude/skills/verify/check.cjs tests --split           same, on the deploy-style split build
//   node .claude/skills/verify/check.cjs live                    after a push: is this commit's build live?
//
// look options:  --site <url>   check that site instead of this folder
//                --no-base      do not compare with the live site
// Every page is loaded signed out, in a fresh profile, with the welcome tour skipped.
// Always uses a free private port. Port 8899 is shared: another session's code may be on it.
const { execFileSync, spawn } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const LIVE = 'https://www.myfantasyfootball.co';
const ROOT = path.resolve(__dirname, '..', '..', '..');
const git = (...a) => execFileSync('git', a, { cwd: ROOT, encoding: 'utf8' }).trim();
// Playwright is only installed in the main checkout's tests/ folder; worktrees borrow it.
const MAIN = path.dirname(path.resolve(ROOT, git('rev-parse', '--git-common-dir')));
const MODULES = [path.join(ROOT, 'tests', 'node_modules'), path.join(MAIN, 'tests', 'node_modules')]
  .find(d => fs.existsSync(path.join(d, '@playwright', 'test')));
if (!MODULES) { console.error('Playwright is missing. Run: npm install  (in ' + path.join(MAIN, 'tests') + ')'); process.exit(2); }
const load = name => require(require.resolve(name, { paths: [MODULES] }));

const PAGES = ['home', 'rankings', 'myteams', 'trade', 'startsit', 'mockdraft', 'draftstrategy', 'prospect', 'compare', 'playoffs', 'games', 'trivia', 'account'];
const VIEWS = [
  { name: 'desktop', width: 1440, height: 900, theme: 'dark' },
  { name: 'phone', width: 390, height: 844, theme: 'dark' },
  { name: 'phone-light', width: 390, height: 844, theme: 'light' },
  { name: 'small-phone', width: 320, height: 640, theme: 'dark' },
];

const [mode, ...rest] = process.argv.slice(2);
const flag = n => rest.includes('--' + n);
const value = n => (flag(n) ? rest[rest.indexOf('--' + n) + 1] : null);
const names = rest.filter((a, i) => !a.startsWith('--') && rest[i - 1] !== '--site');

function serve(root) {
  const server = load('http-server').createServer({ root, cache: -1, showDir: false });
  return new Promise((ok, bad) => {
    server.server.on('error', bad);
    server.listen(0, '127.0.0.1', () => ok({ url: 'http://127.0.0.1:' + server.server.address().port, close: () => server.close() }));
  });
}

// Runs in the page. Returns short, stable descriptions so two sites can be compared.
function measure(isPhone) {
  const out = [];
  const seen = new Set();
  const add = (kind, el, extra) => {
    const id = el.id ? '#' + el.id : el.tagName.toLowerCase() + (typeof el.className === 'string' && el.className.trim() ? '.' + el.className.trim().split(/\s+/)[0] : '');
    const key = kind + ' ' + id;
    if (!seen.has(key)) { seen.add(key); out.push({ key, text: `${kind}: ${id} "${(el.innerText || el.value || el.getAttribute('aria-label') || '').trim().replace(/\s+/g, ' ').slice(0, 40)}" ${extra}` }); }
  };
  const W = document.documentElement.clientWidth;
  if (document.documentElement.scrollWidth > W + 1) out.push({ key: 'sideways scroll', text: `sideways scroll: page is ${document.documentElement.scrollWidth}px wide on a ${W}px screen` });
  // Inside a sideways-swipe box is fine. Cut off by overflow:hidden is not: that is how text gets chopped.
  const swipeable = el => {
    for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) if (/auto|scroll/.test(getComputedStyle(p).overflowX) && p.scrollWidth > p.clientWidth && p.getBoundingClientRect().right <= W + 1) return true;
    return false;
  };
  for (const el of document.querySelectorAll('body *')) {
    if (!el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
    const r = el.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) continue;
    if (r.right > W + 1 && r.left < W && !swipeable(el)) add('runs off the right edge', el, `ends at ${Math.round(r.right)}px of ${W}px`);
    const ownText = [...el.childNodes].some(n => n.nodeType === 3 && n.textContent.trim());
    if (ownText && !el.closest('svg,[class*="tcv-"]')) {
      const size = parseFloat(getComputedStyle(el).fontSize);
      if (size < 10.9) add('text under 11px', el, `is ${size.toFixed(1)}px`);
    }
    if (isPhone && el.matches('button,select,[role=button],input:not([type=hidden]):not([type=checkbox]):not([type=radio])') && r.height < 32) add('small tap target', el, `is ${Math.round(r.height)}px tall`);
  }
  return out;
}

async function look(browser, site, pages, shotDir) {
  const found = {};
  const jobs = pages.flatMap(p => VIEWS.map(v => ({ p, v })));
  const run = async ({ p, v }) => {
    const phone = v.width <= 600;
    const ctx = await browser.newContext({ viewport: { width: v.width, height: v.height }, isMobile: phone, hasTouch: phone, serviceWorkers: 'block' });
    await ctx.addInitScript(theme => { try { localStorage.setItem('mff_seen_intro', '1'); localStorage.setItem('mff_theme', theme); } catch (e) {} }, v.theme);
    await ctx.route(/google-analytics|googletagmanager|clarity\.ms/, r => r.abort());
    const page = await ctx.newPage();
    const issues = [];
    const add = (key, text) => { if (!issues.some(i => i.key === key)) issues.push({ key, text }); };
    page.on('pageerror', e => add('script error ' + e.message.slice(0, 80), 'script error: ' + e.message.slice(0, 160)));
    page.on('response', r => { if (r.status() >= 400 && r.url().startsWith(site)) { const f = new URL(r.url()).pathname; add('missing file ' + f, `missing file: ${f} (${r.status()})`); } });
    try {
      await page.goto(site + '/#' + p, { waitUntil: 'load', timeout: 60000 });
      await page.waitForFunction(() => !document.documentElement.classList.contains('mff-starting'), null, { timeout: 30000 });
      await page.waitForFunction(() => [...document.querySelectorAll('.page.active')].some(el => el.innerText.trim().length > 40), null, { timeout: 20000 });
      await page.waitForTimeout(2500);
      const active = await page.evaluate(() => document.querySelector('.page.active').id);
      if (active.toLowerCase() !== 'page' + p) add('wrong page', `asked for ${p}, the site opened ${active}`);
      for (const i of await page.evaluate(measure, phone)) add(i.key, i.text);
      if (shotDir) await page.screenshot({ path: path.join(shotDir, `${p}-${v.name}.png`) });
    } catch (e) { add('did not load', 'did not load: ' + e.message.split('\n')[0]); }
    await ctx.close();
    found[p + ' / ' + v.name] = issues;
  };
  await Promise.all([1, 2, 3, 4, 5, 6].map(async () => { while (jobs.length) await run(jobs.shift()); }));
  return found;
}

async function lookMode() {
  const pages = names.length ? names : PAGES;
  const unknown = pages.filter(p => !PAGES.includes(p));
  if (unknown.length) { console.error(`Unknown page: ${unknown.join(', ')}. Pages: ${PAGES.join(', ')}`); process.exit(2); }
  const { chromium } = load('@playwright/test');
  const shotDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mff-verify-'));
  const local = value('site') ? null : await serve(ROOT);
  const site = (value('site') || local.url).replace(/\/$/, '');
  const browser = await chromium.launch();
  const base = flag('no-base') || site === LIVE ? null : look(browser, LIVE, pages, null);
  const mine = await look(browser, site, pages, shotDir);
  const before = await base;
  await browser.close();
  if (local) local.close();

  let fresh = 0, old = 0;
  for (const view of Object.keys(mine).sort()) {
    const known = new Set(((before || {})[view] || []).map(i => i.key));
    const baseFailed = known.has('did not load');
    const news = mine[view].filter(i => !known.has(i.key));
    old += mine[view].length - news.length;
    fresh += news.length;
    console.log(`${news.length ? 'LOOK' : 'ok  '} ${view}${baseFailed ? '  (live page did not load, nothing to compare with)' : ''}`);
    for (const i of news) console.log('       ' + i.text);
  }
  console.log(`\n${fresh} ${before ? 'new ' : ''}problem(s)${before ? `, ${old} already on the live site` : ''}. Screenshots: ${shotDir}`);
  process.exit(fresh ? 1 : 0);
}

async function testsMode() {
  const split = flag('split');
  // Git-ignored files the tests need, which a worktree does not have. Copied, never overwritten.
  for (const f of ['data/depth_charts_2026.json', ...(split ? ['.build-tools'] : [])]) {
    const from = path.join(MAIN, f), to = path.join(ROOT, f);
    if (fs.existsSync(to) || !fs.existsSync(from)) continue;
    const tmp = to + '.' + process.pid;   // two halves can start at once: copy aside, then rename into place
    fs.cpSync(from, tmp, { recursive: true });
    try { fs.renameSync(tmp, to); console.log('Copied ' + f + ' from the main folder.'); }
    catch (e) { fs.rmSync(tmp, { recursive: true, force: true }); if (!fs.existsSync(to)) throw e; }
  }
  const probe = await serve(ROOT); const port = new URL(probe.url).port; probe.close();
  const extra = rest.filter(a => a.startsWith('--') && a !== '--split');
  const child = spawn(process.execPath, [path.join(MODULES, '@playwright', 'test', 'cli.js'), 'test', '--config', path.join(__dirname, 'tests.config.cjs'), ...names, ...extra], {
    cwd: path.join(ROOT, 'tests'), stdio: 'inherit',
    env: { ...process.env, NODE_PATH: MODULES, VERIFY_ROOT: ROOT, VERIFY_PORT: port, VERIFY_MODULES: MODULES, MFF_SPLIT: split ? '1' : '' },
  });
  child.on('exit', code => process.exit(code ?? 1));
}

async function liveMode() {
  // Tags with data-split-lazy are taken out by the deploy on purpose (scripts/split_app.js).
  const tags = html => Object.fromEntries([...html.matchAll(/<(?:script|link)\b[^>]*?(?:src|href)="([^"?]+\.(?:js|css))\?v=([^"]+)"[^>]*>/g)]
    .filter(m => !m[0].includes('data-split-lazy')).map(m => [m[1], m[2]]));
  const mine = tags(git('show', 'HEAD:index.html'));
  const until = Date.now() + 8 * 60000;
  for (;;) {
    git('fetch', '-q', 'origin', 'main');
    try { git('merge-base', '--is-ancestor', 'HEAD', 'origin/main'); }
    catch (e) { console.log('Not live: this commit is not on origin/main.'); process.exitCode = 1; return; }
    // The scheduled jobs push all day, so a newer version from origin/main is fine: it includes this commit.
    const main = tags(git('show', 'origin/main:index.html'));
    const res = await fetch(LIVE + '/?verify=' + Date.now(), { cache: 'no-store' });
    const have = tags(await res.text());
    const off = Object.keys(main).filter(f => have[f] !== main[f] && have[f] !== mine[f]);
    if (res.ok && !off.length) { console.log(`Live: all ${Object.keys(main).length} versioned files match.`); return; }
    if (flag('once') || Date.now() > until) {
      console.log(`Not live (HTTP ${res.status}). Different version on the site:`);
      for (const f of off.slice(0, 10)) console.log(`  ${f}: here ${mine[f] || main[f]}, live ${have[f] || 'missing'}`);
      process.exitCode = 1; return;
    }
    await new Promise(r => setTimeout(r, 20000));
  }
}

const run = { look: lookMode, tests: testsMode, live: liveMode }[mode];
if (!run) { console.error('Use: check.cjs look [pages] | tests [specs] [--split] | live [--once]'); process.exit(2); }
run().catch(e => { console.error(e); process.exit(2); });
