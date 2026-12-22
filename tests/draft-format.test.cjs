// Run with node --test tests/draft-format.test.cjs
const {test}=require('node:test');
const assert=require('node:assert/strict');
const f=require('../draft-format.js');

function data(){
  const rows=[];
  for(const [pos,pts,rec] of [['QB',350,0],['RB',280,30],['WR',260,80],['TE',180,60]]){
    for(let i=0;i<80;i++){
      const total=pts-i*2,fmt=x=>({total:x,p10:x*.45,p90:x*1.4});
      rows.push({name:pos+i,pos,passTDs:pos==='QB'?22:0,tilt:(i%7)-3,games:10+i%6,
        formats:{std:fmt(total-rec/2),half:fmt(total),ppr:fmt(total+rec/2)}});
    }
  }
  return rows;
}
test('league lineup and exact scoring, including zero PPR',()=>{
  const s=f.fromLeague({teams:Array(10).fill({}),format:{bestBall:true,ppr:0,passTd:6,tep:1,
    rosterPositions:['QB','RB','WR','TE','FLEX','SUPER_FLEX','REC_FLEX','WRRB_FLEX','BN','BN','IR','TAXI','DEF','K']}});
  assert.equal(s.teams,10);assert.equal(s.BN,2);assert.equal(s.SF,1);assert.equal(f.starters(s),8);
  assert.equal(s.bb,true);assert.equal(s.ppr,0);
  const {players}=f.price(data(),s,false);
  const total=n=>players.find(p=>p.name===n).total;
  assert.equal(total('QB0'),394);assert.equal(total('WR0'),220);assert.equal(total('TE0'),210);
});
test('flex, superflex, team count and slot eligibility affect replacement',()=>{
  const value=(s,n)=>f.price(data(),f.settings(s),false).players.find(p=>p.name===n)?.vor;
  assert.equal(value({},'QB0'),24);assert.equal(value({teams:10},'QB0'),20);
  assert.equal(value({SF:1},'QB0'),48);
  assert.equal(value({FLEX:0},'WR0'),72);
  assert.ok(value({FLEX:2},'RB0')>value({FLEX:0},'RB0'));
  assert.equal(value({TE:0,FLEX:0},'TE0'),undefined);
  assert.ok(value({TE:0,FLEX:1},'TE0')<0);
});
test('smooth pick weight adapts to roster size',()=>{
  assert.equal(f.weight(96,f.standard),.5);
  assert.equal(f.weight(108,f.bbm),.5);
  assert.ok(f.weight(96,f.bbm)<.5);
  for(let i=1;i<=216;i++){
    const step=f.weight(i+1,f.bbm)-f.weight(i,f.bbm);
    assert.ok(step>0&&step<.01);
  }
});
test('curve does not change the input, duplicate players or charge redraft for BBM',()=>{
  const rows=data(),base=JSON.stringify(rows);
  const calc=s=>f.order(f.price(rows,s,false),s,'curve');
  const best=calc(f.bbm),manual=calc({...f.bbm,bb:false});
  assert.equal(JSON.stringify(rows),base);
  assert.equal(new Set(best.map(x=>x.r.name)).size,rows.length);
  assert.ok(manual.every(x=>x.r.coverage===0));
  assert.ok(best.some(x=>x.r.coverage>0));
  assert.ok(best.every(x=>Math.abs(x.r.coverage)<2));
  assert.ok(best.every(x=>['RB','WR'].includes(x.r.pos)||x.r.coverage===0));
  assert.deepEqual(calc(f.bbm),best);
});
test('legacy, invalid, and unsupported data do not fabricate points',()=>{
  assert.ok(f.price(data(),f.settings({QB:0,RB:0,TE:0,WR:0,FLEX:0}),false).error);
  const rows=data();rows[0].formats.ppr=null;
  assert.ok(f.price(rows,f.settings({ppr:1}),false).error);
  assert.equal(f.fromLeague({platform:'Underdog'}).ppr,.5);
});
