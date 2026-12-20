/* ============ STRENGTH CHECK ============
   Agreed with Ross on 2026-10-26: "where am I strong, where could I use
   more focus, and how do I compare with other lifters". Three parts, shown
   on Progress (strengthBlock) and the chart sheet (slLink):

   1. Strengths and focus: his own lifts against themselves (last 4 weeks
      vs the 4 before, through liftThenNow, the same numbers as Compare),
      and the balance of working sets between opposing muscles. Sets, not
      kg, because machine numbers aren't comparable from one machine to the
      next (his two pushdown machines).
   2. Against other lifters: see standardsBody (2026-12-20).
   3. A link to Strength Level for each lift it has a page for. Their terms
      forbid copying their standards, so the app only links; it never
      fetches anything from either site. */

/* Comparing with other lifters (2026-12-20, Ross chose: built-in data where
   it's open, his own levels for every other lift, one body weight number).

   Built-in: FitnessVolt's gym percentiles (self-reported lifts from the
   Symmetric Strength dataset, as estimated one-rep maxes, by body weight
   class), released under CC BY 4.0 on fitnessvolt.com/strength-standards/
   strength-data/. Credit "Powered by FitnessVolt" wherever they're shown.
   Only bench, incline bench and shoulder press, the lifts that data covers
   that Ross trains. Taken 2026-12-20. Rows: [class kg, 25th, median, 75th,
   90th]; an open-ended class (120+, 84+) is placed at +10kg.
   Before this, the app used FitnessVolt's Beginner-to-Elite bench table.
   That table is their own model and their pages mark it "All Rights
   Reserved", so it was replaced by the open percentiles.

   His own levels: five kg one-rep maxes per lift (Beginner to Elite) that he
   types in, from Strength Level or anywhere else. The app ships none. */
const GYM_PCT={
 bench:{male:[[59,51.7,61.9,72.6,83.5],[66,63.1,74.1,85.2,96.8],[74,71.4,82.3,95.8,107.8],[83,79.3,92.6,106.7,119.5],
   [93,84.6,99.8,116.4,131.1],[105,89.5,106.7,124.7,143.3],[120,91.9,111.1,133.3,151.3],[130,81.6,109.1,140.2,167.1]],
  female:[[47,24.2,34.2,41.1,46.8],[52,31.4,37.9,45.0,51.6],[57,36.2,43.7,51.1,56.8],[63,37.5,45.0,53.9,63.7],
   [69,39.8,47.6,57.4,66.1],[76,41.8,50.2,60.0,72.6],[84,43.7,52.9,65.3,77.3],[94,43.7,54.0,64.9,82.4]]},
 incline:{male:[[59,43.7,53.3,63.5,73.7],[66,55.0,66.1,74.7,82.8],[74,62.3,72.0,83.2,93.3],[83,68.0,79.7,92.5,103.4],
   [93,72.6,86.3,100.0,112.7],[105,76.7,92.5,107.7,123.5],[120,82.0,99.8,114.0,129.3],[130,71.4,99.2,121.5,141.9]],
  female:[[47,15.9,23.4,46.7,53.3],[52,25.3,33.3,37.3,42.3],[57,29.3,37.3,44.1,49.3],[63,31.4,37.3,44.3,52.8],
   [69,32.8,39.7,45.0,56.5],[76,34.5,40.2,48.0,59.9],[84,36.3,47.6,53.5,60.5],[94,39.1,46.7,55.7,95.1]]},
 ohp:{male:[[59,34.2,40.8,48.0,55.0],[66,40.8,47.6,55.4,62.4],[74,46.2,53.3,60.9,68.0],[83,50.7,58.7,67.4,75.5],
   [93,54.0,63.5,73.5,82.0],[105,57.2,67.7,78.7,89.1],[120,58.3,71.4,82.6,94.7],[130,52.9,69.4,87.3,104.5]],
  female:[[47,15.9,24.0,29.2,33.7],[52,22.5,27.2,31.8,36.0],[57,25.5,30.0,33.9,38.0],[63,26.5,30.7,35.8,39.8],
   [69,28.5,33.4,38.7,45.0],[76,28.4,34.4,40.0,45.4],[84,30.7,37.0,44.0,50.3],[94,30.4,37.4,45.2,53.9]]}};
