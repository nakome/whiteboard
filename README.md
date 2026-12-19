# Pizarra

Pizarra colaborativa (por usuario) en **PHP + SQLite** y frontend **HTML / JS / CSS** sin frameworks. Cada cuenta tiene sus tableros, archivos y apariencia. Se puede compartir un tablero en solo lectura.

Todo el backend y el HTML viven en `index.php`. El frontend está en `assets/`.

---

## Guía de uso

Manual corto para trabajar en la pizarra.

### Entrar

Pide usuario y contraseña a quien administre la app.

La primera vez suele existir `admin` / `admin123`. Si eres admin, cámbiala en **Usuarios**.

Arriba a la derecha (o abajo en la pizarra): **Salir** cierra la sesión.

### La pizarra

Cada recuadro es una **tarjeta**: título + texto (markdown y shortcodes).

- **Mover:** arrastra la cabecera.
- **Tamaño:** esquina inferior derecha.
- **Editar texto:** lápiz o doble clic en el contenido.
- **Cerrar:** la × de la tarjeta.
- **Flechas:** menú contextual de la tarjeta (clic derecho) para unir dos cajas.

Abajo a la izquierda ves el **nombre** de la pizarra y si está guardada (“Guardado ahora”, “hace 20 s”).

Clic en el nombre para **renombrarla**. Enter guarda, Escape cancela.

### Botones de la esquina

| Botón | Qué hace |
|-------|----------|
| 📁 | Tus archivos (subir, carpetas, miniaturas) |
| ✨ | Inserta un shortcode ya preparado |
| 🤖 | Asistente IA (Puter): pregunta, imagen o tablero entero |
| 📋 | Todas tus pizarras: crear, abrir, compartir, borrar |
| 🌞 / 🌚 | Tema claro u oscuro |

### Varias pizarras

📋 → **+ Nueva pizarra**. Ábrela con el título.

Puedes **compartir** (enlace de solo lectura), **copiar el enlace** o **dejar de compartir**. No borres la última: tiene que quedar al menos una.

### Archivos

📁 abre el gestor.

- Sube con el botón o arrastrando a la zona.
- Clic en una imagen o archivo para verlo.
- Clic derecho: renombrar o eliminar.
- Las imágenes se ven en miniatura.

Esos archivos son **tuyos**. Nadie más los ve, salvo que uses uno como fondo y compartas esa pizarra.

### Apariencia

En la barra de abajo, **Apariencia** (solo esta pizarra):

- Fondo: puntos, cuadrícula, líneas, color o **imagen** (URL o un archivo tuyo).
- Opacidad de la imagen.
- CSS propio si quieres afinar (por ejemplo `.editable-box`).

**Guardar** deja el cambio. Cerrar sin guardar vuelve atrás.

### Shortcodes

En una tarjeta puedes escribir bloques tipo `[Note]…[/Note]`, o pulsar ✨ y elegir uno.

Los más útiles:

- **Note** — aviso (success, warning, info, danger)
- **Checklist** — lista con casillas
- **Tabs** — pestañas
- **Timeline** — fechas y estados
- **KPIGrid** — números clave
- **Changelog** — historial de versiones
- **Matrix** — impacto vs esfuerzo
- **Boxes** — columnas. Un `[Box num=3]` con una lista parte esa lista en tres celdas
- **Youtube / Video / Iframe** — media
- **Code** — código plegable
- **Color** — colorear un trozo de texto

Ejemplo:

```
[Note name=info]Reunión el jueves[/Note]
```

### Compartir

📋 → **Compartir** en esa pizarra. Copia el enlace.

Quien lo abra ve el tablero **sin editar**. Si pusiste un fondo-imagen, también lo verá.

### Inteligencia artificial

🤖 (si pide login de Puter, acepta la ventana).

- **Preguntar** — responde en una tarjeta nueva
- **Generar imagen** — crea una imagen y la pone en una tarjeta
- **Generar tablero** — sustituye el contenido por un tablero generado

