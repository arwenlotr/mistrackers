# Mis trackers

Diario de hábitos y rutinas en estilo bullet journal: rutina de mañana y de noche, energía y ánimo, sueño, bloques de trabajo y deporte, suburis, té, lectura y diario, con vistas de día, semana y mes. Lee tu agenda de Google Calendar y tus Google Tasks.

Es una web estática (GitHub Pages) que se puede instalar como app (PWA). No hay servidor: inicias sesión con Google en el navegador y la app lee tu Google Calendar y tus Google Tasks, y guarda tus datos en una carpeta oculta de tu Google Drive (solo la ve esta app). Nada de eso está en este repositorio.

## Estructura

```
index.html              página (solo HTML)
css/estilos.css         estilos
js/main.js              arranque y rutas (#hoy, #semana, #mes)
js/config.js            listas, colores y alias de calendarios
js/util.js              fechas y dibujos SVG
js/estado.js            estado compartido
js/google.js            inicio de sesión con Google y llamadas a sus APIs
js/store.js             tus datos en Drive (carpeta oculta de la app)
js/api.js               Drive, Calendar y Tasks para el resto de la app
js/hoy.js               vista "Hoy" y guardado del día
js/agenda.js            "Mi agenda" (Google Calendar)
js/tareas.js            "Tareas pendientes" y Google Tasks
js/resumen.js           vistas "Semana" y "Mes"
js/ajustes.js           ⚙, conectar con Google, importar y sincronizar
manifest.webmanifest    datos de la app instalable
sw.js                   service worker (abre sin conexión)
icons/                  iconos
apps-script/tareas.gs   solo para el tracker de Claude (la web no lo necesita)
```

## Puesta en marcha

Guía completa para rehacerlo todo desde cero: [docs/CONFIGURACION.md](docs/CONFIGURACION.md).

1. **ID de cliente de Google** (una vez, en console.cloud.google.com):
   - Crea un proyecto y activa **Google Calendar API**, **Google Tasks API** y **Google Drive API**.
   - **Pantalla de consentimiento de OAuth**: tipo "Externo", estado "Prueba", y añádete como usuario de prueba.
   - **Credenciales → Crear credenciales → ID de cliente de OAuth → Aplicación web**. En "Orígenes de JavaScript autorizados" pon `https://arwenlotr.github.io`.
   - Copia el ID de cliente (acaba en `.apps.googleusercontent.com`). Ponlo en `CLIENT_ID` de `js/config.js` o pégalo en ⚙. No es secreto.
2. **Conectar**: pulsa "Conectar con Google" y acepta los permisos (leer Calendar, Tasks y la carpeta de la app en Drive).
3. **Tus datos de Claude**: en ⚙, "importar exportación de Claude" con el JSON exportado. Trae tus días, tus tareas y los ID de tus calendarios.
4. **Instalar**: en el móvil, "Añadir a pantalla de inicio"; en Chrome o Edge, el icono de instalar de la barra de direcciones.

El permiso de Google dura una hora; después se renueva solo al tocar la página.

## Actualizaciones de la app

Cada vez que se sube un cambio hay que subir `VERSION` en `sw.js`. La app instalada lo detecta al abrirla o al volver a ella, muestra "↻ actualizar a la versión nueva" y, si no lo pulsas, se actualiza sola la próxima vez que sales de la app, después de guardar lo pendiente. Los archivos se piden siempre a la red (sin la caché de 10 minutos de GitHub Pages) y la copia guardada solo se usa sin conexión.

## Privacidad

Nada privado va en este repositorio: los ID de calendario y tus datos viven en tu Google Drive, y el permiso de Google solo en tu navegador.
