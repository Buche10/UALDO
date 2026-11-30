# Brief 67p: pestaña "Carnes" para los cocineros

## Contexto

**Repo:** `C:\laragon\www\UALDO` (PWA React 18 + Vite, Capacitor para el APK, tests con Vitest y Testing Library). Crea la rama `feat/pwa-carnes-de-cocina` desde `main`.

**Requisito:** los Briefs 67 y 68 del motor (UaldoBusiness) deben estar unidos y desplegados.

**No toques** los archivos sin commitear de los Briefs 63p y 65p (`runfoodComparison*`, `dailyClose/*`, `moduleRegistry.js`, `notificationRoutes.js`, `EcosystemModules.jsx`, `SuggestionChips.jsx`, `CountSheet*.jsx`). Si siguen sin commitear cuando empieces, pide al usuario que los commitee primero, porque este brief también edita `moduleRegistry.js` y `notificationRoutes.js`.

**Construye:** el usuario (Antigravity). Audita: Claude.

**Por qué (decisión del 2026-11-30).** En Doble Filo, cocina guarda solo cortes de carne, en pedazos. Cada mañana los cocineros cuentan a mano las comandas del día anterior, se las restan a lo que tenían ayer y deciden si piden más carne a bodega. Ahora Ualdo hace la resta solo con las recetas de RunFood.

Los cocineros necesitan una pestaña propia, "Carnes", para:
1. ver la tabla de cortes;
2. sacar pedazos de bodega **sin aprobación**: el movimiento se aplica al instante y el dueño recibe un aviso;
3. ver el historial con fecha, hora y usuario de cada movimiento.

**Contrato del motor (Briefs 67 y 68, detalle en `UaldoBusiness/docs/API-kitchen-meat.md`):**

- **`GET /api/v1/restaurant/kitchen-meat?date=AAAA-MM-DD`** (permiso `meat.kitchen.view`).
  - Devuelve `{ success, data }`. `data` trae `fecha`, `ayer`, `comandas_listas`, `sin_receta[]` y `cortes[]`.
  - Cada corte trae `inventory_item_id`, `nombre`, `unidad`, `habia_ayer`, `sacado_de_bodega_ayer`, `comandas_ayer`, `otros_ayer`, `quedo_ayer`, `sacado_hoy`, `ahora` y `en_bodega`.
  - Las cantidades llegan como cadenas decimales.
- **`POST /api/v1/restaurant/kitchen-meat/withdrawals`** (permiso `meat.kitchen.withdraw`).
  - Cuerpo: `{ client_uuid, note?, lines: [{ inventory_item_id, quantity }] }`.
  - De 1 a 30 líneas; cantidades enteras de 1 a 500.
  - Responde 422 con mensajes por línea si bodega no alcanza, y 409 si la cocina de carnes no está activa.
- **`GET /api/v1/restaurant/kitchen-meat/movements?date=&item_id=&page=`** (permiso `meat.kitchen.view`), paginado de 50 en 50.
  - Cada fila trae `fecha`, `hora`, `usuario`, `corte`, `tipo`, `cantidad`, `lote` y `motivo`.
- **Aviso al dueño:** pantalla `carnes_cocina` con `params.fecha`.

**Lee primero, como modelo:**
- `src/components/BottomNav.jsx` y `src/App.jsx`: pestañas Ualdo, Más y Ajustes, con `activeTab`.
- `src/services/runfoodAdjustmentsClient.js`: cliente con normalizadores puros, validación de fecha y mensaje de 403.
- `src/services/cashMovementsClient.js`: idempotencia con `client_uuid`.
- `src/hooks/usePagedList.js` y `src/hooks/useItemSearch.js`.
- `src/services/permissions.js` (`ABILITIES`, `can`, `canAny`).
- `src/services/notificationRoutes.js`.
- `src/components/modules/moduleRegistry.js`.
- `docs/ualdo-brand.md`.

## Objetivo

Quien tiene `meat.kitchen.view` ve una pestaña "Carnes" en la barra inferior, con:
- la tabla del día;
- un botón para sacar carne de bodega en un paso;
- el historial con fecha, hora y usuario.

El aviso que recibe el dueño abre esa pestaña en la fecha del retiro.

## Requerimientos