### Si eres administrador

Entra en **Usuarios** (barra de abajo).

- Crea cuentas (contraseña de al menos 6 caracteres).
- Cambia rol (usuario / admin), activa o desactiva, o pon una contraseña nueva.
- **Borrar** elimina a esa persona y sus archivos. No puedes borrarte a ti.

El tema 🌞/🌚 es el mismo que en la pizarra.

### Si algo falla

- **No carga o “Bad Request”** — prueba otra ventana de incógnito o borra cookies de esa dirección.
- **No se guarda** — mira el texto de estado abajo; si dice error, recarga y vuelve a intentar.
- **La IA no hace nada** — permite el popup de Puter y espera a que el botón 🤖 deje de estar “cargando”.
- **No ves tus archivos** — confirma que los subiste con 📁 y no en otra cuenta.

---

## Requisitos

- **PHP 8.1+** con extensiones `pdo_sqlite`, `json`, `session`, `mbstring`
- Apache con `mod_rewrite` **o** el servidor embebido de PHP

---

## Instalación local

En la raíz del proyecto:

```bash
php -S localhost:8080 index.php
```

Abre http://localhost:8080

Si `localhost` te da *Bad Request* por cookies viejas de otro puerto, usa http://127.0.0.1:8080 o borra las cookies de `localhost`.

### Primera cuenta

Al arrancar por primera vez se crea la base y un administrador:

| Campo        | Valor      |
|--------------|------------|
| Usuario      | `admin`    |
| Contraseña   | `admin123` |

Cámbiala en **Usuarios** en cuanto puedas.

La base queda en `data/app.sqlite`. Los archivos de cada usuario en `uploads/{id}/`.

---

## Subir al servidor

### Qué subir

Sube solo el código de la app, **sin** la base local.

```
index.php
.htaccess
assets/
data/.htaccess          ← sí; crea la carpeta data/ vacía si no existe
uploads/.htaccess       ← sí; crea uploads/ vacía
```

Opcional en el servidor (no hace falta para que corra):

- `README.md`

### Qué no subir

| Ruta / archivo          | Motivo                               |
|-------------------------|--------------------------------------|
| `data/app.sqlite*`      | Contraseñas y tableros de tu máquina |
| `uploads/**` (archivos) | Ficheros de usuarios locales         |
| `.env`                  | Si existiera, secretos               |

### Apache / Laragon / cPanel

1. Document root = esta carpeta (donde está `index.php`).
2. `mod_rewrite` activo. El `.htaccess` ya:
   - niega `data/` y `uploads/` por URL
   - reescribe el resto a `index.php`
3. Permisos de escritura para PHP:
   - `data/` (crea `app.sqlite` al primer hit)
   - `uploads/` (carpetas por usuario)
4. Entra, cambia `admin` / `admin123` y crea el resto de cuentas.

Los archivos de usuario **no** se sirven como `/uploads/…`. Van por `index.php?r=file&path=…` con sesión.

### PHP embebido en el servidor

```bash
php -S 0.0.0.0:8080 index.php
```

`index.php` bloquea `data/` y `uploads/` igual que Apache. Los CSS y JS de `assets/` se sirven tal cual.

---

## Cómo está montado

```
index.php                         Backend, rutas y HTML
assets/css/app.css                Estilos de login, app y admin
assets/css/whiteboard.css         Pizarra y shortcodes
assets/css/filemanager.css        Gestor de archivos
assets/js/app.js                  Tableros, apariencia, IA
assets/js/admin.js                CRUD de usuarios
assets/js/filemanager.js          Listado, subida y carpetas
assets/js/html-viewer.js          Visor HTML aislado y storage propio
assets/js/puter.js                Cliente Puter (chat e imagen)
assets/js/whiteboard/engine.js    Tarjetas, resize, flechas
assets/js/whiteboard/markdown.js  Markdown de cada tarjeta
assets/js/whiteboard/shortcodes.js
assets/js/whiteboard/shortcodeTemplates.js
assets/js/whiteboard/componentes/ Custom elements
assets/js/lib/                    Contenido, apariencia, boxes
data/app.sqlite                   Se crea solo
uploads/{id}/                     Disco por usuario
```

