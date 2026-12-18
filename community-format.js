// Shared with the Firebase bot. Both preview and delivery build the ballot
// from structured fields. Only the server knows which Discord IDs to use.
(function (root) {
  'use strict';
  const games = {trivia:'NFL Trivia',startsit:'Start or Sit',cap:'Cap Challenge',draftbattle:'Draft Battles',
    fantasygame:'Fantasy Game',blindrank:'Blind Rank',careerpath:'Career Path',connections:'Connections',
    clock:'Beat the Clock',higherlower:'Higher / Lower',guesswho:'Elite Pull',elitepull:'Guess Who'};
  const scoring = {std:'Standard',half:'Half PPR',ppr:'PPR'};
  const leagues = {redraft:'Redraft',superflex:'Superflex',dynasty:'Dynasty 1QB',dynastysf:'Dynasty Superflex'};
  const sources = {consensus:'Consensus',mff:'MFF Value',jacks:"Jack’s rankings",espn:'ESPN ADP',cbs:'CBS ADP',yahoo:'Yahoo ADP'};
  const origin = 'https://www.myfantasyfootball.co/';
  const roles = {dynasty:'Dynasty',redraft:'Redraft',bestball:'Best Ball',rankings:'Rankings Alerts'};
  function check(ok, message='Check your choices and try again.') { if (!ok) throw new Error(message); }
  function choice(options,key) {
    check(typeof key === 'string' && Object.hasOwn(options,key));
    return options[key];
  }
  // Only numeric snapshots travel from the tool. Links, images, labels and
  // positions come from the public player list, independently on each end.
  function number(v,min,max,integer=false) {
    check(Number.isFinite(v) && v>=min && v<=max && (!integer || Number.isInteger(v)));
    return v;
  }
  function card(name,roster) {
    if(!roster.has(name))return {name};
    const {s,t,photo,logo}=roster.get?.(name)||{};
    const slug=name.toLowerCase().replace(/[^a-z0-9\s-]/g,'').trim().replace(/\s+/g,'-');
    const cdn='https://a.espncdn.com/i/';
    const url=origin+'?player='+slug;
    const team=/^[A-Za-z ]{2,32}$/.test(t||'')?t:'';
    const pos=/^(QB|WR|RB|TE|K|DST)$/.test(s||'')?s:'';
    const icon=/^\d{1,2}$/.test(logo)?cdn+'teamlogos/nfl/500/'+logo+'.png':null;
    const image=/^\d{1,9}$/.test(photo)?cdn+'headshots/nfl/players/full/'+photo+'.png':null;
    return {name,url,team,pos,icon,image};
  }
  function positionRank(item,rank) {
    return rank==null?'':' · '+(item.pos||'#')+number(rank,1,2000,true);
  }
  function startCards(players,stats,roster) {
    if(stats!=null)check(Array.isArray(stats)&&stats.length===players.length);
    return players.map((name,i)=>{
      const item=card(name,roster),stat=stats?.[i];
      if(stat){
        const status=choice({active:'',bye:'Bye week',locked:'Game started',out:'Out'},stat.status);
        const proj=stat.proj==null?'':number(stat.proj,-50,150).toFixed(1)+' projected pts'+positionRank(item,stat.rank);
        item.detail=status==='Game started'?[status,proj].filter(Boolean).join(' · '):status||proj;
      }
      return {letter:String.fromCharCode(65+i),items:[item]};
    });
  }
  function pickParts(name) {
    const [year,slot,round]=name.split(' ');
    if(slot.includes('.')){
      const rd=slot[0],n=Number(slot.slice(2));
      return [rd+(['','st','nd','rd'][rd]||'th'),Number(year),n<=4?'early':n<=8?'mid':'late',slot];
    }
    return [round||slot,Number(year),round?slot.toLowerCase():'mid'];
  }
  function shortPlayer(name) {
    const base=name.replace(/\s+(?:Jr\.?|Sr\.?|II|III|IV|V)$/i,'');
    return base.match(/(?:St\.?\s+)?\S+$/)?.[0] || name;
  }
  // Both clients use the exact Discord vote label. Keep the adjusted total
  // intact and count overflow assets rather than cutting a name in half.
  function tradeAnswers(groups) {
    const all=groups.flatMap(g=>g.items);
    const surnames=all.filter(x=>x.url).map(x=>shortPlayer(x.name));
    const compactPick=name=>name.replace(' Mid ',' ');
    function label(item) {
      if(!item.url){
        const pick=compactPick(item.name);
        return all.some(x=>!x.url&&x.name!==item.name&&compactPick(x.name)===pick)?item.name:pick;
      }
      const short=shortPlayer(item.name);
      return surnames.indexOf(short)===surnames.lastIndexOf(short)?short:item.name;
    }
    return groups.map(({letter,items,total})=>{
      const prefix='Side '+letter+' · ',suffix=total==null?'':' · '+total;
      const assets=items.map(label);
      for(let count=assets.length;count>0;count--){
        const more=count<assets.length?' + '+(assets.length-count)+' more':'';
        const answer=prefix+assets.slice(0,count).join(' + ')+more+suffix;
        if(answer.length<=55)return answer;
      }
      // An unusually long first surname may exceed the budget on its own.
      const more=assets.length>1?' + '+(assets.length-1)+' more':'';
      return prefix+assets[0].slice(0,54-prefix.length-suffix.length-more.length)+'…'+more+suffix;
    });
  }
  function tradeCards(sides,stats,roster,format) {
    const source=stats?choice(sources,stats.source):'';
    if(stats)check(Array.isArray(stats.sides)&&stats.sides.length===2&&Array.isArray(stats.totals)&&stats.totals.length===2);
    const groups=sides.map((side,i)=>{
      const values=stats?.sides[i];
      if(stats)check(Array.isArray(values)&&values.length===side.length);
      const items=side.map((name,j)=>{
        const item=card(name,roster);
        if(values){
          const {value,ppg,rank}=values[j];
          item.value=number(value,0,100000,true);
          if(item.url && ppg!=null){
            const season=number(stats.year,2000,2099,true)+(stats.scoring?' '+choice(scoring,stats.scoring):'');
            item.detail=season+' · '+number(ppg,0,150).toFixed(1)+' PPG'+positionRank(item,rank);
          }
        }
        return item;
      });
      return {letter:i?'B':'A',items,total:stats?number(stats.totals[i],0,2000000,true):null};
    });
    const pack=({items})=>({p:items.filter(x=>x.url).map(x=>x.name),k:items.filter(x=>!x.url).map(x=>pickParts(x.name))});
    const state={m:format,s:stats?.source||'consensus',a:pack(groups[0]),b:pack(groups[1])};
    const code=btoa(unescape(encodeURIComponent(JSON.stringify(state))));
    const url=origin+'?trade='+encodeURIComponent(code)+'#trade';
    check(url.length<=1850,'This trade is too large for a Discord link. Remove a few assets and try again.');
    return {groups,answers:tradeAnswers(groups),source,url};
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
      return {channel:'start-sit',question:'Who should I start?',context:'Week '+week+' · '+choice(scoring,format),
        groups:startCards(players,input.stats,roster),answers:players,hours};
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
    return {channel:'trade-advice',question:'Which side would you take?',context:choice(leagues,format),packages,
      ...tradeCards([a,b],input.stats,roster,format),hours};
  }
  const api = {build,roles,games};
  if (typeof module==='object' && module.exports) module.exports=api;
  else root.MffCommunityFormat=api;
})(typeof window==='object' ? window : null);
