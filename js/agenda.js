// "Mi agenda": eventos del día de Google Calendar y tus Google Tasks con esa fecha.
import {CALS} from "./config.js";
import {$, key, fromKey, addDays, get, setPath, hm, evDate, cleanId} from "./util.js";
import {S} from "./estado.js";
import {api, configured} from "./api.js";
import {scheduleSave} from "./hoy.js";
import {paintRoutines, stepKeys} from "./rutinas.js";

let calTimer = null, calSeq = 0, others = []; // others: calendarios sin apartado propio en ⚙

export function evKind(ev, cal){
  if(cal.kind==="gtask") return "gtask";
  const s=(ev.summary||"").toLowerCase();
  if(s.includes("rutina mañana")) return "morning";
  if(s.includes("rutina noche")) return "night";
  if(s.includes("comoon")) return "comoon";
  if(cal.kind==="sport") return "sport";
  // turnos de areneros: los de Luis son informativos; los de María se marcan
  if(/arenero/.test(s) && /\bluis\b/.test(s)) return "info";
  // calendario informativo: solo "taller de memoria" y "limpiadora/cuidadora" son informativos; el resto se marca
  if(cal.kind==="info" && !/taller\s+(de\s+(la\s+)?)?memoria|limpiador|cuidador/i.test(s)) return "mom";
  return cal.kind;
}

// un mismo evento puede estar en varios calendarios (invitaciones): los calendarios sin apartado propio no lo repiten
function dropRepeated(list){
  const extra = x => x.cal.kind==="other" || x.cal.kind==="fest";
  const seen = new Set(list.filter(x=>!extra(x)).map(x=>x.e.id));
  return list.filter(x=>{ if(!extra(x)) return true; if(seen.has(x.e.id)) return false; seen.add(x.e.id); return true; });
}

export function loadCalendar(k){
  clearInterval(calTimer);
  S.calEvents = []; S.calLoadedFor = null; $("#events").textContent = "";
  if(!configured()){ $("#calHint").textContent = "Conecta con Google para ver tu agenda."; return Promise.resolve(); }
  $("#calHint").textContent = "Leyendo tu Google Calendar…";
  const seq = ++calSeq;
  const run = async ()=>{
    const next = key(addDays(fromKey(k),1));
    // si falla, la agenda sale con los calendarios ya conocidos y se reintenta en la próxima lectura
    try{ const list = await api.calendarList(); await api.findCalendars(CALS, list); others = await api.otherCalendars(list); }catch(_){ }
    const res = await Promise.all([...CALS, ...others].map(cal=>api.events(cal.id, k+"T00:00:00", next+"T00:00:00").then(evs=>({cal, evs}), err=>({cal, err}))));
    if(seq!==calSeq) return;
    const main = res.find(r=>r.cal.kind==="main");
    if(main && main.err){
      if(!S.calEvents.length) $("#calHint").textContent = "No he podido leer el calendario: " + main.err.message;
      return;
    }
    S.calLoadedFor = k;
    S.calEvents = dropRepeated(res.filter(r=>r.evs).flatMap(r=>r.evs.filter(e=>e.status!=="cancelled" && e.start).map(e=>({e, cal:r.cal}))))
      .sort((a,b)=>(a.e.start.dateTime||a.e.start.date||"").localeCompare(b.e.start.dateTime||b.e.start.date||""));
    let missing = 0;
    try{ const cals = await api.getCalendars(); missing = CALS.filter(c=>c.kind!=="main" && !cals[c.id]).length; }catch(_){ }
    $("#calHint").textContent = (S.calEvents.length ? "toca el círculo cuando lo hayas hecho" : "no hay nada en tu agenda este día") +
      (missing ? ` · faltan ${missing} calendarios: elígelos en ⚙` : "");
    paintEvents();
  };
  calTimer = setInterval(run, 120000);
  return run();
}

// progreso de una rutina según los checks del apartado de rutinas:
// (solo los pasos obligatorios) todo hecho → ✓, la mitad o más → medio círculo, algo → punto, nada → círculo vacío
function routineMark(kind){
  const items = stepKeys(kind);
  const done = items.filter(k=>get(S.doc, `${kind}.items.${k}`)).length, pct = done / items.length;
  const state = pct>=1 ? "full" : pct>=0.5 ? "half" : done ? "some" : "none";
  const sp = document.createElement("span");
  sp.className = "prog " + state; sp.setAttribute("role","img");
  sp.setAttribute("aria-label", `${kind==="morning"?"rutina de mañana":"rutina de noche"}: ${done} de ${items.length} obligatorios hechos`);
  sp.title = `${done} de ${items.length}`;
  return sp;
}

const selColor = k => k==="gtask" ? "#c9b6e4" : k==="comoon" ? "#f7e08a" : k==="sport" ? "#a7d3c0" : "#e9c7d1";

