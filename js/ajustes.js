// Ajustes (⚙): conexión con tu script, importar la copia de Claude y sincronizar.
import {$, status} from "./util.js";
import {S} from "./estado.js";
import {api, getCfg, setCfg, configured} from "./api.js";
import {refreshDay} from "./hoy.js";
import {loadCalendar} from "./agenda.js";
import {loadTasks, loadGTasks} from "./tareas.js";

const URL_RE = /^https:\/\/script\.google\.com\/(a\/[^/]+\/)?macros\/s\/[\w-]+\/exec$/;

export function buildSettings(onConnected){
  const c = getCfg();
  $("#scriptUrl").value = c.url || "";
  $("#scriptToken").value = c.token || "";
  $("#cfgBtn").onclick = ()=>{ $("#cfg").hidden = !$("#cfg").hidden; };

  $("#cfgSave").onclick = async ()=>{
    const url = $("#scriptUrl").value.trim(), token = $("#scriptToken").value.trim();
    if(!URL_RE.test(url)){ status("Esa URL no es la de la app web: empieza por https://script.google.com/macros/s/ y acaba en /exec."); return; }
    if(!token){ status("Falta la clave (sale en el registro al ejecutar instalarApi)."); return; }
    setCfg({url, token});
    status("Probando la conexión…");
    try{ await api.ping(); status("Conectado con tu script ✓"); $("#cfg").hidden = true; onConnected(); }
    catch(e){ status("No he podido conectar: " + e.message); }
  };

  // importar la exportación del artefacto de Claude: configura la conexión y los calendarios y trae tus datos
  $("#importFile").addEventListener("change", async e=>{
    const f = e.target.files && e.target.files[0]; e.target.value = "";
    if(!f) return;
    let data; try{ data = JSON.parse(await f.text()); }catch(_){ status("Ese archivo no es un JSON válido."); return; }
    if(!data || typeof data!=="object"){ status("No encuentro datos del tracker en ese archivo."); return; }
    const cfg = data.config || {}, hecho = [];
    try{
      if(cfg.apiUrl || cfg.token){
        const url = String(cfg.apiUrl||"").trim() || getCfg().url, token = String(cfg.token||"").trim() || getCfg().token;
        if(cfg.apiUrl && !URL_RE.test(url)){ status("La URL de la API del archivo no es válida: debe acabar en /exec."); return; }
        setCfg({url, token});
        $("#scriptUrl").value = url; $("#scriptToken").value = token || "";
      }
      if(!configured()){ status("El archivo no trae la URL y la clave de la API: pégalas arriba y vuelve a importar."); $("#cfg").hidden = false; return; }
      status("Conectando con tu script…");
      await api.ping(); hecho.push("conexión");
      if(cfg.calendars && Object.keys(cfg.calendars).length){
        const r = await api.setCalendars(cfg.calendars); hecho.push(`${r.calendarios} calendarios`);
      }
      if(data.docs && typeof data.docs==="object"){
        const r = await api.importar(data.docs); hecho.push(`${r.importados} documentos`);
      }
      status(`Importado: ${hecho.join(", ")} ✓`); $("#cfg").hidden = true; onConnected();
    }catch(err){ status((hecho.length ? `Hecho: ${hecho.join(", ")}. ` : "") + "Ha fallado: " + err.message); }
  });

  $("#syncBtn").addEventListener("click", syncNow);
  let last = Date.now();
  document.addEventListener("visibilitychange", ()=>{
    if(!document.hidden && Date.now()-last>60000){ last = Date.now(); refreshDay(); loadTasks(); loadCalendar(S.day); loadGTasks(); }
  });
}

// ejecuta el script (Google Tasks → calendario) y vuelve a leer todo; tus marcas se mantienen
export async function syncNow(){
  if(!configured()){ $("#cfg").hidden = false; status("Conecta tu script para sincronizar."); return; }
  const btn = $("#syncBtn");
  btn.disabled = true; btn.textContent = "↻ sincronizando…"; status("Sincronizando con Google…");
  let ok = true;
  try{ await api.sync(); }catch(_){ ok = false; }
  await Promise.all([loadCalendar(S.day), loadGTasks(), refreshDay(), loadTasks()]).catch(()=>{ ok = false; });
  btn.disabled = false; btn.textContent = "↻ sincronizar";
  const d = new Date(), at = `${String(d.getHours()).padStart(2,"0")}:${String(d.getMinutes()).padStart(2,"0")}`;
  status(ok ? `Sincronizado a las ${at} ✓ (tus marcas y notas se mantienen)` : "Algo no ha respondido al sincronizar; prueba en un momento.");
}
