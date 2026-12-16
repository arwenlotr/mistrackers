// "Tareas pendientes": mi lista (guardada en tu Drive) y tus Google Tasks, leídas directamente.
import {MES} from "./config.js";
import {$, key, fromKey, addDays, status, clone, newId} from "./util.js";
import {S} from "./estado.js";
import {api, configured} from "./api.js";
import {paintEvents} from "./agenda.js";

const GP = "gt:"; // prefijo del gid de las tareas que vienen de Google Tasks

let gtTimer = null, pendingImport = null, tSaving = 0;

export function buildTasks(){
  $("#taskForm").addEventListener("submit", e=>{
    e.preventDefault();
    const t = $("#taskIn").value.trim(); if(!t || !S.tLoaded) return;
    S.tasks.push({id:newId(), t, done:false, at:Date.now()});
    $("#taskIn").value = ""; saveTasks();
  });
}

// clics dentro de la lista; devuelve true si el botón era de la lista
export function onTaskClick(b){
  if(b.dataset.task){
    const t = S.tasks.find(x=>x.id===b.dataset.task);
    if(t && S.tLoaded){
      t.done = !t.done; saveTasks();
      if(t.gid && t.gid.startsWith(GP)){ const g=t.gid.slice(GP.length); S.gtPending[g]={on:t.done, until:Date.now()+180000}; pushTaskState(g, t.done); }
    }
    return true;
  }
  if(b.dataset.tdel){ if(S.tLoaded){ S.tasks = S.tasks.filter(x=>x.id!==b.dataset.tdel); saveTasks(); } return true; }
  if(b.id==="tClear"){ if(S.tLoaded){ S.tasks = S.tasks.filter(x=>!x.done); saveTasks(); } return true; }
  return false;
}

// una tarea de Google marcada desde "Mi agenda"
export function onAgendaTask(g, on){
  S.gtPending[g] = {on, until:Date.now()+180000};
  const lt = S.tasks.find(t=>t.gid===GP+g);
  if(lt && S.tLoaded && lt.done!==on){ lt.done = on; saveTasks(); }
  pushTaskState(g, on);
}

export async function loadTasks(){
  if(!configured()){ $("#taskHint").textContent = "Conecta con Google para guardar tus tareas."; return; }
  if(tSaving) return;
  try{
    const x = await api.get("tareas");
    if(tSaving) return;
    S.tasks = (x && Array.isArray(x.items)) ? clone(x.items) : [];
    S.tLoaded = true;
    paintTasks();
    if(pendingImport){ const p = pendingImport; pendingImport = null; autoImport(p); }
  }catch(e){ $("#taskHint").textContent = "No puedo leer tus tareas ahora mismo."; }
}
function saveTasks(){
  if(!S.tLoaded) return; paintTasks();
  tSaving++;
  api.set("tareas", {items:S.tasks}).then(()=>status("Guardado ✓"), ()=>status("No se han podido guardar las tareas.")).finally(()=>{ tSaving--; });
}

function paintTasks(){
  const ul = $("#tasks"); ul.textContent = "";
  const tdy = key(new Date()), dOfT = t => t.due || key(new Date(t.at||0));
  const list = [...S.tasks].sort((a,b)=>{
    if(a.done!==b.done) return a.done-b.done;
    const da = dOfT(a), db = dOfT(b), pa = da<tdy, pb = db<tdy;
    if(pa!==pb) return pa-pb;
    const c = pa ? db.localeCompare(da) : da.localeCompare(db);
    return c || (b.at-a.at);
  });
  const left = S.tasks.filter(t=>!t.done).length;
  $("#taskHint").textContent = !S.tLoaded ? "Cargando tus tareas…" : !S.tasks.length ? "escribe lo que tienes pendiente" : left ? `${left} ${left===1?"pendiente":"pendientes"} · toca el círculo al terminar` : "¡todo hecho! ✨";
  list.forEach(t=>{
    const li = document.createElement("li");
    const fromGoogle = t.gid && t.gid.startsWith(GP);
    const b = document.createElement("button"); b.className="dot"; b.dataset.task=t.id;
    b.style.setProperty("--sel", fromGoogle ? "#c9b6e4" : "#e9c7d1");
    b.setAttribute("aria-pressed", t.done?"true":"false"); b.setAttribute("aria-label", t.done?"marcar como pendiente":"marcar como hecha");
    const txt = document.createElement("span"); txt.style.flex="1"; txt.textContent = t.t;
    if(fromGoogle){
      const g=document.createElement("small");
      g.style.color = (!t.done && t.due && t.due<tdy) ? "var(--acc)" : "var(--soft)";
      if(t.due){ const dd=fromKey(t.due); g.textContent = ` · ${dd.getDate()} ${MES[dd.getMonth()].slice(0,3)} · Google`; } else g.textContent=" · Google";
      txt.append(g);
    }
    if(t.done){ txt.style.textDecoration="line-through"; txt.style.color="var(--soft)"; }
    const del = document.createElement("button"); del.dataset.tdel=t.id; del.textContent="×"; del.setAttribute("aria-label","borrar tarea");
    del.style.cssText = "border:none;background:none;font-size:24px;color:var(--soft);min-width:40px;min-height:40px";
    li.append(b, txt, del); ul.append(li);
  });
  $("#tClear").hidden = !S.tasks.some(t=>t.done);
  $("#taskIn").disabled = !S.tLoaded;
}

