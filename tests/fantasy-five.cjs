// node --test tests/fantasy-five.cjs
const test=require('node:test'),assert=require('node:assert/strict');
const path=require('node:path');
const {addDays,todayET}=require('../scripts/trivia_daily/calendar');
const {edition,readData,valid,theme}=require('../scripts/trivia_daily/five');
const inputs=readData(path.resolve(__dirname,'..'));

test('Eastern date boundary and calendar windows',()=>{
  assert.equal(todayET(new Date('2026-12-18T04:59:59Z')),'2026-12-17');
  assert.equal(todayET(new Date('2026-12-18T05:00:00Z')),'2026-12-18');
  assert.equal(todayET(new Date('2027-05-01T04:00:00Z')),'2027-05-01');
  for(const [date,label] of [
    ['2026-09-09','Kickoff'],['2026-11-26','Thanksgiving'],['2026-12-18','Week 15'],
    ['2027-01-03','Championship'],['2027-01-07','Week 18'],['2027-01-16','Wild Card'],
    ['2027-01-24','Divisional'],['2027-01-31','Conference'],['2027-02-14','Super Bowl'],
    ['2027-04-29','NFL Draft'],['2027-05-01','NFL Draft'],['2027-08-06','Fantasy draft']]){
    assert.ok(theme(date).label.includes(label),date);
  }
});
test('A full calendar produces distinct, graded choices from the correct era',()=>{
  for(let i=0;i<370;i++){
    const date=addDays('2026-09-01',i), pack=edition(date,inputs);
    assert.ok(valid(pack,date),date);
    assert.equal(new Set(pack.questions.flatMap(q=>q.players.map(p=>p.name))).size,20,date);
    for(const q of pack.questions){
      if(q.kick)assert.ok(todayET(new Date(q.kick))>=date);
      if(q.match)for(const team of q.match.split(' at ')){
        assert.ok(q.players.some(p=>(p.tm==='LA'?'LAR':p.tm)===team));
      }
      if(q.kind==='news'){
        assert.ok(q.context.includes('___')&&q.source.startsWith('https://'));
        assert.ok(q.players.some(p=>p.name===q.focus));
      }
    }
  }
});
test('Only dated reports with a real player and safe source become clues',()=>{
  const date='2026-12-18', player=inputs.slates[2026][10].find(p=>p.pts>14&&p.pos==='QB');
  const item={player:player.name,pos:player.pos,date:'2026-12-17',headline:player.name+' sets a record',tag:'other',url:'https://example.org/story'};
  const pick=story=>edition(date,{...inputs,news:[story]}).questions.find(q=>q.kind==='news');
  const q=pick(item);
  assert.equal(q.focus,item.player);
  assert.equal(q.context,'___ sets a record');
  for(const change of [{date:'2026-12-14'},{date},{date:'2026-12-19'},{url:'javascript:unknown'},{player:'Unknown'}]){
    assert.equal(pick({...item,...change}),undefined);
  }
});
test('Super Bowl questions come from that game and classes use actual pick numbers',()=>{
  const sb=edition('2027-02-14',{...inputs,news:[],fixtures:[]});
  assert.ok(sb.questions.every(q=>q.period.startsWith('Super Bowl')&&q.context.includes(' vs ')));
  const draft=edition('2027-04-30',inputs);
  const picks=draft.questions.filter(q=>q.metric==='pick');
  assert.ok(picks.length>=2);
  for(const q of picks)for(const p of q.players){
    assert.equal(p.value,inputs.drafts[p.yr].find(d=>d.name===p.name&&d.tm===p.tm).pick);
  }
  assert.deepEqual(edition('2026-12-18',inputs),edition('2026-12-18',inputs));
});