`index.php` está partido en bloques con el comentario `-------------------- nombre ---------------`:

| Bloque            | Qué hace                                              |
|-------------------|-------------------------------------------------------|
| `router.php`      | Con `php -S`, sirve estáticos y bloquea `data/` y `uploads/` |
| `bootstrap.php`   | `ROOT`, carpetas, sesión `PIZARRA_SID`, `db_init()`   |
| `http.php`        | Escape, URLs, JSON y CSRF                             |
| `db.php`          | SQLite, tableros y sanitizado de settings             |
| `auth.php`        | Login, roles y CSRF de sesión                         |
| `files.php`       | Rutas sanitizadas en `uploads/{id}`                   |
| `api.php`         | Acciones JSON y descarga de archivos                  |
| `Html.php`        | Clase que genera etiquetas HTML con atributos         |
| `index.php`       | Switch de rutas `?r=`                                 |
| `login.php`       | Formulario de entrada                                 |
| `app.php`         | Pizarra                                               |
| `admin.php`       | Cuentas                                               |
| `share.php`       | Tablero compartido en solo lectura                    |

Flujo típico:

1. `index.php` arranca sesión `PIZARRA_SID` y llama a `db_init()`.
2. `?r=app` pinta la pizarra; `app.js` pide `boards.list` y monta el motor.
3. Cada cambio de tarjeta se guarda con `boards.save` (debounce en el motor).
4. Shortcodes del markdown se convierten en custom elements (`wb-note`, `wb-box`, …).

---

## Funciones de `index.php`

### HTTP

| Función         | Uso                                      |
|-----------------|------------------------------------------|
| `e()`           | Escapa HTML                              |
| `url()`         | Construye `index.php?r=…`                |
| `redirect()`    | Redirige y termina                       |
| `json_input()`  | Lee JSON o `$_POST`                      |
| `json_ok()`     | Respuesta `{ ok: true, … }`              |
| `json_error()`  | Respuesta `{ ok: false, error }`         |
| `csrf_valid()`  | Comprueba token CSRF                     |
| `require_csrf()`| Corta la API si el token no vale         |

### Html

La clase `Html` pinta el documento. El contenido de `tag()` se trata como HTML ya montado; `text()` escapa el texto.

| Método            | Uso                                                                 |
|-------------------|---------------------------------------------------------------------|
| `Html::document()`| Doctype, `<html>`, `<head>` y `<body>`                              |
| `Html::head()`    | Meta, título y CSS                                                  |
| `Html::assets()`  | `css`, `js` o `module`                                              |
| `Html::tag()`     | Cualquier etiqueta: `Html::tag('section', $html, ['class' => 'x'])` |
| `Html::text()`    | Etiqueta con texto escapado                                         |
| `Html::attrs()`   | `id`, `class`, `data-*` y atributos booleanos                       |
| `Html::main()`    | Igual que `Html::tag('main', …)`                                    |
| `Html::section()` | Sección con atributos                                               |
| `Html::body()`    | Cuerpo de la página                                                 |
| `Html::input()`   | `<input>` con atributos                                             |
| `Html::label()`   | Label con texto e interior                                          |

Ejemplo:

```php
echo Html::document(
    'Pizarra · Entrar',
    ['app'],
    Html::main(
        Html::form(
            Html::text('h1', 'Pizarra') .
            Html::input(['type' => 'text', 'name' => 'username', 'required' => true]),
            ['class' => 'auth-card', 'method' => 'post', 'action' => url('login')]
        ),
        ['class' => 'auth-shell']
    )
);
```

