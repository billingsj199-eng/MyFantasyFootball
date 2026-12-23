// Run against the local Firestore emulator only. Requires firebase and @firebase/rules-unit-testing.
// Who can read the 2027 Redraft board: the free copy = everyone, the full copy = premium and Jack,
// his own files = Jack. Nobody writes the copies from a browser.
const {initializeTestEnvironment,assertFails,assertSucceeds}=require('@firebase/rules-unit-testing');
const {doc,getDoc,getDocs,collection,setDoc,deleteDoc,setLogLevel}=require('firebase/firestore');
const fs=require('node:fs'), path=require('node:path');
(async()=>{
 setLogLevel('silent');
 const env=await initializeTestEnvironment({projectId:'demo-redraft-rules',firestore:{host:'127.0.0.1',port:8934,
   rules:fs.readFileSync(path.join(__dirname,'..','firestore.rules'),'utf8')}});
 try{
  const soon=Date.now()+864e5, past=Date.now()-864e5, mail=(email,verified=true)=>({email,email_verified:verified});
  await env.withSecurityRulesDisabled(async c=>{
    const db=c.firestore(), put=(p,d)=>setDoc(doc(db,p),d);
    await Promise.all([put('rankings_2027/free',{csv:'a'}),put('rankings_2027/full',{csv:'b'}),put('rankings_2027/other',{csv:'c'}),
      put('admin_sims/rankings_2027',{csv:'d'}),put('admin_sims/jacks_2027',{data:'e'}),
      put('users/member',{premium:{status:'active',currentPeriodEnd:soon}}),put('users/lapsed',{premium:{status:'active',currentPeriodEnd:past}}),
      put('users/canceled',{premium:{status:'canceled',currentPeriodEnd:soon}}),put('users/plain',{}),
      put('gifted_premium/gift_example_com',{expires:soon}),put('gifted_premium/old_example_com',{expires:past})]);
  });
  const who=(uid,token)=>(uid ? env.authenticatedContext(uid,token) : env.unauthenticatedContext()).firestore();
  const people={
    guest:[who(),false], plain:[who('plain',mail('plain@example.com')),false], noRecord:[who('new',mail('new@example.com')),false],
    lapsed:[who('lapsed',mail('lapsed@example.com')),false], canceled:[who('canceled',mail('canceled@example.com')),false],
    oldGift:[who('g2',mail('old@example.com')),false], unverifiedGift:[who('g3',mail('gift@example.com',false)),false],
    unverifiedJack:[who('j2',mail('billingsj199@gmail.com',false)),false],
    member:[who('member',mail('member@example.com')),true], gift:[who('g1',mail('gift@example.com')),true],
    jack:[who('jack',mail('billingsj199@gmail.com')),true]
  };
  for(const [name,[db,full]] of Object.entries(people)){
    const read=p=>getDoc(doc(db,p)), tell=e=>{throw Error(name+': '+e.message);};
    await assertSucceeds(read('rankings_2027/free')).catch(tell);
    await (full?assertSucceeds:assertFails)(read('rankings_2027/full')).catch(tell);
    await assertFails(read('rankings_2027/other')).catch(tell);
    await assertFails(getDocs(collection(db,'rankings_2027'))).catch(tell);
    for(const p of ['admin_sims/rankings_2027','admin_sims/jacks_2027']) await (name==='jack'?assertSucceeds:assertFails)(read(p)).catch(tell);
    for(const p of ['free','full','new']){
      await assertFails(setDoc(doc(db,'rankings_2027/'+p),{csv:'mine'})).catch(tell);
      await assertFails(deleteDoc(doc(db,'rankings_2027/'+p))).catch(tell);
    }
  }
  console.log('2027 board rules passed for '+Object.keys(people).length+' kinds of visitor: free copy for everyone, full copy for premium and Jack, private files for Jack, no writes.');
 }finally{await env.cleanup()}
})().catch(e=>{console.error(e);process.exitCode=1});
