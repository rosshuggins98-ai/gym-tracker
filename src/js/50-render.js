/* ============ RENDER ============ */
function applyAccent(){ const d=day(ACTIVE);
 document.documentElement.style.setProperty('--accent','var('+d.av+')');
 document.documentElement.style.setProperty('--accent-soft','var('+d.av+'s)'); }
/* A day finished this week shows a tick and the weekday in place of its tag;
   of the rest, the one done longest ago is marked as next. */
function renderTabs(){
 const t=document.getElementById('dayToggle'), dn=daysDoneThisWeek(), nx=nextDay();
 t.style.gridTemplateColumns='repeat('+PLAN.days.length+',1fr)';
 t.innerHTML=PLAN.days.map(d=>{ const cl=(d.id===ACTIVE?'on ':'')+(dn[d.id]?'dn':d.id===nx?'nx':'');
  return '<button data-day="'+d.id+'"'+(cl.trim()?' class="'+cl.trim()+'"':'')+
  ' style="'+(d.id===ACTIVE?'background:var('+d.av+')':'')+'">'+d.name+
  (dn[d.id]?'<em>✓ Done '+weekday(dn[d.id])+'</em>':d.id===nx?'<em>Up next</em>':'<small>'+d.tag+'</small>')+'</button>'; }).join('');
 t.querySelectorAll('button').forEach(b=>b.addEventListener('click',()=>switchDay(b.dataset.day)));
}
function render(){
 enterPlace(); applyAccent(); renderTabs();
 const d=day(ACTIVE);
 if(applyTargets(d)) queueSave();   /* start at the coach's target (58-coach) */
 const wk=workoutsThisWeek(), streak=weekStreak();
 document.getElementById('weekTag').textContent='Week '+weekNo();
 const wg=document.getElementById('weekGoal'), hit=wk>=WEEKTARGET;
 wg.innerHTML=(streak?'<span class="streak">🔥 '+streak+'-week streak</span>':'')+
  '<span class="'+(hit?'hit':'')+'">'+wk+' of '+WEEKTARGET+' this week'+(hit?' ✓':'')+'</span>';
 wg.onclick=async()=>{ const opts=[2,3,4,5,6]; WEEKTARGET=opts[(opts.indexOf(WEEKTARGET)+1)%opts.length];
  await Store.set('gt4_weektarget',WEEKTARGET); render(); };
 const app=document.getElementById('app'); app.innerHTML='';
 app.appendChild(statusRow(d));
 /* one card at a time: a workout left unsaved on an earlier day first, then
    last month's review, then the weekly check-in */
 const ck=staleCard()||monthCard()||checkinCard(); if(ck) app.appendChild(ck);
 const td=todoStrip(d); if(td) app.appendChild(td);
 if(d.warm){
  const wd=warmDone[d.id]===today(), w=document.createElement('div'); w.className='warm wrow'+(wd?' on':'')+(warmOpen?' open':'');
  w.innerHTML='<div class="wt"><b>'+(wd?'Warm-up done':'Warm up first')+'</b>'+(wd?'':'<small>'+d.warm+'</small>')+'</div>'+
   '<button class="tick'+(warmDone[d.id]===today()?' on':'')+'" aria-label="Warm-up done" aria-pressed="'+(warmDone[d.id]===today())+'">'+I.tick+'</button>';
  w.querySelector('.tick').addEventListener('click',()=>{
   if(warmDone[d.id]===today()) delete warmDone[d.id]; else warmDone[d.id]=today();
   Store.set('gt4_warm',warmDone); render(); });
  w.querySelector('.wt').addEventListener('click',()=>{ warmOpen=!warmOpen; w.classList.toggle('open',warmOpen); });
  app.appendChild(w);
 }
 const head=document.createElement('div'); head.className='area';
 const dnA=daysDoneThisWeek()[d.id];
 head.innerHTML='<b>'+d.tag+'</b><span class="rule"></span>'+(dnA?'<span class="donetag">✓ Done this week ('+weekday(dnA)+')</span>':''); app.appendChild(head);
 d.items.forEach((it,idx)=>app.appendChild(it.skip?skippedCard(it,d):card(it,d,idx)));
 const add=document.createElement('button'); add.className='addex'; add.textContent='+ Add an exercise for today';
 add.addEventListener('click',openQuickAdd); app.appendChild(add);
 updateProgress();
}
function skippedCard(it,d){
 const c=document.createElement('div'); c.className='ex skipped';
 c.innerHTML='<div class="ex-head"><div><div class="name">'+vName(it.ex,curAlt(d.id,it.ex))+'</div>'+
  '<div class="meta"><span class="pill reps">skipped today · back next session</span></div></div>'+
  '<div class="setfoot u-p0"><button>Undo</button></div></div>';
 c.querySelector('button').addEventListener('click',()=>{ unskip(it); render(); });
 return c;
}
function card(it,d,idx){
 const exId=it.ex, alt=curAlt(d.id,exId), name=vName(exId,alt), reps=repsFor(it);
 const k0=hkey(exId,alt), role=ssRole(d,idx), partner=ssPartner(d,idx);
 const noteText=noteFor(k0);
 const notePreview=noteText?'<div class="exnote">'+
  escHTML(noteText.split('\n')[0].slice(0,60))+(noteText.length>60||noteText.indexOf('\n')>=0?'…':'')+'</div>':'';
 const c=document.createElement('div'); c.className='ex'+(alt?' swapped':'')+(role?' ss'+role:'');
 if(role==='first'){ const sb=document.createElement('div'); sb.className='ssbar'; sb.textContent='Superset'; c.appendChild(sb); }
 const h=document.createElement('div'); h.className='ex-head';
 h.innerHTML='<div><div class="name">'+name+'</div>'+notePreview+'<div class="meta"></div></div><div class="exbtns">'+
  '<button class="ibtn swapb'+(alt?' on':'')+'" aria-label="Swap exercise">'+I.swap+'</button>'+
  '<button class="ibtn chartb" aria-label="Chart">'+I.chart+'</button>'+
  '<button class="ibtn moreb'+(headOpen[exId]?' on':'')+'" aria-label="Tips and plates" aria-expanded="'+!!headOpen[exId]+'">⋯</button></div>';
 c.appendChild(h);
 const hm=document.createElement('div'); hm.className='headmore'; hm.hidden=!headOpen[exId];
 hm.innerHTML='<button class="infob">'+I.info+' Tips</button><button class="plateb">'+I.plate+' Plates</button>';
 c.appendChild(hm);
 h.querySelector('.moreb').addEventListener('click',()=>{ headOpen[exId]=!headOpen[exId]; render(); });
 if(noteText) h.querySelector('.exnote').addEventListener('click',()=>openCue(exId));
 hm.querySelector('.infob').addEventListener('click',()=>openCue(exId));
 h.querySelector('.swapb').addEventListener('click',()=>openSwap(exId));
 h.querySelector('.chartb').addEventListener('click',()=>openChart(exId,d.id));
 hm.querySelector('.plateb').addEventListener('click',()=>openPlates(exId,d.id));
 const s=document.createElement('div'); s.className='sets';
 const ch=document.createElement('div'); ch.className='colhead';
 ch.innerHTML='<div>Set</div><div>Weight</div><div>Reps</div><div></div>'; s.appendChild(ch);
 /* Weight buttons step by the exercise's own jump (2kg dumbbells, 5kg pin
    stacks), so + lands on a weight that exists. Bodyweight work (jump 0)
    still steps 2.5 for assisted or loaded variants. */
 const stepW=incFor(k0)||2.5, wu=wuOf(it), rng=rangeLabel(it);
 const nW=wu+reps.length, mx=maxRows(it);
 for(let ri=0;ri<nW+mx;ri++){ const isW=ri<wu, isM=ri>=nW, i=ri-wu, tg=isW||isM?null:reps[i];
  const x=slot(d.id,exId,ri,isW?'warm':isM?'max':undefined), tt=isW?'':isM?'1–3':(tg===null||tg==='max')?'max':tg;
  const tw=isM?lastTestW(k0):null;
  const lw=isW?warmLast(d.id,exId,ri,'w'):isM?tw:lastW(d.id,exId,ri), lt=lw!==null?(isM?'last test ':'last ')+'<b>'+lw+'</b>':'';
  const typLbl=isW?'':({warm:'warm',amrap:'fail',drop:'drop',max:isM?'':'max'})[x.t]||'', sn=isW?'Warm-up set':isM?'Max test':'Set '+(i+1);
  const row=document.createElement('div'); row.className='set'+(x.t==='warm'?' warm':'')+(x.t==='max'?' maxt':'')+(repsUnconfirmed(x)?' unconf':'');
  row.innerHTML='<div class="idx"><b>'+(isW?'W':isM?'M':(i+1))+'</b>'+
   (typLbl?'<small class="typ '+(isW?'warm':x.t)+'">'+typLbl+'</small>':'')+'</div>'+
   '<div class="field"><div class="fstep">'+
    '<button class="stepbtn" data-f="w" data-d="-'+stepW+'">&minus;</button>'+
    '<input inputmode="decimal" placeholder="–" value="'+(x.w||'')+'" data-k="w" aria-label="'+sn+' weight, kg">'+
    '<button class="stepbtn" data-f="w" data-d="'+stepW+'">+</button></div>'+
    '<span class="last">'+lt+'</span></div>'+
   '<div class="field"><div class="fstep">'+
    '<button class="stepbtn" data-f="r" data-d="-1">&minus;</button>'+
    '<input inputmode="numeric" placeholder="'+(tt||'–')+'" value="'+(x.r||'')+'" data-k="r" aria-label="'+sn+' reps">'+
    '<button class="stepbtn" data-f="r" data-d="1">+</button></div>'+
    '<span class="last">'+(repsUnconfirmed(x)?'not typed':'')+'</span></div>'+
   '<button class="tick'+(x.done?' on':'')+'" aria-label="Tick '+sn.toLowerCase().replace(/^set/,'set')+'" aria-pressed="'+!!x.done+'">'+I.tick+'</button>';
  const wI=row.querySelector('[data-k="w"]'),rI=row.querySelector('[data-k="r"]'),tk=row.querySelector('.tick');
  const markTyped=y=>{ if(!y.rt){ y.rt=true; row.classList.remove('unconf'); row.querySelectorAll('.last')[1].textContent=''; } };
  wI.addEventListener('input',()=>{ const y=slot(d.id,exId,ri); y.w=wI.value; y.wt=true; queueSave(); pills(c,it,d); });
  wI.addEventListener('blur',flush);
  rI.addEventListener('input',()=>{ const y=slot(d.id,exId,ri); y.r=rI.value; markTyped(y); queueSave(); });
  rI.addEventListener('blur',flush);
  row.querySelectorAll('.stepbtn').forEach(btn=>{
   btn.addEventListener('click',()=>{
    const f=btn.dataset.f, delta=parseFloat(btn.dataset.d), y=slot(d.id,exId,ri);
    let v=parseFloat(f==='w'?y.w:y.r); if(isNaN(v))v=0;
    v=Math.max(0,Math.round((v+delta)*100)/100);
    const sv=f==='w'?String(v):String(Math.round(v));
    if(f==='w'){ y.w=sv; wI.value=sv; y.wt=true; } else { y.r=sv; rI.value=sv; markTyped(y); }
    queueSave(); flush(); pills(c,it,d);
   });
  });
  tk.addEventListener('click',()=>{ const y=slot(d.id,exId,ri); y.done=!y.done; tk.classList.toggle('on',y.done); tk.setAttribute('aria-pressed',String(y.done));
   if(y.done) stampSet(y,exId,alt); else unstampSet(y);
   if(y.done){ noteTick(d.id);
    /* the sets after this one take its weight (carryWeight), on screen too */
    const wIs=s.querySelectorAll('.set [data-k="w"]');
    carryWeight(d.id,exId,ri,wu+reps.length).forEach(j=>{ if(wIs[j]) wIs[j].value=cur[d.id][exId][j].w; }); }
   if(y.done&&!y.r&&tt&&tt!=='max'&&!isM){ y.r=String(tt); rI.value=tt; }
   row.classList.toggle('unconf',repsUnconfirmed(y)); row.querySelectorAll('.last')[1].textContent=repsUnconfirmed(y)?'not typed':'';
   if(y.done){ const full=restAfter(d,idx), a=cur[d.id][exId], wm=full&&isWarmSlot(it,a,ri), nd=wm?null:setNudge(it,a,ri);
    const sec=wm?warmRest(it,a,ri,full):full;
    const mt=!wm&&y.t==='max', sec2=mt?Math.max(sec||0,MAX_REST):sec;   /* 47-maxtest */
    if(sec2){ restStart(sec2+(nd?nd.extra:0)); if(nd||wm||mt) document.getElementById('restL').textContent=wm?'Warm-up rest':mt?'Max test rest':nd.msg; }
    else restCue(vName(partner.ex,curAlt(d.id,partner.ex))); }
   pills(c,it,d);
   if(y.done&&pbCheck(d.id,exId,k0)) celebratePB();
   done(c,it,d); updateProgress(); queueSave(); flush(); });
  /* A warm-up row is always a warm-up; the badge cycle is for planned sets. */
  if(!isW) row.querySelector('.idx').addEventListener('click',()=>{
   const y=slot(d.id,exId,ri); y.t=nextSetType(y.t);
   queueSave(); flush(); render();
  });
  s.appendChild(row);
 }
 c.appendChild(s);
 const f=document.createElement('div'); f.className='setfoot';
 const canRm=it.sets>1&&!lastSetUsed(d.id,exId,wu+it.sets);
 const wa=cur[d.id]&&cur[d.id][exId], canRmW=wu>0&&!(wa&&wa[wu-1]&&wa[wu-1].done);
 const cut=activeCut(), cutRm=cut&&it.cutAdd>0&&!cutLastTouched(d.id,it);
 const mo=!!footOpen[exId];
 f.innerHTML='<button class="ads">+ Set</button><button class="moref'+(mo?' on':'')+'" aria-expanded="'+mo+'">⋯ More</button>'+
  (it.extra?'<button class="keep">Keep in plan</button>'+(anyDone(d.id,exId)?'':'<button class="rmx">Remove</button>'):'')+
  '<div class="footmore"'+(mo?'':' hidden')+'><button class="rms"'+((cut?cutRm:canRm)?'':' disabled')+'>&minus; Set</button>'+
  (wu<WU_MAX?'<button class="adw">+ Warm-up</button>':'')+(canRmW?'<button class="rmw">&minus; Warm-up</button>':'')+
  (maxRows(it)<3?'<button class="adm">+ Max test</button>':'')+(maxRows(it)?'<button class="rmm">&minus; Max test</button>':'')+
  '<span class="hint">'+(cut?(it.cutAdd?'+'+it.cutAdd+' for today only':''):it.sets>1&&!canRm?'Clear the last set to remove it':'')+'</span>'+
  ((it.extra||anyDone(d.id,exId)||role)?'':'<button class="skp">Skip today</button>')+'</div>';
 f.querySelector('.moref').addEventListener('click',()=>{ footOpen[exId]=!footOpen[exId]; render(); });
 const ads=f.querySelector('.ads'), rms=f.querySelector('.rms');
 if(ads) ads.addEventListener('click',()=>{ const n0=repsFor(it).length;
  if(cut){ if(!cutAddSet(it)) return; } else addSet(it);
  shiftMaxSlots(d.id,it,n0,repsFor(it).length); render(); });
 const am=f.querySelector('.adm'), rm=f.querySelector('.rmm');
 if(am) am.addEventListener('click',()=>{ if(addMaxRow(it)) render(); });
 if(rm) rm.addEventListener('click',()=>{ if(removeMaxRow(it,d.id)) render(); });
 if(rms) rms.addEventListener('click',()=>{ if(cut?cutRemoveSet(it,d.id):removeSet(it,d.id)) render(); });
 const aw=f.querySelector('.adw'), rw=f.querySelector('.rmw');
 if(aw) aw.addEventListener('click',()=>{ if(addWarmup(d,it)) render(); });
 if(rw) rw.addEventListener('click',()=>{ if(removeWarmup(d,it)) render(); });
 const kp=f.querySelector('.keep'), rx=f.querySelector('.rmx'), sk=f.querySelector('.skp');
 if(kp) kp.addEventListener('click',()=>{ keepExtra(it); render(); });
 if(rx) rx.addEventListener('click',()=>{ if(removeExtra(d,it)) render(); });
 if(sk) sk.addEventListener('click',()=>{ if(skipToday(d,it)) render(); });
 c.appendChild(f);
 pills(c,it,d); done(c,it,d); return c;
}
function pills(c,it,d){
 const exId=it.ex, alt=curAlt(d.id,exId), k=hkey(exId,alt);
 const rl=repsFor(it).map(r=>(r===null||r==='max')?'max':r).join(' · ');
 const b=pbOf(k);
 const rg=rangeLabel(it);
 let h='<span class="pill reps">'+setsOf(it)+' × '+(rg||rl)+'</span>';
 const idx=d.items.indexOf(it), role=ssRole(d,idx), partner=ssPartner(d,idx);
 if(role==='first') h+='<span class="pill ss">then '+vName(partner.ex,curAlt(d.id,partner.ex))+', no rest</span>';
 else if(role==='second') h+='<span class="pill ss">after '+vName(partner.ex,curAlt(d.id,partner.ex))+'</span>';
 const lr=learnedRest(k);
 if(lr&&role!=='first') h+='<span class="pill reps" title="Your typical rest over your last '+lr.n+' sets">rest '+fmtRest(lr.sec)+' · yours</span>';
 else if(restFor(it)!==REST_DEFAULT&&role!=='first') h+='<span class="pill reps">rest '+fmtRest(restFor(it))+'</span>';
 if(it.extra)h+='<span class="pill ss">today only</span>';
 if(alt)h+='<span class="pill swap">'+(PLACE==='home'&&alt!==gymSwaps[exId]?'home swap':'swapped')+'</span>';
 if(needsGym(exId))h+='<span class="pill ss">needs gym kit — swap or skip today</span>';
 if(b) h+='<span class="pill best">best '+b.w+'kg'+(b.reps?' × '+b.reps:'')+'</span>';
 else {
  /* no history for this variant yet - show a sibling's best so a swap still has a reference */
  const vm=variantMap(exId);
  const other=Object.keys(vm).filter(x=>x!==k).map(x=>({nm:vm[x],b:pbOf(x)})).filter(x=>x.b).sort((x,y)=>y.b.w-x.b.w)[0];
  if(other) h+='<span class="pill best">new here — '+other.nm+' best '+other.b.w+'kg</span>';
 }
 const co=coach(k,it);
 if(co) h+='<span class="pill coach '+co.kind+'">'+coachPill(co)+'</span>';
 const pb=pbCheck(d.id,exId,k);
 if(pb) h+='<span class="pill pb">'+I.tick+(pb.kind==='weight'?'PB weight':pb.kind==='reps'?'PB reps':pb.kind==='range'?'PB for '+pb.n+'+ reps':'First log')+'</span>';
 const sj=sinceJumpTxt(k), wy=[co&&co.why,sj].filter(Boolean);
 if(wy.length) h+='<div class="coachwhy'+(whyOpen[k]?' open':'')+'" role="button" aria-expanded="'+!!whyOpen[k]+'">'+wy.map(x=>'<span>'+x+'</span>').join('')+'</div>';
 const m=c.querySelector('.meta'); m.innerHTML=h;
 const cw=m.querySelector('.coachwhy'); if(cw) cw.addEventListener('click',()=>{ whyOpen[k]=!whyOpen[k]; cw.classList.toggle('open',!!whyOpen[k]); cw.setAttribute('aria-expanded',String(!!whyOpen[k])); });
 const cp=m.querySelector('.pill.coach');
 if(cp&&co&&(co.kind==='up'||co.kind==='stall'||co.kind==='down')) cp.addEventListener('click',()=>applyCoach(d,it,co.w));
}
function done(c,it,d){ const wu=wuOf(it); c.classList.toggle('complete', repsFor(it).every((_,i)=>{
 const a=cur[d.id]&&cur[d.id][it.ex]; return a&&a[wu+i]&&a[wu+i].done; })); }
