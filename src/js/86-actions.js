/* ============ ACTIONS ============ */
function switchDay(id){ if(id===ACTIVE)return; flush(); ACTIVE=id; Store.set('gt4_active',id); render(); window.scrollTo({top:0}); }
/* The finish sheet, for the active day or (from the unsaved-workout card)
   one left from an earlier day. A workout only saves once how it felt is
   picked (Ross asked, 2026-10-26), so every session has a rating. */
let FIN_DAY=null;
function openSheet(dId){ applyAccent();
 FIN_DAY=(typeof dId==='string'&&PLAN.days.some(x=>x.id===dId))?dId:ACTIVE;
 const d=day(FIN_DAY), stale=sessionDate(FIN_DAY)<today();
 document.getElementById('finishTitle').textContent='Finish '+d.name+(stale?' from '+shortDate(sessionDate(FIN_DAY)):'')+'?';
 const w=finishChecks(d), el=document.getElementById('finishWarn');
 el.innerHTML=w.length?'<b>Worth a look before saving:</b>'+w.map(x=>'<div>'+x+'</div>').join(''):'';
 el.style.display=w.length?'block':'none';
 const pl=document.getElementById('finishPlace');
 if(stale){ pl.style.display='none'; } else { pl.style.display=''; finishPlace(); }
 const date=sessionDate(FIN_DAY), ef=document.getElementById('finishEffort');
 ef.innerHTML=effortRow(date); wireEffort(date,'finishEffort',finishReady);
 finishReady();
 document.getElementById('sheetbg').classList.add('show'); }
function canSave(dId){ return !!effortOf(sessionDate(dId)); }
function finishReady(){ const b=document.getElementById('finishSave'), ok=canSave(FIN_DAY||ACTIVE);
 b.disabled=!ok; b.textContent='Save workout';
 const rl=document.getElementById('rateLine'); if(rl) rl.style.display=ok?'none':''; }
async function finishSave(){ const id=FIN_DAY||ACTIVE; if(!canSave(id)){ finishReady(); return; }
 FIN_DAY=null; await doNewSession(id); }
/* Things that usually mean a mis-log, listed on the finish sheet (never
   blocking): an exercise whose ticked sets match its last history entry set
   for set -- the 15/16 Sep duplicate, or last time's prefill ticked through --
   and working sets ticked without the reps being typed. */
function finishChecks(d){ const out=[]; let untyped=0;
 d.items.forEach(it=>{ if(it.skip) return;
  const a=(cur[d.id]&&cur[d.id][it.ex])||[], sets=doneSets(a), alt=curAlt(d.id,it.ex), k=hkey(it.ex,alt), nm=vName(it.ex,alt);
  a.forEach(x=>{ if(repsUnconfirmed(x)) untyped++; });
  const h=hist[k], last=h&&h[h.length-1];
  const sig=ss=>JSON.stringify((ss||[]).map(s=>[s.w,s.r,s.t||'']));
  if(sets.length&&last&&last.date!==today()&&Array.isArray(last.sets)&&sig(last.sets)===sig(sets))
   out.push(escHTML(nm)+' is identical to last time ('+shortDate(last.date)+'), set for set.');
 });
 if(untyped) out.push(untyped+' set'+(untyped===1?'':'s')+' ticked without typing the reps — saved as the target or last time\'s number.');
 return out; }
/* Last chance to say where this was, since the place stays on whatever was
   picked last time. */
function finishPlace(){ const el=document.getElementById('finishPlace');
 el.innerHTML='<span class="lbl">Where:</span>'+Object.keys(PLACES).map(p=>
  '<button data-p="'+p+'"'+(p===PLACE?' class="on"':'')+'>'+PLACES[p]+'</button>').join('');
 el.querySelectorAll('button').forEach(b=>b.addEventListener('click',async()=>{ await setPlace(b.dataset.p); finishPlace(); render(); })); }
function closeSheet(){ document.getElementById('sheetbg').classList.remove('show'); }
document.getElementById('sheetbg').addEventListener('click',e=>{ if(e.target.id==='sheetbg')closeSheet(); });
/* One entry per lift per date, in date order. A second finish on the same
   date (a forgotten exercise, or two workouts sharing a lift) adds its sets
   to that day's entry and entryFromSets works out top/reps/vol again; an
   older entry with no per-set record keeps the better top set. A workout
   saved days later slots in by date, so the last entry stays the latest. */
