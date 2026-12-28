// Vista "Hoy": construir los controles, pintar el día y guardarlo.
import {LEVELS, MORNING, NIGHT, ENERGY, MOOD, TEAS, DRINKS, MES, DIAS} from "./config.js";
import {$, key, fromKey, addDays, status, get, setPath, clone, sleepHours, battery, face, CUP_SVG, GLASS_SVG} from "./util.js";
import {S} from "./estado.js";
import {api, configured} from "./api.js";
import {loadCalendar, paintEvents} from "./agenda.js";
import {onTaskClick, onAgendaTask} from "./tareas.js";

let saveTimer = null, saving = Promise.resolve(), inflight = 0, loadSeq = 0;

export function buildToday(){
  const levelButtons = (el, path) => {
    el.innerHTML = LEVELS.map(l=>`<button class="lv" data-path="${path}" data-val="${l.v}" style="--sel:${l.c}" aria-pressed="false">${battery(l.v*2)}${l.t}</button>`).join("");
  };
  levelButtons($('[data-k="morning.level"]'), "morning.level");
  levelButtons($('[data-k="night.level"]'), "night.level");
  $('[data-list="morning"]').innerHTML = MORNING.map(([k,t])=>`<li><button class="dot" data-path="morning.items.${k}" data-bool aria-pressed="false" aria-label="${t}"></button><span class="rt">${t}</span></li>`).join("");
  $('[data-list="night"]').innerHTML = NIGHT.map(([k,t])=>`<li><button class="dot" data-path="night.items.${k}" data-bool aria-pressed="false" aria-label="${t}"></button><span class="rt">${t}</span></li>`).join("");
  $("#energy").innerHTML = ENERGY.map(([v,t,c])=>`<button class="chip" data-path="energy" data-val="${v}" style="--sel:${c}" aria-pressed="false">${battery(v)}${t}</button>`).join("");
  $("#mood").innerHTML = MOOD.map(([t,c])=>`<button class="chip" data-path="mood" data-str="${t}" style="--sel:${c}" aria-pressed="false">${face(t)}${t}</button>`).join("");
  $("#tea").innerHTML = TEAS.map(t=>`<button class="chip" data-path="tea.${t}" data-bool style="--sel:#d8c3a5" aria-pressed="false">${t}</button>`).join("");
  $("#water").innerHTML = Array.from({length:8},(_,i)=>`<button class="cup" data-water="${i+1}" aria-label="${i+1} ${i?"tazas":"taza"} de té" aria-pressed="false">${CUP_SVG}</button>`).join("");
  $("#drinkTypes").innerHTML = DRINKS.map(([k,t])=>`<button class="chip" data-path="drink.${k}" data-bool style="--sel:#bfe3f2" aria-pressed="false">${t}</button>`).join("");
  $("#drinks").innerHTML = Array.from({length:8},(_,i)=>`<button class="glass" data-drink="${i+1}" aria-label="${i+1} ${i?"vasos":"vaso"}" aria-pressed="false">${GLASS_SVG}</button>`).join("");
  $("#incident").dataset.path="incident"; $("#incident").dataset.bool="";
  $("#nap").dataset.path="sleep.nap"; $("#nap").dataset.bool="";

  $("#v-hoy").addEventListener("click", onClick);
  const inputs = {"#bed":"sleep.bed","#wake":"sleep.wake","#highlight":"highlight","#gratitude":"gratitude","#note":"note"};
  Object.entries(inputs).forEach(([sel,p])=>$(sel).addEventListener("input", e=>change(p, e.target.value)));
  $("#suburis").addEventListener("input", e=>change("suburis", Math.max(0, parseInt(e.target.value,10)||0)));
  $("#pages").addEventListener("input", e=>change("pages", Math.max(0, parseInt(e.target.value,10)||0)));
  $("#events").addEventListener("input", e=>{ const p=e.target.dataset.hours; if(p) change(p, Math.max(0, Number(e.target.value)||0)); });
  $("#prev").onclick = ()=>openDay(key(addDays(fromKey(S.day),-1)));
  $("#next").onclick = ()=>openDay(key(addDays(fromKey(S.day),1)));
  document.addEventListener("visibilitychange", ()=>{ if(document.hidden){ clearTimeout(saveTimer); flush(); } });
}

function onClick(e){
  const b = e.target.closest("button"); if(!b) return;
  if(b.dataset.drink){ const n=Number(b.dataset.drink); change("drinks", S.doc.drinks===n ? n-1 : n); return; }
  if(b.dataset.water){ const n=Number(b.dataset.water); change("water", S.doc.water===n ? n-1 : n); return; }
  if(b.dataset.add){ change("suburis", (S.doc.suburis||0)+Number(b.dataset.add)); return; }
  if(b.dataset.ev){
    const p=b.dataset.ev, on=!get(S.doc,p), id=b.dataset.eid;
    if(on && S.ready && id && S.evInfo[id]) setPath(S.doc, "evSnap."+id, S.evInfo[id]);
    change(p, on);
    if(S.ready && p.startsWith("gtasks.")) onAgendaTask(p.slice(7), on);
    return;
  }
  if(onTaskClick(b)) return;
  if(!b.dataset.path) return;
  const p=b.dataset.path, cur=get(S.doc,p);
  if("bool" in b.dataset) change(p, !cur);
  else if(b.dataset.str!=null) change(p, cur===b.dataset.str ? null : b.dataset.str);
  else { const v=Number(b.dataset.val); change(p, cur===v ? null : v); }
}

