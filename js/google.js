// Inicio de sesión con Google en el navegador (Google Identity Services) y llamadas a sus APIs.
// No hay servidor: el permiso (token) vive en esta pestaña y caduca a la hora; se renueva solo al tocar la página.
import {CLIENT_ID} from "./config.js";

const SCOPES = [
  "https://www.googleapis.com/auth/calendar.readonly", // leer tu agenda
  "https://www.googleapis.com/auth/tasks",             // leer y marcar tus Google Tasks
  "https://www.googleapis.com/auth/drive.appdata"      // guardar tus datos en una carpeta oculta de tu Drive
].join(" ");
const LS_CLIENT = "mistrackers.clientId", LS_EVER = "mistrackers.google", SS_TOKEN = "mistrackers.token";

let token = null, exp = 0, tokenClient = null, waiters = [];
const listeners = new Set();

export class AuthError extends Error { constructor(){ super("conecta con Google"); this.auth = true; } }

export const clientId = () => CLIENT_ID || localStorage.getItem(LS_CLIENT) || "";
export const setClientId = id => { localStorage.setItem(LS_CLIENT, id.trim()); };
export const signedIn = () => !!token && Date.now() < exp - 60000;
export const everConnected = () => localStorage.getItem(LS_EVER) === "1";
export const onAuthChange = fn => listeners.add(fn);
const emit = () => listeners.forEach(fn => { try{ fn(signedIn()); }catch(_){ } });

// un token de esta misma pestaña sirve tras recargar mientras no caduque
try{ const t = JSON.parse(sessionStorage.getItem(SS_TOKEN)); if(t && t.exp > Date.now()){ token = t.token; exp = t.exp; } }catch(_){ }

function loadGis(){
  if(window.google && google.accounts && google.accounts.oauth2) return Promise.resolve();
  return new Promise((res, rej)=>{
    const s = document.createElement("script");
    s.src = "https://accounts.google.com/gsi/client"; s.async = true;
    s.onload = res; s.onerror = ()=>rej(new Error("no se ha podido cargar el inicio de sesión de Google"));
    document.head.append(s);
  });
}

// prepara el cliente (hay que hacerlo antes del clic: el navegador solo deja abrir la ventana de Google en un clic)
export async function initGoogle(){
  if(!clientId()) return false;
  await loadGis();
  tokenClient = google.accounts.oauth2.initTokenClient({
    client_id: clientId(), scope: SCOPES,
    callback: r => {
      const w = waiters; waiters = [];
      if(r.error){ w.forEach(x=>x.rej(new Error(r.error_description || r.error))); return; }
      if(!google.accounts.oauth2.hasGrantedAllScopes(r, ...SCOPES.split(" "))){
        w.forEach(x=>x.rej(new Error("hace falta aceptar los tres permisos (Calendar, Tasks y Drive)"))); return;
      }
      token = r.access_token; exp = Date.now() + Number(r.expires_in || 3600) * 1000;
      sessionStorage.setItem(SS_TOKEN, JSON.stringify({token, exp}));
      localStorage.setItem(LS_EVER, "1");
      w.forEach(x=>x.res()); emit();
    },
    error_callback: e => { const w = waiters; waiters = []; w.forEach(x=>x.rej(new Error(e && e.type === "popup_closed" ? "has cerrado la ventana de Google" : "Google no ha dado permiso"))); }
  });
  return true;
}

// abre la ventana de Google; llamar SIEMPRE desde un clic
export function connect(){
  if(!tokenClient) return Promise.reject(new Error(clientId() ? "Google aún no ha cargado; prueba otra vez" : "falta el ID de cliente de Google en ⚙"));
  return new Promise((res, rej)=>{
    waiters.push({res, rej});
    tokenClient.requestAccessToken({prompt: everConnected() ? "" : "consent"});
  });
}

export function disconnect(){
  if(token && window.google) google.accounts.oauth2.revoke(token, ()=>{});
  token = null; exp = 0; sessionStorage.removeItem(SS_TOKEN); localStorage.removeItem(LS_EVER); emit();
}

// fetch a una API de Google con el token
export async function gfetch(url, opts = {}){
  if(!signedIn()){ if(token){ token = null; emit(); } throw new AuthError(); }
  const r = await fetch(url, {cache:"no-store", ...opts, headers:{...(opts.headers || {}), Authorization:"Bearer " + token}});
  if(r.status === 401){ token = null; sessionStorage.removeItem(SS_TOKEN); emit(); throw new AuthError(); }
  if(!r.ok){
    let msg = "Google respondió " + r.status;
    try{ const j = await r.json(); if(j.error && j.error.message) msg += ": " + j.error.message; }catch(_){ }
    throw new Error(msg);
  }
  if(r.status === 204) return null;
  return opts.text ? r.text() : r.json();
}
