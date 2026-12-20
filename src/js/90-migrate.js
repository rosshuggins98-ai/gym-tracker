/* ============ MIGRATION ============ */
function migrate(h){
 const out={};
 Object.keys(h||{}).forEach(k=>{
  const p=k.split('::'), base=p[0], variant=p[1];
  const nb=MIGRATE[base]||base;
  /* A shared alt:: key whose name has since been promoted to a real library
     exercise (e.g. "Chest-Supported Row" was only ever a swap alt until the
     full-body plan needed it as a slot of its own). hkey() now resolves that
     name straight to the id, so history logged under the old alt:: key has to
     follow it or the exercise starts from zero. */
  if(base==='alt'&&variant){
   const id=Object.keys(LIB).filter(x=>slug(LIB[x].n)===variant)[0];
   const nk=id||k; out[nk]=(out[nk]||[]).concat(h[k]||[]); return;
  }
  if(!variant){
   if(!LIB[nb]&&nb.indexOf('c_')!==0) { out[k]=(out[k]||[]).concat(h[k]||[]); return; }
   out[nb]=(out[nb]||[]).concat(h[k]||[]); return;
  }
  /* Old-style swapped-variant key (base::slug from before alternates got a shared,
     name-based key). Recover the original alt text from the base's alt list so it
     lands on the same key hkey() would produce today — merged into a real exercise
     if the name matches one, otherwise the shared alt:: key. Unrecoverable slugs
     (base since renamed/removed) fall back to their old key rather than vanishing. */
  const orig=((LIB[nb]&&LIB[nb].alts)||[]).filter(a=>slug(a)===variant)[0];
  const nk=orig?hkey(nb,orig):(nb+'::'+variant);
  out[nk]=(out[nk]||[]).concat(h[k]||[]);
 });
 Object.keys(out).forEach(k=>out[k].sort((a,b)=>a.date<b.date?-1:a.date>b.date?1:0));
 return out;
}
async function pullLegacy(){
 /* history from v3 blob + v1/v2 per-exercise keys */
 let merged={};
 const v3=await Store.get('gt3_hist'); if(v3){ merged=Object.assign(merged,v3); legacyFound++; }
 const oldIds=Object.keys(MIGRATE).filter(k=>k.indexOf('d1_')===0||k.indexOf('d2_')===0);
 const vals=await Promise.all(oldIds.map(id=>Store.get('gt_hist_'+id)));
 oldIds.forEach((id,i)=>{ if(vals[i]&&vals[i].length){ merged[id]=(merged[id]||[]).concat(vals[i]); legacyFound++; } });
 return migrate(merged);
}
/* Recover weights typed into older versions that were never "finished" */
async function pullLegacyWeights(){
 const out={};
 const keys=['gt3_cur_d1','gt3_cur_d2','gt3_cur_d3','gt3_prev_d1','gt3_prev_d2','gt3_prev_d3',
             'gt_d1_cur','gt_d2_cur','gt_d1_prev','gt_d2_prev'];
 const blobs=await Promise.all(keys.map(k=>Store.get(k)));
 blobs.forEach(b=>{
  if(!b||typeof b!=='object') return;
  Object.keys(b).forEach(oldId=>{
   const arr=b[oldId]; if(!Array.isArray(arr)) return;
   const ws=arr.map(x=>(x&&x.w)?x.w:null);
   if(!ws.some(Boolean)) return;
   const nid=MIGRATE[oldId]||oldId;
   if(!LIB[nid]) return;
   if(!out[nid]) { out[nid]=ws; legacyFound++; }
   else out[nid]=out[nid].map((v,i)=>v||ws[i]||null);
  });
 });
 return out;
}

/* One-off, 2026-10-07: drop an entry that repeats the one before it exactly
   (top, reps, volume and sets) a day later -- the same session saved twice
   (seen on 15/16 Sep). Volume must be recorded and non-zero, so an older
   top-set-only entry that happens to match is left alone. Run once at boot
   (flag gt4_dedupe1) and on every import, never on live logging. */
function dropDupeDays(h){ let n=0;
 Object.keys(h||{}).forEach(k=>{ const a=h[k]; if(!Array.isArray(a)) return;
  for(let i=a.length-1;i>0;i--){ const e=a[i], p=a[i-1];
   const gap=(new Date(e.date)-new Date(p.date))/864e5;
   if(gap>=0&&gap<=1&&e.top===p.top&&e.reps===p.reps&&e.vol>0&&e.vol===p.vol&&
      JSON.stringify(e.sets||null)===JSON.stringify(p.sets||null)){ a.splice(i,1); n++; } } });
 return n; }
/* Clear out retired plans' in-progress and last-time data (2026-12-01,
   agreed with Ross). cur and prev are keyed by day id, and the days of every
   plan since August were still there: push/pull/legs and the first full-body
   plan, including 14 sets ticked in September and never saved, which made
   up 8.5KB of his 14KB of cur/prev. Kept: the plan's days, and the days of any
   saved routine (loading one brings its days back). In the plan's own days,
   an exercise no longer in that day loses its unticked prefill. History is
   never touched, and "last time" falls back to it for anything cleared.
   Runs at boot and on import; returns how many records went. */
