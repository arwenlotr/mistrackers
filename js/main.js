// Arranque: rutas (#hoy, #semana, #mes) y carga inicial.
import {$, status} from "./util.js";
import {S} from "./estado.js";
import {configured} from "./api.js";
import {buildToday, openDay, saveAndWait} from "./hoy.js";
import {buildTasks, loadTasks, loadGTasks} from "./tareas.js";
import {buildSummary, showWeek, showMonth} from "./resumen.js";
import {buildSettings} from "./ajustes.js";

function showRoute(){
  const r = (location.hash||"#hoy").slice(1);
  const v = ["hoy","semana","mes"].includes(r) ? r : "hoy";
  ["hoy","semana","mes"].forEach(x=>{
    $("#v-"+x).hidden = x!==v;
    const a=$("#n-"+x); if(x===v) a.setAttribute("aria-current","page"); else a.removeAttribute("aria-current");
  });
  if(v==="semana") showWeek();
  else if(v==="mes") showMonth();
}

function loadAll(){
  openDay(S.day); loadTasks(); loadGTasks();
  if(location.hash==="#semana" || location.hash==="#mes") showRoute();
}

buildToday(); buildTasks(); buildSummary(); buildSettings(loadAll);
window.addEventListener("hashchange", showRoute);
showRoute();
if(!configured()){
  $("#cfg").hidden = false;
  status("Para empezar, conecta tu script de Google en ⚙.");
}
loadAll();

// ---------------- actualizaciones de la app ----------------
// Busca versión nueva al abrir y cada vez que vuelves a la app; si la hay, recarga sin perder nada.
if("serviceWorker" in navigator){
  const hadController = !!navigator.serviceWorker.controller;
  let reloading = false;
  navigator.serviceWorker.addEventListener("controllerchange", ()=>{
    if(!hadController || reloading) return; // primera instalación: nada que recargar
    const btn = $("#updBtn"); btn.hidden = false;
    status("Hay una versión nueva del tracker.");
    const apply = ()=>{ if(reloading) return; reloading = true; status("Actualizando…"); saveAndWait().finally(()=>location.reload()); };
    btn.onclick = apply;
    // si no la aplicas tú, se aplica sola cuando sales de la app (guardando antes lo pendiente)
    document.addEventListener("visibilitychange", ()=>{ if(document.hidden) apply(); });
  });
  navigator.serviceWorker.register("sw.js").then(reg=>{
    const check = ()=>reg.update().catch(()=>{});
    document.addEventListener("visibilitychange", ()=>{ if(!document.hidden) check(); });
    setInterval(check, 30*60*1000);
  }).catch(()=>{});
}
