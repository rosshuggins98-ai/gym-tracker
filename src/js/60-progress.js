/* ============ PROGRESS ============ */
function allSessionDates(){
 const d={}; Object.values(hist).forEach(a=>(a||[]).forEach(e=>{ if(e.date)d[e.date]=1; }));
 return Object.keys(d).sort();
}
function weekStrip(){
 const names=['M','T','W','T','F','S','S'], mon=new Date(mondayISO());
 const set={}; allSessionDates().forEach(x=>set[x]=1);
 const td=today(); let h='';
 for(let i=0;i<7;i++){ const dd=new Date(mon); dd.setDate(mon.getDate()+i);
  const iso=dd.toISOString().slice(0,10);
  h+='<div class="'+(set[iso]?'hit ':'')+(iso===td?'today':'')+'">'+names[i]+'</div>'; }
 return '<div class="wk">'+h+'</div>';
}
function weekStreak(){
 const ds=allSessionDates(); if(!ds.length) return 0;
 const weeks={}; ds.forEach(x=>{ const d=new Date(x); const dow=(d.getDay()+6)%7;
  d.setDate(d.getDate()-dow); weeks[d.toISOString().slice(0,10)]=1; });
 let n=0, cur=new Date(mondayISO());
 while(weeks[cur.toISOString().slice(0,10)]){ n++; cur.setDate(cur.getDate()-7); }
 return n;
}
/* --- Volume, 1RM estimate, trend --------------------------------------- */
function setVol(x){ if(!x||!x.done||x.t==='warm') return 0;
 const w=parseFloat(x.w), r=parseInt(x.r,10); return (!isNaN(w)&&!isNaN(r))?w*r:0; }
function exVolume(a){ return (a||[]).reduce((s,x)=>s+setVol(x),0); }
/* Volume from every in-progress (unfinished) session across the plan's days
   -- not just the active tab, in case a day was switched away from
   mid-workout. Days from a previous plan are left out: their unfinished sets
   sit in cur indefinitely (the PPL days did after the switch to full body). */
function liveDays(){ return Object.keys(cur).filter(id=>PLAN.days.some(d=>d.id===id)); }
function liveVolume(){
 return liveDays().reduce((s,id)=>
  s+Object.values(cur[id]||{}).reduce((s2,a)=>s2+exVolume(a),0),0);
}
function weekVolume(){
 const mon=mondayISO(); let v=0;
 Object.values(hist).forEach(a=>(a||[]).forEach(e=>{ if(e.date>=mon) v+=(e.vol||0); }));
 return Math.round(v+liveVolume());
}
/* Most recent trained date per muscle (musclesFor in 61-week, helpers
   included), from history only -- a muscle only entered live today doesn't
   count as "trained" until the session is finished, same as everywhere else
   PB/top-set logic works. */
function groupLastTrained(){
 const last={};
 Object.keys(hist).forEach(k=>{ const m=musclesFor(k,null); if(!m) return;
  (hist[k]||[]).forEach(e=>Object.keys(m).forEach(g=>{ if(!last[g]||e.date>last[g]) last[g]=e.date; })); });
 return last;
}
/* Epley estimated 1RM: w * (1 + reps/30). Falls back to the raw weight when
   reps weren't recorded (older/legacy entries), rather than showing nothing. */
function e1RM(top,reps){ return top*(1+((reps||0)/30)); }
/* Plain up/flat/down over the last up-to-4 sessions, using estimated 1RM so
   "same weight, more reps" reads as progress too, not just a heavier top set.
   +/-2% is treated as flat -- noise, not a trend. */
