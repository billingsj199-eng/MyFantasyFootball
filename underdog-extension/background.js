/* MFF Underdog Draft Helper — background service worker (MV3)
 *
 * v0.9.30: improved diagnostics (logs response body on failure) and
 * tries multiple auth combinations:
 *   1. Bearer token + credentials:'include' (cookies should flow)
 *   2. If 401, try with explicit cookies from chrome.cookies API
 */

// v0.10.1: dual-domain — UD is migrating from underdogfantasy.com to
// underdogsports.com. Pick the right Origin/Referer/cookie domain based on
// the API host we're hitting so this works on either side of the migration.
function _udFamilyForUrl(url) {
  try {
    const h = new URL(url).hostname;
    if (/underdogsports\.com$/.test(h)) return 'underdogsports.com';
  } catch (_) {}
  return 'underdogfantasy.com';
}

async function getCookieHeader(url) {
  try {
    // v0.10.1: try the host that matches the URL first, then fall back to
    // the other UD domain (cookies may be set on either during the migration).
    const primary = _udFamilyForUrl(url);
    const secondary = primary === 'underdogfantasy.com' ? 'underdogsports.com' : 'underdogfantasy.com';
    const seen = new Set();
    const merged = [];
    for (const dom of [primary, secondary]) {
      const cookies = await chrome.cookies.getAll({ domain: dom });
      if (!cookies) continue;
      for (const c of cookies) {
        if (seen.has(c.name)) continue;
        seen.add(c.name);
        merged.push(c.name + '=' + c.value);
      }
    }
    return merged.length ? merged.join('; ') : null;
  } catch (e) {
    console.warn('[MFF/bg] could not read cookies:', e);
    return null;
  }
}

async function doFetch(url, token, useExplicitCookies) {
  const family = _udFamilyForUrl(url);
  const appOrigin = 'https://app.' + family;
  const headers = {
    'Accept': 'application/json',
    'Authorization': token,
    'Origin': appOrigin
  };
  if (useExplicitCookies) {
    const cookieHeader = await getCookieHeader(url);
    if (cookieHeader) headers['Cookie'] = cookieHeader;
  }
  const resp = await fetch(url, {
    method: 'GET',
    headers,
    credentials: 'include',
    referrer: appOrigin + '/'
  });
  const text = await resp.text();
  let data = null;
  try { data = JSON.parse(text); } catch (_) {}
  return { ok: resp.ok, status: resp.status, data, body: text.slice(0, 600) };
}

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (!msg || msg.type !== 'mff-bg-fetch') return false;

  (async () => {
    try {
      // First attempt: standard credentials:'include'
      let res = await doFetch(msg.url, msg.token, false);
      if (res.status === 401) {
        // Retry with explicit cookies (in case credentials:'include'
        // wasn't pulling them in service worker context)
        console.log('[MFF/bg] 401 on first attempt, retrying with explicit cookies for', msg.url);
        res = await doFetch(msg.url, msg.token, true);
        res.retried = true;
      }
      sendResponse(res);
    } catch (err) {
      console.warn('[MFF/bg] fetch error:', err);
      sendResponse({ ok: false, error: err.message || String(err) });
    }
  })();
  return true;
});

// v0.18.20: pacing timer for the leaderboard pull. A hidden tab throttles its
// own timers to as little as one a minute; the worker's are not throttled, so
// the puller's between-request wait is relayed here. ms is capped.
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (!msg || msg.type !== 'mff-sleep') return false;
  setTimeout(() => sendResponse('ok'), Math.max(0, Math.min(30000, +msg.ms || 0)));
  return true;
});

console.log('[MFF/bg] background worker ready (v0.18.20)');