Cualquier etiqueta vale con el mismo patrón: `Html::header()`, `Html::nav()`, `Html::div()`, `Html::button()`.

### Base de datos y tableros

| Función                      | Uso                                      |
|------------------------------|------------------------------------------|
| `db()`                       | PDO SQLite (WAL, foreign keys)           |
| `db_init()`                  | Tablas, columna `settings`, admin inicial|
| `db_add_column_if_missing()` | Añade columnas que falten                |
| `default_board_settings()`   | Fondo y CSS por defecto                  |
| `sanitize_css_color()`       | Color de fondo seguro                    |
| `sanitize_bg_image()`        | URL o ruta relativa de imagen            |
| `sanitize_custom_css()`      | Recorta CSS peligroso                    |
| `sanitize_board_settings()`  | Normaliza settings del tablero           |
| `empty_board_content()`      | JSON vacío `{ cards, arrows }`           |
| `board_create_for_user()`    | Crea un tablero                          |
| `board_by_id()`              | Carga un tablero por id                  |
| `board_normalize()`          | Tipa y sanitiza una fila                 |
| `user_ensure_upload_dir()`   | Crea `uploads/{id}`                      |

### Auth

| Función             | Uso                                      |
|---------------------|------------------------------------------|
| `auth_ensure_csrf()`| Crea el token de sesión                  |
| `current_user()`    | Usuario activo o `null`                  |
| `require_user()`    | Exige sesión                             |
| `require_admin()`   | Exige rol admin                          |
| `is_api_request()`  | Detecta petición API                     |
| `auth_login()`      | Valida usuario y abre sesión             |
| `auth_logout()`     | Cierra sesión                            |

### Archivos

| Función              | Uso                                      |
|----------------------|------------------------------------------|
| `user_root()`        | Carpeta del usuario                      |
| `sanitize_rel_path()`| Quita `..` y caracteres raros            |
| `resolve_user_path()`| Ruta real dentro de su disco             |
| `list_user_folder()` | Lista una carpeta                        |
| `guess_mime()`       | MIME por extensión                       |

### API y descargas

| Función                 | Uso                                      |
|-------------------------|------------------------------------------|
| `handle_api()`          | Enruta `?r=api&action=`                  |
| `api_login()`           | Login JSON                               |
| `owned_board()`         | Tablero del usuario o error 404          |
| `api_boards_*()`        | list, create, save, rename, settings, delete, share, unshare, shared |
| `api_files_*()`         | list, upload, mkdir, create, rename, delete |
| `delete_dir()`          | Borra una carpeta y su contenido         |
| `api_users_*()`         | list, create, update, delete (admin)     |
| `handle_file_download()`| Sirve un archivo propio (`?r=file`)      |
| `handle_share_file()`   | Sirve solo la imagen de fondo compartida |
| `handle_html_view()`    | Visor aislado de un `.html` subido       |
| `handle_html_raw()`     | HTML con sandbox y puente de storage     |

---

## Rutas

| `?r=`        | Quién        | Qué                                      |
|--------------|--------------|------------------------------------------|
| `home`       | todos        | Redirige a `app` o `login`               |
| `login`      | anónimo      | Formulario POST                          |
| `logout`     | sesión       | Cierra sesión                            |
| `app`        | usuario      | Pizarra                                  |
| `admin`      | admin        | Cuentas                                  |
| `share`      | público      | Tablero en solo lectura (`&token=`)      |
| `api`        | ver abajo    | JSON (`&action=`)                        |
| `file`       | usuario      | Sirve un archivo propio                  |
| `html`       | usuario      | Visor aislado de un `.html` propio       |
| `htmlraw`    | usuario      | HTML en sandbox (`allow-scripts`)        |
| `sharehtml`  | público      | Visor HTML si el tablero compartido lo nombra |
| `sharehtmlraw` | público    | HTML compartido en sandbox               |
| `sharefile`  | público      | Solo la imagen de fondo del tablero compartido |

