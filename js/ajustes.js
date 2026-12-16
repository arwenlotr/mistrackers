// Ajustes (⚙) y conexión con Google: ID de cliente, conectar, importar la exportación de Claude y sincronizar.
import {$, status} from "./util.js";
import {S} from "./estado.js";
import {api, configured} from "./api.js";
import {CLIENT_ID, CALS} from "./config.js";
import {clientId, setClientId, initGoogle, connect, disconnect, everConnected, onAuthChange} from "./google.js";
import {resetStore} from "./store.js";
import {refreshDay} from "./hoy.js";
import {loadCalendar} from "./agenda.js";
import {loadTasks, loadGTasks} from "./tareas.js";

const CLIENT_RE = /^[\w-]+\.apps\.googleusercontent\.com$/;

function paintAuth(){
  const on = configured();
  $("#gBtn").hidden = on;
  $("#gOut").hidden = !on;
  $("#clientRow").hidden = !!CLIENT_ID;
}

async function doConnect(){
  try{ status("Conectando con Google…"); await connect(); status("Conectado con Google ✓"); }
  catch(e){ status("No se ha podido conectar: " + e.message); throw e; }
}

export function buildSettings(onConnected){
  $("#clientId").value = clientId();
  $("#cfgBtn").onclick = ()=>{ $("#cfg").hidden = !$("#cfg").hidden; if(!$("#cfg").hidden) paintCalendars(); };
  $("#calSel").addEventListener("change", async e=>{
    const sel = e.target.closest("select"); if(!sel) return;
    try{ await api.setCalendar(sel.dataset.alias, sel.value); status("Calendario guardado ✓"); loadCalendar(S.day); }
    catch(err){ status("No se ha podido guardar: " + err.message); }
  });
  paintAuth();

  $("#clientId").addEventListener("change", async e=>{
    const v = e.target.value.trim();
    if(v && !CLIENT_RE.test(v)){ status("Ese no parece un ID de cliente: acaba en .apps.googleusercontent.com"); return; }
    setClientId(v);
    try{ await initGoogle(); status("ID de cliente guardado ✓ Ahora pulsa \"Conectar con Google\"."); }
    catch(err){ status(err.message); }
  });
  $("#gBtn").onclick = ()=>doConnect().catch(()=>{});
  $("#gOut").onclick = ()=>{ disconnect(); resetStore(); status("Desconectado de Google."); };

  // cuando el permiso caduca (cada hora), el primer toque en la página lo renueva sin preguntar
  document.addEventListener("pointerdown", e=>{
    if(configured() || !everConnected() || e.target.closest("#cfg")) return;
    connect().catch(()=>{});
  }, true);

  onAuthChange(on=>{ paintAuth(); if(on){ resetStore(); onConnected(); } });

  // importar la exportación del tracker de Claude: tus datos y los ID de tus calendarios
  $("#importFile").addEventListener("change", async e=>{
    const f = e.target.files && e.target.files[0]; e.target.value = "";
    if(!f) return;
    if(!configured()){ status("Primero conecta con Google."); return; }
    let data; try{ data = JSON.parse(await f.text()); }catch(_){ status("Ese archivo no es un JSON válido."); return; }
    if(!data || typeof data!=="object" || (!data.docs && !data.config)){ status("No encuentro datos del tracker en ese archivo."); return; }
    status("Importando…");
    try{
      const r = await api.importar(data.docs, data.config && data.config.calendars);
      status(`Importado: ${r.importados} documentos y ${r.calendarios} calendarios ✓`);
      $("#cfg").hidden = true; onConnected();
    }catch(err){ status("No se ha podido importar: " + err.message); }
  });

  $("#syncBtn").addEventListener("click", syncNow);
  let last = Date.now();
  document.addEventListener("visibilitychange", ()=>{
    if(!document.hidden && configured() && Date.now()-last>60000){ last = Date.now(); syncNow(); }
  });

  initGoogle().then(ok=>{
    if(!ok){ $("#cfg").hidden = false; status("Para empezar, pega en ⚙ tu ID de cliente de Google."); }
    else if(!configured()) status(everConnected() ? "Toca la página o pulsa \"Conectar con Google\" para seguir." : "Pulsa \"Conectar con Google\" para empezar.");
  }, err=>status(err.message));
}

// ⚙ → "Mis calendarios": qué calendario de tu cuenta va en cada apartado
async function paintCalendars(){
  const box = $("#calSel");
  if(!configured()){ box.innerHTML = `<p class="hint">Conecta con Google para elegirlos.</p>`; return; }
  try{
    const [list, cur] = await Promise.all([api.calendarList(), api.getCalendars()]);
    box.innerHTML = "";
    CALS.filter(c=>c.kind!=="main").forEach(c=>{
      const lab = document.createElement("label"); lab.className = "f";
      lab.append(c.label + " ");
      const sel = document.createElement("select"); sel.dataset.alias = c.id;
      sel.style.cssText = "border:1.5px solid var(--ink);border-radius:10px;background:var(--bg);padding:6px 10px;min-height:44px;max-width:100%";
      sel.append(new Option("— ninguno —", ""));
      list.forEach(x=>sel.append(new Option(x.summary || x.id, x.id)));
      if(cur[c.id] && !list.some(x=>x.id===cur[c.id])) sel.append(new Option(cur[c.id], cur[c.id]));
      sel.value = cur[c.id] || "";
      lab.append(sel); box.append(lab);
    });
  }catch(err){ box.innerHTML = ""; status("No puedo leer tus calendarios: " + err.message); }
}

// vuelve a leer todo de Google; tus marcas y notas se mantienen
export async function syncNow(){
  if(!configured()){ status("Conecta con Google para sincronizar."); return; }
  const btn = $("#syncBtn");
  btn.disabled = true; btn.textContent = "↻ sincronizando…"; status("Sincronizando con Google…");
  let ok = true;
  try{ await api.sync(); }catch(_){ ok = false; }
  await Promise.all([loadCalendar(S.day), loadGTasks(), refreshDay(), loadTasks()]).catch(()=>{ ok = false; });
  btn.disabled = false; btn.textContent = "↻ sincronizar";
  const d = new Date(), at = `${String(d.getHours()).padStart(2,"0")}:${String(d.getMinutes()).padStart(2,"0")}`;
  status(ok ? `Sincronizado a las ${at} ✓ (tus marcas y notas se mantienen)` : "Algo no ha respondido al sincronizar; prueba en un momento.");
}
