# Cómo volver a montar Mis trackers

Guía para rehacer la configuración desde cero (otra cuenta, otro proyecto de Google Cloud o si algo se borra).
Este repositorio es público: aquí no hay secretos ni datos. Lo privado vive en tu cuenta de Google (ver "Dónde está cada cosa").

## 1. Publicar la web (GitHub Pages)

1. Repositorio → **Settings → Pages**.
2. Source: **Deploy from a branch**, rama `main`, carpeta `/ (root)`. Guardar.
3. En un par de minutos la web está en `https://<usuario>.github.io/<repositorio>/` (ahora: `https://arwenlotr.github.io/mistrackers/`).

## 2. Proyecto de Google Cloud y permisos

En [console.cloud.google.com](https://console.cloud.google.com):

1. **Crear proyecto** (cualquier nombre, por ejemplo "Mis trackers").
2. **APIs y servicios → Biblioteca**: activa **Google Calendar API**, **Google Tasks API** y **Google Drive API**.
3. **Pantalla de consentimiento de OAuth** (en la consola nueva: "Google Auth Platform"):
   - Tipo de usuario: **Externo**.
   - Nombre de la app y correo de asistencia: los tuyos.
   - Estado de publicación: **Prueba** (no hace falta publicarla ni verificarla).
   - **Usuarios de prueba**: añade tu cuenta de Google. Si falta, al conectar sale **"Acceso bloqueado: la app no ha completado el proceso de verificación"**.
   - Permisos (opcional ponerlos aquí, la web los pide igualmente): `calendar.readonly`, `tasks`, `drive.appdata`.
4. **Credenciales → Crear credenciales → ID de cliente de OAuth**:
   - Tipo: **Aplicación web**.
   - **Orígenes de JavaScript autorizados**: `https://arwenlotr.github.io` (sin ruta ni barra final). Para probar en local, añade también `http://localhost:8000`.
   - URI de redirección: no hace falta ninguno.
   - Crear y copiar el **ID de cliente** (acaba en `.apps.googleusercontent.com`).
   - El **secreto del cliente** no se usa en esta web: no lo copies en ningún sitio. Si se ha compartido, se puede renovar en esa misma pantalla.

## 3. Poner el ID de cliente en la web

- Va en `CLIENT_ID` de [`js/config.js`](../js/config.js). Es público (identifica la app, no da acceso a nada), así que puede estar en el repositorio.
- Alternativa sin tocar el código: si `CLIENT_ID` está vacío, la web pide el ID en ⚙ y lo guarda en ese navegador.
- Después de cualquier cambio en el código, sube `VERSION` en [`sw.js`](../sw.js) para que la app instalada se actualice.

## 4. Primera conexión

1. Abre la web y pulsa **Conectar con Google**.
2. Google avisa **"Google no ha verificado esta aplicación"**: pulsa **Continuar** (es tu propia app en modo prueba).
3. Acepta los tres permisos (Calendar, Tasks y Drive). Si desmarcas alguno, la web avisa de que faltan.
4. El permiso dura una hora. Después se renueva solo al tocar la página, sin volver a preguntar.

## 5. Traer los datos del tracker de Claude

1. En el tracker de Claude, ⚙ → **exportar**. Descarga un JSON con tus días, tus tareas y los ID de tus calendarios.
2. En la web, ⚙ → **importar exportación de Claude** y elige ese archivo.
3. Guarda ese archivo en un sitio privado: contiene tus datos y los ID de tus calendarios. **Nunca lo subas al repositorio.**

## 6. Varios dispositivos

- Todo se guarda en `mistrackers.json`, dentro de la **carpeta oculta de la app en tu Google Drive** (appDataFolder). Solo esta app puede verla; no aparece en "Mi unidad".
- En cada dispositivo basta con abrir la web, pulsar **Conectar con Google** e instalarla ("Añadir a pantalla de inicio"). No hace falta volver a importar.
- Antes de guardar, la web vuelve a leer el archivo y solo cambia los días que has tocado, así que dos dispositivos no se pisan. "↻ sincronizar" vuelve a leerlo todo.
- Para ver o borrar esos datos: Google Drive → ⚙ Configuración → **Gestionar aplicaciones** → la app → "Eliminar datos ocultos de la aplicación".

## 7. El script de Apps Script (solo para el tracker de Claude)

La web no lo necesita. El tracker de Claude no puede leer Google Tasks, así que usa [`apps-script/tareas.gs`](../apps-script/tareas.gs), que copia tus tareas a un calendario "Tareas de Google":

1. [script.google.com](https://script.google.com) → proyecto nuevo → pega `tareas.gs`.
2. **Servicios (+)** → añade **Google Tasks API**.
3. Ejecuta la función `instalar` y acepta los permisos: sincroniza cada 15 minutos.
4. Para el botón "↻ sincronizar" y marcar tareas desde Claude: **Implementar → Nueva implementación → Aplicación web**, ejecutar como "Yo" y acceso "Solo yo". Pega la URL `/exec` en ⚙ del tracker de Claude.

## Dónde está cada cosa

| Qué | Dónde | ¿Público? |
| --- | --- | --- |
| Código de la web | este repositorio | sí |
| ID de cliente de Google | `js/config.js` | sí (no es secreto) |
| Secreto del cliente | no se usa; solo en Google Cloud | no |
| Tus días, tareas e ID de calendarios | Drive, carpeta oculta de la app (`mistrackers.json`) | no |
| Copia exportada de Claude | archivo JSON en tu ordenador | no |
| Permiso de Google (token) | solo en la pestaña del navegador, 1 hora | no |
| Script de Apps Script | tu cuenta en script.google.com | no |

## Problemas frecuentes

- **"Acceso bloqueado… no ha completado el proceso de verificación"**: añade tu cuenta como usuario de prueba (paso 2.3).
- **"Error 400: redirect_uri_mismatch" u "origin_mismatch"**: el origen autorizado no coincide. Tiene que ser exactamente `https://arwenlotr.github.io`.
- **"hace falta aceptar los tres permisos"**: vuelve a conectar y marca las tres casillas.
- **La agenda sale sin algunos calendarios**: se leen todos los de tu cuenta, menos los ocultos en Google Calendar. Los que tienen apartado propio (deporte, citas de mamá…) necesitan su ID para tratarse como tales. Elígelos en ⚙ → "Mis calendarios" (el de trabajo se encuentra solo si se llama "Work" o "Trabajo") o vuelve a importar la exportación de Claude (trae `config.calendars`).
- **La app instalada no muestra un cambio**: abre la app y pulsa "↻ actualizar a la versión nueva", o ciérrala y vuelve a abrirla.
