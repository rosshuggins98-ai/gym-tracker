'use strict';
/* "Last time" per lift (2026-12-01): a save only replaces the lifts it
   ticked, so a home add-on doesn't wipe the gym session on the same tab. */
const {test}=require('node:test'), assert=require('node:assert/strict');
const {load}=require('./harness');

async function beginner(){
 const r=await load(); const {app,set}=r;
 set('PLAN',app.BEGINNER_PLAN()); set('ACTIVE','bgA'); set('swaps',{}); set('hist',{}); set('prev',{});
 set('cur',{}); set('sessionStart',{}); set('sessionAt',{}); set('PLACE','gym'); set('phases',[]);
 return r;
}

test('gym session then a home add-on on the same tab: gym lifts keep their last time',async()=>{
 const {app,set,tick}=await beginner(); const td=app.today();
 set('cur',{bgA:{dbbench:[{w:'28',r:'9',done:true},{w:'28',r:'8',done:true}],latpulldown:[{w:'70',r:'8',done:true}]}});
 set('sessionStart',{bgA:Date.now()}); await app.doNewSession('bgA'); await tick();
 assert.equal(app.prev.bgA._keys.latpulldown,'latpulldown'); assert.equal(app.prev.bgA._ats.latpulldown,'gym');
 /* at home: an extra shoulder press on Workout A */
 await app.setPlace('home'); app.addExtra(app.day('bgA'),'dbshoulder');
 app.cur.bgA=app.cur.bgA||{}; app.cur.bgA.dbshoulder=[{w:'18',r:'10',done:true},{w:'18',r:'10',done:true}];
 app.sessionStart.bgA=Date.now(); await app.doNewSession('bgA'); await tick();
 const P=app.prev.bgA;
 assert.equal(P.latpulldown[0].w,'70','gym pulldown kept'); assert.equal(P._keys.latpulldown,'latpulldown','not the home pick');
 assert.equal(P._ats.latpulldown,'gym'); assert.equal(P._dates.latpulldown,td);
 assert.equal(P.dbbench[0].w,'28'); assert.equal(P._keys.dbshoulder,'dbshoulder'); assert.equal(P._ats.dbshoulder,'home');
 assert.equal(P._date,td); assert.equal(P._at,'home');
 /* back at the gym, the pulldown hint is the gym session's, not history's top only */
 await app.setPlace('gym');
 const L=app.lastSrc('bgA','latpulldown'); assert.ok(L.sets,'a full set list'); assert.equal(L.sets[0].w,'70');
 assert.equal(app.hist.latpulldown.length,1); assert.equal(app.hist.dbshoulder[0].at,'home');
});

test('a prev saved before per-lift places still works (falls back to _at / _date)',async()=>{
 const {app,set}=await beginner();
 set('hist',{latpulldown:[{date:'2026-11-30',top:65,reps:9,at:'gym'}]});
 set('prev',{bgA:{latpulldown:[{w:'65',r:'9',done:true}],_date:'2026-11-30',_at:'gym',_keys:{latpulldown:'latpulldown'}}});
 assert.equal(app.lastSrc('bgA','latpulldown').sets[0].w,'65');
 set('prev',{bgA:{latpulldown:[{w:'65',r:'9',done:true}],_date:'2026-11-30',_at:'home',_keys:{latpulldown:'latpulldown'}}});
 assert.equal(app.lastSrc('bgA','latpulldown').top,65,'a home prev is skipped at the gym once there is gym history');
});