1. **Permisos** en `src/services/permissions.js`: agrega `MEAT_KITCHEN_VIEW: 'meat.kitchen.view'` y `MEAT_KITCHEN_WITHDRAW: 'meat.kitchen.withdraw'`, y súmalos a la lista de permisos conocidos si existe.

2. **Pestaña en la barra inferior.**
   - En `BottomNav.jsx`, la lista de pestañas se arma a partir del usuario: "Carnes" (id `carnes`, icono `Beef` de `lucide-react`) va entre "Ualdo" y "Más", y aparece solo si `can(user, ABILITIES.MEAT_KITCHEN_VIEW)`.
   - Haz la función que arma la lista pura y exportada (`buildTabs(user)`) para poder probarla.
   - En `App.jsx`, `activeTab === 'carnes'` muestra `KitchenMeatView`.
   - Si el usuario pierde el permiso mientras está en la pestaña, vuelve a "Ualdo".

3. **Cliente** `src/services/kitchenMeatClient.js`, con normalizadores puros:
   - `fetchKitchenMeatBoard(date?)`, `createKitchenMeatWithdrawal({ clientUuid, note, lines })` y `fetchKitchenMeatMovements({ date, itemId, page })`.
   - Valida la fecha con `AAAA-MM-DD` antes de llamar.
   - Convierte las cantidades a número solo para mostrar; guarda el texto original para no perder decimales.
   - Mensajes en español para 403 ("No tienes permiso para ver las carnes de cocina."), 409 (el mensaje del motor) y 422 (los mensajes por línea del motor, sin cambios).

4. **Vista** `src/components/kitchenMeat/KitchenMeatView.jsx`, con hook `src/hooks/useKitchenMeatBoard.js`:
   - **Encabezado:** "Carnes de cocina", fecha con selector (hoy por defecto, sin fechas futuras) y botón "Actualizar".
   - **Si `comandas_listas` es false:** aviso destacado "Las comandas de ayer todavía no llegan de RunFood. La resta se hará sola cuando lleguen."
   - **Si `sin_receta` trae platos:** aviso "Estos platos se vendieron ayer sin receta y su carne no se restó: ..." con la lista.
   - **Tabla de cortes** (`KitchenMeatTable.jsx`), con estas columnas:
     - Corte;
     - Había ayer;
     - Sacado ayer;
     - Comandas ayer (en negativo, con el color de alerta de la marca);
     - Quedó;
     - Hoy sacado;
     - Ahora (en negrita);
     - En bodega.

     Con `otros_ayer` distinto de 0, muestra debajo del corte una nota pequeña: "Merma y ajustes de ayer: -1". En el teléfono la tabla se ve como tarjetas por corte, sin desplazamiento horizontal. Los cortes con `ahora` en 0 o menos se marcan "Sin carne en cocina".
   - **Botón principal** "Sacar de bodega", visible solo con `meat.kitchen.withdraw`.
   - **Pestaña interna** "Historial", con `KitchenMeatHistory.jsx`: lista paginada con fecha, hora, usuario, corte, tipo, cantidad con signo y lote; filtro por corte. "Ualdo (comandas de RunFood)" se muestra tal cual llega.

5. **Sacar de bodega** (`KitchenMeatWithdrawDialog.jsx`), en un solo paso:
   - Lista de todos los cortes con su `en_bodega` y un campo numérico entero por corte, vacío por defecto. Agrega botones "-" y "+" grandes, para usar con guantes.
   - Nota opcional de hasta 200 caracteres.
   - Botón "Registrar" deshabilitado mientras no haya al menos una cantidad mayor que 0. Valida en el cliente que la cantidad sea entera, de 1 a 500, y no mayor que `en_bodega` (mensaje: "En bodega figuran {n} pedazos.").
   - **Sin pantalla de confirmación ni aprobación.** Al registrar:
     - genera el `client_uuid` una sola vez por diálogo abierto (`crypto.randomUUID`), para que un doble toque o un reintento no duplique el retiro;
     - muestra "Listo. Sacaste de bodega: 10 Lomo, 6 Picaña." y recarga la tabla;
     - si hay 422, muestra cada mensaje del motor junto a su corte y conserva lo escrito.
   - Sin conexión, el botón queda deshabilitado y se lee "Necesitas conexión para registrar el retiro."

