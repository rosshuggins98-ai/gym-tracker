/* ============ SESSION LOG ============
   One record per Finish (2026-12-01, agreed with Ross). History is per
   lift, so until now nothing said "Workout A, gym then home, 52 minutes":
   which workout a date was lived only in prev._date, and a session's
   length was shown on the summary and then lost. gt4_sessions, in backups as
   `sessions`:
     {date, day, name, at, start, end, sets, lifts}
       at     'gym' | 'home' | 'both' (sets ticked at each)
       start  ms of the first tick, end ms of Finish; both null for a
              workout saved on a later day (its length isn't known)
       sets   working sets saved; lifts: the history keys saved
   A day can hold several (a gym session, then a home add-on). Days from
   before this build have no record; everything that reads the log copes. */
let sessions=[];
function logSession(d,td,at,sw){ const keys=[], places={}; let n=0;
 d.items.forEach(it=>{ if(it.skip||!topWithReps(d.id,it.ex)) return;
  setGroups(cur[d.id]&&cur[d.id][it.ex],it.ex,sw,at).forEach(G=>{ const w=G.slots.filter(x=>x.t!=='warm');   /* max tests count as sets done here: the session did them */
   if(!w.length) return; n+=w.length; places[G.at]=1; if(keys.indexOf(G.k)<0) keys.push(G.k); }); });
 if(!n) return null;
 const live=td===today(), start=live?(sessionStart[d.id]||null):null;
 const rec={date:td,day:d.id,name:d.name,at:places.gym&&places.home?'both':places.home?'home':'gym',
  start,end:live?Date.now():null,sets:n,lifts:keys};
 sessions.push(rec); sessions.sort((a,b)=>a.date<b.date?-1:a.date>b.date?1:(a.end||0)-(b.end||0));
 Store.set('gt4_sessions',sessions); return rec; }
function sessionsOn(date){ return sessions.filter(s=>s.date===date); }
function sessionMins(s){ return s.start&&s.end&&s.end>s.start?Math.max(1,Math.round((s.end-s.start)/60000)):null; }
/* "Workout A · gym · 52 min", one line per Finish on a date. */
function sessionLines(date){ return sessionsOn(date).map(s=>{ const m=sessionMins(s);
 return escHTML(s.name||'Workout')+' · '+PLACE_LABEL[s.at].toLowerCase()+(m?' · '+m+' min':'')+' · '+s.sets+' set'+(s.sets===1?'':'s'); }); }
