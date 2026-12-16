# Mis trackers

Diario de hábitos y rutinas en estilo bullet journal: rutina de mañana y de noche, energía y ánimo, sueño, bloques de trabajo y deporte, suburis, té, lectura y diario. Tiene vistas de día, semana y mes.

## Archivos

- `index.html`: el tracker (una sola página).
- `sincronizar-google-tasks.gs`: script de Google Apps Script que copia tus Google Tasks a un calendario "Tareas de Google" para que el tracker las lea. Las instrucciones de instalación están al principio del archivo.

## Importante: funciona dentro de Claude

El tracker se creó como artefacto de claude.ai y usa capacidades de Claude:

- `window.claude.use("db")` y `use("user")` para guardar cada día y tus tareas.
- `use("mcp")` con el conector de Google Calendar para leer tu agenda.

Si abres `index.html` fuera de claude.ai (por ejemplo, en GitHub Pages) verás el diseño, pero no guardará datos ni leerá el calendario.

## Configurar tus calendarios

Por privacidad, los ID de calendario de este repositorio son marcadores (`TU_CALENDARIO_...`). Para usar tus calendarios, cambia la constante `CALS` al principio del `<script>` de `index.html` por los ID de los tuyos (Google Calendar → Configuración del calendario → "ID del calendario").