6. **Aviso del dueño:** en `notificationRoutes.js`, agrega `carnes_cocina` a `ALLOWED_SCREENS`. Lleva a la pestaña `carnes` con `params.fecha` validado; si la fecha no es válida, abre hoy. Actualiza el comentario de la lista blanca.

7. **Accesibilidad y marca:**
   - etiquetas en todos los campos;
   - botones de al menos 44 px;
   - colores por variables CSS de la marca, Poppins, botones pastilla;
   - textos en español con tildes;
   - iconos solo SVG (`lucide-react`).

## Restricciones técnicas

- CERO EMOJIS, sin excepción: ni en interfaz, textos, código, comentarios, logs, consola, commits, docs, tests, datos semilla o nombres de archivo. Iconos solo en SVG.
- Marca: sigue estrictamente `docs/ualdo-brand.md` (paleta por variables CSS, Poppins, logo oficial, botones pastilla, tono).
- Sigue las convenciones existentes del repo (clientes con normalizadores puros, hooks, componentes pequeños por carpeta).
- Seguridad: el permiso se comprueba en la interfaz, pero la fuente de verdad es el 403 del motor. No guardes datos sensibles en el almacenamiento local. Escapa todo texto que venga del motor (React ya lo hace; no uses `dangerouslySetInnerHTML`).
- Diseño: componentes <200 líneas, funciones <50 líneas, archivos <800 líneas, inmutabilidad (sin mutar el estado), errores explícitos.
- Rendimiento: la tabla se carga una vez por fecha y el historial se pagina; nada de recargas en bucle.
- No añadas dependencias. No toques archivos fuera del alcance indicado.

## Tests

Con Vitest y Testing Library, en `src/services/__tests__/kitchenMeatClient.test.js`, `src/components/kitchenMeat/__tests__/` y `src/components/__tests__/BottomNav.test.jsx` (o el archivo de pruebas de navegación que ya exista):

1. `buildTabs`: con `meat.kitchen.view` hay 4 pestañas y "Carnes" es la segunda; sin el permiso hay 3.
2. El cliente normaliza la tabla y el historial, rechaza una fecha inválida sin llamar a la red y entrega los mensajes de 403, 409 y 422.
3. La vista muestra el aviso de comandas pendientes y el de platos sin receta, la tabla con sus columnas, y la marca "Sin carne en cocina".
4. Sin `meat.kitchen.withdraw` no aparece "Sacar de bodega".
5. El diálogo:
   - "Registrar" está deshabilitado sin cantidades;
   - bloquea 0, decimales y cantidades mayores que `en_bodega`;
   - envía solo las líneas con cantidad;
   - usa el mismo `client_uuid` en un reintento;
   - muestra los mensajes 422 junto a su corte;
   - recarga la tabla al terminar bien.
6. El historial pagina y filtra por corte, y muestra fecha, hora y usuario.
7. `notificationRoutes`: `carnes_cocina` con fecha válida abre la pestaña en esa fecha; con una fecha inválida abre hoy.

Cobertura de al menos 80 % del código nuevo.

## Verificación final

Desde `C:\laragon\www\UALDO`:

```bash
npm run lint
npm test
npm run build
```

Prueba manual contra el motor local:
1. Con un usuario de cocina, entra a "Carnes", saca 2 pedazos de un corte y comprueba que "Ahora" sube y "En bodega" baja.
2. Con el dueño, abre el aviso y verifica que lleva a la fecha correcta.

## Criterios de aceptación

- [ ] Quien tiene `meat.kitchen.view` ve la pestaña "Carnes"; los demás no.
- [ ] La tabla muestra por corte lo que había, lo sacado, las comandas, lo que quedó, lo de ahora y lo de bodega, con avisos cuando faltan comandas o recetas.
- [ ] Sacar de bodega se hace en un paso, sin aprobación, sin duplicados y con errores claros por corte.
- [ ] El historial muestra fecha, hora y usuario de cada movimiento.
- [ ] El aviso del dueño abre la pestaña en la fecha del retiro.
- [ ] Cero emojis y marca Ualdo en todo lo visible.
- [ ] Lint, tests y build en verde.