function addHistEntry(k,ne){ const h=hist[k]||(hist[k]=[]), same=h.find(e=>e.date===ne.date);
 if(same){
  if(Array.isArray(same.sets)&&same.sets.length){ same.sets=same.sets.concat(ne.sets);
   const r=entryFromSets(same.sets); if(r){ same.top=r.top; same.reps=r.reps; same.vol=r.vol; } }
  else { if(ne.top>same.top||(ne.top===same.top&&(ne.reps||0)>(same.reps||0))){ same.top=ne.top; same.reps=ne.reps; }
   same.vol=ne.vol; same.sets=ne.sets; }
  same.at=ne.at; return same; }
 let i=h.length; while(i>0&&h[i-1].date>ne.date) i--; h.splice(i,0,ne); return ne; }
/* The day's "last time" after a save (2026-12-01). A lift with a ticked set
   takes this session's slots; any other lift keeps what it had, so a
   home add-on (two sets of shoulder press on Workout A) no longer wipes out
   the gym session saved on that tab earlier. Each lift carries its own
   history key (_keys), place (_ats) and date (_dates); _date / _at are the
   day's latest save, read by "days done" and as the fallback for prevs
   saved before 2026-12-01, which have no _ats / _dates. */
function mergePrev(old,c,d,td,at,sw){ old=old||{}; const P=JSON.parse(JSON.stringify(old)), cp=JSON.parse(JSON.stringify(c));
 const oK=old._keys||{}, oA=old._ats||{}, oD=old._dates||{};
 P._keys=Object.assign({},oK); P._ats={}; P._dates={};
 Object.keys(old).forEach(ex=>{ if(ex[0]==='_') return; P._ats[ex]=oA[ex]||old._at||'gym'; P._dates[ex]=oD[ex]||old._date||''; });
 const ids=d.items.map(it=>it.ex).concat(Object.keys(cp).filter(ex=>!d.items.some(it=>it.ex===ex)));
 ids.forEach(ex=>{ const a=cp[ex]; if(!Array.isArray(a)) return;
  const did=a.some(x=>x&&x.done);
  if(did||!Array.isArray(old[ex])){ const G=did?setGroups(a,ex,sw,at):[];
   P[ex]=a; P._keys[ex]=G.length?G[G.length-1].k:hkey(ex,sw[ex]||null); P._ats[ex]=G.length?G[G.length-1].at:at; P._dates[ex]=td; } });
 P._date=td; P._at=at; return P; }
/* Finish a day's workout: the active day (the Finish sheet), or another day
   left unsaved (the card in 85-unsaved). Dated by its first ticked set and
   filed under the swaps of the place it was trained. */
async function doNewSession(dId){
 const d=day((typeof dId==='string'&&PLAN.days.some(x=>x.id===dId))?dId:ACTIVE);
 const td=sessionDate(d.id), at=sessionPlace(d.id), sw=swapsFor(at);
 const S=summarise(d);
 d.items.forEach(it=>{ if(it.skip) return;
  /* An exercise is recorded when a working set with a weight was ticked
     (topWithReps); its top / reps / vol come from entryFromSets, the same
     function that rebuilds an entry after a past set is edited. */
  const a=cur[d.id]&&cur[d.id][it.ex]; if(!topWithReps(d.id,it.ex)) return;
  /* each group of sets under the exercise and place it was ticked as; a
     group of warm-ups only (no working set) isn't an entry of its own */
  setGroups(a,it.ex,sw,at).forEach(G=>{ const sets=doneSets(G.slots), e=entryFromSets(sets);
   if(e&&e.top!==null) addHistEntry(G.k,{date:td,top:e.top,reps:e.reps,vol:e.vol,sets,at:G.at}); }); });
 logSession(d,td,at,sw);
 if(cur[d.id]&&Object.keys(cur[d.id]).length) prev[d.id]=mergePrev(prev[d.id],cur[d.id],d,td,at,sw);
 endOfSession(d);
 cur[d.id]={}; delete warmDone[d.id]; delete sessionStart[d.id]; delete sessionAt[d.id];
 await Promise.all([Store.set('gt4_hist',hist),Store.set('gt4_prev',prev),Store.set('gt4_cur',cur),Store.set('gt4_warm',warmDone),
  Store.set('gt4_start',sessionStart),Store.set('gt4_startat',sessionAt)]);
 DIRTY=false; mirrorHash(); closeSheet(); render(); window.scrollTo({top:0});
 showSummary(S);
 autoBackup().then(async r=>{ const el=document.getElementById('sumBackup'); if(!el) return;
  el.innerHTML=r?sumBackupLine(r.file,null):(canAskServer()?'Auto-backup unavailable — export from the Data panel now and then.':'');
  if(!r) return;
  const o=await offsiteAfterSave(); if(o&&o.enabled) el.innerHTML=sumBackupLine(r.file,o); });
}