### API (`index.php?r=api&action=…`)

Todas las acciones (salvo `login` y `boards.shared`) llevan cabecera `X-CSRF` y sesión.

| Acción              | Uso                                      |
|---------------------|------------------------------------------|
| `login` / `logout` / `me` | Auth                               |
| `boards.list`       | Lista (crea “Mi pizarra” si no hay)      |
| `boards.create`     | `{ title }`                              |
| `boards.save`       | `{ id, content }`                        |
| `boards.rename`     | `{ id, title }`                          |
| `boards.delete`     | `{ id }` (siempre queda al menos una)    |
| `boards.share` / `unshare` | Enlace de solo lectura            |
| `boards.shared`     | Público, por token                       |
| `boards.settings`   | Fondo y CSS de ese tablero               |
| `files.*`           | list, upload, mkdir, create, rename, delete |
| `users.*`           | Solo admin: list, create, update, delete |

El contenido de un tablero es:

```json
{
  "cards": [{ "left", "top", "width", "height", "title", "content" }],
  "arrows": [{ "fromIndex", "toIndex" }]
}
```

`settings` (columna JSON) es independiente del contenido:

```json
{
  "background": { "type": "dots|grid|lines|color|image", "color": "", "image": "", "opacity": 1 },
  "customCss": ""
}
```

---

## Frontend

### `assets/js/app.js`

Monta la pizarra tras el login: lista de tableros, guardado, apariencia, shortcodes e IA.

| Función                 | Uso                                      |
|-------------------------|------------------------------------------|
| `setBoards()`           | Indexa tableros por id                   |
| `mountBoard()`          | Carga un tablero en el motor             |
| `renderBoardsModal()`   | Crear, abrir, renombrar, compartir, borrar |
| `renderAppearanceModal()` | Fondo, opacidad y CSS                  |
| `renderShortcodesModal()` | Plantillas del botón ✨                |
| `renderAiModal()`       | Preguntar, imagen o tablero con Puter    |

### Otros scripts

| Archivo                         | Función principal                         |
|---------------------------------|-------------------------------------------|
| `admin.js`                      | Lista y edita usuarios                    |
| `filemanager.js`                | `initFileManager()`                       |
| `puter.js`                      | `loadPuter()`, `puterChat()`, `puterTxt2Img()` |
| `whiteboard/engine.js`          | `initWhiteboard()`, `destroyWhiteboard()` |
| `whiteboard/markdown.js`        | `createMarkdownToHtml()`                  |
| `whiteboard/shortcodes.js`      | `createMarkdownRenderer()`                |
| `whiteboard/componentes/index.js` | `registerWhiteboardComponents()`        |
| `lib/board-content.js`          | JSON de IA, flechas, matriz               |
| `lib/board-appearance.js`       | Fondo, CSS filtrado, “hace Xs”            |
| `lib/box-layout.js`             | `planBoxLayout()` para `[Box]`            |

---

## Interfaz

Tras el login:

| Control     | Función                                      |
|-------------|----------------------------------------------|
| 📁          | Gestor de archivos (miniaturas en imágenes)  |
| ✨          | Insertar shortcode                           |
| 🤖          | IA con Puter.js (pregunta, imagen, tablero)  |
| 📋          | Crear / abrir / compartir / borrar pizarras  |
| 🌞 / 🌚     | Tema (se guarda en `localStorage`)           |
| Título      | Clic para renombrar                          |
| Apariencia  | Fondo y CSS de **esta** pizarra              |

Un enlace compartido abre `share`: mismo motor, `readOnly`, sin guardado.

---

## Componentes y shortcodes

El markdown de cada tarjeta pasa por `createMarkdownToHtml()`:

