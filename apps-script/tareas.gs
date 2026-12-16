/**
 * Sincroniza tus Google Tasks (pendientes y completadas recientes) con un calendario "Tareas de Google",
 * que el tracker "Mis trackers" lee solo.
 *
 * Instalación (una vez):
 * 1. Abre https://script.google.com y crea un proyecto nuevo.
 * 2. Borra lo que haya y pega este archivo entero.
 * 3. A la izquierda, en "Servicios" (+), añade "Google Tasks API" (Tasks).
 * 4. Arriba elige la función "instalar" y pulsa "Ejecutar". Acepta los permisos.
 * Desde entonces se sincroniza solo cada 15 minutos.
 *
 * Para que el botón "↻ sincronizar" del tracker lo ejecute al momento:
 * 5. Implementar > Nueva implementación > tipo "Aplicación web".
 *    Ejecutar como: Yo. Quién tiene acceso: Solo yo. Pulsa Implementar.
 * 6. Copia la URL que acaba en /exec y pégala en el tracker (botón ⚙ junto a "sincronizar").
 */
const CAL_NAME = 'Tareas de Google';

function instalar() {
  ScriptApp.getProjectTriggers().forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('sincronizar').timeBased().everyMinutes(15).create();
  sincronizar();
}

// Se ejecuta cuando el tracker abre la URL /exec de la aplicación web.
// ?done=ID1,ID2 marca esas tareas como completadas en Google Tasks; ?undone=... las vuelve a dejar pendientes.
// (Los ID son los de los eventos del calendario "Tareas de Google".)
function doGet(e) {
  const p = (e && e.parameter) || {};
  const ids = s => String(s || '').split(',').map(x => x.trim()).filter(Boolean);
  const done = ids(p.done), undone = ids(p.undone);
  let msg = '✓ Tareas sincronizadas.';
  if (done.length || undone.length) {
    done.forEach(id => marcarTarea(id, true));
    undone.forEach(id => marcarTarea(id, false));
    msg = done.length ? '✓ Tarea completada en Google.' : '↺ Tarea pendiente otra vez en Google.';
  }
  sincronizar();
  return HtmlService.createHtmlOutput(
    '<p style="font:20px sans-serif;text-align:center;margin-top:40px">' + msg + '<br><small>El tracker cerrará esta ventana en unos segundos.</small></p>');
}

// Marca (o desmarca) en Google Tasks la tarea de un evento del calendario "Tareas de Google".
function marcarTarea(eventId, completed) {
  const cal = CalendarApp.getCalendarsByName(CAL_NAME)[0];
  if (!cal) return;
  const now = new Date();
  const ev = cal.getEvents(new Date(now.getFullYear() - 2, 0, 1), new Date(now.getFullYear() + 3, 0, 1))
    .find(x => x.getId().split('@')[0] === eventId);
  if (!ev) return;
  const taskId = ev.getTag('taskId'), listId = ev.getTag('listId');
  if (!taskId || !listId) return;
  Tasks.Tasks.patch(completed ? { status: 'completed' } : { status: 'needsAction', completed: null }, listId, taskId);
}

function sincronizar() {
  const cal = CalendarApp.getCalendarsByName(CAL_NAME)[0] ||
    CalendarApp.createCalendar(CAL_NAME, { summary: CAL_NAME });

  // 1. Leer todas las tareas pendientes de todas las listas
  const pending = {};
  const since = new Date(Date.now() - 60 * 864e5).toISOString(); // completadas de los últimos 60 días
  let listToken;
  do {
    const lists = Tasks.Tasklists.list({ maxResults: 100, pageToken: listToken });
    (lists.items || []).forEach(l => {
      // Dos lecturas: las pendientes (sin filtro de fecha) y las completadas de los últimos 60 días.
      // (Ojo: completedMin deja fuera las pendientes, por eso van por separado.)
      const leer = (opts, cb) => {
        let taskToken;
        do {
          const r = Tasks.Tasks.list(l.id, Object.assign({ maxResults: 100, pageToken: taskToken }, opts));
          (r.items || []).forEach(cb);
          taskToken = r.nextPageToken;
        } while (taskToken);
      };
      leer({ showCompleted: false, showHidden: false }, t => {
        if (!t.title || t.deleted || t.status === 'completed') return;
        pending[t.id] = { listId: l.id, title: t.title, due: t.due, list: l.title, notes: t.notes || '' };
      });
      leer({ showCompleted: true, showHidden: true, completedMin: since }, t => {
        if (!t.title || t.deleted || t.status !== 'completed') return;
        // Las completadas llevan "✓ " delante para que el tracker las marque como hechas.
        pending[t.id] = { listId: l.id, title: '✓ ' + t.title, due: t.due || t.completed, list: l.title, notes: t.notes || '' };
      });
    });
    listToken = lists.nextPageToken;
  } while (listToken);

  // 2. Actualizar o borrar los eventos que ya existen
  const now = new Date();
  const from = new Date(now.getFullYear() - 2, 0, 1), to = new Date(now.getFullYear() + 3, 0, 1);
  const seen = {};
  cal.getEvents(from, to).forEach(ev => {
    const id = ev.getTag('taskId');
    const t = id && pending[id];
    if (!t || seen[id]) { ev.deleteEvent(); return; }
    seen[id] = true;
    if (ev.getTitle() !== t.title) ev.setTitle(t.title);
    if (ev.getTag('listId') !== t.listId) ev.setTag('listId', t.listId);
    const d = dayFor(t);
    if (ev.getAllDayStartDate().getTime() !== d.getTime()) ev.setAllDayDate(d);
  });

  // 3. Crear los que faltan
  Object.keys(pending).forEach(id => {
    if (seen[id]) return;
    const t = pending[id];
    const ev = cal.createAllDayEvent(t.title, dayFor(t), { description: 'Lista: ' + t.list + (t.notes ? '\n' + t.notes : '') });
    ev.setTag('taskId', id);
    ev.setTag('listId', t.listId);
  });
}

// Con fecha límite: ese día. Sin fecha: hoy (se va moviendo cada día).
function dayFor(t) {
  if (t.due) {
    const m = /^(\d{4})-(\d\d)-(\d\d)/.exec(t.due);
    if (m) return new Date(+m[1], +m[2] - 1, +m[3]);
  }
  const n = new Date();
  return new Date(n.getFullYear(), n.getMonth(), n.getDate());
}
