"use strict";
const {test} = require("node:test");
const assert = require("node:assert/strict");
const {createFeed} = require("./live_nfl");

function board(state, week, score = 0) {
  const competitors = ["home","away"].map((homeAway,i)=>({
    homeAway, score: i?0:score, team:{abbreviation:i?"MIN":"DET"},
  }));
  const status = {period:1, displayClock:"03:23", type:{state}};
  return {week:{number:week}, season:{year:2026,type:2}, events:[
    {date:"2026-12-20T18:00:00Z", competitions:[{status,competitors}]},
  ]};
}

test("shares requests, changes scores, preserves zero and negative fantasy points",async()=>{
  let t=1000, score=0, boards=0, pulls=0;
  const feed=createFeed(async url=>{
    if(url.includes("scoreboard")) { boards++; return board("in",15,score); }
    pulls++;
    return [{player:{position:"WR",first_name:"Example",last_name:"Receiver"},stats:{pts_ppr:0,pts_std:-1}},
      {player_id:"DET",player:{position:"DEF"},stats:{pts_ppr:5}}];
  },()=>t);
  const [a,b]=await Promise.all([feed(),feed()]);
  assert.equal(a.at,b.at);
  assert.equal(boards,1);
  assert.equal(a.points[0].ppr,0);
  assert.equal(a.points[0].std,-1);
  assert.equal(a.points[1].name,"DEF:DET");
  t+=30000;
  score=7;
  assert.equal((await feed()).events[0].competitions[0].competitors[0].score,7);
  assert.equal(pulls,1);
  t+=30000;
  await feed();
  assert.equal(pulls,2);
});

test("never borrows points between weeks and still shows scores if stats fail",async()=>{
  let t=1000, week=14;
  const feed=createFeed(async url=>{
    if(url.includes("scoreboard")) return board("in",week);
    if(week===14) return [{player_id:"MIN",player:{position:"DEF"},stats:{pts_ppr:9}}];
    throw Error("No stats");
  },()=>t);
  assert.equal((await feed()).points[0].ppr,9);
  t+=60000;
  week=15;
  const b=await feed();
  assert.equal(b.points,undefined);
  assert.equal(b.week.number,15);
});
test("pregame skips stats and wrong-season or empty results are rejected", async()=>{
  const feed=createFeed(async()=>board("pre",15));
  assert.equal((await feed()).points,undefined);
  await assert.rejects(createFeed(async()=>board("pre",22))());
  await assert.rejects(createFeed(async()=>({...board("pre",15),events:[]}))());
});
