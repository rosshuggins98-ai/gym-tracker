/* ============ WEEK: BALANCE AND CHECK-IN ============
   Working sets per muscle group against what the plan asks for in a week
   (every day done once), instead of kg moved -- kg mostly measures which
   machines are heavy (one leg press session outweighs a week of dumbbell
   bench), which hid that legs were the group being skipped. Drives the
   "Still to do this week" strip, the Monday check-in card on the workout
   screen, and the matching sections in Progress. */
function addDays(iso,n){ const d=new Date(iso); d.setUTCDate(d.getUTCDate()+n); return d.toISOString().slice(0,10); }
function weekday(iso){ return new Date(iso).toLocaleString('en-GB',{weekday:'short',timeZone:'UTC'}); }
/* {dayId: date} for the plan's days finished since Monday. prev[id]._date is
   stamped when a day is finished, so a day done twice shows the later one. */
function daysDoneThisWeek(){ const mon=mondayISO(), out={};
 PLAN.days.forEach(d=>{ const dt=prev[d.id]&&prev[d.id]._date; if(dt&&dt>=mon) out[d.id]=dt; });
 return out; }
/* Next in the rotation: of the days not done this week, the one finished
   longest ago (never finished counts as longest). null once all are done. */
function nextDay(){ const dn=daysDoneThisWeek(); let id=null, at=null;
 PLAN.days.forEach(d=>{ if(dn[d.id]) return; const dt=(prev[d.id]&&prev[d.id]._date)||'';
  if(id===null||dt<at){ id=d.id; at=dt; } });
 return id; }
/* What a history key trains, as {muscle: weight} (see MUSCLES in 10-lib):
   its library entry's m, or for a custom exercise without one, the default
   for its coarse group. An alt:: name has no entry of its own, so it counts
   as the slot's exercise when there is one (exId), else as the library
   exercise that lists it as an alternative. null when nothing fits. */
function musclesOf(id){ const L=LIB[id]; return L?(L.m||MUSCLE_DEFAULT[L.g]||null):null; }
function musclesFor(k,exId){
 if(k.indexOf('::')<0) return musclesOf(k)||(exId?musclesOf(exId):null);
 if(exId&&LIB[exId]) return musclesOf(exId);
 const s=k.slice(k.indexOf('::')+2), base=Object.keys(LIB).find(id=>(LIB[id].alts||[]).some(a=>slug(a)===s));
 return base?musclesOf(base):null; }
/* Adds n sets of key k to a {muscle: sets} tally, weighted by musclesFor. */
function addSets(g,k,exId,n){ const m=musclesFor(k,exId); if(!m||!n) return;
 Object.keys(m).forEach(mu=>{ g[mu]=(g[mu]||0)+n*m[mu]; }); }
/* Fractional set counts for display: halves stay (7.5), the rest is rounded. */
function fmtSets(n){ return String(Math.round(n*2)/2); }
function muscleName(g){ return MUSCLES[g]||g; }
/* Planned working sets per muscle across the plan (every day once), or for
   one day when onlyDay is given. Today-only extras don't count. */
function plannedByGroup(onlyDay){ const g={};
 PLAN.days.forEach(d=>{ if(onlyDay&&d.id!==onlyDay) return; d.items.forEach(it=>{ if(it.extra) return;
  addSets(g,hkey(it.ex,swaps[it.ex]||null),it.ex,setsOf(it)); }); });
 return g; }
/* The plan editor's weekly view: [{g, n, day}] -- each group's sets a week
   across the whole plan, and how many of them come from the day being
   edited. Most sets first. WEEK_BAND is the guidance band drawn behind the
   bars (a common range for building muscle), never a target the app enforces. */
const WEEK_BAND=[10,20];
function plannedWeekRows(dayId){ const all=plannedByGroup(), mine=plannedByGroup(dayId);
 return Object.keys(all).map(g=>({g,n:all[g],day:mine[g]||0}))
  .sort((a,b)=>b.n-a.n||(a.g<b.g?-1:1)); }
/* Planned sets for a history key, as the fallback count for entries from
   before per-set history. */
function plannedSetsFor(k){ let n=0;
 PLAN.days.forEach(d=>d.items.forEach(it=>{ if(!n&&hkey(it.ex,swaps[it.ex]||null)===k) n=setsOf(it); }));
 return n||3; }
/* Working sets per group logged in [from, to), plus the live session(s) when
   live is set. */
function setsByGroup(from,to,live){ const g={};
 Object.keys(hist).forEach(k=>(hist[k]||[]).forEach(e=>{ if(e.date<from||e.date>=to) return;
  addSets(g,k,null,Array.isArray(e.sets)&&e.sets.length?e.sets.filter(s=>s.t!=='warm'&&s.t!=='max').length:plannedSetsFor(k)); }));
 if(live) liveDays().forEach(id=>Object.keys(cur[id]||{}).forEach(exId=>{
  setGroups(cur[id][exId],exId,swaps,PLACE).forEach(G=>addSets(g,G.k,exId,G.slots.filter(x=>x.t!=='warm'&&x.t!=='max').length)); }));
 return g; }
