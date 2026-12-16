// Estado compartido entre módulos.
import {key} from "./util.js";

export const S = {
  day: key(new Date()), // día mostrado (AAAA-MM-DD)
  doc: {},              // datos de ese día
  ready: false,         // el día ya se ha leído del script
  dirty: false,         // hay cambios sin guardar
  calEvents: [],        // eventos del día: [{e, cal}]
  calLoadedFor: null,
  evInfo: {},           // resumen de cada evento pintado, para conservarlo si desaparece de Google
  gTaskEvents: [],      // Google Tasks con forma de evento (para "Mi agenda")
  tasks: [],            // "mi lista"
  tLoaded: false,
  gtPending: {}         // tareas marcadas aquí que Google aún no ha confirmado
};
