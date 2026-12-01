# Brief 69p: los empleados trabajan solo con el chat y los de cocina además ven Carnes

## Contexto

**Repo:** `C:\laragon\www\UALDO`. La PWA usa React 18, Vite y Capacitor; los tests van con Vitest y Testing Library, y los iconos SVG salen de `lucide-react`.

**Rama:** crea `feat/pwa-empleados-solo-chat` desde `feat/pwa-carnes-de-cocina` (commit `5f513ae` o posterior), porque necesita la pestaña Carnes del 67p. No toques el motor (`C:\laragon\www\UaldoBusiness`). No hagas push.

**Construye:** el usuario (Antigravity). **Audita:** Claude.

**Decisión del usuario (2026-12-01):**
- Todos los empleados trabajan solo con el chat de Ualdo. Son los cargos `kitchen_staff`, `lounge_staff` y `staff`.
- Los de cocina (`kitchen_staff`) tienen además la pestaña **Carnes**, que es el inventario de cocina, solo de cortes.
- Los jefes (`kitchen_head` y `lounge_head`), administración (`admin`) y los dueños (`owner`) siguen como hoy, con "Más" completo según sus permisos.
- Lo que el empleado hacía en "Más" lo hace por el chat. El motor ya tiene las herramientas del chat de cada tarea (`docs/API-assistant-tools.md` del motor):

  | Tarea | Herramienta |
  |---|---|
  | Contar el cierre y recontar | `contar_cierre_del_dia`; con el conteo enviado usa `updateSubmittedLines` |
  | Declarar la caja | `declarar_cierre_caja` y `mi_cierre_de_caja` |
  | Contar la vajilla | `contar_vajilla` y `explicar_diferencia_vajilla` |
  | Pedidos | `crear_pedido_insumos` y `mis_pedidos` |
  | Retiros de bodega | `declarar_retiro`, `cerrar_retiro` y `mis_retiros_abiertos` |
  | Incidencias | `reportar_incidencia`, `mis_incidencias` y `adjuntar_foto_incidencia` |
  | Reservas | `crear_reserva` y `reservas_del_dia` |
  | Porcionado | `registrar_porcionado` |
  | Lotes | `que_lote_uso` |
  | Ingresos | herramientas del Brief 63 |

**Esto ordena la pantalla; no es seguridad.** Los permisos siguen en el motor. Ocultar "Más" no cambia lo que el motor permite: el empleado sigue pudiendo hacer por el chat lo que su cargo le permite.

**Estado actual (léelo antes de empezar):**
- `src/components/BottomNav.jsx`, en `buildTabs(user)`, muestra Ualdo, Carnes (con `meat.kitchen.view`), Más y Ajustes.
- `src/App.jsx` monta cada pestaña:
  - `activeTab === 'mas'`;
  - la que lleva de vuelta a Ualdo si se pierde `meat.kitchen.view`, alrededor de la línea 121;
  - `handleNotificationNavigate`.
- `src/services/permissions.js` tiene `ROLES`, `can` y `roleLabel`. El cargo se lee de `user.capabilities.role` o de `user.role`.
- `src/services/notificationRoutes.js` tiene `resolveNotificationRoute`. Varios avisos llevan a subvistas de "Más": por ejemplo, el aviso de reconteo de RunFood usa la pantalla `inventario`.
- `src/components/assistant/SuggestionChips.jsx` arma las sugerencias del chat según el cargo y los permisos.
- Marca: lee primero `docs/ualdo-brand.md`.

## Objetivo

1. Un empleado ve en la barra inferior solo "Ualdo" y "Ajustes". Si es de cocina, además "Carnes".
2. Ningún aviso, enlace ni cambio de pestaña deja a un empleado dentro de "Más".
3. El chat le sugiere sus tareas del día.

## Requerimientos

### 1. Quién es empleado (`src/services/permissions.js`)

1. Agrega `export function isFrontlineEmployee(user)`. Devuelve `true` solo si el cargo (`user.capabilities.role` o `user.role`) es `kitchen_staff`, `lounge_staff` o `staff`.
   - Para un dueño (`capabilities.is_owner`), un cargo desconocido o `null`, devuelve `false`.
   - Es una función pura y no lee almacenamiento.
2. Agrega `export function canOpenMoreMenu(user)`, que devuelve `!isFrontlineEmployee(user)`.

### 2. Barra inferior (`BottomNav.jsx`)

- `buildTabs(user)`:
  - **Empleado:** Ualdo, Carnes (solo con `meat.kitchen.view`) y Ajustes.
  - **Los demás:** igual que hoy.
- Actualiza el comentario de la función.

### 3. Guardas en `App.jsx`