1. `shortcodes.js` sustituye `[Tag]…[/Tag]` por HTML o custom elements.
2. `markdown.js` aplica negrita, listas, títulos, etc. **sin escapar** esos tags.
3. Los custom elements se registran en `componentes/index.js`.

Todos heredan de `WbBaseComponent`: en `connectedCallback` guardan el HTML interno y llaman a `render()`.

| Shortcode     | Custom element      | Notas |
|---------------|---------------------|--------|
| `[Note name=info\|success\|warning\|danger]` | `wb-note` | Aviso |
| `[Color name=orange\|#f55]` | `wb-card-color` | Color de texto |
| `[Code title lang open]` | `wb-hide-code` | Bloque plegable |
| `[Tabs][Tab name=…]` | `wb-tabs` | Pestañas |
| `[Checklist]` | `wb-checklist` | `- [x]` / `- [ ]` |
| `[Timeline]` | `wb-timeline` | `fecha \| título \| desc \| estado` |
| `[KPIGrid]` | `wb-kpi-grid` | `título \| valor \| tendencia \| tono` |
| `[Changelog]` | `wb-changelog` | `versión \| fecha \| texto \| tipo` |
| `[Matrix]` | `wb-impact-matrix` | cuadrante \| texto |
| `[Boxes][Box num=3]` | `wb-box` | `num` = columnas. Una lista dentro de un Box se reparte en celdas |
| `[Youtube id=…]` | `wb-youtube` | Id o URL (`watch`, `youtu.be`, `embed`, `shorts`) |
| `[SmartQuote prompt=…]` | `wb-ai-quote` | Cita vía Puter |
| `[Iframe]`, `[Video]`, `[Audio]` | HTML | Sin custom element |
| `[Columns]`, `[Justify]`, `[Center]`, `[Right]`, `[Divider]` | HTML + CSS | Layout |

Plantillas del botón ✨: `assets/js/whiteboard/shortcodeTemplates.js`. El texto para la IA está en `SHORTCODE_AI_GUIDE` del mismo archivo.

### Añadir un componente

1. Clase en `assets/js/whiteboard/componentes/WbFoo.js` que extienda `WbBaseComponent`.
2. Regístrala en `componentes/index.js` (`import` + `customElements.define('wb-foo', …)`).
3. Handler en `buildShortcodes()` de `shortcodes.js` que emita `<wb-foo …>`.
4. Estilos bajo `.markdown-preview` en `assets/css/whiteboard.css`.
5. Entrada en `shortcodeTemplates.js` (lista ✨ y guía de IA).

Imports siempre arriba del fichero.

---

## Motor (`engine.js`)

`initWhiteboard({ container, initialContent, markdownToHtml, onSave, readOnly })` monta tarjetas arrastrables, resize, flechas y menú contextual.

- El guardado va con debounce (~800 ms) a `onSave(content)`.
- `serializeArrows` usa un `Map` (O(n)), no `indexOf` anidado.
- En share se pasa `readOnly: true`.

Utilidades compartidas:

- `lib/board-content.js` — extraer JSON, normalizar tablero de IA, agrupar matriz
- `lib/board-appearance.js` — fondo, CSS filtrado, etiquetas de “hace Xs”
- `lib/box-layout.js` — lista → celdas de Box

---

## Apariencia

Por tablero, no global. Se guarda con `boards.settings`.

- Tipos de fondo: puntos, cuadrícula, líneas, color, imagen (URL o archivo del gestor).
- CSS propio: se recortan `@import`, `</style>`, `expression`, etc. (límite 20k).
- En un enlace compartido, la imagen de fondo sale por `sharefile` **solo** si es la configurada en ese tablero.

El selector de archivos del modal pagina de 12 en 12 y permite buscar.

---

## Archivos

