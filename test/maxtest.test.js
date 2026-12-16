'use strict';
/* Max tests (2026-12-16): records keep them, the coach never sees them. */
const {test}=require('node:test'), assert=require('node:assert/strict');
const {load,plain}=require('./harness');
const deq=(a,b,m)=>assert.deepEqual(plain(a),b,m);

async function setup(){
 const r=await load(); const {app,set}=r;
 set('PLAN',app.BEGINNER_PLAN()); set('ACTIVE','bgA'); set('swaps',{}); set('gymSwaps',{}); set('hist',{}); set('prev',{}); set('cur',{});
 set('sessionStart',{}); set('sessionAt',{}); set('PLACE','gym'); set('phases',[]); set('sessions',[]); set('efforts',{});
 return r;
}
const D=n=>new Date(Date.now()-n*864e5).toISOString().slice(0,10);
const S=(w,rs,t)=>rs.map(r=>t?{w,r,t}:{w,r});

test('the coach ignores max sets and test-only sessions; records keep them',async()=>{
 const {app,set}=await setup(); const it=app.day('bgA').items.find(i=>i.ex==='latpulldown');
 const e=app.entryFromSets(S(75,[8,7]).concat(S(90,[2],'max')));
 assert.equal(e.top,90,'a tested max is the heaviest weight lifted that day');
 set('hist',{latpulldown:[Object.assign({date:D(9)},app.entryFromSets(S(75,[9,8]))),
  Object.assign({date:D(5)},e,{sets:S(75,[8,7]).concat(S(90,[2],'max'))}),
  Object.assign({date:D(2)},app.entryFromSets(S(95,[1],'max')),{sets:S(95,[1],'max')})]});
 const c=app.coach('latpulldown',it); assert.equal(c.w,75,'targets come from the 75kg working sets'); assert.notEqual(c.kind,'up');
 assert.ok(!/90|95/.test(c.why||''),c.why);
 assert.equal(app.coachHist(app.hist.latpulldown).length,2,'the test-only day is not a session to the coach');
 assert.equal(app.sinceJump('latpulldown').w,75);
 deq(app.testsOf('latpulldown').map(t=>[t.w,t.r]),[[90,2],[95,1]]);
 assert.equal(app.bestTest('latpulldown').w,95); assert.equal(app.lastTestW('latpulldown'),95);
 assert.equal(app.bestOf('latpulldown'),95,'heaviest-weight record includes tests');
 assert.ok(app.testLine('latpulldown').includes('Tested max: <b>95kg × 1</b>'));
});

test('a MAX row: prefills the last test, skips carry and targets, saves as t:max, cleared after',async()=>{
 const {app,set,tick}=await setup(); const d=app.day('bgA'), it=d.items.find(i=>i.ex==='latpulldown'), wu=app.wuOf(it);
 set('hist',{latpulldown:[{date:D(5),top:90,reps:2,vol:0,sets:S(75,[8,7]).concat(S(90,[2],'max'))}]});
 assert.ok(app.addMaxRow(it)); const n=wu+app.repsFor(it).length;
 const m=app.slot('bgA','latpulldown',n,'max'); assert.equal(m.t,'max'); assert.equal(m.w,'90'); assert.equal(m.r,'');
 const y=app.slot('bgA','latpulldown',wu); y.w='77.5'; y.r='8'; y.rt=true; y.done=true; app.stampSet(y,'latpulldown',null);
 app.carryWeight('bgA','latpulldown',wu,n+1); assert.equal(app.cur.bgA.latpulldown[n].w,'90','carry stops at a max row');
 m.w='92.5'; m.r='1'; m.rt=true; m.done=true; app.stampSet(m,'latpulldown',null);
 assert.equal(app.carryWeight('bgA','latpulldown',n,n+1).length,0,'nothing carries from a max set');
 assert.equal(app.setNudge(it,app.cur.bgA.latpulldown,n),null);
 /* + Set while a max row exists keeps the max slot after the working sets */
 const n0=app.repsFor(it).length; app.addSet(it); app.shiftMaxSlots('bgA',it,n0,app.repsFor(it).length);
 assert.equal(app.cur.bgA.latpulldown[wu+app.repsFor(it).length].t,'max');
 set('sessionStart',{bgA:Date.now()}); await app.doNewSession('bgA'); await tick();
 const h=app.hist.latpulldown[1]; assert.ok(h.sets.some(s=>s.t==='max'&&s.w===92.5));
 assert.equal(it.maxAdd,undefined,'the MAX row was for today only');
 assert.equal(app.coach('latpulldown',it).w,77.5);
});

test('past tests: found, confirmed, marked; the coach target drops back to working weight',async()=>{
 const {app,set}=await setup(); const it=app.day('bgA').items.find(i=>i.ex==='latpulldown');
 set('hist',{latpulldown:[{date:D(9),top:75,reps:9,vol:0,sets:S(75,[9,8])},{date:D(3),top:90,reps:2,vol:0,sets:S(75,[8,7]).concat(S(90,[2]))}],
  dbcurl:[{date:D(3),top:14,reps:6,vol:0,sets:S(12,[10,10]).concat(S(14,[6]))}]});
 assert.equal(app.coach('latpulldown',it).w,90,'before: the single drives the target (the bug)');
 const P=app.pastTests(); deq(P.map(c=>[c.k,c.w,c.r,c.base]),[['latpulldown',90,2,75]],'14 x 6 is not a test');
 assert.ok(app.pastTestsCard().includes('90kg × 2'));
 assert.equal(await app.markTests(P),1);
 assert.equal(app.hist.latpulldown[1].sets[2].t,'max'); assert.equal(app.hist.latpulldown[1].top,90);
 assert.equal(app.coach('latpulldown',it).w,75,'after: back to working weight');
 deq(app.pastTests(),[]); assert.equal(app.pastTestsCard(),'');
});

test('weekly set counts and the summary leave max sets out',async()=>{
 const {app,set}=await setup();
 set('hist',{latpulldown:[{date:D(1),top:90,reps:2,vol:0,sets:S(75,[8,7]).concat(S(90,[2],'max'))}]});
 const g=app.setsByGroup(D(3),app.addDays(app.today(),1),false); assert.equal(g.back,2);
});

test('past tests: a test-only day is compared with the session before',async()=>{
 const {app,set}=await setup();
 set('hist',{latpulldown:[{date:D(9),top:75,reps:9,vol:0,sets:S(75,[9,8])},{date:D(3),top:90,reps:1,vol:0,sets:S(85,[1]).concat(S(90,[1]))}]});
 deq(app.pastTests().map(c=>[c.w,c.base]).sort(),[[85,75],[90,75]]);
});

test('the "last" hint for working sets never shows a tested max',async()=>{
 const {app,set}=await setup();
 set('hist',{latpulldown:[{date:D(3),top:90,reps:2,vol:0,sets:S(75,[8,7]).concat(S(90,[2],'max'))}]});
 assert.equal(app.lastW('bgA','latpulldown',1),75,'from history: the working top');
 set('prev',{bgA:{latpulldown:[{w:'40',r:'8',t:'warm'},{w:'90',r:'1',done:true,t:'max'},{w:'75',r:'8',done:true}],_keys:{latpulldown:'latpulldown'},_date:D(3),_at:'gym'}});
 assert.equal(app.lastW('bgA','latpulldown',1),null,'a working row that held a max last time gets no max hint');
 assert.equal(app.lastW('bgA','latpulldown',2),'75');
});
