// Arranque: rutas (#hoy, #semana, #mes) y carga inicial.
import {$, status} from "./util.js";
import {S} from "./estado.js";
import {configured} from "./api.js";
import {buildToday, openDay} from "./hoy.js";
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

if("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(()=>{});