// --- Live game-projection refresh (v0.10.52) -----------------------------------------
// Plain fetch of the site's machine-readable game-projection data JSON (written by
// the site's daily data pull, deployed on GitHub Pages). sidebar.js overlays the
// gameTotals onto the bundled MFF_PLAYOFF_SOS so bringback/SOS numbers stay
// current without re-exporting the extension. No auth, no cookies.
// www is the canonical host — the apex 301s to it; fetch it directly.
// v0.18.32: the slim schedule file (game totals + margins only as far as this helper reads it).
const MFF_GAME_ENV_URL = 'https://www.myfantasyfootball.co/data/game_env_2026.json';
// v0.10.59: site-hosted UD ADP history (written daily by the site's 9 AM
// consensus-ADP task from the shared/ud_adp_latest Firestore mirror).
// sidebar.js merges it into local mff_adp_history so ADP-movement arrows
// have a complete multi-day baseline even on machines that skipped days.
const MFF_ADP_HISTORY_URL = 'https://www.myfantasyfootball.co/data/ud_adp_history.json';
// v0.15.1: live Jack's boards straight from Firestore (same public REST doc
// the Sleeper/ESPN/Yahoo helpers read — sends CORS *, no auth). Lets a saved
// board on the site reach the Underdog sidebar on next page load WITHOUT
// requiring a site visit to run the bridge first.
const MFF_JACKS_URL =
  'https://firestore.googleapis.com/v1/projects/jackb933-website/databases/(default)' +
  '/documents/rankings/jacks-official?key=AIzaSyD9D_Rhb5hEpz2cBWqQr7hcFCDoluwq6uY';
// v0.18.4: jacks-official is premium-only read since 2026-08-13 (the fetch
// above 403s tokenless) — jacks-public mirrors the top 36 of every board on
// the same site save and stays publicly readable; sidebar falls back to it.
const MFF_JACKS_PUBLIC_URL =
  'https://firestore.googleapis.com/v1/projects/jackb933-website/databases/(default)' +
  '/documents/rankings/jacks-public?key=AIzaSyD9D_Rhb5hEpz2cBWqQr7hcFCDoluwq6uY';
// v0.18.3: Sim Lab weekly/season projections export (written by the site's
// "MFF Sim Proj Export" task — daily + ~30 min before kickoffs). sidebar.js
// overrides the baked half-PPR pPg with the sim rest-of-season number.
const MFF_SIMPROJ_URL = 'https://www.myfantasyfootball.co/data/sim_proj_2026.json';
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (!msg) return false;
  const url = msg.type === 'mff-gameenv-fetch' ? MFF_GAME_ENV_URL
            : msg.type === 'mff-adp-history-fetch' ? MFF_ADP_HISTORY_URL
            : msg.type === 'mff-jacks-fetch' ? MFF_JACKS_URL
            : msg.type === 'mff-jacks-public-fetch' ? MFF_JACKS_PUBLIC_URL
            : msg.type === 'mff-simproj-fetch' ? MFF_SIMPROJ_URL
            : null;
  if (!url) return false;
  // 2026-11-21: sim_proj_2026.json is ~570 KB and was re-downloaded on every
  // Underdog page load; the sidebar only reads seasonPpg. Keep {updated,
  // seasonPpg} in storage for 15 min (the file refreshes daily + before
  // kickoffs); serve the cached copy if a refresh fails.
  if (msg.type === 'mff-simproj-fetch') {
    const KEY = 'mff_simproj_cache', TTL = 15 * 60 * 1000;
    chrome.storage.local.get([KEY], (got) => {
      const c = got && got[KEY];
      if (c && c.seasonPpg && Date.now() - c.fetchedAt < TTL) { sendResponse({ ok: true, data: { updated: c.updated, seasonPpg: c.seasonPpg } }); return; }
      fetch(url + '?t=' + Date.now(), { headers: { 'Accept': 'application/json' } })
        .then((r) => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
        .then((data) => {
          const slim = { updated: data.updated || null, seasonPpg: data.seasonPpg || null };
          if (slim.seasonPpg) chrome.storage.local.set({ [KEY]: Object.assign({ fetchedAt: Date.now() }, slim) });
          sendResponse({ ok: true, data: slim });
        })
        .catch((e) => {
          if (c && c.seasonPpg) sendResponse({ ok: true, data: { updated: c.updated, seasonPpg: c.seasonPpg }, stale: true });
          else sendResponse({ ok: false, error: String(e) });
        });
    });
    return true;
  }
  // Cache-bust the GitHub-Pages JSON only — Firestore REST sends no-cache
  // headers itself and Google APIs can 400 on unexpected query params.
  fetch(url + (url.indexOf('?') >= 0 ? '' : '?t=' + Date.now()), { headers: { 'Accept': 'application/json' } })
    .then((r) => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
    .then((data) => sendResponse({ ok: true, data }))
    .catch((e) => sendResponse({ ok: false, error: String(e) }));
  return true;
});

