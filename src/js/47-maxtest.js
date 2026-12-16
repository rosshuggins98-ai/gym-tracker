/* ============ MAX TESTS ============
   Ross tests a 1-2 rep max now and then (2026-12-16). A lat pulldown single
   at 90kg became "last session", and the coach then asked for 90kg × 3 when
   his working sets were 75kg × 7-10. A max test is now its own set type,
   t:'max':
     - Logged in a MAX row from "+ Max test" (it.maxAdd, today-only like
       cutAdd, cleared by endOfSession/cleanDays), or by tapping a set's
       number to cycle its type. The row prefills the last tested weight.
     - The coach never sees it: coach(), sinceJump() and stalled() judge
       history through coachHist(), which takes max sets out and drops a
       session that was only a test. Carry-forward, start-at-target, the
       rest-bar notes and the weekly set counts skip it too. Rest after a
       max set is at least MAX_REST.
     - Records and strength views keep it. entryFromSets counts it like any
       non-warm set, so a tested max is a weight PB, shows on the charts as
       its own marker, and feeds the strength check's bench level.
   Past tests logged as normal sets are found by pastTests() and marked from
   a card on Progress, once Ross has confirmed them. */
const MAX_REST=180;
function isMaxSet(s){ return !!(s&&s.t==='max'); }
/* An entry as the coach should see it: without max sets, its top/reps/vol
   worked out again; null when nothing but warm-ups and tests is left. */
function noTests(e){ if(!e||!Array.isArray(e.sets)||!e.sets.some(isMaxSet)) return e;
 const sets=e.sets.filter(s=>!isMaxSet(s)), x=entryFromSets(sets); if(!x) return null;
 return Object.assign({},e,{sets,top:x.top,reps:x.reps,vol:x.vol}); }
function coachHist(h){ return (h||[]).map(noTests).filter(Boolean); }
/* Every tested max for a history key, oldest first: {date, w, r, e1}. */
function testsOf(k){ const out=[];
 (hist[k]||[]).forEach(e=>(e.sets||[]).forEach(s=>{ if(isMaxSet(s)&&s.w>0) out.push({date:e.date,w:s.w,r:s.r||1,e1:Math.round(e1RM(s.w,s.r||1)*10)/10}); }));
 return out; }
function bestTest(k){ return testsOf(k).reduce((b,t)=>!b||t.e1>b.e1?t:b,null); }
function lastTestW(k){ const t=testsOf(k); return t.length?t[t.length-1].w:null; }

/* "+ Max test" rows sit after the working sets. */
function maxRows(it){ return it.maxAdd>0?it.maxAdd:0; }
function addMaxRow(it){ if(maxRows(it)>=3) return false; it.maxAdd=maxRows(it)+1; savePlan(); return true; }
function removeMaxRow(it,dId){ const n=maxRows(it); if(!n) return false;
 const a=cur[dId]&&cur[dId][it.ex], i=wuOf(it)+repsFor(it).length+n-1, x=a&&a[i];
 if(x&&(x.done||x.wt||x.rt)) return false;
 it.maxAdd=n-1; if(!it.maxAdd) delete it.maxAdd; if(a&&a.length>i) a.splice(i,1); savePlan(); return true; }
/* Keep max slots after the working sets when the number of working sets
   changes: called with the count before and after. */
function shiftMaxSlots(dId,it,before,after){ const a=cur[dId]&&cur[dId][it.ex]; if(!a||!maxRows(it)||before===after) return;
 const wu=wuOf(it), tail=a.slice(wu+before).filter(isMaxSet); a.length=Math.min(a.length,wu+Math.min(before,after));
 while(a.length<wu+after) a.push(null); tail.forEach(x=>a.push(x)); }
/* The prefill of a new MAX row: the last tested weight, reps left blank. */
function maxSlot(dId,exId,k){ const w=lastTestW(k); return {w:w!==null?String(w):'',r:'',done:false,t:'max'}; }