/* [{g, done, planned}] for every group the plan trains, least-covered first. */
function weekBalance(from,to,live){ const p=plannedByGroup(), s=setsByGroup(from,to,live);
 return Object.keys(p).map(g=>({g,done:s[g]||0,planned:p[g]}))
  .sort((a,b)=>a.done/a.planned-b.done/b.planned||b.planned-a.planned); }
/* Planned exercises not logged for minDays or more (or never), longest first. */
function neglected(minDays){ const out=[], seen={}, td=today();
 PLAN.days.forEach(d=>d.items.forEach(it=>{ if(it.extra) return;
  const k=hkey(it.ex,swaps[it.ex]||null); if(seen[k]) return; seen[k]=1;
  const h=hist[k]||[], last=h.length?h[h.length-1].date:null;
  const days=last?Math.floor((new Date(td)-new Date(last))/864e5):null;
  if(days===null||days>=minDays) out.push({k,nm:keyName(k),days}); }));
 return out.sort((a,b)=>(b.days===null?1e9:b.days)-(a.days===null?1e9:a.days)); }
/* The entry's best working set by the coach's score, as {w, r}. */
function bestSet(e){ let b=null, m=-1;
 workSets(e).forEach(s=>{ const v=s.w>0?e1RM(s.w,s.r):(s.r||0); if(v>m){ m=v; b=s; } }); return b; }
function setTxt(s){ return s?(s.w>0?s.w+'kg':'bodyweight')+(s.r?' × '+s.r:''):''; }
/* The lift that improved most in [from, to) over its best before then. */
function bestGain(from,to){ let top=null;
 Object.keys(hist).forEach(k=>{ const h=hist[k]||[];
  const inW=h.filter(e=>e.date>=from&&e.date<to), before=h.filter(e=>e.date<from);
  if(!inW.length||!before.length) return;
  const pick=a=>a.reduce((b,e)=>entryScore(e)>entryScore(b)?e:b);
  const now=pick(inW), was=pick(before), a=entryScore(was), b=entryScore(now);
  if(a>0&&b>a&&(!top||(b-a)/a>top.pct)) top={k,nm:keyName(k),pct:(b-a)/a,now:bestSet(now),was:bestSet(was)}; });
 return top; }
/* Planned exercises the coach currently calls stalled or too heavy. */
function stuckLifts(){ const out=[], seen={};
 PLAN.days.forEach(d=>d.items.forEach(it=>{ const k=hkey(it.ex,swaps[it.ex]||null); if(seen[k]) return; seen[k]=1;
  const c=coach(k,it); if(c&&(c.kind==='stall'||c.kind==='down')) out.push(keyName(k)); }));
 return out; }
/* Everything the check-in shows, for the week before this one. */
function checkin(){ const to=mondayISO(), from=addDays(to,-7);
 const sessions=allSessionDates().filter(x=>x>=from&&x<to).length;
 return {from,sessions,target:WEEKTARGET,balance:weekBalance(from,to,false),
  neglected:neglected(10),stuck:stuckLifts(),gain:bestGain(from,to)}; }
/* r.flag is optional HTML after the name (Progress adds "⚠ 9d ago"). */
function balanceRows(rows){
 return rows.map(r=>{ const pct=Math.min(100,Math.round(r.done/r.planned*100));
  return '<div class="bal'+(r.done<r.planned/2?' low':'')+'"><span class="nm">'+muscleName(r.g)+(r.flag||'')+'</span>'+
   '<span class="bar"><i style="width:'+pct+'%"></i></span><span class="n">'+fmtSets(r.done)+' / '+fmtSets(r.planned)+'</span></div>'; }).join(''); }
function checkinBody(C){
 let h='<div class="ck-sub">'+C.sessions+' of '+C.target+' sessions · working sets vs the plan</div>'+balanceRows(C.balance);
 if(C.neglected.length) h+='<div class="ck-line warn">Not done lately: '+C.neglected.slice(0,4).map(n=>n.nm+' ('+(n.days===null?'never':n.days+' days')+')').join(', ')+'</div>';
 if(C.stuck.length) h+='<div class="ck-line warn">Needs a reset: '+C.stuck.join(', ')+' — see its card.</div>';
 if(C.gain) h+='<div class="ck-line good">Best lift: '+C.gain.nm+' '+setTxt(C.gain.now)+' (was '+setTxt(C.gain.was)+', +'+Math.round(C.gain.pct*100)+'%)</div>';
 return h; }
/* Shown on the workout screen until dismissed, once per week. */
let checkinSeen=null;
function checkinCard(){
 const mon=mondayISO();
 if(checkinSeen===mon||!allSessionDates().some(x=>x<mon)) return null;
 const c=document.createElement('div'); c.className='checkin';
 c.innerHTML='<div class="ck-head"><b>Last week</b><button class="ck-ok">Got it</button></div>'+checkinBody(checkin());
 c.querySelector('.ck-ok').addEventListener('click',async()=>{ checkinSeen=mon; await Store.set('gt4_checkin',mon); render(); });
 return c; }
