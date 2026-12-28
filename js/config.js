// Configuración del tracker: listas, colores y calendarios.

// ID de cliente OAuth de Google Cloud (es público: identifica la app, no da acceso a nada).
// Si está vacío, se puede pegar en ⚙.
export const CLIENT_ID = "402100313967-ltlsf690uahlgo3tb64lifpm5sk7pkmt.apps.googleusercontent.com";

// Los calendarios se piden por alias. Sus ID reales se guardan en tus datos de Drive
// (los trae la exportación del tracker de Claude), así no se publican en este repositorio.
// Se eligen en ⚙ → "Mis calendarios" o llegan con la exportación de Claude.
// Con "match", si aún no se ha elegido ninguno, se busca solo por el nombre del calendario.
export const CALS = [
  {id:"primary", kind:"main", label:"principal"},
  {id:"deporte", kind:"sport", label:"deporte (se marcan como entrenos)"},
  {id:"trabajo", kind:"work", label:"trabajo", match:/^(work|trabajo)$/i},
  {id:"side", kind:"side", label:"side projects"},
  {id:"aprendizaje", kind:"learn", label:"formación y charlas"},
  {id:"eventos", kind:"events", label:"eventos y viajes"},
  {id:"opcional", kind:"optional", label:"opcionales (salen con \"(?)\")"},
  {id:"informativo", kind:"info", label:"citas de mamá (solo taller de memoria y limpiadora-cuidadora son informativos)"}
];

export const LEVELS = [{v:3,t:"completa",c:"var(--c3)"},{v:2,t:"media",c:"var(--c2)"},{v:1,t:"mínima",c:"var(--c1)"}];
export const MORNING = [["shot","ginger shot + vitaminas"],["prior","prioridades (AP)"],["facial","limpieza facial"],["medit","meditar"],["mov","estiramientos + suburis"]];
export const NIGHT = [["facial","limpieza facial"],["dopa","diario de dopamina"],["grat","diario de gratitud"],["lect","lectura"]];
export const ENERGY = [[6,"enérgica","#6fbf8e"],[5,"optimista","#b5d66f"],[4,"normal","#f6dc72"],[3,"cansada","#f6b46c"],[2,"agotada","#ef8a7a"],[1,"quemada","#a98bd1"]];
export const MOOD = [["genial","#f7c948"],["feliz","#8fd0a8"],["tranquila","#8ec5e8"],["normal","#cfc6b8"],["triste","#8fa2d8"],["ansiosa","#e79ab4"]];
export const TEAS = ["verde","negro","rooibos","matcha","chai","jengibre","café","chocolate"];
export const DRINKS = [["agua","agua"],["limonada","limonada"],["zumo","zumo"],["refresco","refrescos"],["batido","batido"],["kombucha","kombucha"]];
export const DOW = ["L","M","X","J","V","S","D"];
export const MES = ["enero","febrero","marzo","abril","mayo","junio","julio","agosto","septiembre","octubre","noviembre","diciembre"];
export const DIAS = ["domingo","lunes","martes","miércoles","jueves","viernes","sábado"];
