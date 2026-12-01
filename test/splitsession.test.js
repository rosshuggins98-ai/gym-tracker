'use strict';
/* One Finish for a gym session finished off at home (2026-12-01). */
const {test}=require('node:test'), assert=require('node:assert/strict');
const {load,plain}=require('./harness');
const deq=(a,b,m)=>assert.deepEqual(plain(a),b,m);

async function setup(){
 const r=await load(); const {app,set}=r;
 set('PLAN',app.BEGINNER_PLAN()); set('ACTIVE','bgA'); set('swaps',{goblet:'Leg Press',dbcurl:'Cable Curl'}); set('gymSwaps',{goblet:'Leg Press',dbcurl:'Cable Curl'});
 set('hist',{}); set('prev',{}); set('cur',{}); set('sessionStart',{}); set('sessionAt',{}); set('PLACE','gym'); set('phases',[]); set('sessions',[]);
 return r;
}
/* tick a set the way the card does: weight, reps, done, stamped */
function tick(app,exId,i,w,r,warm){ const y=app.slot('bgA',exId,i); y.w=String(w); y.r=String(r); y.rt=true; if(warm) y.t='warm';
 y.done=true; app.stampSet(y,exId,app.curAlt('bgA',exId)); app.noteTick('bgA'); }

test('gym lifts, tap Home, home lifts, one Finish: each saved under its own exercise and place',async()=>{
 const {app,tick:flush}=await setup(); const td=app.today();
 const wu=it=>app.wuOf(app.day('bgA').items.find(i=>i.ex===it));
 tick(app,'latpulldown',wu('latpulldown'),70,8); tick(app,'latpulldown',wu('latpulldown')+1,70,8);
 tick(app,'goblet',wu('goblet'),150,10); tick(app,'goblet',wu('goblet')+1,150,9);
 assert.equal(app.curAlt('bgA','goblet'),'Leg Press');
 await app.setPlace('home');
 assert.equal(app.curAlt('bgA','goblet'),'Leg Press','a started lift keeps its exercise after Home');
 assert.notEqual(app.curAlt('bgA','dbcurl'),'Cable Curl','an unstarted lift follows the home kit');
 const homeCurl=app.curAlt('bgA','dbcurl');
 tick(app,'dbcurl',0,12,12); tick(app,'dbcurl',1,12,10);
 const S=app.summarise(app.day('bgA')); assert.match(S.day,/gym, then home/);
 await app.doNewSession('bgA'); await flush();
 assert.equal(app.hist.goblet,undefined,'leg press is not saved as goblet squats');
 assert.equal(app.hist.legpress[0].top,150); assert.equal(app.hist.legpress[0].at,'gym');
 assert.equal(app.hist.latpulldown[0].at,'gym');
 const ck=app.hkey('dbcurl',homeCurl); assert.equal(app.hist[ck][0].top,12); assert.equal(app.hist[ck][0].at,'home');
 assert.equal(app.hist.cablecurl,undefined);
 assert.equal(app.sessions.length,1); const s=app.sessions[0];
 assert.equal(s.date,td); assert.equal(s.day,'bgA'); assert.equal(s.at,'both'); assert.equal(s.sets,6);
 deq(s.lifts.slice().sort(),[ck,'latpulldown','legpress'].sort()); assert.ok(s.start&&s.end&&s.end>=s.start);
 assert.equal(app.prev.bgA._keys.goblet,'legpress'); assert.equal(app.prev.bgA._ats.goblet,'gym'); assert.equal(app.prev.bgA._ats.dbcurl,'home');
 assert.equal(app.calDays()[td],'both'); assert.ok(app.calDetail(td).includes('Workout A · gym + home'),app.calDetail(td));
});

test('one lift split across places is one entry per place-group, filed by its key',async()=>{
 const {app,tick:flush}=await setup();
 const wu=app.wuOf(app.day('bgA').items.find(i=>i.ex==='dbbench'));
 tick(app,'dbbench',wu,28,9); await app.setPlace('home'); tick(app,'dbbench',wu+1,28,8);
 const G=app.setGroups(app.cur.bgA.dbbench,'dbbench',app.swaps,'home');
 deq(G.map(g=>[g.k,g.at,g.slots.length]),[['dbbench','gym',1],['dbbench','home',1]]);
 await app.doNewSession('bgA'); await flush();
 assert.equal(app.hist.dbbench.length,1,'one entry per lift per date'); assert.equal(app.hist.dbbench[0].sets.length,2);
});

test('sets ticked before this build (no stamp) save as before',async()=>{
 const {app,set,tick:flush}=await setup();
 set('cur',{bgA:{goblet:[{w:'150',r:'10',done:true},{w:'150',r:'9',done:true}]}}); set('sessionStart',{bgA:Date.now()});
 await app.doNewSession('bgA'); await flush();
 assert.equal(app.hist.legpress[0].at,'gym'); assert.equal(app.sessions[0].at,'gym');
});

test('unticking clears the stamp; the session log is in backups',async()=>{
 const {app}=await setup();
 const y=app.slot('bgA','dbbench',1); y.w='28'; y.r='9'; y.done=true; app.stampSet(y,'dbbench',null);
 assert.equal(y.k,'dbbench'); assert.equal(y.at,'gym'); app.unstampSet(y); assert.equal(y.k,undefined);
 app.sessions.push({date:'2026-12-01',day:'bgA',name:'Workout A',at:'both',start:1,end:2,sets:6,lifts:['legpress']});
 const b=JSON.parse(JSON.stringify(app.backup())); assert.equal(b.sessions.length,1);
 const r2=await load(); r2.ctx.window.__imp=JSON.parse(JSON.stringify(b)); await r2.app.applyImport(); assert.equal(r2.app.sessions.length,1);
 const r3=await load(); delete b.sessions; r3.ctx.window.__imp=b; await r3.app.applyImport(); deq(r3.app.sessions,[]);
});