// --- LIVE tab: playoff-group chances during games (v0.19.0) -------------------------
// Same public feeds the site's live layer reads when its own feed is out of reach:
// the NFL scoreboard (site.api.espn.com) and per-player fantasy totals
// (api.sleeper.com/stats). Both send CORS *, so no new host permission is needed.
// The site export (sim_proj_2026.json) gives this week's pre-game projection per
// player and the live model tables; data/live_situations.js is the site's late-game
// model. Everything is slimmed here so the content script gets small messages.
const MFF_LIVE_SB_URL = 'https://site.api.espn.com/apis/site/v2/sports/football/nfl/scoreboard';
const MFF_LIVE_STATS_URL = (yr, wk) => 'https://api.sleeper.com/stats/nfl/' + yr + '/' + wk +
  '?season_type=regular&position[]=QB&position[]=RB&position[]=WR&position[]=TE';
const MFF_LIVE_SIT_URL = 'https://www.myfantasyfootball.co/data/live_situations.js';
function _mffLiveGet(url) {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), 15000);
  return fetch(url, { cache: 'no-store', signal: ctl.signal, headers: { 'Accept': 'application/json' } })
    .then((r) => { if (!r.ok) throw new Error('HTTP ' + r.status); return r; })
    .finally(() => clearTimeout(t));
}
// Scoreboard: keep only what the live layer reads (status, clock, score, possession).
function _mffLiveSlimBoard(sb) {
  const ev = ((sb && sb.events) || []).map((e) => {
    const c = e.competitions && e.competitions[0];
    if (!c) return null;
    const s = c.status || {};
    const sit = c.situation || null;
    return {
      date: e.date,
      competitions: [{
        status: { period: s.period, displayClock: s.displayClock,
                  type: { state: s.type && s.type.state, name: s.type && s.type.name, completed: !!(s.type && s.type.completed) } },
        competitors: (c.competitors || []).map((t) => ({ id: t.id, homeAway: t.homeAway, score: t.score,
          team: { id: t.team && t.team.id, abbreviation: t.team && t.team.abbreviation } })),
        situation: sit ? { possession: sit.possession, down: sit.down, distance: sit.distance, isGoalToGo: sit.isGoalToGo,
                           homeTimeouts: sit.homeTimeouts, awayTimeouts: sit.awayTimeouts } : null
      }]
    };
  }).filter(Boolean);
  return { season: sb && sb.season, week: sb && sb.week, events: ev };
}
// Player totals: [name, pos, team, halfPpr, usage|null] for anyone with a stat line.
function _mffLiveSlimStats(rows) {
  const out = [];
  for (const row of rows || []) {
    const p = row && row.player, st = row && row.stats;
    if (!p || !st || (st.pts_half_ppr == null && st.pts_ppr == null && !st.gp)) continue;
    const name = ((p.first_name || '') + ' ' + (p.last_name || '')).trim();
    if (!name) continue;
    let use = null;
    for (const k of ['rec_tgt', 'rush_att', 'pass_att', 'off_snp', 'tm_off_snp']) {
      if (Number.isFinite(st[k]) && st[k] >= 0) { if (!use) use = {}; use[k] = st[k]; }
    }
    out.push([name, p.position || '', row.team || p.team || '', +st.pts_half_ppr || 0, use]);
  }
  return out;
}
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (!msg || (msg.type !== 'mff-live-board' && msg.type !== 'mff-live-stats' && msg.type !== 'mff-live-proj' && msg.type !== 'mff-live-sit')) return false;
  if (msg.type === 'mff-live-board') {
    _mffLiveGet(MFF_LIVE_SB_URL).then((r) => r.json())
      .then((sb) => sendResponse({ ok: true, data: _mffLiveSlimBoard(sb), at: Date.now() }))
      .catch((e) => sendResponse({ ok: false, error: String(e) }));
    return true;
  }
  if (msg.type === 'mff-live-stats') {
    const yr = +msg.season || 2026, wk = +msg.week;
    if (!(wk >= 1 && wk <= 18)) { sendResponse({ ok: false, error: 'bad week' }); return false; }
    _mffLiveGet(MFF_LIVE_STATS_URL(yr, wk)).then((r) => r.json())
      .then((rows) => sendResponse({ ok: true, data: _mffLiveSlimStats(rows), week: wk, at: Date.now() }))
      .catch((e) => sendResponse({ ok: false, error: String(e) }));
    return true;
  }
  if (msg.type === 'mff-live-proj') {
    // this week's projections + the live model tables, cached 15 min (the
    // export refreshes daily and about 30 min before each kickoff window)
    const KEY = 'mff_live_proj_cache', TTL = 15 * 60 * 1000;
    chrome.storage.local.get([KEY], (got) => {
      const c = got && got[KEY];
      if (c && c.weeks && !msg.force && Date.now() - c.fetchedAt < TTL) { sendResponse({ ok: true, data: c }); return; }
      _mffLiveGet(MFF_SIMPROJ_URL + '?t=' + Date.now()).then((r) => r.json())
        .then((d) => {
          const cw = +d.currentWeek || 1, weeks = {};
          Object.keys(d.weeks || {}).forEach((w) => {
            if (+w < cw || +w > 17) return;
            const m = {};
            Object.keys(d.weeks[w] || {}).forEach((n) => { const r = d.weeks[w][n]; if (r && typeof r[0] === 'number') m[n] = r[0]; });
            weeks[w] = m;
          });
          const slim = { fetchedAt: Date.now(), updated: d.updated || null, currentWeek: cw, weeks,
                         teamOf: d.teamOf || {}, liveModel: d.liveModel || null };
          chrome.storage.local.set({ [KEY]: slim });
          sendResponse({ ok: true, data: slim });
        })
        .catch((e) => {
          if (c && c.weeks) sendResponse({ ok: true, data: c, stale: true });
          else sendResponse({ ok: false, error: String(e) });
        });
    });
    return true;
  }
  // msg.type === 'mff-live-sit': the site's late-game model file (window.X = {...};
  // statements) parsed as JSON here, never evaluated. Cached 6 h.
  const KEY = 'mff_live_sit_cache', TTL = 6 * 3600 * 1000;
  chrome.storage.local.get([KEY], (got) => {
    const c = got && got[KEY];
    if (c && c.model && Date.now() - c.fetchedAt < TTL) { sendResponse({ ok: true, data: c.model }); return; }
    _mffLiveGet(MFF_LIVE_SIT_URL + '?t=' + Date.now()).then((r) => r.text())
      .then((txt) => {
        let model = null;
        const re = /window\.MFF_SITUATIONS(?:\.([A-Za-z_]\w*))?\s*=\s*/g;
        const hits = [];
        let m;
        while ((m = re.exec(txt))) hits.push({ key: m[1] || null, from: re.lastIndex, at: m.index });
        hits.forEach((h, i) => {
          const end = i + 1 < hits.length ? hits[i + 1].at : txt.length;
          const body = txt.slice(h.from, end).trim().replace(/;\s*$/, '');
          const val = JSON.parse(body);
          if (!h.key) model = val; else if (model) model[h.key] = val;
        });
        if (!model || !model.points) throw new Error('model file not understood');
        chrome.storage.local.set({ [KEY]: { fetchedAt: Date.now(), model } });
        sendResponse({ ok: true, data: model });
      })
      .catch((e) => {
        if (c && c.model) sendResponse({ ok: true, data: c.model, stale: true });
        else sendResponse({ ok: false, error: String(e) });
      });
  });
  return true;
});