function pruneDays(){ const keep={}; let n=0;
 PLAN.days.forEach(d=>{ keep[d.id]=d; });
 (routines||[]).forEach(r=>(r.days||[]).forEach(d=>{ if(!keep[d.id]) keep[d.id]=true; }));
 [cur,prev,warmDone].forEach(o=>{ if(!o) return; Object.keys(o).forEach(id=>{ if(!keep[id]){ delete o[id]; n++; } }); });
 PLAN.days.forEach(d=>{ const c=cur[d.id]; if(!c) return;
  Object.keys(c).forEach(ex=>{ const a=c[ex];
   if(!d.items.some(it=>it.ex===ex)&&!(Array.isArray(a)&&a.some(x=>x&&x.done))){ delete c[ex]; n++; } }); });
 return n; }

/* Plan changes Ross asked for on 2026-12-20, made once to the plan on his
   phone (behind gt4_planfix1), not by loading a preset: loading a preset
   replaces the whole plan, which is what had been wiping his own order,
   rest and set changes. Only the named exercises change:
     - lateral raise -> DB shoulder press (planned exercise)
     - hammer curl, DB curl -> preacher curl (planned exercise)
     - barbell squat -> leg press; a swap to squat on any slot is dropped so
       leg press is planned (squat stays on leg press's swap list)
     - the compound leg lift moves to second in each workout
   A replacement takes its sets/reps/rest from the same exercise elsewhere
   in the plan when there is one. A day that would then hold an exercise
   twice keeps the first. The plan as it was is saved as a routine
   ("Before 20 Dec changes"), so one tap on Load puts it back. */
const PLANFIX_SWAP={lateral:'dbshoulder',hammer:'preacher',dbcurl:'preacher',squat:'legpress'};
const COMPOUND_LEGS=['legpress','squat','frontsquat','rdl','dbrdl','goblet','deadlift','hacksquat'];
const SQUAT_NAMES=['barbell squat','squat'];
function planFix20Dec(plan,sw){ let n=0;
 const tmpl={}; plan.days.forEach(d=>d.items.forEach(it=>{ if(!tmpl[it.ex]&&!it.extra) tmpl[it.ex]=it; }));
 const fresh={dbshoulder:{sets:3,reps:[10,10,10],lo:8,rest:90}};
 plan.days.forEach(d=>{
  d.items=d.items.filter(it=>!it.extra); d.items.forEach(it=>{ delete it.skip; delete it.cutAdd; delete it.maxAdd; });
  d.items.forEach(it=>{
   const s=sw&&sw[it.ex];
   if(s&&SQUAT_NAMES.indexOf(String(s).toLowerCase())>=0){ delete sw[it.ex]; if(it.ex!=='legpress'){ it.ex='legpress'; } n++; }
   const to=PLANFIX_SWAP[it.ex]; if(!to) return;
   const t=tmpl[to]&&!PLANFIX_SWAP[to]?tmpl[to]:(fresh[to]||null);
   if(sw) delete sw[it.ex];
   it.ex=to; n++;
   if(t){ it.sets=t.sets; it.reps=(t.reps||[]).slice(); if(t.lo) it.lo=t.lo; else delete it.lo;
    if(t.rest) it.rest=t.rest; else delete it.rest; if(t.wu) it.wu=t.wu; else delete it.wu; }
   delete it.super; });
  const seen={}; d.items=d.items.filter(it=>{ if(seen[it.ex]) { n++; return false; } seen[it.ex]=1; return true; });
  const ci=d.items.findIndex(it=>COMPOUND_LEGS.indexOf(it.ex)>=0);
  if(ci>1){ const [c]=d.items.splice(ci,1); d.items.splice(1,0,c); n++; }
 });
 return n; }
async function runPlanFix(){ if(await Store.get('gt4_planfix1')) return false;
 const before=cleanDays(PLAN.days), sw=gymSwapMap(), gsw=JSON.parse(JSON.stringify(sw));
 const n=planFix20Dec(PLAN,gsw);
 await Store.set('gt4_planfix1',today());
 if(!n) return false;
 routines.push({id:newRoutineId(),label:'Before 20 Dec changes',savedISO:today(),days:before});
 if(PLACE==='home') gymSwaps=gsw; else swaps=gsw;
 Object.keys(homePicks).forEach(id=>{ if(!PLAN.days.some(d=>d.items.some(it=>it.ex===id))) delete homePicks[id]; });
 refreshPrefills();
 await Promise.all([Store.set('gt4_plan',PLAN),Store.set('gt4_routines',routines),Store.set('gt4_swaps',gsw),Store.set('gt4_homeswaps',homePicks),Store.set('gt4_cur',cur)]);
 return true; }
