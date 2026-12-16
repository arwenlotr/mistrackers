// Tus datos (días, tareas y ajustes) en un archivo de la carpeta oculta de la app en tu Google Drive.
// Antes de cada guardado se lee el archivo y se mezclan solo los documentos cambiados aquí,
// así dos dispositivos no se pisan los días.
import {gfetch} from "./google.js";
import {clone} from "./util.js";

const NAME = "mistrackers.json";
const DRIVE = "https://www.googleapis.com/drive/v3/files";
const UPLOAD = "https://www.googleapis.com/upload/drive/v3/files";

let data = null, fileId = null, loading = null, saving = Promise.resolve();
const dirty = new Set();

async function readRemote(){
  if(!fileId){
    const q = encodeURIComponent(`name='${NAME}' and trashed=false`);
    const r = await gfetch(`${DRIVE}?spaces=appDataFolder&q=${q}&fields=files(id)&pageSize=10`);
    fileId = r.files && r.files[0] ? r.files[0].id : null;
  }
  if(!fileId) return {docs:{}};
  const txt = await gfetch(`${DRIVE}/${fileId}?alt=media`, {text:true});
  try{ const j = JSON.parse(txt); return j && j.docs ? j : {docs:{}}; }catch(_){ return {docs:{}}; }
}
async function writeRemote(obj){
  const body = JSON.stringify(obj);
  if(fileId){
    await gfetch(`${UPLOAD}/${fileId}?uploadType=media`, {method:"PATCH", headers:{"Content-Type":"application/json"}, body});
    return;
  }
  const boundary = "mt" + Date.now();
  const multipart = `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n` +
    JSON.stringify({name:NAME, parents:["appDataFolder"]}) +
    `\r\n--${boundary}\r\nContent-Type: application/json\r\n\r\n${body}\r\n--${boundary}--`;
  const r = await gfetch(`${UPLOAD}?uploadType=multipart&fields=id`, {method:"POST", headers:{"Content-Type":"multipart/related; boundary=" + boundary}, body:multipart});
  fileId = r.id;
}

export function loadStore(force){
  if(data && !force) return Promise.resolve(data);
  if(!loading) loading = readRemote().then(r=>{
    // lo cambiado aquí y aún no guardado manda sobre lo que venga de Drive
    if(data) dirty.forEach(k=>{ r.docs[k] = data.docs[k]; });
    data = r; return data;
  }).finally(()=>{ loading = null; });
  return loading;
}
export const resetStore = () => { data = null; fileId = null; dirty.clear(); };

export async function getDoc(k){ await loadStore(); return data.docs[k] ? clone(data.docs[k]) : null; }
export async function allDocs(){ await loadStore(); return data.docs; }

export async function setDocs(map){
  await loadStore();
  Object.entries(map).forEach(([k,v])=>{ data.docs[k] = clone(v); dirty.add(k); });
  saving = saving.catch(()=>{}).then(async ()=>{
    if(!dirty.size) return;
    const keys = [...dirty]; dirty.clear();
    try{
      const remote = await readRemote();
      keys.forEach(k=>{ remote.docs[k] = data.docs[k]; });
      remote.version = 1; remote.updatedAt = new Date().toISOString();
      await writeRemote(remote);
      // trae también lo que otros dispositivos hayan cambiado
      dirty.forEach(k=>{ remote.docs[k] = data.docs[k]; });
      data = remote;
    }catch(e){ keys.forEach(k=>dirty.add(k)); throw e; }
  });
  return saving;
}
export const setDoc = (k, v) => setDocs({[k]:v});
