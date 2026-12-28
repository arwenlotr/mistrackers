// Todo lo que la app pide a Google: tus datos (Drive), tu agenda (Calendar) y tus tareas (Tasks).
import {gfetch, signedIn} from "./google.js";
import {getDoc, setDoc, setDocs, allDocs, loadStore} from "./store.js";
import {key, fromKey} from "./util.js";

const CAL = "https://www.googleapis.com/calendar/v3";
const TASKS = "https://tasks.googleapis.com/tasks/v1";
const isDay = k => /^\d{4}-\d\d-\d\d$/.test(k);

export const configured = () => signedIn();

// alias de calendario ("deporte"…) → ID real, guardado en tus ajustes (lo trae la exportación de Claude)
async function calendarId(alias){
  if(!alias || alias==="primary") return "primary";
  if(alias.includes("@")) return alias;
  const a = await getDoc("ajustes");
  return (a && a.calendars && a.calendars[alias]) || null;
}
// "AAAA-MM-DDTHH:MM:SS" en hora local → RFC 3339
const rfc = s => { const [d,t] = s.split("T"), x = fromKey(d); const [h,m,ss] = (t||"0:0:0").split(":").map(Number); x.setHours(h||0, m||0, ss||0); return x.toISOString(); };

let taskList = {}; // id de tarea → id de su lista

export const api = {
  get: k => getDoc(k),
  set: (k, data) => setDoc(k, data),
  range: async (from, to) => {
    const docs = await allDocs(), out = {};
    Object.keys(docs).forEach(k=>{ if(isDay(k) && k>=from && k<=to) out[k] = docs[k]; });
    return out;
  },
  // vuelve a leer tus datos de Drive (por si los has cambiado en otro dispositivo)
  sync: () => loadStore(true),

  // importa la exportación del tracker de Claude: días, tareas y calendarios
  importar: async (docs, calendars) => {
    const map = {};
    Object.entries(docs || {}).forEach(([k,v])=>{ if((isDay(k) || k==="tareas") && v && typeof v==="object") map[k] = v; });
    let nCal = 0;
    if(calendars && typeof calendars==="object"){
      const a = (await getDoc("ajustes")) || {}, cals = {...(a.calendars||{})};
      Object.entries(calendars).forEach(([alias,id])=>{ if(/^[\w.-]+$/.test(alias) && /^[^\s@]+@[\w.-]+$/.test(String(id||"").trim())){ cals[alias] = String(id).trim(); nCal++; } });
      map.ajustes = {...a, calendars:cals};
    }
    await setDocs(map);
    return {importados: Object.keys(map).filter(k=>k!=="ajustes").length, calendarios: nCal};
  },

  // calendarios de tu cuenta, para elegirlos en ⚙
  calendarList: async () => {
    const out = []; let pt = "";
    do{ const r = await gfetch(`${CAL}/users/me/calendarList?maxResults=250${pt?"&pageToken="+pt:""}`); out.push(...(r.items||[]).map(c=>({id:c.id, summary:c.summaryOverride||c.summary, primary:!!c.primary}))); pt = r.nextPageToken || ""; }while(pt);
    return out;
  },
  getCalendars: async () => { const a = await getDoc("ajustes"); return (a && a.calendars) || {}; },
  setCalendar: async (alias, id) => {
    const a = (await getDoc("ajustes")) || {}, cals = {...(a.calendars||{})};
    cals[alias] = id || ""; // "" = "ninguno" elegido a propósito: no se vuelve a buscar por nombre
    await setDoc("ajustes", {...a, calendars:cals});
  },
  // calendarios sin elegir que se reconocen por su nombre ("match" en config.js): los guarda en tus ajustes
  findCalendars: async (cals, list) => {
    const cur = await api.getCalendars(), todo = cals.filter(c=>c.match && !(c.id in cur));
    for(const c of todo){
      const hit = list.find(x=>c.match.test((x.summary||"").trim()));
      if(hit) await api.setCalendar(c.id, hit.id);
    }
  },
  // el resto de tus calendarios: los que no tienen apartado propio en ⚙.
  // Fuera el principal (ya se lee) y la copia de Google Tasks (las tareas se leen directamente)
  otherCalendars: async (list) => {
    const used = new Set(Object.values(await api.getCalendars()));
    return list.filter(c=>!c.primary && !used.has(c.id) && (c.summary||"").trim()!=="Tareas de Google")
      .map(c=>({id:c.id, kind:/#holiday@/.test(c.id) ? "fest" : "other", label:c.summary}));
  },
  events: async (alias, startTime, endTime) => {
    const id = await calendarId(alias);
    if(!id) return [];
    const out = []; let pageToken = "";
    do{
      const q = new URLSearchParams({timeMin:rfc(startTime), timeMax:rfc(endTime), singleEvents:"true", orderBy:"startTime", maxResults:"250"});
      if(pageToken) q.set("pageToken", pageToken);
      const r = await gfetch(`${CAL}/calendars/${encodeURIComponent(id)}/events?${q}`);
      out.push(...(r.items || []));
      pageToken = r.nextPageToken || "";
    }while(pageToken && out.length < 2500);
    return out;
  },

  // Google Tasks pendientes y completadas de los últimos 60 días, con forma de evento:
  // {id, summary ("✓ " delante si está hecha), start:{date}, created}
  gTasks: async () => {
    const lists = [], items = []; let pt = "";
    do{ const r = await gfetch(`${TASKS}/users/@me/lists?maxResults=100${pt?"&pageToken="+pt:""}`); lists.push(...(r.items||[])); pt = r.nextPageToken || ""; }while(pt);
    const since = new Date(Date.now() - 60*864e5).toISOString(), today = key(new Date());
    const read = async (listId, params) => {
      let t = "";
      do{
        const q = new URLSearchParams({maxResults:"100", ...params}); if(t) q.set("pageToken", t);
        const r = await gfetch(`${TASKS}/lists/${encodeURIComponent(listId)}/tasks?${q}`);
        (r.items||[]).forEach(x=>{ if(x.title && !x.deleted) items.push({x, listId}); });
        t = r.nextPageToken || "";
      }while(t);
    };
    // dos lecturas: completedMin deja fuera las pendientes
    await Promise.all(lists.map(l=>Promise.all([
      read(l.id, {showCompleted:"false", showHidden:"false"}),
      read(l.id, {showCompleted:"true", showHidden:"true", completedMin:since})
    ])));
    taskList = {};
    const seen = new Set(), out = [];
    items.forEach(({x, listId})=>{
      if(seen.has(x.id)) return; seen.add(x.id);
      const done = x.status === "completed";
      if(done && !x.completed) return;
      taskList[x.id] = listId;
      const due = x.due ? x.due.slice(0,10) : done ? x.completed.slice(0,10) : today;
      out.push({id:x.id, summary:(done?"✓ ":"") + x.title, start:{date:due}, created:x.updated, status:"confirmed"});
    });
    return out;
  },
  markTask: async (id, done) => {
    const listId = taskList[id];
    if(!listId) throw new Error("no encuentro esa tarea en Google; sincroniza y vuelve a probar");
    await gfetch(`${TASKS}/lists/${encodeURIComponent(listId)}/tasks/${encodeURIComponent(id)}`, {
      method:"PATCH", headers:{"Content-Type":"application/json"},
      body: JSON.stringify(done ? {status:"completed"} : {status:"needsAction", completed:null})
    });
  }
};