const GYM_LIFT={bench:'Bench press',incline:'Incline bench press',ohp:'Shoulder press'};
const PCTS=[25,50,75,90], PCT_NAME={25:'25th',50:'median',75:'75th',90:'90th'};
/* Which built-in table a history key compares with, and how: dumbbells are
   per hand, and two dumbbells press roughly 80% of a barbell. Approximate. */
const DB_TO_BB=0.8;
const GYM_MAP={bench:{t:'bench',f:1},dbbench:{t:'bench',f:2/DB_TO_BB},incline:{t:'incline',f:2/DB_TO_BB},
 ohp:{t:'ohp',f:1},dbshoulder:{t:'ohp',f:2/DB_TO_BB}};
const STD_LEVELS=['Beginner','Novice','Intermediate','Advanced','Elite'];
const FV_CREDIT='<a href="https://fitnessvolt.com/strength-standards/strength-data/" target="_blank" rel="noopener">Powered by FitnessVolt</a> (CC BY 4.0)';

/* Who the comparison is for: sex and one body weight number (profile.bw,
   kg), updated now and then. Without it, the latest body weight log
   reading. gt4_profile, in backups as `profile`. */
let profile={};
async function setSex(s){ if(s==='male'||s==='female') profile.sex=s; else delete profile.sex; await Store.set('gt4_profile',profile); }
async function setBW(v){ const n=parseFloat(String(v).replace(',','.')); if(!(n>=30&&n<=300)) return false;
 profile.bw=Math.round(n*10)/10; await Store.set('gt4_profile',profile); return true; }
function latestBW(){ return bodyweight.length?bodyweight[bodyweight.length-1]:null; }
function bodyNow(){ if(profile.bw>0) return profile.bw; const b=latestBW(); return b?b.kg:null; }

/* His own levels, per history key: [Beginner..Elite] kg one-rep maxes.
   gt4_targets, in backups as `targets`. */
let targets={};
function cleanLevels(a){ if(!Array.isArray(a)||a.length!==5) return null;
 const v=a.map(x=>Math.round(parseFloat(String(x).replace(',','.'))*10)/10);
 return v.every((x,i)=>x>0&&(i===0||x>v[i-1]))?v:null; }
async function setTargets(k,a){ if(a===null){ delete targets[k]; await Store.set('gt4_targets',targets); return true; }
 const v=cleanLevels(a); if(!v) return false; targets[k]=v; await Store.set('gt4_targets',targets); return true; }

/* Best estimated one-rep max over the last 8 weeks for a key, from sets of
   10 reps or fewer (like the chart's Est. max). {e1, set, date} */
function bestE1(k,days){ const from=addDays(today(),-(days||56)); let b=null;
 (hist[k]||[]).forEach(e=>{ if(e.date<from) return;
  workSets(e).forEach(s=>{ const v=e1RMShown(s.w,s.r); if(v&&s.w>0&&(!b||v>b.e1)) b={e1:v,set:s,date:e.date}; }); });
 return b; }

/* The gym percentile row at a body weight: interpolated between classes,
   clamped at the ends. [p25, p50, p75, p90] */
function gymRow(t,sex,bw){ const T=GYM_PCT[t]&&GYM_PCT[t][sex]; if(!T||!(bw>0)) return null;
 if(bw<=T[0][0]) return T[0].slice(1);
 if(bw>=T[T.length-1][0]) return T[T.length-1].slice(1);
 let i=0; while(T[i+1][0]<bw) i++;
 const a=T[i], b=T[i+1], f=(bw-a[0])/(b[0]-a[0]);
 return a.slice(1).map((v,j)=>Math.round((v+(b[j+1]-v)*f)*10)/10); }
/* Where an estimated max sits among gym lifters: {pct (rough, 0-99), row,
   next: {p, kg} or null}. Below the 25th and above the 90th are reported as
   such rather than guessed. */
function gymPct(e1,row){ if(!row) return null; let pct;
 if(e1<row[0]) pct=null; else if(e1>=row[3]) pct=90;
 else { let i=0; while(e1>=row[i+1]) i++; pct=Math.round(PCTS[i]+(e1-row[i])/(row[i+1]-row[i])*(PCTS[i+1]-PCTS[i])); }
 const ni=row.findIndex(v=>v>e1);
 return {pct,row,below:e1<row[0],top:e1>=row[3],next:ni<0?null:{p:PCTS[ni],kg:Math.round((row[ni]-e1)*10)/10}}; }
