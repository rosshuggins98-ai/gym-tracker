/* ============ SESSION SUMMARY ============
   Built by doNewSession() from the state *before* it writes history, so
   PBs and "vs last time" compare against what was there, not what was just
   saved. Pure data in; showSummary() only renders it. */
function summarise(d){
 const td=sessionDate(d.id), stale=td<today(), at=sessionPlace(d.id), sw=swapsFor(at), c=cur[d.id]||{}, p=prev[d.id]||{};
 /* An add-on: this date already has a saved session (gym earlier, two lifts
    at home now). Its set count and volume aren't held against a whole day. */
 const addon=Object.keys(hist).some(k=>(hist[k]||[]).some(e=>e.date===td)), places={};
 let setsDone=0, setsPlanned=setCount(d), vol=0, prevVol=0; const pbs=[], tops=[];
 d.items.forEach(it=>{
  /* the exercise the sets were ticked as (split sessions), else the swap */
  const a=c[it.ex]||[], st=a.find(x=>x&&x.done&&typeof x.al==='string'), al=st?(st.al||null):(sw[it.ex]||null), k=hkey(it.ex,al), nm=vName(it.ex,al);
  a.forEach(x=>{ if(x&&x.done) places[x.at||at]=1; });
  a.forEach(x=>{ if(x&&x.done&&x.t!=='warm'&&x.t!=='max') setsDone++; });
  vol+=exVolume(a); if(Array.isArray(p[it.ex])) prevVol+=exVolume(p[it.ex]);
  const e=topWithReps(d.id,it.ex);
  if(e){ tops.push({nm,top:e.top,reps:e.reps});
   const pb=pbCheck(d.id,it.ex,k); if(pb&&pb.kind!=='first') pbs.push({nm,kind:pb.kind,n:pb.n,top:e.top,reps:e.reps}); }
 });
 /* no duration for a workout saved on a later day */
 const start=stale?null:(sessionStart[d.id]||null);
 const both=places.gym&&places.home;
 return {day:d.name+' — '+d.tag+(both?' · gym, then home':at==='home'?' · at home':''),date:td,setsDone,setsPlanned,vol:Math.round(vol),prevVol:Math.round(prevVol),pbs,tops,
  mins:start?Math.max(1,Math.round((Date.now()-start)/60000)):null,addon};
}
function showSummary(S){
 const body=document.getElementById('sumBody'); if(!body) return;
 document.getElementById('sumTitle').textContent=S.pbs.length?'Workout saved · '+S.pbs.length+' PB'+(S.pbs.length===1?'':'s')+' 🎉':'Workout saved';
 const dv=S.prevVol&&!S.addon?Math.round((S.vol-S.prevVol)/S.prevVol*100):null;
 let h='<div class="note" style="margin-top:0">'+S.day+' · '+shortDate(S.date)+'</div>'+
  (S.addon?'<div class="note" style="margin-top:0">Added to '+shortDate(S.date)+'\'s session: one day, one rating.</div>':'')+
  '<div class="bigstat"><div class="s"><b>'+S.setsDone+(S.addon?'':'<small style="font-size:13px;color:var(--muted)">/'+S.setsPlanned+'</small>')+'</b><span>Sets</span></div>'+
  '<div class="s"><b>'+S.vol+'</b><span>kg moved</span></div>'+
  '<div class="s"><b>'+(S.mins!==null?S.mins:'—')+'</b><span>'+(S.mins===1?'Minute':'Minutes')+'</span></div></div>';
 if(dv!==null) h+='<div class="note">'+(dv>0?'+':'')+dv+'% volume vs last time on this day ('+S.prevVol+'kg).</div>';
 /* showSummary runs after doNewSession has written history, so a milestone
    this session reached is already there to find. */
 const ms=milestonesOn(S.date);
 if(ms.length) h+='<h5>Milestone'+(ms.length===1?'':'s')+' 🎉</h5>'+ms.map(msRow).join('');
 if(S.pbs.length) h+='<h5>Personal bests</h5>'+S.pbs.map(x=>'<div class="pbrow"><span class="tag">'+(x.kind==='weight'?'Weight':x.kind==='range'?x.n+'+ reps':'Reps')+'</span>'+
  '<span class="nm">'+x.nm+'</span><span class="dt">'+x.top+'kg'+(x.reps?' × '+x.reps:'')+'</span></div>').join('');
 if(S.tops.length) h+='<h5>Top sets</h5>'+S.tops.map(x=>'<div class="goal"><span class="nm">'+x.nm+'</span><span class="tg">'+x.top+'kg'+(x.reps?' × '+x.reps:'')+'</span></div>').join('');
 else h+='<div class="empty">Nothing was logged this session.</div>';
 h+='<div class="place effort" id="sumEffort">'+effortRow(S.date)+'</div>';
 h+='<div class="sessnote">'+sessNoteRow(S.date)+'</div>';
 h+='<div class="hr"></div>'+bodyweightBlock()+
  '<div class="note" id="sumBackup">'+(typeof fetch==='function'&&/^https?:$/.test(location.protocol)?'Backing up…':'')+'</div>';
 body.innerHTML=h;
 wireBodyweight(()=>showSummary(S)); wireEffort(S.date); wireSessNote(S.date);
 applyAccent(); document.getElementById('sumbg').classList.add('show');
}
function closeSummary(){ document.getElementById('sumbg').classList.remove('show'); }
document.getElementById('sumbg').addEventListener('click',e=>{ if(e.target.id==='sumbg')closeSummary(); });

