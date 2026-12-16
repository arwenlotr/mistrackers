// Rutinas según la energía del día.
// La descripción del evento "Rutina mañana" / "Rutina noche" de tu Google Calendar trae tres versiones:
//   🔋       → energía alta (enérgica, optimista)
//   🔋/🪫    → energía media (normal, cansada)
//   🪫       → energía baja (agotada, quemada)
// cada una con una lista numerada en el mismo orden que la rutina del tracker.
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

// versión que toca: por la energía marcada hoy; si no hay, por el nivel marcado en la rutina; si no, la completa
function levelFor(kind){
  const e = S.doc.energy;
  if(e) return e>=5 ? 3 : e>=3 ? 2 : 1;
  return get(S.doc, kind + ".level") || 3;
}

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
    const why = S.doc.energy ? " según tu energía de hoy" : get(S.doc, kind+".level") ? " según el nivel marcado" : " · marca tu energía para ajustarla";
    hint.textContent = list ? `versión ${LABEL[lvl]}${why}` : "";
  });
}
