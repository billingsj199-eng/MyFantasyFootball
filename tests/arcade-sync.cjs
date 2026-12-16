// From the Firebase project root run this file via firebase emulators:exec
// --project demo-mff --only auth,firestore with the site's firestore.rules.
// Uses real compat clients in two separate browser storage partitions.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium, expect } = require('@playwright/test');
const {FIRESTORE_EMULATOR_HOST:db,FIREBASE_AUTH_EMULATOR_HOST:auth} = process.env;
for (const host of [db,auth]) assert.match(host||'',/^(127\.0\.0\.1|localhost):\d+$/);
const source = name=>fs.readFileSync(path.resolve(__dirname,'..',name),'utf8');
const html = source('index.html'), app=source('app.js');
const markup=html.slice(html.indexOf('<div class="arc-tools">'),html.indexOf('<!-- Fantasy Game Sub-page -->'));
const script=app.slice(app.indexOf('window.MffArcade ='),app.indexOf('// === GUESS WHO — Daily Player'));
const password = require('node:crypto').randomBytes(16).toString('hex');
const email='test-'+Date.now()+'@example.test';
const signIn=(p,create=false,other=false)=>p.evaluate(async ({email,password,create})=>{
  const client=firebase.auth();
  const result=await client[create?'createUserWithEmailAndPassword':'signInWithEmailAndPassword'](email,password);
  return result.user.uid;
},{email:other?'other-'+email:email,password,create});
const wait=(p,xp)=>Promise.all([
  expect(p.locator('#arcXp')).toHaveText(xp+' XP',{timeout:15000}),
  expect(p.locator('#arcSync')).toHaveText('Synced to account',{timeout:15000})
]);
const finish=(p,id,won=false,perfect=false)=>p.evaluate(({id,won,perfect})=>{
  const root=document.createElement('div');
  MffArcade.finish(root,id,7,'Test round',won,perfect);
},{id,won,perfect});
async function open(browser,width) {
  const p=await browser.newPage({viewport:{width,height:900}});
  p.on('pageerror',err=>console.error(err.message));
  const server=require('node:http').createServer((req,res)=>{
    res.setHeader('Content-Type','text/html');
    res.end('<div id="pageGames"></div>'+markup+'<div id="arcDailyList"></div>');
  });
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const base='http://127.0.0.1:'+server.address().port;
  await p.route('**/*',r=>{
    const u=new URL(r.request().url());
    if(u.origin===base) return r.continue();
    if(['www.gstatic.com',db,auth].includes(u.host)) return r.continue();
    return r.abort();
  });
  try { await p.goto(base+'/?gday=blindrank'); } finally { server.close(); }
  for(const sdk of ['app','auth','firestore']) await p.addScriptTag({url:'https://www.gstatic.com/firebasejs/10.12.2/firebase-'+sdk+'-compat.js'});
  await p.evaluate(({db,auth})=>{
    firebase.initializeApp({projectId:'demo-mff',apiKey:'demo-key',appId:'1:123:web:demo'});
    firebase.auth().useEmulator('http://'+auth,{disableWarnings:true});
    const [host,port]=db.split(':');
    firebase.firestore().useEmulator(host,Number(port));
    window._whenFirebaseReady=cb=>cb();
  },{db,auth});
  return p;
}
(async()=>{
 const browser=await chromium.launch({channel:'chrome'});
 try {
   const [phone,desktop]=await Promise.all([open(browser,375),open(browser,1440)]);
   await phone.evaluate(()=>localStorage.setItem('mff_arc_profile',JSON.stringify({
     xp:90,wins:8,perfect:0,dates:2,last:'2026-01-01',best:{clock:45,connections:65}
   })));
   await Promise.all([phone,desktop].map(p=>p.addScriptTag({content:script})));
   const uid=await signIn(phone,true);
   await wait(phone,90);
   assert.equal(await signIn(desktop),uid);
   await wait(desktop,90);
   console.log('Guest import and restore passed');
   await Promise.all([finish(phone,'careerpath',true),finish(desktop,'draftbattle',true,true)]);
   await Promise.all([wait(phone,150),wait(desktop,150)]);
   await expect(phone.locator('#arcLevel')).toContainText('Lv 2');
   await expect(desktop.locator('#arcUnlocks')).toContainText('4 / 5');
   await Promise.all([phone,desktop].map(p=>p.context().setOffline(true)));
   await Promise.all([finish(phone,'blindrank',true),finish(desktop,'blindrank',true)]);
   await Promise.all([phone,desktop].map(p=>p.context().setOffline(false)));
   await Promise.all([wait(phone,170),wait(desktop,170)]);
   await expect(desktop.locator('#arcUnlocks')).toContainText('5 / 5');
   await expect(desktop.locator('#arcDailyList a').first()).toContainText('✓');
   console.log('Concurrent games, levels, badges and daily deduplication passed');
   await phone.context().setOffline(true);
   await finish(phone,'clock');
   await expect(phone.locator('#arcXp')).toHaveText('175 XP');
   await finish(desktop,'higherlower',true);
   await wait(desktop,190);
   await phone.context().setOffline(false);
   await Promise.all([wait(phone,195),wait(desktop,195)]);
   console.log('Offline progress merged with simultaneous online play');
   await phone.evaluate(()=>firebase.auth().signOut());
   await expect(phone.locator('#arcXp')).toHaveText('0 XP');
   await signIn(phone,true,true);
   await wait(phone,0);
   const access=await phone.evaluate(async uid=>{
     try {await firebase.firestore().doc('users/'+uid+'/data/arcade').get({source:'server'});return 'allowed';}
     catch(e){return e.code;}
   },uid);
   assert.equal(access,'permission-denied');
   await phone.evaluate(()=>firebase.auth().signOut());
   await signIn(phone);
   await wait(phone,195);
   console.log('Sign-out, account isolation, owner-only access and re-login passed');
 } finally {await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