function trendFor(k){
 const h=(hist[k]||[]).slice().sort((a,b)=>a.date<b.date?-1:1);
 if(h.length<2) return null;
 const win=h.slice(-4), a=e1RM(win[0].top,win[0].reps), b=e1RM(win[win.length-1].top,win[win.length-1].reps);
 if(!a) return null;
 const pct=(b-a)/a;
 return pct>0.02?'up':pct<-0.02?'down':'flat';
}
function recentPBs(limit){
 const out=[];
 Object.keys(hist).forEach(k=>{
  const h=(hist[k]||[]).slice().sort((a,b)=>a.date<b.date?-1:1);
  let bw=null,br=null;
  h.forEach(e=>{
   if(bw===null){ bw=e.top; br=e.reps||null; return; }
   if(e.top>bw){ out.push({k,date:e.date,txt:e.top+'kg'+(e.reps?' × '+e.reps:''),kind:'Weight'}); bw=e.top; br=e.reps||null; }
   else if(e.top===bw&&e.reps&&br&&e.reps>br){ out.push({k,date:e.date,txt:e.top+'kg × '+e.reps,kind:'Reps'}); br=e.reps; }
  });
 });
 out.sort((a,b)=>a.date<b.date?1:-1);
 return out.slice(0,limit||6);
}
function keyName(k){ const p=k.split('::'); return p[1]?p[1].replace(/-/g,' '):exName(p[0]); }
/* One row per tracked exercise in the plan (an exercise on two days is one
   row), with the coach's call for next time. */
function nextTargets(){
 const rows=[], seen={};
 PLAN.days.forEach(d=>d.items.forEach(it=>{
  const k=hkey(it.ex,swaps[it.ex]||null), co=coach(k,it);
  if(!co||seen[k]) return; seen[k]=1;
  rows.push({nm:keyName(k),co,trend:trendFor(k)});
 }));
 return rows;
}
const TREND_ICON={up:'<span class="trend up">▲</span>',down:'<span class="trend down">▼</span>',flat:'<span class="trend flat">▬</span>'};
/* Progress in three tabs (design review batch 3, 2026-12-20): Overview
   (attendance, calendar, reviews, milestones, body weight), Lifts (how
   you're doing, PBs, tests, strength, what's next) and Balance (sets per
   muscle). All three are built at once and only shown or hidden, so every
   wire*() finds its elements. progTab is UI state, never stored. */
