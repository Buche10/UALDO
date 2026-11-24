# Brief 48p: planillas de control y hoja de ajustes de RunFood en la app

## Contexto

**Repo:** `C:\laragon\www\UALDO` (React 18, Vite, Capacitor 8, Vitest y Testing Library, iconos SVG de `lucide-react`). Crea la rama `feat/pwa-planillas-y-ajustes` desde `main` (`004696c` o posterior). No toques el motor (`C:\laragon\www\UaldoBusiness`).

**Construye:** el usuario (Antigravity). Audita: Claude.

**Por qué.** En Doble Filo los trabajadores llenan a mano planillas en papel (colas y postres, cocina, proteínas en cocina y en bodega). Con ellas, la dueña iguala a mano el inventario de RunFood. El 2026-11-24 pidió dos cosas:
1. Ver **qué anotó cada trabajador**: qué producto, cuánto, quién, a qué hora y si alguien lo corrigió.
2. Una **hoja de ajustes** que le diga qué cambiar en RunFood para que quede igual a lo contado. Ualdo no escribe en RunFood: ella pasa los ajustes y Ualdo comprueba que quedaron.

**Depende de los briefs del motor 59, 59_fix, 60 y 60_fix** (en `C:\laragon\www\UaldoBusiness\docs\briefs\`). Léelos completos: son la fuente de verdad de las rutas y respuestas.

**Se construye en dos vueltas:**
- **Vuelta 1 (ya se puede):** secciones 1, 2, 3 y 5, con sus tests. El 59 y el 59_fix ya están fusionados en `main` del motor. En la sección 1, crea solo `controlSheetsClient.js`: `runfoodAdjustmentsClient.js` es de la vuelta 2. Commit `feat(pwa): planillas de control y lo que anotó cada uno (Brief 48p, vuelta 1)`.
- **Vuelta 2:** la sección 4 y la entrada "Ajustes de RunFood", en la misma rama, cuando el 60 y el 60_fix estén fusionados en `main` del motor. Antes de empezarla, confirma en `docs/API-runfood-stock.md` del motor los nombres finales de los campos.

| Endpoint | Permiso | Uso |
|---|---|---|
| `GET /api/v1/inventory/control-sheets` | quien cuenta en el área, o `inventory.sheets.manage` | planillas con secciones y productos en orden |
| `GET /api/v1/inventory/control-sheets/day?date=&sheet=` | `inventory.sheets.review` | lo anotado por día y planilla |
| `GET /api/v1/inventory/control-sheets/entries?count_id=&item_id=` | `inventory.sheets.review` | historial de un producto en un cierre |
| `GET /api/v1/inventory/control-sheets/by-person?user_id=&from=&to=&page=` | `inventory.sheets.review` | lo que anotó una persona |
| `GET /api/v1/inventory/runfood-adjustments?date=` | `inventory.sheets.review` | hoja de ajustes del día |
| `POST /api/v1/inventory/runfood-adjustments` `{ date }` | `inventory.sheets.review` | guardar la hoja |
| `POST /api/v1/inventory/runfood-adjustments/{id}/mark-applied` | `inventory.sheets.review` | marcarla como pasada a RunFood |
| `GET /api/v1/inventory/runfood-adjustments/{id}.csv` | `inventory.sheets.review` | descargar en CSV |

El permiso `inventory.sheets.review` lo tienen solo el dueño y la administración. Un mesero o un cocinero nunca ve lo que anotaron sus compañeros.

**Estado actual de la PWA (léelo antes de empezar):**
- Permisos: `src/services/permissions.js` (`ABILITIES`, `can`, `canAny`). `can()` lee `capabilities.abilities`, que el motor manda en `UserResource`.
- Menú de Más: `src/components/modules/moduleRegistry.js` (cada entrada con `id`, `label`, `description`, `icon`, `permissions`, `subView`, `roleRequiredLabel`). Las subvistas se montan en `src/components/ecosystem/EcosystemModules.jsx`.
- Conteos: `src/components/inventory/counts/` (`CountSheet.jsx`, de 191 líneas, y `CountSheetRow.jsx`), `src/components/inventory/dailyClose/` y el cliente `src/services/inventoryCountsClient.js` (480 líneas: no lo hagas crecer, crea clientes nuevos).
- Peticiones: `src/services/apiClient.js` (cabeceras en la línea 115).
- Avisos: `src/services/notificationRoutes.js` (`ALLOWED_SCREENS`, `ALLOWED_SUBVIEWS`, `sanitizeActionParams`, `switch (screen)`).
- Patrón de dato viejo: `src/components/opentables/OpenTablesStaleNotice.jsx`. Cantidades: `src/services/quantityFormat.js`.
- Actividad del equipo (Brief 46p): `src/components/activity/`.
- Marca: `docs/ualdo-brand.md`. Léelo primero.

## Objetivo

1. El trabajador cuenta en la app en el mismo orden y con las mismas secciones que la planilla en papel.
2. El dueño y la administración abren Más > Planillas y ven, por día y planilla, lo que se anotó, lo que ingresó, quién y a qué hora, las correcciones y lo que falta. También pueden ver todo lo que anotó una persona.
3. El dueño y la administración abren Más > Ajustes de RunFood y ven la hoja del día: qué artículo cambiar, de cuánto a cuánto. La marcan como pasada y ven qué quedó verificado. El aviso de "hoja lista" abre esa pantalla.

## Requerimientos

### 1. Permisos, cabecera y clientes

1. `permissions.js`: `ABILITIES.INVENTORY_SHEETS_REVIEW = 'inventory.sheets.review'` y `ABILITIES.INVENTORY_SHEETS_MANAGE = 'inventory.sheets.manage'`.
2. `apiClient.js`: agrega la cabecera `X-Ualdo-Client: pwa` a todas las peticiones. Con ella el motor registra el canal `app` de lo anotado (Brief 59). No cambies nada más de `apiClient`.
3. Clientes nuevos sobre `apiClient`, con funciones puras de normalización (listas vacías si falta un campo; nunca inventan cantidades ni nombres):
   - `src/services/controlSheetsClient.js`: `getControlSheets()`, `getSheetDay(date, sheetCode)`, `getEntries(countId, itemId)` y `getByPerson(userId, from, to, page)`.
   - `src/services/runfoodAdjustmentsClient.js`: `getAdjustmentSheet(date)`, `saveAdjustmentSheet(date)`, `markApplied(id)` y `downloadAdjustmentCsv(id)`. Esta última devuelve un `Blob`; usa la variante de `apiClient` que ya devuelve binarios (la del archivo de factura o de la evidencia de incidencias) o agrégala allí sin duplicar el manejo de errores.

### 2. Contar como en la planilla

1. En `CountSheet.jsx` (cierre diario y conteo del área), agrupa las filas por planilla y sección con lo que devuelve `getControlSheets()`, en su orden:
   - Encabezado por sección.
   - Los productos del conteo que no estén en ninguna planilla, al final, en "Otros".
   - Si la llamada falla, muestra la lista como hoy, sin agrupar. Nunca bloquees el conteo por esto.
2. Saca la agrupación a una función pura `src/components/inventory/counts/groupBySheet.js`: recibe las líneas y las planillas y devuelve las secciones. Así se prueba sola y `CountSheet.jsx` no crece de más.
3. Si el área tiene más de una planilla (por ejemplo, cocina tiene "Cocina" y "Proteínas en cocina"), pon un selector de planilla arriba, con la primera elegida por defecto.
4. La búsqueda actual (`CountSheetSearchBar`) sigue funcionando sobre todas las filas.

### 3. Más > Planillas (`src/components/controlSheets/`, nueva)

1. Entrada nueva en `moduleRegistry.js`: `id: 'planillas'`, `label: 'Planillas'`, descripción "Lo que anotó el equipo en cada planilla", icono `ClipboardList` y `permissions: [INVENTORY_SHEETS_REVIEW]`. Móntala en `EcosystemModules.jsx`.
2. `ControlSheetsView.jsx`, con selector de fecha (por defecto hoy en la zona del negocio, sin fechas futuras) y pestañas por planilla. Para la planilla elegida:
   - Cabecera con el estado del cierre del área ("Sin cierre", "En curso", "Enviado", "Validado") y quién lo envió y lo validó. Si `close.area_con_cierre` es falso (estado `sin_cierre_configurado`), en vez de la lista de faltantes muestra el aviso "Esta área no tiene cierre diario activado: nadie la cuenta al cierre. Se activa en los ajustes del cierre." (Brief 59_fix).
   - Por sección, una fila por producto con: nombre y unidad, Ingresó, Anotado, Sistema y Diferencia (si el cierre ya las calculó), quién y a qué hora, y una marca "Corregido N veces" si `correcciones` es mayor que 0.
   - Al tocar un producto se abre un panel con su historial (`getEntries`): cada anotación con cantidad, valor anterior, quién, hora, canal (Chat o App) y etapa ("antes de enviar" o "corrección").
   - Cada producto lleva el `estado` que manda el motor (Brief 59_fix): `anotado`, `falto`, `no_pedido` o `desconocido`. Los `falto` se marcan como "Faltó anotar"; los `no_pedido`, en gris, como "No se pidió (sin existencia)"; los `desconocido`, como "Sin dato".
   - Al final, "Faltó anotar" con la lista `sin_anotar`, que solo trae lo que se pidió y no se anotó. Debajo, plegado por defecto, "No se pidieron" con `no_pedidos`. Si `desconocidos_count` es mayor que 0, una línea: "Cierre anterior al registro detallado: no se puede saber qué faltó."
   - Si el cierre es anterior a este cambio y no tiene detalle por línea, muestra "Sin detalle por línea" y el autor que venga.
3. Pestaña "Por persona": elige a una persona del equipo (con la lista que ya usa la pantalla de actividad del 46p) y un rango de fechas de hasta 31 días. Muestra la lista paginada de lo que anotó, con "Cargar más".
4. Estados de carga, vacío ("Nadie anotó en esta planilla ese día") y error con reintento, como en las demás pantallas.
5. Archivos de menos de 200 líneas: separa fila, panel de historial, cabecera y pestaña por persona.

### 4. Más > Ajustes de RunFood (`src/components/runfoodAdjustments/`, nueva)

1. Entrada nueva en `moduleRegistry.js`: `id: 'ajustes_runfood'`, `label: 'Ajustes de RunFood'`, descripción "Qué igualar en RunFood según lo contado", icono `ArrowLeftRight` y `permissions: [INVENTORY_SHEETS_REVIEW]`.
2. `RunfoodAdjustmentsView.jsx`, con selector de fecha. Muestra:
   - El estado (Brief 60_fix):
     - "Lista", con el momento del cierre (`momento_cierre`) y el texto "Números del momento del cierre".
     - "Provisional", con el motivo que mande el motor, por ejemplo "Falta validar Cocina", y el aviso "Números en vivo: no los pases todavía".
     - "Sin lectura del cierre" (`sin_foto_del_cierre`), con el motivo.
     - "Desactualizada", con la hora de la última foto, al estilo de `OpenTablesStaleNotice`.
     - "Sin datos de RunFood" (`sin_foto`).
   - La lista de líneas en el orden del motor: artículo de RunFood (código y descripción), "RunFood dice", "Debe quedar" y el ajuste con su sentido ("Subir 3.5000" o "Bajar 2.0000"), usando `quantityFormat`.
   - En cada línea, un botón para copiar el número "Debe quedar" al portapapeles (`navigator.clipboard`, con aviso si no está disponible). Así la dueña lo pega en RunFood sin errores.
   - Bloques aparte, plegados por defecto: "Revisar a mano" (insumos con varios artículos de RunFood) y "Sin mapeo" (cantidad y primeros nombres). Si hay negativos en RunFood, una línea informativa con cuántos.
3. Acciones:
   - "Guardar hoja", si `guardada` es falso y el estado es "Lista". En otro estado el botón no aparece: el motor rechaza guardar o marcar una hoja que no está lista.
   - "Marcar como pasada a RunFood", con un diálogo de confirmación que explica que Ualdo comprobará con las próximas lecturas de RunFood. Solo con la hoja guardada, abierta y lista.
   - "Descargar CSV", que solo se muestra en el navegador (no en la app Android, porque no hay complemento de archivos). En Android se muestra el texto "Descarga el CSV desde el navegador del computador."
   - Si la hoja ya está pasada o verificada, cada línea muestra su `resultado` (Brief 60_fix): "Quedó igual" (`igual`), "No se pasó" (`sin_cambio`) o "Quedó distinto" (`distinto`, con lo que dice RunFood después). La cabecera muestra cuántas no se pasaron y cuántas quedaron distintas.
4. Ruta de aviso: en `notificationRoutes.js`, agrega la pantalla `ajustes_runfood` a `ALLOWED_SCREENS`, con `params.fecha` validado como `YYYY-MM-DD` en `sanitizeActionParams`. Abre la subvista con esa fecha.

### 4b. Corrección de la vuelta 1 (auditoría del 2026-11-24)

Hazla en la vuelta 2, en un commit aparte: `fix(pwa): la búsqueda del conteo mira todas las planillas (Brief 48p)`.

1. **MEDIUM: la búsqueda queda escondida por el selector.** Hoy `CountSheetList.jsx` solo muestra las secciones de la planilla elegida y "Otros". Si en cocina está elegida "Cocina" y el trabajador busca "lomo", que está en "Proteínas en cocina", no aparece nada. Eso incumple el punto 2.4: "la búsqueda sigue funcionando sobre todas las filas".
   - Cuando hay texto en la búsqueda (`search` no vacío en `CountSheet.jsx`), muestra las secciones de **todas** las planillas del área con resultados, cada una con el nombre de su planilla como encabezado, y oculta el selector.
   - Al borrar la búsqueda, vuelve a la planilla que estaba elegida.
2. **LOW: los productos de la otra planilla no se ven.** En el selector, cada opción muestra cuántos productos le faltan por contar, por ejemplo "Proteínas en cocina (5 sin contar)". Así el trabajador sabe que hay otra planilla pendiente. Calcula el número con las cantidades que ya tiene `CountSheet`; no hagas llamadas nuevas.
3. **LOW: se usan las fechas de horas extra.** `ByPersonTab.jsx` usa `getTodayDateString` y `getMinOvertimeDateString` de `overtimeClient.js`. Pasa esas dos funciones a un módulo de fechas común, `src/services/dateStrings.js`, con nombres neutros (`todayDateString`, `daysAgoDateString(n)`), y haz que `overtimeClient.js` las reexporte para no romper a quienes ya las usan.

Tests:
- `CountSheetSheets.test.jsx`: con dos planillas y la primera elegida, buscar un producto de la segunda lo muestra; al borrar la búsqueda vuelve la planilla elegida.
- El selector muestra los pendientes por planilla.
- `dateStrings`: hoy y hace n días.

### 5. Textos y marca

- Todo en español con tildes, en el tono de `docs/ualdo-brand.md`, sin tecnicismos: "Ingresó", "Anotado", "Quién", "Hora", "Corregido", "RunFood dice" y "Debe quedar".
- Paleta con las variables CSS de la marca, Poppins, botones pastilla e iconos SVG de `lucide-react`. Nada de colores sueltos.

## Restricciones técnicas

- CERO EMOJIS, sin excepción: ni en interfaz, textos, código, comentarios, logs, consola, commits, docs, tests, datos semilla o nombres de archivo. Iconos solo en SVG.
- Marca: sigue estrictamente `docs/ualdo-brand.md`.
- Respeta las tildes del español. No quites tildes de textos existentes.
- Sigue las convenciones existentes del repo (clientes en `src/services`, subvistas en `moduleRegistry`, pruebas en `__tests__`).
- Seguridad: no muestres nada de las pantallas nuevas sin el permiso (además del bloqueo del motor); escapa todo texto que venga del servidor (React lo hace: nunca `dangerouslySetInnerHTML`); valida la fecha de los avisos; no guardes los informes en `localStorage`.
- Diseño: componentes y funciones pequeños (menos de 50 líneas por función y de 200 por componente), sin anidación de más de 4 niveles, inmutabilidad y manejo de errores explícito.
- Rendimiento: la pestaña "Por persona" pagina; no pidas el historial de un producto hasta que se toque.
- No añadas dependencias.
- No toques archivos fuera de lo indicado.

## Tests

Vitest y Testing Library:
- `groupBySheet.test.js`: ordena por planilla y sección, deja "Otros" al final y sin planillas devuelve una sola sección con todo.
- `CountSheet`: agrupa con planillas; si falla `getControlSheets`, muestra la lista sin agrupar y deja contar; el selector cambia de planilla.
- `controlSheetsClient` y `runfoodAdjustmentsClient`: normalizan respuestas incompletas sin inventar datos; manejan 403 y errores de red.
- `apiClient`: toda petición lleva `X-Ualdo-Client: pwa`.
- `ControlSheetsView`: muestra el estado del cierre, las filas con autor, hora y "Corregido 2 veces", el historial al tocar, "Faltó anotar" solo con los `falto`, "No se pidieron" aparte, el aviso de área sin cierre, "Sin detalle por línea" y el estado vacío; "Por persona" pagina.
- `RunfoodAdjustmentsView` (vuelta 2): estados Lista con momento del cierre, Provisional con motivo, Sin lectura del cierre, Desactualizada y Sin datos; guardar y marcar solo con "Lista"; copiar "Debe quedar"; marcar con confirmación; "Quedó igual", "No se pasó" y "Quedó distinto" en una hoja pasada; CSV oculto en Android.
- `moduleRegistry`: las dos entradas solo aparecen con `inventory.sheets.review`, no para `kitchen_staff`, `lounge_staff` ni `kitchen_head`.
- `notificationRoutes`: `ajustes_runfood` con fecha válida navega; con una fecha inválida se descarta el parámetro.

Cobertura de 80% o más del código nuevo.

## Verificación final

```
npm install
npm run lint
npm test
npm run build
```

## Criterios de aceptación

- [ ] El conteo del área se ve en el orden y las secciones de la planilla, y sigue funcionando si las planillas no cargan.
- [ ] Toda petición de la app lleva `X-Ualdo-Client: pwa`.
- [ ] Más > Planillas muestra, por día y planilla, lo ingresado, lo anotado, quién, la hora, las correcciones con su historial y lo que falta, y la vista por persona.
- [ ] Más > Ajustes de RunFood muestra la hoja con su estado y permite copiar, guardar, marcar como pasada y descargar el CSV en el navegador, y muestra la verificación.
- [ ] El aviso `ajustes_runfood` abre la hoja de esa fecha.
- [ ] Solo el dueño y la administración ven las dos pantallas.
- [ ] Lint, tests y build en verde; cero emojis en el diff; tildes intactas; checklist de `docs/ualdo-brand.md` cumplido.
