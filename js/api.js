// Cliente de tu Apps Script (apps-script/api.gs). La URL y la clave viven solo en este navegador.
const LS = "mistrackers.api";

export function getCfg(){ try{ return JSON.parse(localStorage.getItem(LS)) || {}; }catch(_){ return {}; } }
export function setCfg(c){ localStorage.setItem(LS, JSON.stringify(c)); }
export const configured = () => { const c = getCfg(); return !!(c.url && c.token); };

async function call(action, params = {}){
  const {url, token} = getCfg();
  if(!url || !token) throw new Error("falta configurar el script en ⚙");
  // text/plain evita la petición previa de CORS, que Apps Script no admite
  const r = await fetch(url, {method:"POST", headers:{"Content-Type":"text/plain;charset=utf-8"}, body:JSON.stringify({...params, action, token})});
  if(!r.ok) throw new Error("el script respondió " + r.status);
  const j = await r.json();
  if(!j.ok) throw new Error(j.error || "error del script");
  return j.result;
}

export const api = {
  ping: () => call("ping"),
  get: k => call("get", {key:k}).then(r => r.exists ? r.data : null),
  set: (k, data) => call("set", {key:k, data}),
  range: (from, to) => call("range", {from, to}).then(r => r.docs || {}),
  importar: docs => call("importar", {docs}),
  setCalendars: calendars => call("configurarCalendarios", {calendars}),
  calendars: () => call("calendarios").then(r => r.calendars || []),
  events: (calendarId, startTime, endTime) => call("eventos", {calendarId, startTime, endTime}).then(r => r.events || []),
  sync: () => call("sincronizar"),
  markTask: (id, done) => call("tarea", {id, done})
};
