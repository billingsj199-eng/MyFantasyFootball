// Shared with the Firebase bot. Both preview and delivery build the ballot
// from structured fields. Only the server knows which Discord IDs to use.
(function (root) {
  'use strict';
  const games = {trivia:'NFL Trivia',startsit:'Start or Sit',cap:'Cap Challenge',draftbattle:'Draft Battles',
    fantasygame:'Fantasy Game',blindrank:'Blind Rank',careerpath:'Career Path',connections:'Connections',
    clock:'Beat the Clock',higherlower:'Higher / Lower',guesswho:'Elite Pull',elitepull:'Guess Who'};
  const scoring = {std:'Standard',half:'Half PPR',ppr:'PPR'};
  const leagues = {redraft:'Redraft',superflex:'Superflex',dynasty:'Dynasty 1QB',dynastysf:'Dynasty Superflex'};
  const roles = {dynasty:'Dynasty',redraft:'Redraft',bestball:'Best Ball',rankings:'Rankings Alerts'};
  function check(ok, message='Check your choices and try again.') { if (!ok) throw new Error(message); }
  function choice(options,key) {
    check(typeof key === 'string' && Object.hasOwn(options,key));
    return options[key];
  }
  function build(input, roster) {
    const {kind, hours, format, week, players, a, b, game, score} = input;
    const player = n => typeof n === 'string' && n.length <= 48 && !/[@*<>\r\n\[\]\x60\\:]/.test(n) && roster.has(n);
    if (kind === 'score') {
      const title = choice(games,game);
      check(Number.isFinite(score) && score>=0 && score<=100000);
      const unit = {blindrank:'/10',trivia:'/5',startsit:'/5',cap:'%',higherlower:' straight'}[game] || ' points';
      return {channel:'daily-games',question:title,context:'Game score',score:String(+score.toFixed(2))+unit,route:'#games-'+game};
    }
    check([1,4,8,24].includes(hours));
    if (kind === 'start') {
      check(Number.isInteger(week) && week>=1 && week<=22);
      check(Array.isArray(players) && players.length>=2 && players.length<=8 && new Set(players).size===players.length && players.every(player),
        'Choose at least two different players from the current roster.');
      return {channel:'start-sit',question:'Who should I start?',context:'Week '+week+' · '+choice(scoring,format),answers:players,hours};
    }
    check(kind === 'trade');
    const pick = /^20\d\d (?:(?:(?:Early|Mid|Late) )?(?:1st|2nd|3rd|[4-9]th)|[1-9]\.\d{2})$/;
    for (const side of [a,b]) {
      check(Array.isArray(side) && side.length>0 && side.length<=20,'Choose 1–20 players or picks for each side.');
      check(side.every(n=>player(n) || (typeof n==='string' && pick.test(n))),'Check the players and picks in this trade.');
    }
    const names = [...a,...b].filter(player);
    check(new Set(names).size===names.length,'A player can only appear on one side.');
    const packages = [a.join(' + '),b.join(' + ')];
    check(packages[0]!==packages[1] && packages.join('').length<=1650,'Choose two different packages that fit in a Discord message.');
    const answers = [a,b].map((side,i)=>{
      const prefix = (i ? 'B' : 'A')+' · ';
      const full = prefix+packages[i];
      if (full.length<=55) return full;
      const short = prefix+side[0]+' + '+(side.length-1)+' more';
      return short.length<=55 ? short : prefix+side.length+' assets';
    });
    return {channel:'trade-advice',question:'Which side would you take?',context:choice(leagues,format),packages,answers,hours};
  }
  const api = {build,roles,games};
  if (typeof module==='object' && module.exports) module.exports=api;
  else root.MffCommunityFormat=api;
})(typeof window==='object' ? window : null);