/* Sets in history that look like tests logged as normal sets: 1-3 reps, at
   least 10% heavier than the heaviest set of 5+ reps that day, or, on a day
   with no such set (a test-only visit), than the latest one before it. For
   Ross to confirm on Progress; nothing is changed until he does. */
function pastTests(){ const out=[];
 const work5=e=>(Array.isArray(e.sets)?e.sets:[]).filter(s=>s&&s.t!=='warm'&&!isMaxSet(s)&&(s.r||0)>=5).reduce((m,s)=>Math.max(m,+s.w||0),0);
 Object.keys(hist).forEach(k=>(hist[k]||[]).forEach((e,ei,h)=>{ if(!Array.isArray(e.sets)) return;
  let base=work5(e); for(let j=ei-1;!base&&j>=0;j--) base=work5(h[j]);
  if(!base) return;
  e.sets.forEach((s,si)=>{ if(s&&s.t!=='warm'&&!isMaxSet(s)&&s.r>=1&&s.r<=3&&s.w>=base*1.1) out.push({k,ei,si,date:e.date,w:s.w,r:s.r,base}); }); }));
 return out.sort((a,b)=>a.date<b.date?1:-1); }
async function markTests(list){ let n=0;
 list.forEach(c=>{ const e=hist[c.k]&&hist[c.k][c.ei], s=e&&e.sets&&e.sets[c.si]; if(!s||s.w!==c.w||s.r!==c.r) return;
  s.t='max'; const x=entryFromSets(e.sets); if(x){ e.top=x.top; e.reps=x.reps; e.vol=x.vol; } n++; });
 if(n) await Store.set('gt4_hist',hist); return n; }
let testsSeen=null;   /* gt4_testsseen: candidates count when hidden (UI state) */
function pastTestsCard(){ const P=pastTests(); if(!P.length||testsSeen===P.length) return '';
 return '<div class="ptests" id="ptests"><h5>Max tests in your history?</h5>'+
  '<div class="note">These sets are 1–3 reps and much heavier than your working sets that day. Mark them as max tests so the coach stops using them for your next weights. They still count as records.</div>'+
  P.map((c,i)=>'<label class="ptrow"><input type="checkbox" data-i="'+i+'" checked><span>'+escHTML(keyName(c.k))+'</span><b>'+c.w+'kg × '+c.r+'</b><small>'+shortDate(c.date)+' · sets of 5+ at '+c.base+'kg</small></label>').join('')+
  '<div class="ptbtns"><button class="dbtn" id="ptMark">Mark ticked as max tests</button><button class="mini" id="ptHide">Not tests</button></div></div>'; }
function wirePastTests(rerender){ const box=document.getElementById('ptests'); if(!box) return; const P=pastTests();
 box.querySelector('#ptMark').addEventListener('click',async()=>{
  const pick=[...box.querySelectorAll('input[type=checkbox]')].filter(x=>x.checked).map(x=>P[+x.dataset.i]);
  await markTests(pick); testsSeen=pastTests().length||null; await Store.set('gt4_testsseen',testsSeen); render(); rerender(); });
 box.querySelector('#ptHide').addEventListener('click',async()=>{ testsSeen=P.length; await Store.set('gt4_testsseen',testsSeen); rerender(); }); }
/* The chart page's line: best test and the last few. */
function testLine(k){ const T=testsOf(k); if(!T.length) return ''; const b=bestTest(k);
 return '<div class="ck-line">Tested max: <b>'+b.w+'kg × '+b.r+'</b>'+(b.r>1?' (about '+Math.round(b.e1)+'kg for 1)':'')+' · '+shortDate(b.date)+
  (T.length>1?'<br><small>'+T.slice(-4).reverse().map(t=>t.w+'×'+t.r+' '+shortDate(t.date)).join(' · ')+'</small>':'')+'</div>'; }