function updateProgress(){
 const d=day(ACTIVE), total=setCount(d); let n=0;
 d.items.forEach(it=>{ if(!it.skip){ const wu=wuOf(it); repsFor(it).forEach((_,i)=>{ const a=cur[d.id]&&cur[d.id][it.ex]; if(a&&a[wu+i]&&a[wu+i].done)n++; }); } });
 document.getElementById('bar').style.width=total?(n/total*100)+'%':'0%';
 document.getElementById('pcount').textContent=n+' / '+total+' sets';
 const fb=document.getElementById('finishBtn'), any=Object.keys(cur[d.id]||{}).some(x=>Array.isArray(cur[d.id][x])&&cur[d.id][x].some(y=>y&&y.done));
 if(fb) fb.classList.toggle('quiet',!any);
}
/* Design review batch 3 (2026-12-20): menus and expanded lines stay as left
   across re-renders. UI state only, never stored. */
let headOpen={}, footOpen={}, whyOpen={}, warmOpen=false, monthOpen=false;
/* One row under the header: where you're training (tap to switch) and the cut. */
function statusRow(d){
 const c=document.createElement('div'); c.className='status';
 const n=PLACE==='home'&&d?d.items.filter(it=>swaps[it.ex]&&swaps[it.ex]!==gymSwaps[it.ex]).length:0;
 const other=Object.keys(PLACES).find(p=>p!==PLACE);
 c.innerHTML='<button class="schip place-chip" aria-label="Training at '+PLACES[PLACE]+'. Tap for '+PLACES[other]+'">'+PLACES[PLACE]+
  (PLACE==='home'&&n?' · '+n+' swaps':'')+' <span aria-hidden="true">⇄</span></button>';
 c.querySelector('.place-chip').addEventListener('click',async()=>{ await setPlace(other); render(); });
 const p=activeCut();
 if(p){ if(today()>p.end){ const cb=cutBar(); c.appendChild(cb); }
  else { const W=cutWeek(p), s=document.createElement('span'); s.className='schip cut';
   s.textContent='Cut · week '+W.n+' of '+W.of; c.appendChild(s);
   const t=document.createElement('span'); t.className='slbl'; t.textContent=(p.sets||CUT_SETS)+' sets each. + Set adds one for today.'; c.appendChild(t); } }
 return c; }

