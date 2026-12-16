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

export function paintRoutines(){
  [["morning", MORNING], ["night", NIGHT]].forEach(([kind, base])=>{
    const ev = S.calEvents.find(({e,cal})=>evKind(e,cal)===kind);
    const variants = ev ? parseVariants(ev.e.description) : {};
    const lvl = levelFor(kind), list = variants[lvl];
    const spans = document.querySelectorAll(`[data-list="${kind}"] .rt`);
    spans.forEach((sp,i)=>{
      const txt = (list && list[i]) || base[i][1];
      const opt = /^\(opcional\)\s*/i.test(txt);
      sp.textContent = txt.replace(/^\(opcional\)\s*/i, "");
      sp.closest("li").classList.toggle("opt", opt);
    });
    const hint = $(`#${kind}Var`);
    const why = get(S.doc, kind+".level") ? "" : " · elige completa, media o mínima para cambiarla";
    hint.textContent = list ? `versión ${LABEL[lvl]}${why}` : "";
  });
}
