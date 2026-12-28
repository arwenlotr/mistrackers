// Utilidades sin estado: fechas, rutas dentro de objetos y dibujos SVG.
export const $ = s => document.querySelector(s);
export const pad = n => String(n).padStart(2,"0");
export const key = d => `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
export const fromKey = k => { const [y,m,d]=k.split("-").map(Number); return new Date(y,m-1,d); };
export const addDays = (d,n) => { const x=new Date(d); x.setDate(x.getDate()+n); return x; };
export const monday = d => addDays(d, -((d.getDay()+6)%7));
export const status = t => { $("#status").textContent = t; };
export const get = (o,p) => p.split(".").reduce((a,k)=>a==null?undefined:a[k], o);
export function setPath(o,p,v){ const ks=p.split("."); let a=o; ks.slice(0,-1).forEach(k=>{ if(typeof a[k]!=="object"||a[k]===null) a[k]={}; a=a[k]; }); a[ks.at(-1)]=v; }
export const clone = o => JSON.parse(JSON.stringify(o||{}));
export const newId = () => Date.now().toString(36)+Math.random().toString(36).slice(2,6);
export const cleanId = id => (id||"").replace(/[^A-Za-z0-9_-]/g,"").slice(0,80);
export const hm = dt => { if(!dt) return ""; const m=/T(\d\d):(\d\d)/.exec(dt); return m? `${m[1]}:${m[2]}` : ""; };
export const evDate = e => (e.start.date || (e.start.dateTime||"").slice(0,10));
export function sleepHours(s){ if(!s||!s.bed||!s.wake) return null; const [bh,bm]=s.bed.split(":").map(Number),[wh,wm]=s.wake.split(":").map(Number); let m=(wh*60+wm)-(bh*60+bm); if(m<=0) m+=1440; return Math.round(m/6)/10; }

export function battery(n, max=6){ const w=34,h=16,seg=(w-6)/max; let s=`<svg width="40" height="18" viewBox="0 0 40 18" aria-hidden="true"><rect x="1" y="1" width="${w}" height="${h}" rx="3" fill="none" stroke="currentColor" stroke-width="1.4"/><rect x="${w+1.5}" y="6" width="2.5" height="6" rx="1" fill="currentColor"/>`;
  for(let i=0;i<max;i++) if(i<n) s+=`<rect x="${4+i*seg}" y="4" width="${seg-1.2}" height="${h-6}" rx="1" fill="currentColor"/>`; return s+"</svg>"; }
export function face(kind){ const m={genial:"M8 15 Q13 21 18 15 Z",feliz:"M8 15 Q13 19.5 18 15",tranquila:"M9 15.5 Q13 18 17 15.5",normal:"M9 16 L17 16",triste:"M8 18 Q13 13.5 18 18",ansiosa:"M8 16.5 q1.6 -1.6 3.3 0 t3.3 0 t3.3 0"}[kind];
  const eyes = kind==="tranquila" ? `<path d="M8 10.5 q1.5 1.4 3 0 M15 10.5 q1.5 1.4 3 0" fill="none" stroke="currentColor" stroke-width="1.3"/>` : `<circle cx="9.5" cy="10.5" r="1.2" fill="currentColor"/><circle cx="16.5" cy="10.5" r="1.2" fill="currentColor"/>`;
  return `<svg width="26" height="26" viewBox="0 0 26 26" aria-hidden="true"><circle cx="13" cy="13" r="11.5" fill="none" stroke="currentColor" stroke-width="1.4"/>${eyes}<path d="${m}" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg>`; }
export const CUP_SVG = `<svg viewBox="0 0 48 46" width="48" height="46" aria-hidden="true"><path class="steam" d="M17 11 c-2.5 -2.5 2.5 -4.5 0 -7.5"/><path class="steam s2" d="M24 11 c-2.5 -2.5 2.5 -4.5 0 -7.5"/><path class="tea" d="M9.5 18.5 H31.5 C31 27 27.5 31.5 20.5 31.5 C13.5 31.5 10 27 9.5 18.5 Z"/><path class="handle" d="M32.5 19.5 c6 -1 7 7.5 -1.5 9"/><path class="body" d="M8 15 H33 C33 27 28.5 33.5 20.5 33.5 C12.5 33.5 8 27 8 15 Z"/><path class="leaf" d="M17 25 q3.5 -5 7 -1.5 q-3.5 4 -7 1.5 z M17 25 l3.5 -1.2"/><path class="saucer" d="M4 37 Q20.5 42.5 37 37 M9 37.5 Q20.5 35 32 37.5"/></svg>`;

// Vaso de bebida (agua, zumo...): se llena, con pajita, burbujas y rodaja de limón al marcarlo.
export const GLASS_SVG = `<svg viewBox="0 0 40 48" width="40" height="48" aria-hidden="true"><path class="straw" d="M25 3 L22.5 9 L20.5 30"/><path class="liq" d="M10.4 17 H29.6 L27.6 40 Q27.3 41.4 25.8 41.4 H14.2 Q12.7 41.4 12.4 40 Z"/><circle class="bub" cx="16.5" cy="33" r="1.3"/><circle class="bub" cx="22.5" cy="27" r="1"/><circle class="bub" cx="19.5" cy="37" r="0.9"/><path class="gl" d="M9 8 H31 L28.2 40.5 Q27.8 43 25.5 43 H14.5 Q12.2 43 11.8 40.5 Z"/><path class="shine" d="M12.6 12 L13.6 26"/><path class="lemon" d="M27 9.5 a5 5 0 0 1 9 -1 z"/></svg>`;
