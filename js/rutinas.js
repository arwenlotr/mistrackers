// Rutinas según la energía del día.
// La descripción del evento "Rutina mañana" / "Rutina noche" de tu Google Calendar trae tres versiones:
// cada una con una lista numerada en el mismo orden que la rutina del tracker.
// Se muestra la versión del nivel marcado en cada rutina: completa → 🔋, media → 🔋/🪫, mínima → 🪫.
import {MORNING, NIGHT} from "./config.js";
import {$, get} from "./util.js";
import {S} from "./estado.js";
import {evKind} from "./agenda.js";

const VARIANTS = {"🔋":3, "🔋/🪫":2, "🪫":1};
const LABEL = {3:"🔋", 2:"🔋/🪫", 1:"🪫"};

// {3:[...], 2:[...], 1:[...]} a partir de la descripción del evento
export function parseVariants(desc){
  const out = {}; let cur = null;
  String(desc||"").replace(/<br\s*\/?>/gi, "\n").replace(/<[^>]+>/g, "").replace(/️/g, "").split(/\r?\n/).forEach(line=>{
    const t = line.trim().replace(/\s*\/\s*/g, "/");
    if(t in VARIANTS){ cur = VARIANTS[t]; out[cur] = []; return; }
    const m = /^\d+[.)]\s*(.+)$/.exec(t);
    if(cur && m) out[cur].push(m[1].trim());
  });
  return out;
}

// versión que toca: la del nivel marcado en la rutina (completa 🔋, media 🔋/🪫, mínima 🪫); sin nivel, la completa
const levelFor = kind => get(S.doc, kind + ".level") || 3;

// claves de los pasos: las de config.js por posición (para semana y mes) y p6, p7… si la descripción trae más
const keyAt = (base, i) => base[i] ? base[i][0] : "p" + (i+1);
const shown = {morning: MORNING.length, night: NIGHT.length};
const optional = {morning: [], night: []}; // posiciones de los pasos "(Opcional)" de la versión que se ve
// pasos obligatorios de la versión que se ve (los opcionales no cuentan para el progreso)
export const stepKeys = kind => {
  const base = kind==="morning" ? MORNING : NIGHT;
  const all = Array.from({length: shown[kind]}, (_,i)=>keyAt(base, i));
  const req = all.filter((_,i)=>!optional[kind][i]);
  return req.length ? req : all;
};

// Se repinta cada vez que llegan los eventos del día (al abrir, cada 2 min y al pulsar "↻ sincronizar"),
// así un cambio en la descripción de Google Calendar se ve en la siguiente lectura.
// Los checks van por posición (paso 1, paso 2…): si cambias el texto de un paso, su check se mantiene.
export function paintRoutines(){
  [["morning", MORNING], ["night", NIGHT]].forEach(([kind, base])=>{
    const ev = S.calEvents.find(({e,cal})=>evKind(e,cal)===kind);
    const variants = ev ? parseVariants(ev.e.description) : {};
    const lvl = levelFor(kind), list = variants[lvl];
    const steps = list && list.length ? list : base.map(([,t])=>t);
    const ul = document.querySelector(`[data-list="${kind}"]`);
    if(ul.children.length !== steps.length){
      ul.innerHTML = steps.map((_,i)=>`<li><button class="dot" data-path="${kind}.items.${keyAt(base,i)}" data-bool aria-pressed="false"></button><span class="rt"></span></li>`).join("");
    }
    shown[kind] = steps.length;
    optional[kind] = steps.map(t=>/^\(opcional\)/i.test(t));
    [...ul.children].forEach((li,i)=>{
      const txt = steps[i], opt = /^\(opcional\)\s*/i.test(txt), clean = txt.replace(/^\(opcional\)\s*/i, "");
      li.querySelector(".rt").textContent = clean;
      li.classList.toggle("opt", opt);
      const b = li.querySelector("button");
      b.setAttribute("aria-label", clean);
      b.setAttribute("aria-pressed", get(S.doc, b.dataset.path) ? "true" : "false");
    });
    const hint = $(`#${kind}Var`);
    const why = get(S.doc, kind+".level") ? "" : " · elige completa, media o mínima para cambiarla";
    hint.textContent = list ? `versión ${LABEL[lvl]}${why}` : "";
  });
}
