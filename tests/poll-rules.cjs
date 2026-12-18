// Run against the local Firestore emulator only. Requires firebase and @firebase/rules-unit-testing.
const {initializeTestEnvironment,assertFails,assertSucceeds}=require('@firebase/rules-unit-testing');
const {doc,getDoc,collection,getDocs,updateDoc,setDoc,serverTimestamp,increment,writeBatch,deleteDoc,setLogLevel}=require('firebase/firestore');
const assert=require('node:assert/strict');
const fs=require('node:fs');
(async()=>{
 setLogLevel('silent');
 const env=await initializeTestEnvironment({projectId:'demo-mff-quiz',firestore:{host:'127.0.0.1',port:8934,rules:fs.readFileSync('firestore.rules','utf8')}});
 try{
 const a=env.authenticatedContext('a').firestore(),b=env.authenticatedContext('b').firestore(),g=env.unauthenticatedContext().firestore();
 const id=doc(collection(a,'fan_polls')).id;
 const poll=db=>doc(db,'fan_polls',id);
 const vote=(db,uid)=>doc(poll(db),'ballots',uid);
 const shape={kind:'lineup',format:'PPR',created:serverTimestamp(),options:['One','Two','Three'],counts:Object.fromEntries(Array.from({length:8},(_,i)=>[i,0]))};
 const cast=(db,uid,choice,incrementAt=choice,extra={})=>{
  const batch=writeBatch(db);batch.set(vote(db,uid),{choice});
  batch.update(poll(db),{['counts.'+incrementAt]:increment(1),...extra});return batch.commit();
 };
 await assertFails(setDoc(poll(g),shape));
 for(const bad of [{kind:'trade'},{options:['X','X']},{options:['X']},{options:['','y']},{format:false},{options:['X','y'.repeat(301)]},{counts:{...shape.counts,0:99}},{uid:'a'},{options:Array.from({length:9},(_,i)=>String(i))}]){
   await assertFails(setDoc(poll(a),{...shape,...bad}));
 }
 await assertSucceeds(setDoc(poll(a),shape));
 await assertSucceeds(getDoc(poll(g)));
 await assertFails(getDocs(collection(g,'fan_polls')));
 await assertFails(updateDoc(poll(a),{'counts.0':1}));
 await assertFails(setDoc(vote(a,'a'),{choice:1}));
 await assertFails(cast(g,'a',0));
 await assertFails(cast(a,'b',0));
 await assertFails(cast(a,'a',0,1));
 await assertFails(cast(a,'a',3));
 await assertFails(cast(a,'a',0,0,{'counts.0':10}));
 await assertFails(cast(a,'a',0,0,{'counts.1':1}));
 await assertFails(cast(a,'a',0,0,{format:'Changed'}));
 await assertSucceeds(cast(a,'a',1));
 await assertFails(cast(a,'a',0));
 await assertFails(updateDoc(poll(a),{'counts.1':increment(1)}));
 await assertFails(deleteDoc(vote(a,'a')));
 await assertFails(getDoc(vote(b,'a')));
 await assertFails(getDocs(collection(poll(a),'ballots')));
 await assertSucceeds(getDoc(vote(a,'a')));
 await assertSucceeds(cast(b,'b',1));
 assert.equal((await getDoc(poll(g))).data().counts['1'],2);
 console.log('Poll rules passed for two voters and a guest, including invalid writes, repeat votes and ballot privacy.');
 }finally{await env.cleanup()}
})().catch(e=>{console.error(e);process.exitCode=1});