// ---------------- Google Tasks ----------------
export async function loadGTasks(){
  clearTimeout(gtTimer);
  if(!configured()){ $("#gHint").textContent = "Conecta con Google para ver tus Google Tasks."; return; }
  gtTimer = setTimeout(loadGTasks, 300000);
  try{
    const evs = await api.gTasks();
    S.gTaskEvents = evs;
    autoImport(evs);
    const n = evs.filter(e=>!/^✓/.test(e.summary||"")).length;
    $("#gHint").textContent = `sincronizadas · ${n} ${n===1?"pendiente":"pendientes"} en Google, ya están en mi lista`;
    paintEvents();
  }catch(e){ $("#gHint").textContent = "No puedo leer tus Google Tasks ahora."; }
}

// marca o desmarca la tarea en Google Tasks
function pushTaskState(eid, on){
  if(!configured()){ status("Marcada aquí. Conecta con Google para marcarla también en Google Tasks."); return; }
  status(on ? "Marcando como completada en Google…" : "Volviendo a dejarla pendiente en Google…");
  api.markTask(eid, on).then(()=>{ status("Google Tasks actualizado ✓"); loadGTasks(); },
    e=>status("No he podido cambiarla en Google: " + e.message));
}

// Las tareas de Google entran solas en "mi lista"; las completadas se tachan.
// Google manda: si una tarea desaparece de Google, desaparece de la lista (las escritas a mano se quedan).
function autoImport(evs){
  if(!S.tLoaded){ pendingImport = evs; return; }
  const dOf = e => e.start.date || (e.start.dateTime||"").slice(0,10);
  const live = new Map(evs.map(e=>[GP+e.id, e]));
  let changed = false;
  // duplicados: copias antiguas con el mismo título que una tarea de Google actual
  const norm = s => String(s||"").replace(/^✓\s*/,"").replace(/\s*\(para el \d+\/\d+\)$/,"").trim().toLowerCase();
  live.forEach((e,gid)=>{
    const n = norm(e.summary);
    const stale = S.tasks.filter(t=>t.gid && t.gid!==gid && !live.has(t.gid) && norm(t.t)===n);
    if(!stale.length) return;
    if(!S.tasks.some(t=>t.gid===gid)){ const keep = stale.shift(); keep.gid = gid; }
    if(stale.length){ const drop = new Set(stale); S.tasks = S.tasks.filter(t=>!drop.has(t)); }
    changed = true;
  });
  live.forEach((e,gid)=>{
    const isDone = /^✓/.test(e.summary||"");
    const cur = S.tasks.find(t=>t.gid===gid), title = ((e.summary||"").replace(/^✓\s*/,"")||"(sin título)").slice(0,200);
    const pend = S.gtPending[e.id];
    if(pend && (pend.on===isDone || Date.now()>pend.until)) delete S.gtPending[e.id];
    if(cur && S.gtPending[e.id]) return; // cambiada aquí, Google aún no lo refleja
    if(isDone){ if(cur && !cur.done){ cur.done = true; changed = true; } return; }
    if(cur && cur.done){ cur.done = false; changed = true; }
    if(!cur){ S.tasks.push({id:newId(), t:title, done:false, at:Date.parse(e.created||"")||Date.now(), gid, due:dOf(e)}); changed = true; }
    else if(!cur.done && (cur.t!==title || cur.due!==dOf(e))){ cur.t = title; cur.due = dOf(e); changed = true; }
  });
  const before = S.tasks.length;
  S.tasks = S.tasks.filter(t=>!t.gid || live.has(t.gid));
  if(S.tasks.length!==before) changed = true;
  if(changed) saveTasks();
}
