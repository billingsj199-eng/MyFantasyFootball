'use strict';
const assert=require('node:assert/strict');
global.window=global;
global.SIM_OWN_MODEL=false;
require('./engine.js');
const E=SimEngine, sum=a=>a.reduce((s,v)=>s+v,0);
for (const p of ['RB','WR','TE']) {
  for (const mu of [0.5,2,4,6.99,7,13,21]) {
    const draws=Float64Array.from({length:1000},(_,i)=>mu*(i+.5)/500);
    const total=sum(draws);
    const z=E.calibrateWeekRange(draws,mu,p,16);
    assert(Math.abs(sum(draws)-total)<1e-8);
    assert(draws.every((x,i)=>Number.isFinite(x)&&x>=0&&(!i||draws[i-1]<=x)));
    assert.equal(z,draws.filter(x=>x===0).length/draws.length);
    if (mu<=4) assert(z>.05);
  }
}
for (const [p,w,n] of [['QB',16,1000],['K',16,1000],['DST',16,1000],['TE',14,1000],['RB',16,1]]) {
  const x=Float64Array.from({length:n},(_,i)=>i*.01),before=x.slice();
  assert.equal(E.calibrateWeekRange(x,4,p,w),null);
  assert.deepEqual(x,before);
}
console.log('Weekly range, eligibility and mean-preservation checks passed.');
