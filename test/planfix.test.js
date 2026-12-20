'use strict';
/* 2026-12-20 plan changes, made to the live plan once (not a preset load). */
const {test}=require('node:test'), assert=require('node:assert/strict');
const fs=require('node:fs');
const {load,plain}=require('./harness');
const deq=(a,b,m)=>assert.deepEqual(plain(a),b,m);
const I=(ex,o)=>Object.assign({ex,sets:3,reps:[10,10,10]},o||{});

test('swaps exercises, keeps the person\'s own settings, puts the leg compound second',async()=>{
 const {app}=await load();
 const plan={name:'Mine',days:[
  {id:'A',name:'A',items:[I('dbbench',{rest:120}),I('latpulldown',{rest:105}),I('dbcurl',{reps:[12,12,12],rest:60}),I('legext'),I('rdl',{rest:150,wu:1})]},
  {id:'B',name:'B',items:[I('incline'),I('lateral',{reps:[15,15,15]}),I('hammer',{reps:[12,12,12]}),I('legcurl'),I('squat',{rest:180,wu:1})]},
  {id:'C',name:'C',items:[I('dbbench'),I('dbshoulder',{rest:100,lo:8}),I('legext'),I('legpress',{rest:120,wu:1}),I('pushdown')]}]};
 const sw={goblet:'Leg Press',hammer:'Cable Curl',legpress:'Barbell Squat'};
 const n=app.planFix20Dec(plan,sw); assert.ok(n>0);
 deq(plan.days[0].items.map(i=>i.ex),['dbbench','rdl','latpulldown','preacher','legext'],'RDL second, curl is preacher');
 deq(plan.days[1].items.map(i=>i.ex),['incline','legpress','dbshoulder','preacher','legcurl'],'squat -> leg press, second; lateral -> shoulder press');
 deq(plan.days[2].items.map(i=>i.ex),['dbbench','legpress','dbshoulder','legext','pushdown']);
 const bs=plan.days[1].items.find(i=>i.ex==='dbshoulder'); assert.equal(bs.rest,100,'settings from C\'s shoulder press'); deq(plan.days[1].items.find(i=>i.ex==='dbshoulder').reps,[10,10,10]);
 const lp=plan.days[1].items.find(i=>i.ex==='legpress'); assert.equal(lp.rest,120,'settings from C\'s leg press');
 assert.equal(plan.days[0].items.find(i=>i.ex==='latpulldown').rest,105,'untouched exercises keep their rest');
 deq(sw,{goblet:'Leg Press'},'squat swap and old curl swaps dropped');
 assert.equal(app.planFix20Dec(plan,sw),0,'a second run changes nothing');
});

test('a day that would hold an exercise twice keeps the first',async()=>{
 const {app}=await load();
 const plan={days:[{id:'A',name:'A',items:[I('dbcurl'),I('legpress'),I('hammer')]}]};
 app.planFix20Dec(plan,{}); deq(plan.days[0].items.map(i=>i.ex),['preacher','legpress']);
});

test('runPlanFix: once, keeps the old plan as a routine, history untouched',async()=>{
 const {app,set}=await load();
 set('PLAN',{name:'Mine',days:[{id:'A',name:'A',items:[I('dbbench'),I('lateral'),I('rdl')]}]}); set('routines',[]);
 set('hist',{lateral:[{date:'2026-12-01',top:6,reps:15}]});
 assert.equal(await app.runPlanFix(),true);
 deq(app.PLAN.days[0].items.map(i=>i.ex),['dbbench','rdl','dbshoulder']);
 assert.equal(app.routines[0].label,'Before 20 Dec changes'); deq(app.routines[0].days[0].items.map(i=>i.ex),['dbbench','lateral','rdl']);
 assert.equal(app.hist.lateral.length,1,'history stays with the exercise');
 assert.equal(await app.runPlanFix(),false,'only once');
});

test("Ross's 1 Dec plan",async()=>{
 const f=process.env.GT_BACKUP; if(!f||!fs.existsSync(f)) return;
 const b=JSON.parse(fs.readFileSync(f,'utf8')); const {app}=await load();
 const sw=JSON.parse(JSON.stringify(b.swaps||{})); app.planFix20Dec(b.plan,sw);
 console.log(b.plan.days.map(d=>d.id+': '+d.items.map(i=>i.ex).join(', ')).join('\n'),'\nswaps',JSON.stringify(sw));
 b.plan.days.forEach(d=>{ assert.ok(!d.items.some(i=>['lateral','hammer','dbcurl','squat'].includes(i.ex)),d.id);
  const ci=d.items.findIndex(i=>['legpress','rdl','dbrdl','squat'].includes(i.ex)); if(ci>=0) assert.equal(ci,1,d.id); });
});

test('a swap mid-workout refills untouched sets with the new exercise',async()=>{
 const {app,set}=await load();
 set('PLAN',app.BEGINNER_PLAN()); set('ACTIVE','bgB'); set('swaps',{}); set('PLACE','gym'); set('prev',{}); set('cur',{}); set('phases',[]);
 set('hist',{cablerow:[{date:'2026-12-10',top:55,reps:10,sets:[{w:55,r:10},{w:55,r:9},{w:55,r:9}]}],csrow:[{date:'2026-12-12',top:92.5,reps:8,sets:[{w:92.5,r:8},{w:92.5,r:7},{w:92.5,r:7}]}]});
 app.render(); const y=app.slot('bgB','incline',1); y.w='22'; y.r='10'; y.done=true;
 const it=app.day('bgB').items.find(i=>i.ex==='cablerow'), wu=app.wuOf(it);
 const typed=app.slot('bgB','cablerow',wu+2); typed.w='50'; typed.wt=true;
 set('swapT','cablerow'); await app.chooseSwap('Chest-Supported Row');
 const a=app.cur.bgB.cablerow;
 assert.equal(a[wu].w,'92.5'); assert.equal(a[wu].r,'8'); assert.equal(a[wu+1].r,'7');
 assert.equal(a[wu+2].w,'50','a weight typed by hand stays');
});