- Disco: `uploads/{user_id}/…` con `sanitize_rel_path` (sin `..`).
- Listado, subida, carpetas, crear, renombrar, borrar: API `files.*`.
- Vista: `index.php?r=file&path=foto.png` (sesión del dueño).
- Un `.html` se abre en `index.php?r=html&path=archivo.html`.
- En una tarjeta: `[Iframe src='archivo.html' width='480' height='320']`.
- Una página web externa: `[Iframe src='https://example.com' width='480' height='320']`. Si esa web bloquea iframes, no se verá dentro de la tarjeta.
- Un vídeo de YouTube: pega la URL en la tarjeta, o usa `[Youtube id='https://www.youtube.com/watch?v=…']` / `[Iframe src='https://youtu.be/…']`. Se ve la miniatura y el iframe carga al pulsar play.
- El iframe interno va con `sandbox="allow-scripts allow-forms allow-modals"` y **sin** `allow-same-origin`, así no toca la sesión ni el `localStorage` de la pizarra.
- `localStorage` y `sessionStorage` del HTML se guardan aparte, con clave `pizarra-html:…`.
- En un enlace compartido, el HTML solo se sirve si su ruta aparece en el contenido de ese tablero.
- El gestor muestra miniatura si el mime o la extensión es imagen.

---

## IA (Puter)

El botón 🤖 carga `puter.js` (CDN). No hay API key en este repo.

- **Preguntar** — markdown en una tarjeta nueva
- **Generar imagen** — `puterTxt2Img`
- **Generar tablero** — JSON `{ cards, arrows }` normalizado con `normalizeAIBoard`

Si Puter pide login, hay que aceptar el popup.

---

## Datos (SQLite)

`users`: `id`, `username`, `password` (hash), `role` (`admin`|`user`), `active`, `created_at`.

`boards`: `id`, `user_id`, `title`, `content` (JSON), `settings` (JSON), `share_token`, `shared_at`, fechas.

`db_init()` crea tablas y añade columnas que falten (`settings`). No hace falta migrar a mano.

---

## Seguridad (resumen)

- Sesión `PIZARRA_SID` + CSRF en API y login.
- Contraseñas con `password_hash`.
- Admin no puede quitarse el rol ni borrarse.
- `data/` y `uploads/` no son públicos por URL.
- CSS e imágenes de fondo se sanitizan; `sharefile` no lista todo el disco del dueño.
- Cambia la contraseña inicial del admin en producción.

---

## Manual rápido de desarrollo

1. Arranca `php -S localhost:8080 index.php`.
2. Edita JS/CSS en `assets/` (sin bundler; recarga el navegador).
3. Endpoints nuevos: `handle_api()` en `index.php` y una `action`.
4. HTML de login, app, admin o share: el bloque correspondiente dentro de `index.php`, con `Html::`.
5. Lógica de tablero reutilizable → `assets/js/lib/`.
6. No subas `app.sqlite` ni `uploads/` de desarrollo.

Estructura de una petición API desde el cliente:

```js
fetch(`${apiUrl}&action=boards.save`, {
  method: 'POST',
  credentials: 'same-origin',
  headers: { 'Content-Type': 'application/json', 'X-CSRF': csrf },
  body: JSON.stringify({ action: 'boards.save', id, content }),
});
```

---

## Problemas frecuentes

| Síntoma                         | Qué mirar |
|---------------------------------|-----------|
| *Bad Request* en Chrome         | Cookies de `localhost` de otro puerto; prueba `127.0.0.1` |
| No escribe la base / archivos   | Permiso de escritura en `data/` y `uploads/` |
| 403 en `uploads`                | Es correcto; usa `?r=file` |
| Shortcodes en crudo             | ¿Está registrado el tag en `shortcodes.js` e `index.js`? |
| Fondo que no cubre              | Recarga; el fondo va en capa fija + `html`/`body` |
| Puter no responde               | Popup bloqueado o red |

---

## Licencia / uso

Proyecto interno de pizarra. Adáptalo a tu hosting PHP; no hay proceso de build para producción.