/* Built-in comparison for a key, or null. */
function gymFor(k){ const m=GYM_MAP[k], bw=bodyNow(); if(!m||!profile.sex||!bw) return null;
 const B=bestE1(k); if(!B) return {t:m.t,none:true};
 const e1=Math.round(B.e1*m.f*10)/10;
 return Object.assign({t:m.t,e1,B,conv:m.f!==1,bw},gymPct(e1,gymRow(m.t,profile.sex,bw))); }
/* Own levels for a key: {level (-1 below Beginner), next {name, kg} or null}. */
function ownFor(k){ const L=targets[k]; if(!L) return null; const B=bestE1(k); if(!B) return {L,none:true};
 let level=-1; L.forEach((v,i)=>{ if(B.e1>=v) level=i; });
 return {L,B,e1:B.e1,level,next:level<4?{name:STD_LEVELS[level+1],kg:Math.round((L[level+1]-B.e1)*10)/10}:null}; }
/* The next mark to aim for, as a one-rep max, for the chart's guide line. */
function nextMark(k){ const O=ownFor(k); if(O&&O.next) return {val:O.L[O.level+1],label:O.next.name};
 const G=gymFor(k); if(G&&G.next&&!G.none) return {val:Math.round(G.row[PCTS.indexOf(G.next.p)]/(GYM_MAP[k].f)*10)/10,label:PCT_NAME[G.next.p]==='median'?'Gym median':PCT_NAME[G.next.p]+' %ile'};
 return null; }
function pctLine(G){ return G.below?'Under the 25th percentile of gym lifters':G.top?'Top 10% of gym lifters':'Stronger than about '+G.pct+'% of gym lifters'; }
function bar(marks,val,labels){ const max=marks[marks.length-1]*1.08, pos=v=>Math.min(100,Math.max(0,Math.round(v/max*100)));
 return '<div class="stdbar"><i style="width:'+pos(val)+'%"></i>'+marks.map(v=>'<em style="left:'+pos(v)+'%"></em>').join('')+'</div>'+
  '<div class="stdticks">'+marks.map((v,i)=>'<span style="left:'+pos(v)+'%">'+labels[i]+'</span>').join('')+'</div>'; }

/* One row per lift in the plan: built-in percentile and/or own levels. */
let stdEdit=null;
function standardsBody(){
 const sexBtns='<div class="place" id="sexPick"><span class="lbl">Compare with</span>'+[['male','Men'],['female','Women']].map(([v,l])=>
  '<button data-s="'+v+'"'+(profile.sex===v?' class="on"':'')+'>'+l+'</button>').join('')+'</div>';
 const bw=bodyNow();
 const bwRow='<div class="erow bwrow"><div class="en u-grow"><small>Your body weight, kg'+(profile.bw?'':bw?' (from your log)':'')+'</small>'+
  '<input id="stdBw" inputmode="decimal" placeholder="e.g. 82" value="'+(profile.bw||'')+'"></div><button class="mini u-btn-sm" id="stdBwGo">Save</button></div>';
 let h=sexBtns+bwRow+'<div class="note">One number is enough. Update it every month or two.</div>';
 const ks=planKeys(); let anyGym=false;
 ks.forEach(k=>{ const G=gymFor(k), O=ownFor(k), nm=escHTML(keyName(k)); if(G&&!G.none) anyGym=true;
  const ed=stdEdit===k, bare=!O&&!(G&&!G.none)&&!ed;
  h+='<div class="stdrow'+(bare?' bare':'')+'" data-k="'+escHTML(k)+'"><div class="stdhead"><b>'+nm+'</b>'+
   (bare?'<button class="mini u-btn-sm stdopen">Add levels</button>':
    (O||G?'<span>'+((O&&O.B)||(G&&G.B)?'est. max '+((O&&O.e1)||(G&&G.B.e1))+'kg':'no set of 10 or fewer in 8 weeks')+'</span>':''))+'</div>';
  if(bare){ h+='</div>'; return; }
  if(G&&!G.none){
   h+='<div class="stdlv"><b>'+pctLine(G)+'</b><span>'+(G.next?G.next.kg+'kg to the '+PCT_NAME[G.next.p]:'')+'</span></div>'+
    bar(G.row,G.e1,['25','Med','75','90'])+
    '<div class="note">'+GYM_LIFT[G.t]+' at '+G.bw+'kg'+(G.conv?', from your dumbbells as a barbell max of about '+G.e1+'kg (rough)':'')+'. '+FV_CREDIT+'.</div>';
  }
  if(O&&!O.none){
   h+='<div class="stdlv"><b>'+(O.level>=0?STD_LEVELS[O.level]:'Working towards Beginner')+'</b><span>'+(O.next?O.next.kg+'kg to '+O.next.name:'Top level')+'</span></div>'+
    bar(O.L,O.e1,['B','N','I','A','E']);
  }
  const L=targets[k]||['','','','',''];
  h+=ed?'<div class="stdedit">'+STD_LEVELS.map((n,i)=>'<label><span>'+n+'</span><input inputmode="decimal" data-i="'+i+'" value="'+(L[i]||'')+'"></label>').join('')+
    '<div class="note">One-rep max in kg for each level at your body weight, e.g. from this lift\'s Strength Level page.</div>'+
    '<div class="ptbtns"><button class="dbtn stdsave">Save levels</button>'+(targets[k]?'<button class="mini stdclear">Clear</button>':'')+'<button class="mini stdcancel">Cancel</button></div></div>':
   '<button class="mini u-btn-sm stdopen">'+(targets[k]?'Edit your levels':'Add your levels')+'</button>';
  h+='</div>'; });
 if(!profile.sex||!bw) h+='<div class="note">Pick men or women and add your body weight to see bench, incline and shoulder press against other gym lifters.</div>';
 return h; }

