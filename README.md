# Mis trackers

Diario de hábitos y rutinas en estilo bullet journal: rutina de mañana y de noche, energía y ánimo, sueño, bloques de trabajo y deporte, suburis, té, lectura y diario, con vistas de día, semana y mes. Lee tu agenda de Google Calendar y tus Google Tasks.

Es una web estática (GitHub Pages) que se puede instalar como app (PWA). Tus datos no están en este repositorio: los guarda **tu propio Google Apps Script** en una Google Sheet de tu Drive.

## Estructura

```
index.html              página (solo HTML)
css/estilos.css         estilos
js/main.js              arranque y rutas (#hoy, #semana, #mes)
js/config.js            listas, colores y alias de calendarios
js/util.js              fechas y dibujos SVG
js/estado.js            estado compartido
js/api.js               cliente del Apps Script
js/hoy.js               vista "Hoy" y guardado del día
js/agenda.js            "Mi agenda" (Google Calendar)
js/tareas.js            "Tareas pendientes" y Google Tasks
js/resumen.js           vistas "Semana" y "Mes"
js/ajustes.js           ⚙, importar y sincronizar
manifest.webmanifest    datos de la app instalable
sw.js                   service worker (abre sin conexión)
icons/                  iconos
apps-script/tareas.gs   copia Google Tasks a un calendario "Tareas de Google"
apps-script/api.gs      API del tracker: guarda en tu Google Sheet y lee Calendar
```

## Puesta en marcha

1. **Script de Google** (proyecto en script.google.com):
   - Pega `apps-script/tareas.gs` y `apps-script/api.gs` como dos archivos del mismo proyecto.
   - En "Servicios" añade **Google Tasks API** y **Google Calendar API**.
   - Ejecuta `instalar` (sincroniza tareas cada 15 min) y `instalarApi` (crea la hoja y la clave). La clave sale en el registro de ejecución.
   - En la hoja "Mis trackers (datos)", pestaña `calendarios`, pon el ID de cada calendario junto a su alias.
   - Implementar → Nueva implementación → Aplicación web. Ejecutar como: **Yo**. Acceso: **Cualquier usuario**. Sin la clave, el script no responde a nadie.
2. **Tracker**: abre la web, pulsa ⚙, pega la URL `/exec` y la clave y pulsa "guardar y probar". Se guardan solo en ese navegador.
3. **Datos de la versión de Claude**: en ⚙, "importar copia de datos" con el JSON exportado.
4. **Instalar**: en el móvil, "Añadir a pantalla de inicio"; en Chrome o Edge, el icono de instalar de la barra de direcciones.

## Actualizaciones de la app

Cada vez que se sube un cambio hay que subir `VERSION` en `sw.js`. La app instalada lo detecta al abrirla o al volver a ella, muestra "↻ actualizar a la versión nueva" y, si no lo pulsas, se actualiza sola la próxima vez que sales de la app, después de guardar lo pendiente. Los archivos se piden siempre a la red (sin la caché de 10 minutos de GitHub Pages) y la copia guardada solo se usa sin conexión.

## Privacidad

Nada privado va en este repositorio: ni los ID de calendario (viven en tu hoja), ni la URL del script, ni la clave (viven en tu navegador), ni tus datos (viven en tu Google Sheet).