/* --- Week by week ---------------------------------------------------------
   Working sets per muscle for up to the last n weeks, oldest first, from the
   week of the first session (weeks before he started would only be empty).
   The last week is this one, today's unfinished session included. Rows are
   every muscle the plan trains or that was trained, in MUSCLES order:
   {weeks: [monday...], rows: [{g, sets: [per week], planned}]}. */
function mondayOf(iso){ return addDays(iso,-((new Date(iso).getUTCDay()+6)%7)); }
function muscleWeeks(n){ const ds=allSessionDates(), live=liveDays().some(id=>Object.values(cur[id]||{}).some(a=>(a||[]).some(x=>x&&x.done)));
 if(!ds.length&&!live) return {weeks:[],rows:[]};
 const mon=mondayISO(), start=ds.length?mondayOf(ds[0]):mon, weeks=[];
 for(let i=n-1;i>=0;i--){ const w=addDays(mon,-7*i); if(w>=start) weeks.push(w); }
 const per=weeks.map((w,i)=>setsByGroup(w,addDays(w,7),i===weeks.length-1)), planned=plannedByGroup();
 const gs=Object.keys(MUSCLES).filter(g=>planned[g]||per.some(p=>p[g]));
 return {weeks,rows:gs.map(g=>({g,sets:per.map(p=>p[g]||0),planned:planned[g]||0}))}; }
/* Progress: one row of small bars per muscle. Each row is scaled to itself
   (its plan line and its biggest week), green where a week met the plan,
   the last bar is this week so far. */
function muscleTrendBlock(){ const W=muscleWeeks(12); if(!W.rows.length) return '';
 const last=W.weeks.length-1;
 return '<h5>Sets per muscle, week by week</h5>'+W.rows.map(r=>{
   /* headroom so the plan line sits inside the row, not on its top edge */
   const top=(Math.max(r.planned,...r.sets)||1)*1.25, pc=v=>Math.round(v/top*1000)/10;
   const done=r.sets.slice(0,last), avg=done.length?done.reduce((a,b)=>a+b,0)/done.length:null;
   return '<div class="mtr"><span class="nm">'+muscleName(r.g)+'</span><span class="mbars">'+
    r.sets.map((v,i)=>'<b style="height:'+pc(v)+'%"'+(i===last?' class="cur'+(r.planned&&v>=r.planned?' hit':'')+'"':
     (r.planned&&v>=r.planned?' class="hit"':''))+'></b>').join('')+
    (r.planned?'<i class="mref" style="bottom:'+pc(r.planned)+'%"></i>':'')+'</span>'+
    '<span class="n">'+(avg!==null?fmtSets(avg):'–')+'</span></div>'; }).join('')+
  '<div class="mtr axis"><span></span><span class="mlbl"><span>'+shortDate(W.weeks[0])+'</span><span>this week</span></span><span class="n">avg</span></div>'+
  '<div class="note">Working sets each week, oldest on the left; a set counts half for a muscle that helps. '+
  'The line is what your plan asks for in a week, and a green bar met it. The last bar is this week so far. "avg" is per finished week.</div>'; }
/* Rows of weekBalance still owed at least one whole set this week, most left
   first -- half a set left from a helper muscle isn't worth a chip. */
function todoRows(rows){ return rows.filter(r=>r.planned-r.done>=1).sort((a,b)=>(b.planned-b.done)-(a.planned-a.done)); }
/* The strip shows this many muscles; the rest fold into "+N more" so it
   stays one or two lines on the workout screen. Progress has the full list. */
const TODO_MAX=4;
/* "Still to do this week": planned sets left per group, most left first, and
   a nudge when today's session has nothing for the group furthest behind. */
function todoStrip(d){
 if(!allSessionDates().length) return null;
 const mon=mondayISO(), rows=todoRows(weekBalance(mon,addDays(mon,7),true));
 const c=document.createElement('div'); c.className='todo';
 if(!rows.length){ c.innerHTML='<span class="lbl">This week</span><span class="chip ok">Every planned set done ✓</span>'; return c; }
 const g=rows[0].g, hasG=d.items.some(it=>!it.skip&&(musclesFor(hkey(it.ex,swaps[it.ex]||null),it.ex)||{})[g]);
 c.innerHTML='<span class="lbl">Still to do this week</span>'+rows.slice(0,TODO_MAX).map((r,i)=>'<span class="chip'+(i?'':' top')+'">'+muscleName(r.g)+' '+fmtSets(r.planned-r.done)+'</span>').join('')+
  (rows.length>TODO_MAX?'<span class="chip more">+'+(rows.length-TODO_MAX)+' more</span>':'')+
  (hasG?'':'<span class="nudge">Nothing for '+muscleName(g).toLowerCase()+' today — add one with + Add an exercise</span>');
 return c; }
