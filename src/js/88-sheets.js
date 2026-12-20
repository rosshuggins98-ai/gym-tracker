/* ============ SHEETS: focus, Escape, back button (design review batch 4, 2026-12-20) ============ */
/* Every sheet is a .sheet-bg shown with the class "show", and each one
   closes when its backdrop is clicked. This watches for that class instead
   of touching each open/close function:
   - on open: remember what had focus, move focus into the sheet, and push a
     history entry so the phone's back button closes the sheet rather than
     leaving the app;
   - on close: put focus back, and take our history entry off again;
   - Escape (a keyboard) and back close the sheet on top. */
let sheetStack=[], sheetPopIgnore=0, sheetPushWait=[];
/* history.back() finishes later; a sheet opened meanwhile (Save, then the
   summary) pushes its entry once that back has landed, or the back would
   take it. */
function sheetPush(id){ if(sheetPopIgnore>0){ sheetPushWait.push(id); return; } try{ history.pushState({gtSheet:id},''); }catch(e){} }
function sheetClose(bg){ bg.dispatchEvent(new MouseEvent('click',{bubbles:true})); }
function sheetOpened(bg){
 if(sheetStack.some(s=>s.bg===bg)) return;
 sheetStack.push({bg,from:document.activeElement});
 const sh=bg.querySelector('.sheet'); if(sh){ if(!sh.hasAttribute('tabindex')) sh.setAttribute('tabindex','-1');
  sh.setAttribute('role','dialog'); sh.setAttribute('aria-modal','true');
  const h=sh.querySelector('h4'); if(h){ if(!h.id) h.id=bg.id+'Title'; sh.setAttribute('aria-labelledby',h.id); }
  try{ sh.focus({preventScroll:true}); }catch(e){} }
 sheetPush(bg.id);
}
function sheetClosed(bg){
 const i=sheetStack.findIndex(s=>s.bg===bg); if(i<0) return;
 const s=sheetStack.splice(i,1)[0];
 if(s.byBack) return;                       /* the back button already took the entry */
 try{ if(history.state&&history.state.gtSheet){ sheetPopIgnore++; history.back(); } }catch(e){}
 if(s.from&&s.from.focus&&document.contains(s.from)){ try{ s.from.focus({preventScroll:true}); }catch(e){} }
}
window.addEventListener('popstate',()=>{
 if(sheetPopIgnore>0){ sheetPopIgnore--; if(!sheetPopIgnore) sheetPushWait.splice(0).forEach(sheetPush); return; }
 const top=sheetStack[sheetStack.length-1]; if(!top) return;
 top.byBack=true; sheetClose(top.bg);
 if(top.from&&top.from.focus&&document.contains(top.from)){ try{ top.from.focus({preventScroll:true}); }catch(e){} }
});
document.addEventListener('keydown',e=>{
 if(e.key!=='Escape') return; const top=sheetStack[sheetStack.length-1]; if(top){ e.preventDefault(); sheetClose(top.bg); } });
(function watchSheets(){
 if(typeof MutationObserver!=='function') return;
 document.querySelectorAll('.sheet-bg').forEach(bg=>{
  let was=bg.classList.contains('show');
  new MutationObserver(()=>{ const now=bg.classList.contains('show'); if(now===was) return; was=now;
   if(now) sheetOpened(bg); else sheetClosed(bg); }).observe(bg,{attributes:true,attributeFilter:['class']});
 });
})();