function strengthWire(rerender){
 document.querySelectorAll('#sexPick button').forEach(b=>b.addEventListener('click',async()=>{ await setSex(profile.sex===b.dataset.s?'':b.dataset.s); rerender(); }));
 const inp=document.getElementById('stdBw'), go=document.getElementById('stdBwGo');
 const save=async()=>{ if(inp&&await setBW(inp.value)) rerender(); else if(inp) inp.classList.add('bad'); };
 if(go) go.addEventListener('click',save);
 if(inp) inp.addEventListener('keydown',e=>{ if(e.key==='Enter') save(); });
 document.querySelectorAll('.stdrow').forEach(r=>{ const k=r.dataset.k;
  const op=r.querySelector('.stdopen'); if(op) op.addEventListener('click',()=>{ stdEdit=k; rerender(); });
  const cc=r.querySelector('.stdcancel'); if(cc) cc.addEventListener('click',()=>{ stdEdit=null; rerender(); });
  const cl=r.querySelector('.stdclear'); if(cl) cl.addEventListener('click',async()=>{ await setTargets(k,null); stdEdit=null; rerender(); });
  const sv=r.querySelector('.stdsave'); if(sv) sv.addEventListener('click',async()=>{
   const v=[...r.querySelectorAll('.stdedit input')].map(x=>x.value);
   if(await setTargets(k,v)){ stdEdit=null; rerender(); } else { const n=r.querySelector('.stdedit .note'); if(n) n.textContent='Five weights in kg, each heavier than the one before.'; } }); }); }

/* The chart page's line: where this lift sits now. */
function stdLine(k){ const G=gymFor(k), O=ownFor(k), out=[];
 if(O&&!O.none) out.push((O.level>=0?STD_LEVELS[O.level]:'Below Beginner')+(O.next?', '+O.next.kg+'kg to '+O.next.name:''));
 if(G&&!G.none) out.push(pctLine(G)+(G.next?', '+G.next.kg+'kg to the '+PCT_NAME[G.next.p]:''));
 return out.length?'<div class="ck-line">'+out.join('. ')+'.</div>':''; }

/* Lifts in the current plan, as the history keys they're logged under at the
   gym (the plan's own exercises, so the list stays about what he trains). */
function planKeys(){ const sw=gymSwapMap(), seen={}, out=[];
 PLAN.days.forEach(d=>d.items.forEach(it=>{ if(it.extra) return; const k=hkey(it.ex,sw[it.ex]||null); if(!seen[k]){ seen[k]=1; out.push(k); } }));
 return out; }

/* Strengths and focus. Moving: best gains over the last 4 weeks.
   Focus: stalled (no better in 3 sessions) or not up on the 4 weeks before. */
function strengthsFocus(){ const ks=planKeys(), rows=ks.map(k=>liftThenNow(k,'4w')).filter(r=>r&&r.was&&r.pct!==null);
 const moving=rows.filter(r=>r.pct>0.02).sort((a,b)=>b.pct-a.pct).slice(0,3);
 const focus=[]; if(!activeCut()) ks.forEach(k=>{ const r=rows.find(x=>x.k===k);
  if(stalled(k)) focus.push({k,nm:keyName(k),why:'no better in its last 3 sessions'});
  else if(r&&r.pct<=0.02) focus.push({k,nm:keyName(k),why:r.pct<-0.02?pctTxt(r.pct)+' on the 4 weeks before':'level with the 4 weeks before'}); });
 return {moving,focus:focus.slice(0,4)}; }

