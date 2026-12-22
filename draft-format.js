// Private 2027 draft panel. Pure repricing on the supplied rows, no saves or fetches.
(function (root) {
  'use strict';
  const positions = ['QB','RB','WR','TE'];
  const limits = {teams:[2,32], QB:[0,4], RB:[0,8], WR:[0,10], TE:[0,5], FLEX:[0,10],
    SF:[0,4], WRRB:[0,8], WRTE:[0,8], BN:[0,50], ppr:[0,2], tep:[0,3], passTd:[0,10]};
  const standard = {teams:12,QB:1,RB:2,WR:3,TE:1,FLEX:1,SF:0,WRRB:0,WRTE:0,BN:8,ppr:.5,tep:0,passTd:4,bb:false};
  const bbm = {...standard, BN:10, bb:true};
  const finite = Number.isFinite;
  function settings(input = {}) {
    const out = {...standard, bb:!!input.bb};
    for (const [key,[min,max]] of Object.entries(limits)) {
      if (input[key] == null || input[key] === '' || !finite(+input[key])) continue;
      const n = ['ppr','tep','passTd'].includes(key) ? +input[key] : Math.round(+input[key]);
      out[key] = Math.min(max,Math.max(min,n));
    }
    return out;
  }
  function fromLeague(lg) {
    const f = lg.format || {}, teams = Array.isArray(lg.teams) ? lg.teams : [];
    const ud = /underdog/i.test(String(lg.platform || lg.source || ''));
    const bb = ud || !!f.bestBall || /best[ _-]?ball/i.test(f.type || '');
    const d = {...(bb ? bbm : standard),bb,teams:teams.length || f.teams || lg.totalRosters || 12,
      ppr:f.ppr ?? .5, tep:f.tep ?? 0, passTd:f.passTd ?? 4, SF:f.sf ? 1 : 0};
    const slots = Array.isArray(f.rosterPositions) ? f.rosterPositions.map(x=>String(x).toUpperCase()) : [];
    const count = (...names) => slots.filter(k=>names.includes(k)).length;
    if (slots.some(s=>positions.includes(s) || /FLEX/.test(s))) {
      for (const pos of positions) d[pos] = count(pos);
      d.FLEX = count('FLEX','RB_WR_TE','WR_RB_TE_FLEX');
      d.SF = count('SUPER_FLEX','SUPERFLEX','SF','OP');
      d.WRRB = count('WRRB_FLEX','WR_RB_FLEX','RB_WR_FLEX','RB/WR','WR/RB');
      d.WRTE = count('REC_FLEX','WR_TE_FLEX','WR/TE');
      d.BN = count('BN','BE','BENCH');
      if (!d.BN && f.bench != null) d.BN = f.bench;
      else if (!d.BN && teams.length) {
        const size = teams.reduce((sum,t)=>sum+(t.players?.length || 0),0)/teams.length;
        d.BN = Math.max(0,Math.round(size)-slots.filter(s=>!['IR','TAXI','RESERVE'].includes(s)).length);
      }
    } else if (f.bench != null) d.BN = f.bench;
    return settings(d);
  }
  function starters(s) { return positions.reduce((sum,pos)=>sum+s[pos],s.FLEX+s.SF+s.WRRB+s.WRTE); }
  // The same pick weight is applied to all candidates still on the board.
  function weight(pick, s) {
    const half = s.teams * (starters(s) + s.BN) / 2;
    return pick * pick / (pick * pick + half * half);
  }
  function rescore(r,s) {
    const f=r.formats, half=f.half, std=f.std, ppr=f.ppr;
    const rate=s.ppr+(r.pos==='TE'?s.tep:0);
    const exact=rate===0?std:rate===.5?half:rate===1?ppr:null;
    const pass=r.pos==='QB'?(s.passTd-4)*(r.passTDs??0):0;
    const transform=(k)=>{
      if (finite(exact?.[k])) return exact[k]+pass;
      if (!finite(std?.[k]) || !finite(ppr?.[k])) return null;
      return std[k]+rate*(ppr[k]-std[k])+pass;
    };
    return {...r,total:transform('total'),low:transform('p10'),high:transform('p90')};
  }
  function replacement(rows,s) {
    const pools={},n={};
    for(const k of positions){
      pools[k]=rows.filter(r=>r.pos===k).map(r=>r.total).sort((a,b)=>b-a);
      n[k]=s.teams*s[k];
    }
    const next=k=>pools[k][n[k]] ?? 0;
    // Fill narrower flex spots before open flex and superflex.
    const groups=[['WRRB',['WR','RB']],['WRTE',['WR','TE']],['FLEX',['RB','WR','TE']],['SF',positions]];
    for(const [key,eligible] of groups){
      for(let i=0;i<s[key]*s.teams;i++){
        const best=eligible.reduce((a,b)=>next(b)>next(a)?b:a);
        if (!next(best)) break;
        n[best]++;
      }
    }
    const levels={};
    for(const k of positions){
      if(s[k]) levels[k]=next(k);
      else {
        const shared=groups.filter(([key,eligible])=>s[key]&&eligible.includes(k));
        if(shared.length)levels[k]=Math.min(...shared.map(([,eligible])=>Math.max(...eligible.map(next))));
      }
    }
    return levels;
  }
  function price(rows,s,original) {
    if (!starters(s)) return {error:'Choose at least one offensive starter.'};
    const ordered=original?rows.map(r=>({...r})):rows.map(r=>rescore(r,s));
    if(ordered.some(r=>!finite(r.total))) return {error:'This file is missing projections for that scoring setup.'};
    if(!original){
      const levels=replacement(ordered,s);
      for(const r of ordered) {
        r.vor=r.total-levels[r.pos];
        r.score=r.vor+(r.tilt||0);
      }
      ordered.sort((a,b)=>b.vor-a.vor || b.total-a.total);
    }
    const players=ordered.filter(r=>finite(r.vor));
    const blend=players.slice().sort((a,b)=>original?a.blend-b.blend:b.score-a.score);
    blend.forEach((r,i)=>r.blend=i+1);
    return {players, sims:players.map((r,i)=>({r,i,original:i}))};
  }
  function order(priced,s,mode) {
    if(mode==='sims')return priced.sims;
    if(mode==='blend')return priced.sims.slice().sort((a,b)=>a.r.blend-b.r.blend).map((x,i)=>({...x,i}));
    const left=priced.sims.slice(),out=[];
    // Reference games from the draftable RB/WR pool. No dependence on a player name or age label.
    const games=left.slice(0,s.teams*(starters(s)+s.BN)).filter(({r})=>['RB','WR'].includes(r.pos)&&finite(r.games))
      .map(({r})=>r.games).sort((a,b)=>a-b);
    const center=Math.floor(games.length/2);
    const ref=games.length?(games[center]+games[Math.floor((games.length-1)/2)])/2:0;
    const role=priced.players.map(r=>s.bb&&['RB','WR'].includes(r.pos)&&finite(r.games)
      ? 2*Math.tanh((r.games-ref)/4):0);
    while(left.length){
      const i=out.length, w=weight(i+1,s);
      let best=0,score=-Infinity;
      for(let j=0;j<left.length;j++){
        const x=left[j],v=x.r.vor+w*(x.r.tilt||0)+w*w*role[x.original];
        if(v>score){score=v;best=j;}
      }
      const x=left.splice(best,1)[0];
      out.push({...x,i,r:{...x.r,score,weight:w,coverage:w*w*role[x.original]}});
    }
    return out;
  }
  const api={limits,standard,bbm,settings,fromLeague,starters,weight,price,order};
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.MffDraftFormat=api;
})(globalThis);
