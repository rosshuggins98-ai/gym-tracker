'use strict';
/* Clearing retired plans' cur/prev (2026-12-01), tested on Ross's real
   backup of 1 Dec: old days go, the plan's and routines' days stay, history
   is untouched. */
const {test}=require('node:test'), assert=require('node:assert/strict');
const fs=require('node:fs'), path=require('node:path');
const {load,plain}=require('./harness');
const deq=(a,b,m)=>assert.deepEqual(plain(a),b,m);

function backup(){ return {app:'gym-tracker',version:4,
 plan:{name:'P',days:[{id:'bgA',name:'Workout A',tag:'x',items:[{ex:'dbbench',sets:3,reps:[10,10,10]},{ex:'rdl',sets:3,reps:[8,8,8]}]}]},
 cur:{push:{bench:[{w:'50',r:'13',done:true}]},fbA:{squat:[{w:'150',r:'10'}]},bgA:{dbbench:[{w:'28',r:'9'}],legext:[{w:''}],pecdeck:[{w:'65',r:'10',done:true}]},rt1:{x:[{w:'1'}]}},
 prev:{push:{bench:[{w:'50',r:'13',done:true}],_date:'2026-09-10'},bgA:{dbbench:[{w:'28',r:'9',done:true}],legext:[{w:'95',r:'10',done:true}],_date:'2026-12-01'},rt1:{}},
 warm:{push:'2026-09-10',bgA:'2026-12-01'},
 routines:[{id:'r1',label:'Old',days:[{id:'rt1',name:'R',items:[]}]}],
 history:{dbbench:[{date:'2026-12-01',top:28,reps:9}],bench:[{date:'2026-09-10',top:50,reps:13}]}}; }

test('retired days go; plan and routine days stay; history untouched',async()=>{
 const {app,ctx}=await load(); ctx.window.__imp=backup(); await app.applyImport();
 deq(Object.keys(app.cur).sort(),['bgA','rt1']); deq(Object.keys(app.prev).sort(),['bgA','rt1']); deq(Object.keys(app.warmDone),['bgA']);
 assert.equal(app.cur.bgA.legext,undefined,'an unticked prefill for a lift not in the day goes');
 assert.ok(app.cur.bgA.pecdeck&&app.cur.bgA.dbbench,'a ticked set on a lift not in the day stays, and planned lifts stay');
 assert.equal(app.prev.bgA.legext[0].w,'95','prev keeps lifts not in the day (last-time hints across days)');
 deq(Object.keys(app.hist).sort(),['bench','dbbench']); assert.equal(app.lastSrc('bgA','dbbench').sets[0].w,'28');
 assert.equal(app.pruneDays(),0,'a second run changes nothing');
});

test("Ross's 1 Dec backup: the old plans' data is cleared and nothing in history changes",async()=>{
 const f=process.env.GT_BACKUP; if(!f||!fs.existsSync(f)) return;
 const b=JSON.parse(fs.readFileSync(f,'utf8'));
 const {app,ctx}=await load(); ctx.window.__imp=JSON.parse(JSON.stringify(b)); await app.applyImport();
 deq(Object.keys(app.cur).sort(),['bgA','bgB','bgC']); deq(Object.keys(app.prev).sort(),['bgA','bgB','bgC']);
 assert.equal(JSON.stringify(plain(app.hist)).length>0,true);
 const n=e=>Object.values(e).reduce((s,a)=>s+a.length,0); assert.equal(n(plain(app.hist)),n(b.history),'every history entry kept');
 const before=JSON.stringify(b.cur).length+JSON.stringify(b.prev).length, after=JSON.stringify(plain(app.cur)).length+JSON.stringify(plain(app.prev)).length;
 console.log('cur+prev bytes',before,'->',after);
});
