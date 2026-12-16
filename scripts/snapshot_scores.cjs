// Optional public scoreboard snapshot for browsers that cannot reach ESPN.
// Only publish the fields used by the site's game parser. A feed outage must
// leave the rest of the Pages release unaffected.
const fs = require('node:fs');
const url = 'https://site.api.espn.com/apis/site/v2/sports/football/nfl/scoreboard';
async function snapshot() {
  const res = await fetch(url, {signal:AbortSignal.timeout(8000)});
  if (!res.ok) throw new Error('HTTP ' + res.status);
  const board = await res.json();
  const number = Number(board.week?.number);
  const year = Number(board.season?.year);
  if (!Number.isInteger(number) || number<1 || number>18 || +board.season?.type!==2 || !year) return;
  const events = [];
  for (const event of board.events || []) {
    const c = event.competitions?.[0], s = c?.status;
    if (!s?.type || c.competitors?.length!==2) continue;
    const competitors = c.competitors.map(t=>({
      homeAway:t.homeAway,team:{abbreviation:t.team?.abbreviation},score:t.score
    }));
    const status = {period:s.period,displayClock:s.displayClock,
      type:{name:s.type.name,state:s.type.state,completed:s.type.completed}};
    events.push({date:event.date,competitions:[{status,competitors}]});
  }
  if (!events.length) return;
  const data = {year, week:{number},at:Date.now(),events};
  fs.writeFileSync(process.argv[2] || 'data/game_day.json', JSON.stringify(data));
  console.log('Saved ' + events.length + ' NFL games for week ' + number);
}
snapshot().catch(e=>console.warn('Scoreboard snapshot unavailable:',e.message));
