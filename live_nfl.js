"use strict";

// Feed just the public scoreboard and fantasy totals. No user input chooses
// the upstream URL, season, week or fields returned to the browser.
const SCOREBOARD = "https://site.api.espn.com/apis/site/v2/sports/football/nfl/scoreboard";
const statsUrl = (year, week) => "https://api.sleeper.com/stats/nfl/" + year + "/" + week
  + "?season_type=regular&position[]=QB&position[]=RB&position[]=WR&position[]=TE&position[]=K&position[]=DEF";

async function request(url) {
  const r = await fetch(url, {
    signal: AbortSignal.timeout(5000),
    headers: { Accept: "application/json" },
    redirect: "error",
  });
  if (!r.ok) throw new Error("Upstream status " + r.status);
  return r.json();
}

function scoreboard(raw, at) {
  const year = Number(raw.season?.year);
  const number = Number(raw.week?.number);
  if (!Number.isInteger(year) || year < 2026 || year > 2100 ||
      !Number.isInteger(number) || number < 1 || number > 18 || +raw.season?.type !== 2) {
    throw new Error("No regular season week");
  }
  const events = [];
  let active = false, started = false;
  for (const ev of raw.events || []) {
    const c = ev.competitions?.[0], s = c?.status;
    if (!s?.type || c.competitors?.length !== 2) continue;
    const competitors = c.competitors.map(t => ({
      homeAway:t.homeAway, team:{abbreviation:t.team?.abbreviation}, score:t.score,
    }));
    if (competitors.some(t => !t.team.abbreviation)) continue;
    const {state, name, completed} = s.type;
    const status = {period:s.period, displayClock:s.displayClock, type:{state, name, completed}};
    events.push({date:ev.date, competitions:[{status, competitors}]});
    if (state === "in" || (state === "pre" && Date.parse(ev.date) - at < 1200000)) active = true;
    if (state === "in" || state === "post" || completed) started = true;
  }
  if (!events.length) throw new Error("Empty scoreboard");
  return {board:{year, week:{number}, events, at}, active, started};
}

function fantasy(rows) {
  const points = [];
  for (const row of rows) {
    const p = row.player, s = row.stats;
    if (!p || !s || (s.pts_ppr == null && s.pts_half_ppr == null && s.pts_std == null && !s.gp)) continue;
    const name = p.position === "DEF" ? "DEF:" + (row.player_id || p.team) :
      [p.first_name, p.last_name].filter(Boolean).join(" ");
    if (name) points.push({name, team:row.team || p.team, ppr:+s.pts_ppr || 0, half:+s.pts_half_ppr || 0, std:+s.pts_std || 0});
  }
  return points;
}

// Coalesce concurrent pulls on each warm instance. Keep the timestamps of the
// original successful requests so a cached response never looks newly fetched.
function createFeed(get = request, now = Date.now) {
  let data, points, pending, retryAt = 0, pointsRetry = 0;
  async function pull() {
    if (!data || now() - data.board.at >= (data.active ? 20000 : 180000)) {
      if (now() < retryAt) throw new Error("Waiting to retry scoreboard");
      retryAt = now() + 15000;
      data = scoreboard(await get(SCOREBOARD), now());
    }
    const {board, active, started} = data;
    const key = board.year + "/" + board.week.number;
    if (points?.key !== key) points = null;
    if (started && now() >= pointsRetry && (!points || now() - points.at >= (active ? 55000 : 600000))) {
      pointsRetry = now() + 30000;
      try {
        const list = fantasy(await get(statsUrl(board.year,board.week.number)));
        if (list.length) points = {key, list, at:now()};
      } catch (_) { /* A stats outage must not interrupt NFL scores. */ }
    }
    return points ? {...board, points:points.list, pointsAt:points.at} : board;
  }
  return () => {
    if (!pending) pending = pull().finally(() => { pending = null; });
    return pending;
  };
}

exports.createFeed = createFeed;
exports.build = (onRequest, origins) => {
  const feed = createFeed();
  return onRequest({
    cors:origins, maxInstances:2, minInstances:0, memory:"256MiB", timeoutSeconds:15,
  }, async (req, res) => {
    if (req.method !== "GET") return res.set("Allow", "GET").status(405).end();
    try {
      const data = await feed();
      return res.set("Cache-Control", "public, max-age=10").json(data);
    } catch (_) {
      return res.set("Cache-Control", "no-store").status(503).json({error:"Scoreboard temporarily unavailable"});
    }
  });
};
