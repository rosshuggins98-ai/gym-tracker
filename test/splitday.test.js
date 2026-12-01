'use strict';
/* A gym session finished off at home (2026-12-01): one day, both places. */
const {test}=require('node:test'), assert=require('node:assert/strict');
const {load}=require('./harness');

test('a day with gym and home lifts is "both" in the list and the calendar',async()=>{
 const {app,set}=await load();
 set('hist',{latpulldown:[{date:'2026-12-01',top:70,reps:8,at:'gym'},{date:'2026-11-26',top:65,reps:9,at:'gym'}],
  dbshoulder:[{date:'2026-12-01',top:18,reps:10,at:'home'},{date:'2026-11-26',top:16,reps:12,at:'home'}],
  incline:[{date:'2026-11-24',top:22,reps:10,at:'home'}]});
 const S=app.sessionsByDate(); const by={}; S.forEach(s=>by[s.date]=s.at);
 assert.equal(by['2026-12-01'],'both'); assert.equal(by['2026-11-26'],'both'); assert.equal(by['2026-11-24'],'home');
 assert.equal(app.calDays()['2026-12-01'],'both');
 const h=app.calDetail('2026-12-01');
 assert.ok(h.includes('Gym + home'),h); assert.ok(h.indexOf('Lat Pulldown')<h.indexOf('Shoulder'),'gym lifts first');
 assert.ok(/70kg[^<]*· gym/.test(h)&&/18kg[^<]*· home/.test(h),h);
 assert.ok(app.placeBlock().includes('<span class="mini hpl both">Gym + home</span>'),'not a toggle');
 assert.ok(!app.calDetail('2026-11-24').includes('· home<'),'single-place days are not marked per lift');
});

test('an add-on on a day already saved: no x/planned, no volume comparison',async()=>{
 const {app,set}=await load();
 set('PLAN',app.BEGINNER_PLAN()); set('ACTIVE','bgA'); set('swaps',{}); set('PLACE','home'); set('phases',[]);
 set('prev',{bgA:{dbbench:[{w:'28',r:'9',done:true},{w:'28',r:'8',done:true},{w:'28',r:'8',done:true}]}});
 set('cur',{bgA:{dbbench:[{w:'18',r:'10',done:true}]}}); set('sessionStart',{bgA:Date.now()});
 set('hist',{});
 let S=app.summarise(app.day('bgA')); assert.equal(S.addon,false);
 set('hist',{latpulldown:[{date:app.today(),top:70,reps:8,at:'gym'}]});
 S=app.summarise(app.day('bgA')); assert.equal(S.addon,true);
 app.showSummary(S);
});
