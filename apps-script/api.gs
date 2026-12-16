/**
 * API de "Mis trackers" para la versión en GitHub Pages.
 * Guarda tus días y tus tareas en una Google Sheet tuya y lee Google Calendar.
 * Va en el mismo proyecto de Apps Script que tareas.gs.
 *
 * Instalación (una vez):
 * 1. En el proyecto de Apps Script, añade un archivo "api" y pega este contenido.
 * 2. En "Servicios" (+) añade "Google Calendar API" (además de "Google Tasks API").
 * 3. Ejecuta la función "instalarApi" y acepta los permisos.
 *    En "Registro de ejecución" verás el enlace a tu hoja y la CLAVE del tracker.
 * 4. En la hoja, pestaña "calendarios", pega el ID de cada calendario junto a su alias.
 * 5. Implementar > Nueva implementación > "Aplicación web".
 *    Ejecutar como: Yo. Quién tiene acceso: Cualquier usuario. Pulsa Implementar.
 *    (Sin la clave nadie puede leer ni escribir nada.)
 * 6. En el tracker, botón ⚙: pega la URL que acaba en /exec y la clave.
 */
const PROPS = PropertiesService.getScriptProperties();

function instalarApi() {
  let id = PROPS.getProperty('SHEET_ID');
  if (!id) {
    const ss = SpreadsheetApp.create('Mis trackers (datos)');
    id = ss.getId();
    PROPS.setProperty('SHEET_ID', id);
    const datos = ss.getSheets()[0];
    datos.setName('datos');
    datos.appendRow(['clave', 'json', 'actualizado']);
    const cals = ss.insertSheet('calendarios');
    cals.appendRow(['alias', 'id del calendario']);
    ['deporte', 'side', 'aprendizaje', 'eventos', 'opcional', 'informativo'].forEach(a => cals.appendRow([a, '']));
  }
  if (!PROPS.getProperty('TOKEN')) PROPS.setProperty('TOKEN', Utilities.getUuid());
  Logger.log('Tu hoja: ' + SpreadsheetApp.openById(id).getUrl());
  Logger.log('Clave para el tracker: ' + PROPS.getProperty('TOKEN'));
}

// Todas las peticiones del tracker llegan aquí: {action, token, ...}
function doPost(e) {
  let out;
  try {
    const req = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    const token = PROPS.getProperty('TOKEN');
    if (!token || req.token !== token) throw new Error('clave incorrecta');
    const fn = ACCIONES[req.action];
    if (!fn) throw new Error('acción desconocida: ' + req.action);
    out = { ok: true, result: fn(req) };
  } catch (err) {
    out = { ok: false, error: String((err && err.message) || err) };
  }
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
}

const ACCIONES = {
  ping: () => ({ zona: Session.getScriptTimeZone() }),
  get: r => {
    const row = buscarFila(r.key);
    return row ? { exists: true, data: JSON.parse(row.json) } : { exists: false };
  },
  set: r => { guardar(r.key, r.data); return { saved: true }; },
  range: r => {
    const docs = {};
    hojaDatos().getDataRange().getValues().slice(1).forEach(([k, json]) => {
      k = String(k);
      if (esDia(k) && k >= r.from && k <= r.to) docs[k] = JSON.parse(json);
    });
    return { docs };
  },
  importar: r => {
    const docs = r.docs || {};
    let n = 0;
    Object.keys(docs).forEach(k => {
      if (k === 'ajustes' || !docs[k] || typeof docs[k] !== 'object') return;
      if (!esDia(k) && k !== 'tareas') return;
      guardar(k, docs[k]); n++;
    });
    return { importados: n };
  },
  calendarios: () => {
    const out = [];
    let pageToken;
    do {
      const r = Calendar.CalendarList.list({ maxResults: 250, pageToken });
      (r.items || []).forEach(c => out.push({ id: c.id, summary: c.summary }));
      pageToken = r.nextPageToken;
    } while (pageToken);
    return { calendars: out };
  },
  eventos: r => {
    const calId = resolverCalendario(r.calendarId);
    if (!calId) return { events: [] };
    const tz = Session.getScriptTimeZone();
    const t = s => Utilities.parseDate(s, tz, "yyyy-MM-dd'T'HH:mm:ss").toISOString();
    const events = [];
    let pageToken;
    do {
      const res = Calendar.Events.list(calId, {
        timeMin: t(r.startTime), timeMax: t(r.endTime), singleEvents: true,
        orderBy: 'startTime', maxResults: 250, pageToken
      });
      (res.items || []).forEach(ev => events.push({
        id: ev.id, summary: ev.summary, description: ev.description, status: ev.status,
        start: ev.start, end: ev.end, created: ev.created
      }));
      pageToken = res.nextPageToken;
    } while (pageToken && events.length < 2500);
    return { events };
  },
  // guarda en la pestaña "calendarios" los ID que vienen en la exportación del artefacto
  configurarCalendarios: r => {
    const cals = r.calendars || {};
    const sh = SpreadsheetApp.openById(PROPS.getProperty('SHEET_ID')).getSheetByName('calendarios');
    const vals = sh.getDataRange().getValues();
    let n = 0;
    Object.keys(cals).forEach(alias => {
      const id = String(cals[alias] || '').trim();
      if (!/^[\w.-]+$/.test(alias) || !/^[^\s@]+@[\w.-]+$/.test(id)) return;
      const i = vals.findIndex(([a]) => String(a).trim() === alias);
      if (i > 0) sh.getRange(i + 1, 2).setValue(id); else sh.appendRow([alias, id]);
      n++;
    });
    return { calendarios: n };
  },
  sincronizar: () => { sincronizar(); return { synced: true }; },
  tarea: r => { marcarTarea(String(r.id), !!r.done); sincronizar(); return { synced: true }; }
};

// ---------------- almacén en la hoja "datos" ----------------
function hojaDatos() {
  const id = PROPS.getProperty('SHEET_ID');
  if (!id) throw new Error('ejecuta instalarApi primero');
  return SpreadsheetApp.openById(id).getSheetByName('datos');
}
function esDia(k) { return /^\d{4}-\d\d-\d\d$/.test(k); }
function buscarFila(key) {
  const vals = hojaDatos().getDataRange().getValues();
  for (let i = 1; i < vals.length; i++) if (String(vals[i][0]) === key) return { row: i + 1, json: vals[i][1] };
  return null;
}
function guardar(key, data) {
  if (!key || typeof key !== 'string') throw new Error('falta la clave del documento');
  const json = JSON.stringify(data || {});
  if (json.length > 49000) throw new Error('documento demasiado grande');
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const sh = hojaDatos(), f = buscarFila(key);
    // la clave se guarda como texto para que la hoja no la convierta en fecha
    if (f) sh.getRange(f.row, 2, 1, 2).setValues([[json, new Date()]]);
    else sh.appendRow(["'" + key, json, new Date()]);
  } finally { lock.releaseLock(); }
}

// ---------------- calendarios por alias ----------------
// El tracker pide "deporte", "eventos"...; el ID real está en la pestaña "calendarios" de tu hoja.
function resolverCalendario(id) {
  if (!id || id === 'primary') return 'primary';
  if (String(id).indexOf('@') >= 0) return id;
  const ss = SpreadsheetApp.openById(PROPS.getProperty('SHEET_ID'));
  const sh = ss.getSheetByName('calendarios');
  if (!sh) return null;
  const fila = sh.getDataRange().getValues().find(([alias]) => String(alias).trim() === id);
  return fila && String(fila[1]).trim() ? String(fila[1]).trim() : null;
}