1. Si `activeTab === 'mas'` y `canOpenMoreMenu(user)` es `false`, vuelve a `'ualdo'` y descarta la subvista y los parámetros. Hazlo igual que la guarda de Carnes.
2. No montes "Más" para un empleado aunque el estado lo pida: la condición de render incluye `canOpenMoreMenu(user)`.
3. En `handleNotificationNavigate`, si el destino es `'mas'` (o el antiguo `'negocios'`) y el usuario es empleado, abre `'ualdo'`, sin subvista ni parámetros.
4. Un destino `carnes` sigue funcionando para quien tiene `meat.kitchen.view`.

### 4. Avisos (`notificationRoutes.js`)

1. `resolveNotificationRoute(action, params, userContext)` ya recibe el usuario. Cuando es empleado y el destino calculado es la pestaña `mas`, devuelve `{ tab: 'ualdo', params: {} }`.
2. Mantén la lista blanca y la validación de parámetros como están.
3. No cambies el destino para jefes, administración ni dueños.

### 5. Sugerencias del chat (`SuggestionChips.jsx`)

Para un empleado, que las sugerencias cubran sus tareas, según el permiso de cada una:
- "Contar el cierre del día": con `inventory.count.kitchen` o `inventory.count.lounge`.
- "Declarar mi caja": ya existe para `cash.register` sin `cash.review`.
- "Contar la vajilla": con `assets.count.kitchen` o `assets.count.lounge`.
- "Ver las carnes de cocina": con `meat.kitchen.view`. Usa el prompt "¿Cuánta carne hay en cocina?", que llama a `carnes_de_cocina`.
- "Anotar lo que llegó": con `inventory.ingresos.register`, si ese permiso ya existe en la app; si no, omítelo.

No dupliques las que ya existen: `withUniqueLabels` ya filtra por etiqueta. Máximo 6 sugerencias visibles.

### 6. Textos y marca

- Todo en español con tildes y en el tono de `docs/ualdo-brand.md`.
- Colores por variables CSS, Poppins e iconos SVG de `lucide-react`.

## Restricciones técnicas

- CERO EMOJIS, sin excepción: ni en interfaz, textos, código, comentarios, logs, consola, commits, docs, tests, datos semilla o nombres de archivo. Iconos solo en SVG.
- Conserva las tildes de los textos existentes.
- Nada de `dangerouslySetInnerHTML`. No guardes el cargo en `localStorage` aparte del usuario que ya se guarda.
- Diseño:
  - funciones de menos de 50 líneas y componentes de menos de 200;
  - sin anidar más de 4 niveles;
  - estado inmutable.
- Sin dependencias nuevas. No toques archivos fuera de lo indicado.

## Tests

1. `permissions`:
   - `isFrontlineEmployee` da `true` para `kitchen_staff`, `lounge_staff` y `staff`;
   - da `false` para `owner`, `admin`, `kitchen_head`, `lounge_head`, `capabilities.is_owner`, un cargo desconocido y `null`.
2. `BottomNav` (`buildTabs`):
   - `kitchen_staff` con `meat.kitchen.view`: Ualdo, Carnes y Ajustes;
   - `lounge_staff` y `staff`: Ualdo y Ajustes;
   - `kitchen_head`, `lounge_head`, `admin` y `owner`: como hoy, con "Más".
3. `App`:
   - un empleado con `activeTab` forzado a `'mas'` termina en Ualdo y no ve "Más";
   - un aviso que lleva a una subvista de "Más" abre el chat para un empleado y la subvista para un jefe.
4. `notificationRoutes`:
   - `inventario`, `pedidos` y `cierre_inventario` (o las pantallas que hoy llevan a `mas`) devuelven `{ tab: 'ualdo' }` para un empleado;
   - `carnes_cocina` sigue llevando a `carnes`.
5. `SuggestionChips`:
   - `lounge_staff` ve "Contar el cierre del día", "Declarar mi caja" y "Contar la vajilla";
   - `kitchen_staff` ve "Ver las carnes de cocina";
   - un jefe no pierde sus sugerencias.
6. Actualiza los tests existentes que dependan de que todos vean "Más" (por ejemplo `BottomNav.test.jsx`), sin borrar sus casos de jefes y dueños.

Cobertura de 80 % o más del código nuevo.

## Verificación final

```bash
npm run lint
npm test
npm run build
```

Pega la salida real en el resumen.

## Criterios de aceptación

- [ ] Un empleado ve solo Ualdo y Ajustes, y si es de cocina también Carnes.
- [ ] Ningún aviso ni cambio de estado deja a un empleado en "Más".
- [ ] Jefes, administración y dueños ven la app como hoy.
- [ ] El chat sugiere a cada empleado sus tareas.
- [ ] Lint sin errores, tests en verde y build correcto. Cero emojis y tildes intactas.