// ---------------- pintar ----------------
export function paint(){
  document.querySelectorAll("#v-hoy [data-path]").forEach(b=>{
    const v = get(S.doc, b.dataset.path);
    let on;
    if("bool" in b.dataset) on = !!v;
    else if(b.dataset.str!=null) on = v===b.dataset.str;
    else on = Number(b.dataset.val)===v;
    b.setAttribute("aria-pressed", on ? "true":"false");
  });
  setDotColor('[data-list="morning"]', get(S.doc,"morning.level"));
  setDotColor('[data-list="night"]', get(S.doc,"night.level"));
  document.querySelectorAll("[data-water]").forEach(b=>b.setAttribute("aria-pressed", Number(b.dataset.water)<=(S.doc.water||0)?"true":"false"));
  document.querySelectorAll("[data-drink]").forEach(b=>b.setAttribute("aria-pressed", Number(b.dataset.drink)<=(S.doc.drinks||0)?"true":"false"));
  fillInput("#bed", get(S.doc,"sleep.bed")||""); fillInput("#wake", get(S.doc,"sleep.wake")||"");
  const sh = sleepHours(S.doc.sleep); $("#sleepH").textContent = sh==null?"–":String(sh).replace(".",",");
  fillInput("#suburis", S.doc.suburis ?? ""); fillInput("#pages", S.doc.pages ?? "");
  ["highlight","gratitude","note"].forEach(k=>fillInput("#"+k, S.doc[k]||""));
  const s = S.doc.suburis||0; $("#subBar").style.width = Math.min(100,s)+"%";
  $("#subTxt").textContent = s>=100 ? "¡meta de 100 conseguida!" : s>=20 ? `mínimo conseguido · faltan ${100-s} para 100` : "meta 100 · mínimo 20";
  paintEvents();
}
function setDotColor(sel, lvl){ const c = (LEVELS.find(l=>l.v===lvl)||LEVELS[0]).c; document.querySelector(sel).style.setProperty("--sel", c); }
function fillInput(sel, v){ const el=$(sel); if(document.activeElement!==el && el.value!==String(v)) el.value = v; }

// ---------------- guardar ----------------
export function change(path, value){
  if(!S.ready) return;
  setPath(S.doc, path, value);
  S.doc.date = S.day;
  S.dirty = true; paint(); scheduleSave();
}
export function totals(body){
  body.cmHours = Object.values(body.comoon||{}).reduce((a,c)=>a+(c&&c.done?Number(c.hours)||0:0),0);
  body.cmBlocks = Object.values(body.comoon||{}).filter(c=>c&&c.done).length;
  body.sportDone = Object.values(body.sport||{}).filter(Boolean).length;
  body.sleepH = sleepHours(body.sleep);
  return body;
}
export function scheduleSave(){ clearTimeout(saveTimer); saveTimer = setTimeout(flush, 700); }
export function flush(){
  if(!S.dirty) return; S.dirty = false;
  const k = S.day, body = totals(clone(S.doc));
  inflight++;
  saving = saving.then(()=>api.set(k, body)).then(()=>status("Guardado ✓"), e=>{
    status("No se ha podido guardar (" + e.message + "). Reintentaré con el próximo cambio."); if(k===S.day) S.dirty = true;
  }).finally(()=>{ inflight--; });
}

// guarda lo pendiente y espera a que termine (para recargar sin perder nada)
export function saveAndWait(){ clearTimeout(saveTimer); flush(); return saving; }

// ---------------- cambiar de día ----------------
function titleFor(k){ const d=fromKey(k), t=key(new Date()); const base=`${DIAS[d.getDay()]} ${d.getDate()} de ${MES[d.getMonth()]}`; return k===t ? "Hoy, "+base : base; }
export async function openDay(k){
  if(S.dirty){ clearTimeout(saveTimer); flush(); }
  S.day = k; S.ready = false; S.doc = {}; document.body.classList.add("loading");
  $("#dayTitle").textContent = titleFor(k); paint();
  loadCalendar(k);
  if(!configured()){ status("Conecta con Google para ver y guardar tus días."); return; }
  const seq = ++loadSeq;
  try{
    await saving;
    const d = await api.get(k);
    if(seq!==loadSeq) return;
    S.doc = d ? clone(d) : {}; S.ready = true; document.body.classList.remove("loading");
    status(d ? "Día cargado" : "Día nuevo: empieza a marcar");
    paint();
  }catch(e){ if(seq===loadSeq) status("No puedo leer tus datos: " + e.message); }
}
// vuelve a leer el día (por si lo has cambiado en otro dispositivo), sin pisar cambios pendientes
export async function refreshDay(){
  if(!S.ready || S.dirty || inflight || !configured()) return;
  const k = S.day;
  try{ const d = await api.get(k); if(k===S.day && !S.dirty && !inflight){ S.doc = d ? clone(d) : {}; paint(); } }catch(_){}
}
