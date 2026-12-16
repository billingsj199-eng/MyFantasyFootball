'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {assess}=require('./tnf-check.cjs');

function report() {
  const devices=['desktop','phone'];
  const browsers=devices.map(device=>({device,errors:[],feed:[1,2,3].map(()=>({http:200,week:15}))}));
  const samples=[0,78000,158000].map(time=>{
    const now=Date.UTC(2026,11,18,1,45)+time;
    const screens=devices.map(device=>({
      device,now,phase:'in',week:15,scoreAt:now-20000,pointsAt:now-35000,visible:true,fits:true,
      overflow:0,expanded:true,clock:'Q1 4:02 −',feedTag:'Q1 4:02',score:'SF 7 @ LAC 3',expected:'SF 7 @ LAC 3',
      fmt:'ppr',rows:[{name:'Receiver Jr.',text:'4.3 pts'},{name:'Runner',text:'0.0 pts'}]
    }));
    return {screens,refs:{nfl:{scores:{SF:7,LAC:3},phase:'in',period:1,clock:'3:59'},
      fantasy:[{name:'Receiver',ppr:4.26},{name:'Runner',ppr:0}]}};
  });
  return {browsers,samples};
}

test('No scoring change or stopped game clock alone is not a failure',()=>{
  const r=report();
  assert.deepEqual(assess(r),[]);
  assert.equal(r.notes.length,2);
});
test('Both feed timestamps must advance during play',()=>{
  const r=report();
  for(const s of r.samples) {
    s.screens[0].scoreAt=1;
    s.screens[1].pointsAt=2;
  }
  const flags=assess(r).join('\n');
  assert.match(flags,/desktop .*scoreboard did not refresh/);
  assert.match(flags,/phone .*fantasy feed did not refresh/);
});
test('Wrong scores, quarter, projected points and clipped rows get flagged',()=>{
  const r=report();
  const screen=r.samples.at(-1).screens[0];
  screen.score='SF 3 @ LAC 7';
  screen.clock='Q2 4:02 −';
  screen.rows[0]={name:'Receiver',text:'4.3 proj',clipped:true};
  const flags=assess(r).join('\n');
  for(const re of [/differs from ESPN/,/period or clock/,/points differ from Sleeper/,/clipped/,/between screens/])assert.match(flags,re);
});
test('A real delay can resolve on a subsequent sample',()=>{
  const r=report();
  r.samples.at(-1).refs.fantasy[0].ppr=6.2;
  assert.match(assess(r).join(' '),/points differ/);
  for(const screen of r.samples.at(-1).screens)screen.rows[0].text='6.2 pts';
  assert.deepEqual(assess(r),[]);
});
test('A final game does not require the clock to keep moving',()=>{
  const r=report();
  r.samples=r.samples.slice(-1);
  r.samples[0].refs.nfl.phase='post';
  for(const screen of r.samples[0].screens)Object.assign(screen,{phase:'post',feedTag:'FINAL',clock:'FINAL −'});
  assert.deepEqual(assess(r),[]);
});
