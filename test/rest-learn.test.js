'use strict';
/* Learned rest (2026-12-20): the timer uses how long Ross actually rests. */
const {test}=require('node:test'), assert=require('node:assert/strict');
const {load,plain}=require('./harness');
const T0=Date.UTC(2026,11,1,10,0,0);
const sess=(date,t0,gaps,r)=>{ let t=t0; const sets=[{w:50,r:10,t:'warm',ts:t}];
 t+=60e3; sets.push({w:80,r,ts:t}); gaps.forEach(g=>{ t+=g*1000; sets.push({w:80,r,ts:t}); });
 return {date,top:80,reps:r,vol:0,sets}; };

test('median of recent working-set rests, less the set itself, rounded to 15s',async()=>{
 const {app,set}=await load();
 // gaps 160s with 10 reps -> 130s rest
 set('hist',{legpress:[sess('2026-12-01',T0,[160,160],10),sess('2026-12-03',T0+2*864e5,[160,170],10)]});
 const L=app.learnedRest('legpress'); assert.equal(L.n,4); assert.equal(L.sec,135);
});
test('needs 4 rests over 2 sessions; ignores long breaks and warm-ups',async()=>{
 const {app,set}=await load();
 set('hist',{legpress:[sess('2026-12-01',T0,[160,160,160,900],10)]});
 assert.equal(app.learnedRest('legpress'),null,'one session is not enough');
 set('hist',{legpress:[sess('2026-12-01',T0,[160,900],10),sess('2026-12-03',T0,[160],10)]});
 assert.equal(app.learnedRest('legpress'),null,'only 2 usable rests');
 set('hist',{legpress:[{date:'2026-11-01',top:80,reps:10,sets:[{w:80,r:10},{w:80,r:10}]}]});
 assert.equal(app.learnedRest('legpress'),null,'old sets have no times');
});
test('a tick records its time and it reaches history; rest uses it',async()=>{
 const {app,set}=await load();
 const y={w:'80',r:'10',done:true}; app.stampSet(y,'legpress',null); assert.ok(y.ts>0);
 assert.equal(plain(app.doneSets([y]))[0].ts,y.ts);
 app.unstampSet(y); assert.equal(y.ts,undefined);
 set('PLAN',{days:[{id:'A',name:'A',items:[{ex:'legpress',sets:3,reps:[10,10,10],rest:90}]}]});
 const d=app.PLAN.days[0];
 assert.equal(app.restAfter(d,0),90,'no data: plan rest');
 set('hist',{legpress:[sess('2026-12-01',T0,[160,160],10),sess('2026-12-03',T0,[160,160],10)]});
 assert.equal(app.restAfter(d,0),135,'learned rest');
});