export function paintEvents(){
  const ul = $("#events");
  if(document.activeElement && ul.contains(document.activeElement) && document.activeElement.dataset.hours) return;
  ul.textContent = ""; S.evInfo = {};
  paintRoutines();
  const doc = S.doc;
  // Google Calendar ya pone las tareas con fecha en tu calendario principal.
  // Se juntan con su copia del calendario "Tareas de Google": una sola línea, con el estado de Google.
  const normT = s => String(s||"").replace(/^✓\s*/,"").trim().toLowerCase();
  const gtDay = S.gTaskEvents.filter(e=>evDate(e)===S.day).map(e=>({e, cal:{kind:"gtask"}}));
  const all = [...gtDay, ...S.calEvents];
  const gtBy = new Map();
  all.forEach(x=>{ if(x.cal.kind==="gtask") gtBy.set(evDate(x.e)+"|"+normT(x.e.summary), x); });
  const hideGt = new Set();
  const view = all.map(x=>{
    const isTask = x.cal.kind!=="gtask" && /tasks\.google\.com\/task\//.test(x.e.description||"");
    if(!isTask) return x;
    const g = gtBy.get(evDate(x.e)+"|"+normT(x.e.summary)) || [...gtBy.values()].find(y=>normT(y.e.summary)===normT(x.e.summary));
    if(!g) return x;
    hideGt.add(g);
    return {e:{...x.e, id:g.e.id, summary:g.e.summary}, cal:g.cal};
  }).filter(x=>!hideGt.has(x));

  view.forEach(({e,cal})=>{
    const kind = evKind(e,cal), id = cleanId(e.id);
    const li = document.createElement("li");
    const optional = kind==="optional" || /\(\?\)/.test(e.summary||"");
    if(optional || kind==="info" || kind==="fest") li.style.opacity = ".7";
    let path = null;
    if(kind==="gtask") path = `gtasks.${id}`;
    else if(kind==="comoon") path = `comoon.${id}.done`;
    else if(kind==="sport") path = `sport.${id}`;
    else if(kind!=="morning" && kind!=="night" && kind!=="info" && kind!=="fest") path = `events.${id}`;
    if(path){
      const b=document.createElement("button"); b.className="dot"; b.dataset.ev=path; b.dataset.eid=id;
      S.evInfo[id]={s:e.summary||"(sin título)", t:hm(e.start.dateTime), k:kind, p:path};
      if(kind==="gtask" && S.ready){
        // las tareas siguen siempre lo que diga Google
        const gDone = /^✓/.test(e.summary||""), pend = S.gtPending[id];
        if(pend && (pend.on===gDone || Date.now()>pend.until)) delete S.gtPending[id];
        if(!S.gtPending[id] && !!get(doc,path)!==gDone){ setPath(doc,path,gDone); S.dirty=true; scheduleSave(); }
      }
      b.setAttribute("aria-pressed", get(doc,path)?"true":"false");
      b.setAttribute("aria-label","hecho");
      b.style.setProperty("--sel", selColor(kind));
      li.append(b);
    } else if(kind==="morning" || kind==="night"){
      li.append(routineMark(kind));
    } else {
      const sp=document.createElement("span"); sp.style.cssText="width:30px;flex:none;text-align:center";
      sp.textContent = "·"; li.append(sp);
    }
    const time = document.createElement("span"); time.style.cssText="color:var(--soft);width:48px;flex:none"; time.textContent = hm(e.start.dateTime) || "día";
    const txt = document.createElement("span"); txt.style.flex="1";
    if(kind==="gtask" && get(doc,path)){ txt.style.textDecoration="line-through"; txt.style.color="var(--soft)"; }
    txt.textContent = ((kind==="gtask" ? (get(doc,path)?"✓ ":"")+(e.summary||"").replace(/^✓\s*/,"")+" · tarea" : e.summary)||"(sin título)") + (optional && !/\(\?\)/.test(e.summary||"") ? " (?)" : "");
    li.append(time, txt);
    if(kind==="comoon"){
      const inp=document.createElement("input"); inp.type="number"; inp.min="0"; inp.max="12"; inp.step="0.5"; inp.style.width="70px";
      inp.dataset.hours=`comoon.${id}.hours`; inp.setAttribute("aria-label","horas");
      const v=get(doc,`comoon.${id}.hours`); inp.value = v ?? ""; inp.placeholder="h";
      li.append(inp);
    }
    ul.append(li);
  });

  // eventos completados que ya no están (o se han movido) en Google: se conservan
  if(S.calLoadedFor===S.day){
    const live = new Set(S.calEvents.map(({e})=>cleanId(e.id)));
    let back = false;
    if(S.ready) Object.entries(S.evInfo).forEach(([id,info])=>{ if(info.k!=="gtask" && get(doc,info.p) && !get(doc,"evSnap."+id)){ setPath(doc,"evSnap."+id,info); back=true; } });
    Object.entries(doc.evSnap||{}).forEach(([id,s])=>{
      if(live.has(id) || !s || !s.p || s.k==="gtask" || !get(doc,s.p)) return;
      const li = document.createElement("li");
      const b = document.createElement("button"); b.className="dot"; b.dataset.ev=s.p; b.dataset.eid=id;
      b.setAttribute("aria-pressed","true"); b.setAttribute("aria-label","hecho");
      b.style.setProperty("--sel", selColor(s.k));
      const time = document.createElement("span"); time.style.cssText="color:var(--soft);width:48px;flex:none"; time.textContent = s.t || "día";
      const txt = document.createElement("span"); txt.style.flex="1"; txt.textContent = s.s || "(sin título)";
      const note = document.createElement("small"); note.style.color="var(--soft)"; note.textContent=" · ya no está en Google"; txt.append(note);
      li.append(b, time, txt); ul.append(li);
    });
    if(back){ S.dirty = true; scheduleSave(); }
  }
  const cm = Object.values(doc.comoon||{}).filter(c=>c&&c.done);
  $("#cmBlocks").textContent = cm.length;
  $("#cmHours").textContent = String(cm.reduce((a,c)=>a+(Number(c.hours)||0),0)).replace(".",",");
  $("#spDone").textContent = Object.values(doc.sport||{}).filter(Boolean).length;
}