/* Working sets in the last 4 weeks for each opposing pair. Flagged when the
   smaller side is under 75% of the bigger. */
const PAIRS=[{a:'back',b:'chest',an:'Pulling (back)',bn:'Pushing (chest)'},
 {a:'hamstrings',b:'quads',an:'Hamstrings',bn:'Quads'},{a:'biceps',b:'triceps',an:'Biceps',bn:'Triceps'}];
function pairBalance(){ const to=addDays(today(),1), s=setsByGroup(addDays(to,-28),to,false);
 return PAIRS.map(p=>{ const a=s[p.a]||0, b=s[p.b]||0, lo=Math.min(a,b), hi=Math.max(a,b);
  return Object.assign({},p,{na:a,nb:b,off:hi>0&&lo<hi*0.75,low:a<b?p.an:p.bn}); }).filter(p=>p.na||p.nb); }

function strengthBlock(){
 let h='<h5>Strengths and focus</h5>';
 const SF=strengthsFocus();
 if(SF.moving.length) h+='<div class="ck-line good">Moving fastest: '+SF.moving.map(r=>escHTML(r.nm)+' '+pctTxt(r.pct)).join(', ')+'</div>';
 if(SF.focus.length) h+='<div class="ck-line warn">Could use focus: '+SF.focus.map(f=>escHTML(f.nm)+' ('+f.why+')').join('; ')+'</div>';
 if(activeCut()) h+='<div class="ck-line">Cutting: lifts that hold their weight are doing their job, so none are flagged for focus until the cut ends.</div>';
 else if(!SF.moving.length&&!SF.focus.length) h+='<div class="note">Needs a few more weeks of sessions to compare.</div>';
 const PB=pairBalance();
 if(PB.length){
  h+=PB.map(p=>{ const t=p.na+p.nb, w=t?Math.round(p.na/t*100):50;
   return '<div class="pair'+(p.off?' off':'')+'"><div class="pl"><span>'+p.an+' '+fmtSets(p.na)+'</span><span>'+fmtSets(p.nb)+' '+p.bn+'</span></div>'+
    '<div class="pbar"><i style="width:'+w+'%"></i></div></div>'; }).join('');
  const off=PB.filter(p=>p.off);
  h+='<div class="note">Working sets in the last 4 weeks. '+(off.length?'Behind: <b>'+off.map(p=>p.low).join('</b> and <b>')+'</b>. An extra set or two a week would even it up.':'All three pairs are close to even.')+
   ' Sets, not kg, because machines differ.</div>';
 }
 h+='<h5>Against other lifters</h5>'+standardsBody();
 return h; }

function wireStrength(rerender){ strengthWire(rerender); }

/* Strength Level pages, by history key. Only pages confirmed to exist
   (2026-10-26); anything else gets no link rather than a dead one. */
const SL_SLUG={bench:'bench-press',dbbench:'dumbbell-bench-press',mchest:'chest-press',incline:'incline-dumbbell-bench-press',
 latpulldown:'lat-pulldown',cablerow:'seated-cable-row',legext:'leg-extension',legcurl:'seated-leg-curl',legpress:'sled-leg-press',
 dbcurl:'dumbbell-curl',hammer:'dumbbell-hammer-curl',lateral:'dumbbell-lateral-raise',pushdown:'tricep-pushdown',pushdown2:'tricep-pushdown',
 'alt::rope-pushdown':'tricep-rope-pushdown',cablecurl:'cable-bicep-curl',dbrdl:'dumbbell-romanian-deadlift',rdl:'romanian-deadlift',
 goblet:'goblet-squat',hipthrust:'hip-thrust',squat:'squat',deadlift:'deadlift',cablecrunch:'high-pulley-crunch',mcrunch:'machine-seated-crunch',
 dbshoulder:'dumbbell-shoulder-press',ohp:'overhead-press'};
function slUrl(k){ const s=SL_SLUG[k]; return s?'https://strengthlevel.com/strength-standards/'+s+'/kg':null; }
function slLink(k){ const u=slUrl(k); if(!u) return '';
 return '<a class="dbtn sl" href="'+u+'" target="_blank" rel="noopener">Compare on Strength Level ↗</a>'; }