let progTab='over';
const PROG_TABS={over:'Overview',lifts:'Lifts',bal:'Balance'};
function openProgress(){
 applyAccent();
 const ds=allSessionDates(), wk=workoutsThisWeek(), streak=weekStreak();
 const totalPB=recentPBs(999).length;
 let o='<div class="bigstat"><div class="s"><b>'+wk+'</b><span>This week</span></div>'+
  '<div class="s"><b>'+streak+'</b><span>Week streak</span></div>'+
  '<div class="s"><b>'+ds.length+'</b><span>Sessions</span></div></div>'+weekStrip(), L='', B='';
 if(!ds.length){
  o+='<div class="empty">Nothing logged yet. Finish a session and this fills up — attendance, PBs, and what to aim for next.</div>';
 } else {
  const gap=Math.floor((new Date(today())-new Date(ds[ds.length-1]))/864e5);
  o+='<div class="note" style="margin-top:10px">'+
   (gap===0?'Trained today. ':gap===1?'Last session was yesterday. ':'Last session was '+gap+' days ago. ')+
   (wk>=3?'Three this week — that is the target hit.':wk===2?'One more this week hits the target.':
    wk===1?'Two more this week hits the target.':'Nothing logged this week yet.')+'</div>'+
   '<div class="note">This week: <b>'+weekVolume()+'kg</b> total volume moved (working sets only).</div>';
  o+='<div id="calBox">'+calendarBlock()+'</div>';
  const mon=mondayISO();
  if(ds.some(x=>x<mon)) o+='<h5>Last week</h5>'+checkinBody(checkin());
  const lm=monthReport(lastMonthYM());
  if(lm.sessions) o+='<h5>Last month: '+lm.name+'</h5>'+monthBody(lm);
  o+=milestoneBlock();
  L+='<h5>How you\'re doing</h5><div id="cmpBox">'+compareBlock()+'</div>';
  const pbs=recentPBs(6);
  if(pbs.length){
   L+='<h5>Recent personal bests</h5>'+pbs.map(p=>'<div class="pbrow"><span class="tag">'+p.kind+'</span>'+
    '<span class="nm">'+keyName(p.k)+'</span><span class="dt">'+p.txt+' · '+shortDate(p.date)+'</span></div>').join('');
   L+='<div class="note">'+totalPB+' personal best'+(totalPB===1?'':'s')+' since you started.</div>';
  }
  L+=pastTestsCard();
  const tg=nextTargets();
  if(tg.length){
   const st=tg.filter(t=>t.co.kind==='stall').length;
   L+='<h5>What to beat next</h5>'+tg.map(t=>'<div class="goal"><span class="nm">'+t.nm+(t.trend?TREND_ICON[t.trend]:'')+'</span>'+
    '<span class="tg">'+coachPill(t.co)+'</span></div>').join('');
   L+='<div class="note">Stay at a weight until your first set reaches the top of its rep range with no set below the bottom, then go up one jump.'+
    (st?' <b>'+st+' stalled</b> — no progress in 3 sessions, so a lighter reset is suggested.':'')+
    ' Arrow is the trend over your last 4 sessions.</div>';
  }
  L+='<div id="strBox">'+strengthBlock()+'</div>';
  const bal=weekBalance(mon,addDays(mon,7),true), glt=groupLastTrained();
  if(bal.length){
   B+='<h5>This week: sets per muscle group</h5>'+balanceRows(bal.map(r=>{
    const last=glt[r.g], dd=last?Math.floor((new Date(today())-new Date(last))/864e5):null;
    return Object.assign({},r,{flag:(dd===null||dd>=7)?'<small class="flag">⚠ '+(dd===null?'never trained':dd+'d ago')+'</small>':''}); }));
   B+='<div class="note">Working sets done this week (warm-ups not counted) against what your plan asks for when every day is done once. '+
    'A set counts fully for the main muscle and half for a muscle that helps. Flagged if nothing that trains a muscle has been logged in 7+ days.</div>';
  }
  B+=muscleTrendBlock();
 }
 if(ds.length) o+='<div id="placeBox">'+placeBlock()+'</div>';
 o+='<div class="hr"></div>'+bodyweightBlock();
 if(!L) L='<div class="empty">Finish a session to see how your lifts are moving.</div>';
 if(!B) B='<div class="empty">Finish a session to see sets per muscle.</div>';
 const pane=(id,h)=>'<div class="ptab" data-tab="'+id+'" role="tabpanel"'+(progTab===id?'':' hidden')+'>'+h+'</div>';
 document.getElementById('progBody').innerHTML='<div class="ptabs" role="tablist">'+Object.keys(PROG_TABS).map(id=>
  '<button role="tab" data-tab="'+id+'" aria-selected="'+(progTab===id)+'"'+(progTab===id?' class="on"':'')+'>'+PROG_TABS[id]+'</button>').join('')+'</div>'+
  pane('over',o)+pane('lifts',L)+pane('bal',B);
 document.querySelectorAll('.ptabs button').forEach(b=>b.addEventListener('click',()=>{ progTab=b.dataset.tab;
  document.querySelectorAll('.ptabs button').forEach(x=>{ const on=x.dataset.tab===progTab; x.classList.toggle('on',on); x.setAttribute('aria-selected',String(on)); });
  document.querySelectorAll('.ptab').forEach(x=>{ x.hidden=x.dataset.tab!==progTab; });
  const sh=document.getElementById('progBody').closest('.sheet'); if(sh) sh.scrollTop=0; }));
 wireBodyweight(openProgress); wirePastTests(openProgress); wireStrength(openProgress); wireCompare(); wirePlace(); wireCalendar();
 document.getElementById('progbg').classList.add('show');
}
function closeProgress(){ document.getElementById('progbg').classList.remove('show'); }
document.getElementById('progbg').addEventListener('click',e=>{ if(e.target.id==='progbg')closeProgress(); });

