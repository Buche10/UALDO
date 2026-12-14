# Brief 71p: Planilla de carnes en la app

## Contexto

**Repo:** `C:\laragon\www\UALDO` (PWA: React + Vite, Vitest, Capacitor para el APK). Crea la rama `feat/pwa-planilla-de-carnes` desde `main` (hoy en `0f32ee7` o posterior). No toques el motor (`UaldoBusiness`). Este brief consume la API del **Brief 76 del motor**: lee `C:\laragon\www\UaldoBusiness\docs\briefs\76_planilla-de-carnes-en-la-app.md` y `C:\laragon\www\UaldoBusiness\docs\API-kitchen-meat.md`.

**Construye:** el usuario (Antigravity). **Audita:** Claude.

**Por qué.** La cocina de Doble Filo controla las carnes con una planilla de papel diaria. En ella anota cuatro cosas:
- la carne que llega: cuántas porciones salieron, el peso y la merma;
- lo que pasa de bodega a cocina;
- la existencia al cierre en cocina;
- la existencia al cierre en bodega.

La dueña quiere que trabajen igual, pero en la app. La cocina solo ve lo que se contó el día anterior. Nunca ve lo que calcula Ualdo: ventas, "ahora", "en bodega", comandas ni diferencias. Las porciones que anotan entran a bodega al instante.

**Lo que existe hoy** (Briefs 67p y 69p): la pestaña Carnes, en `src/components/kitchenMeat/`.
- `KitchenMeatView.jsx` tiene las pestañas Tabla e Historial y el botón "Sacar de bodega".
- `KitchenMeatTable.jsx` muestra `habia_ayer`, `comandas_ayer`, `quedo_ayer`, `ahora` y `en_bodega`.
- `KitchenMeatWithdrawDialog.jsx` y `WithdrawQuantityRow.jsx` muestran "en bodega" y limitan la cantidad con ese saldo (`kitchenMeatHelpers.js:53`).
- El cliente es `src/services/kitchenMeatClient.js` y el hook es `src/hooks/useKitchenMeatBoard.js`.
- Los permisos están en `src/services/permissions.js` (`MEAT_KITCHEN_VIEW`, `MEAT_KITCHEN_WITHDRAW`).
- El aviso `carnes_cocina` abre la pestaña (`src/services/notificationRoutes.js`).

**Cambios del motor (Brief 76):**
- **Planilla:**
  - `GET /restaurant/kitchen-meat/sheet?date=` (hoy o ayer);
  - `PUT .../sheet/count` con `{ date, location, lines: [{ inventory_item_id, counted_quantity }] }`;
  - `POST .../sheet/finish` con `{ date, location }`. Responde `200` (enviada), `202` (espera a RunFood) o `422` con los cortes que faltan.
- **Llegadas:**
  - `POST .../arrivals` con `{ client_uuid, inventory_item_id, portions, weight_kg?, waste_kg?, note? }`;
  - `POST .../arrivals/{id}/void` con `{ reason }`, solo dueño y administración.
- **Permisos nuevos:**
  - `meat.sheet.fill`: dueño, administración, jefe y personal de cocina;
  - `meat.kitchen.expected`: solo dueño y administración.
- **Ahora exigen `meat.kitchen.expected`** (si no, `403`): la tabla del Brief 68 (`GET /restaurant/kitchen-meat`) y el historial.
- **Al sacar de bodega,** el mensaje de faltante ya no trae la cantidad para la cocina.

**Lee primero, completos:**
- `docs/ualdo-brand.md`
- `docs/briefs/67p_pwa-pestana-carnes-de-cocina.md`, `docs/briefs/69p_pwa-empleados-solo-chat-y-carnes.md` y `docs/briefs/70p_pwa-cierre-de-caja-a-ciegas.md`, que usa el mismo criterio "a ciegas"
- todo `src/components/kitchenMeat/`, `src/services/kitchenMeatClient.js`, `src/hooks/useKitchenMeatBoard.js`, `src/services/permissions.js` y `src/services/notificationRoutes.js`

## Objetivo

1. Quien tiene `meat.sheet.fill` abre Carnes y ve la **Planilla del día** con los cortes en el orden del papel. De cada corte ve lo que quedó ayer en cocina y en bodega, y anota lo de hoy.
2. Registra llegadas, saca de bodega, anota la existencia al cierre y termina la planilla de cocina y la de bodega.
3. La cocina nunca ve una cifra calculada por Ualdo. Dueño y administración conservan la tabla actual en una pestaña "Control".

## Requerimientos

### 1. Permisos y cliente

1. En `src/services/permissions.js`, agrega `MEAT_SHEET_FILL: 'meat.sheet.fill'` y `MEAT_KITCHEN_EXPECTED: 'meat.kitchen.expected'`.
2. Crea `src/services/kitchenMeatSheetClient.js`, separado del cliente actual para no pasar de 400 líneas.
   - **Funciones:** `fetchKitchenMeatSheet(date)`, `saveKitchenMeatCount({ date, location, lines })`, `finishKitchenMeatSheet({ date, location })`, `createKitchenMeatArrival({ clientUuid, inventoryItemId, portions, weightKg, wasteKg, note })` y `voidKitchenMeatArrival({ id, reason })`.
   - **Normalizadores puros,** con el mismo estilo que `kitchenMeatClient.js`:
     - las cantidades llegan como texto y se guardan con `texto` y `valor`;
     - nunca se inventan datos;
     - un campo desconocido se ignora.
   - **Lista blanca.** `normalizeKitchenMeatSheet` copia **solo** los campos del contrato de la planilla. Si el motor llegara a enviar `ahora`, `en_bodega`, `comandas`, `esperado` o `diferencia`, no pasan al estado.
   - **Decimales.** Acepta coma decimal en lo que escribe el usuario y la envía con punto.
   - **`finish`** devuelve `{ estado, mensaje }` tanto en `200` como en `202`. En `422` devuelve el mensaje del motor con los cortes que faltan.
3. Crea el hook `src/hooks/useKitchenMeatSheet.js`. Maneja la fecha (hoy o ayer), la carga, la recarga y el error, igual que `useKitchenMeatBoard`.

### 2. Vista según permisos

En `KitchenMeatView.jsx`:

| Permisos | Pestañas |
|---|---|
| `meat.sheet.fill` sin `meat.kitchen.expected` (cocina) | Solo "Planilla". No se pide la tabla ni el historial al motor. |
| `meat.sheet.fill` y `meat.kitchen.expected` (dueño, administración) | "Planilla", "Control" (la tabla actual, sin cambios) e "Historial". |
| Ninguno de los dos | El mensaje de permiso actual. |

La pestaña inicial es "Planilla". El aviso `carnes_cocina` con `params.fecha` abre "Control" en esa fecha si el usuario tiene `meat.kitchen.expected`. Si no, abre "Planilla" en hoy.

### 3. Planilla del día

Crea un componente nuevo, `src/components/kitchenMeat/sheet/KitchenMeatSheet.jsx`, con subcomponentes en la misma carpeta, cada uno de menos de 200 líneas.

1. **Encabezado.**
   - Selector entre "Hoy" y "Ayer" (pastillas). "Ayer" sirve para terminar la noche después de las 12.
   - Botón para recargar.
   - Una línea por ubicación con su estado:
     - abierta: "Cocina: abierta";
     - terminada: "Cocina: terminada por Ana a las 23:40, esperando las ventas de RunFood";
     - enviada: "Cocina: enviada";
     - validada: "Cocina: validada".
2. **Cortes agrupados por `grupo`** (RES, CERDO, POLLO...), en el orden de `orden`. Cada corte es una tarjeta con:
   - **"Ayer quedó":** cocina y bodega, o "-" si es `null`.
   - **"Llegó hoy":**
     - la lista de llegadas con hora, porciones, peso, merma, g por porción y quién la registró;
     - las anuladas, tachadas con "Anulada";
     - quien tiene `meat.kitchen.expected` ve en cada llegada no anulada un botón "Anular", que abre un diálogo con el motivo (obligatorio, de 3 a 200 caracteres).
   - **"Pasó a cocina hoy":** la suma.
   - **"Existencia al cierre":** dos campos numéricos, "Cocina" y "Bodega", con teclado numérico (`inputMode="decimal"`). Si el corte es en `unidad`, solo acepta enteros; si es en `kg`, hasta 3 decimales.
3. **Guardado de la existencia.**
   - Un botón por ubicación al final de la lista: "Guardar existencia de cocina" y "Guardar existencia de bodega".
   - Envía solo los cortes que cambiaron, en tandas de hasta 30 líneas.
   - Si hay cambios sin guardar y el usuario cambia de fecha o sale de la pestaña, se le pide confirmación.
4. **Terminar.**
   - Botones "Terminar planilla de cocina" y "Terminar planilla de bodega".
   - Antes de terminar, se guardan los cambios pendientes de esa ubicación.
   - Se muestra el `mensaje` del motor:
     - "Planilla enviada." o "Listo. Ualdo envía la planilla sola cuando lleguen las ventas de RunFood.";
     - en `422`, la lista de cortes que faltan, y se resaltan esas tarjetas.
5. **Lo que no se muestra.** En la planilla no aparece en ningún lugar "ahora", "en bodega", comandas, ventas, lo esperado ni diferencias.

### 4. Registrar una llegada

Arriba de la planilla va el botón "Llegó carne" (pastilla primaria, ícono SVG de lucide). Abre el diálogo `ArrivalDialog.jsx`:

1. **Corte:** un selector con los cortes de la planilla, agrupados.
2. **Porciones:** obligatorio. "Cuántas porciones salieron" si el corte es en unidad; "Cuántos kg" si es en kg.
3. **Peso en kg:** opcional, con la ayuda "Peso de la carne limpia que se porcionó".
4. **Merma en kg:** opcional.
5. **Nota:** opcional, hasta 200 caracteres.

Al escribir peso y porciones de un corte en unidad, el diálogo muestra en vivo "Sale a unos 295 g por porción". Es una cuenta de lo que el usuario escribe, no un dato de Ualdo.

Envío:
- Genera un `client_uuid` por intento y lo reutiliza si se reintenta el mismo envío. Así un doble toque no duplica la llegada.
- Al registrar, cierra el diálogo, recarga la planilla y muestra "Llegada registrada: 190 Bife."
- Los errores `422` se muestran en su campo.

### 5. Sacar de bodega sin saldos

El botón "Sacar de bodega" se mueve a la planilla, junto a "Llegó carne", y usa los cortes de la planilla.

En `KitchenMeatWithdrawDialog.jsx` y `WithdrawQuantityRow.jsx`:
- **Sin `meat.kitchen.expected`:**
  - no se muestra "en bodega" ni se limita la cantidad con ese saldo;
  - el límite es `WITHDRAWAL_MAX_QUANTITY`;
  - si bodega no alcanza, se muestra el mensaje del motor en la línea correspondiente.
- **Con `meat.kitchen.expected`:** se comporta como hoy.

Ajusta `kitchenMeatHelpers.js` para que la validación de saldo solo se aplique cuando hay saldo. Al terminar, recarga la planilla.

### 6. Textos y marca

- Sigue `docs/ualdo-brand.md`:
  - paleta solo con variables CSS;
  - Poppins;
  - botones pastilla;
  - tono cercano, en "tú";
  - tildes correctas.
- Pantalla pensada para el teléfono de la cocina:
  - sin desplazamiento horizontal;
  - áreas táctiles de al menos 44 px;
  - etiquetas en cada campo;
  - `aria-live` en los mensajes de guardado.

## Restricciones técnicas

- CERO EMOJIS, sin excepción: ni en interfaz, textos, código, comentarios, logs, consola, commits, docs, tests, datos semilla o nombres de archivo. Iconos solo en SVG (lucide-react, ya instalado).
- No quites tildes de ningún texto existente.
- Marca: sigue estrictamente `docs/ualdo-brand.md`.
- Sigue las convenciones del repo: estilos en `kitchenMeatStyles.js`, `request` de `apiClient`, normalizadores puros, componentes funcionales.
- Seguridad:
  - no guardes cantidades calculadas en el estado ni en `localStorage`;
  - escapa todo texto del motor (React por defecto, sin `dangerouslySetInnerHTML`);
  - valida en el cliente, pero el motor decide.
- Diseño: funciones de menos de 50 líneas, componentes de menos de 200 líneas, archivos de menos de 400, sin anidación de más de 4 niveles, estado inmutable.
- No agregues dependencias.
- No toques archivos fuera del alcance. El cierre de caja, el chat y las demás pestañas quedan igual.

## Tests

Con Vitest y Testing Library, en las carpetas `__tests__` correspondientes:

- **`kitchenMeatSheetClient.test.js`:**
  - normaliza la planilla;
  - descarta `ahora`, `en_bodega`, `comandas`, `esperado` y `diferencia` aunque lleguen;
  - convierte coma decimal;
  - `finish` con 200, 202 y 422;
  - la llegada envía `client_uuid`.
- **`useKitchenMeatSheet.test.js`:** cambio entre hoy y ayer, recarga y errores.
- **`KitchenMeatSheet.test.jsx`:**
  - muestra "Ayer quedó", las llegadas y "Pasó a cocina";
  - guarda solo los cortes cambiados;
  - "Terminar" guarda primero y luego termina;
  - muestra el mensaje de espera de RunFood;
  - resalta los cortes faltantes;
  - no aparece el texto "en bodega" ni "ahora" en ningún lugar de la planilla.
- **`ArrivalDialog.test.jsx`:**
  - obligatorios;
  - enteros en un corte en unidad;
  - cálculo en vivo de los g por porción;
  - el mismo uuid en un reintento.
- **`KitchenMeatView.test.jsx`** (actualízalo):
  - la cocina solo ve "Planilla" y no llama a la tabla ni al historial;
  - la dueña ve "Planilla", "Control" e "Historial";
  - el aviso abre la pestaña correcta.
- **`KitchenMeatWithdrawDialog.test.jsx`** (actualízalo): sin `meat.kitchen.expected` no se muestra el saldo y no hay tope por saldo; con ese permiso, sigue como hoy.
- **Anular:** solo aparece con `meat.kitchen.expected`; el motivo es obligatorio.

Cobertura del código nuevo de al menos 80% (`npm run test:coverage`).

## Verificación final

```bash
npm run lint
npm test
npm run build
```

Pega la salida real en el resumen. Si `build/__tests__/androidVersion.test.js` falla, dilo: no cambies la versión del APK en este brief.

## Criterios de aceptación

- [ ] La cocina abre Carnes y ve solo la Planilla del día, con "Ayer quedó" por corte en cocina y bodega.
- [ ] Registra una llegada con porciones, peso y merma, y ve el cálculo de gramos por porción mientras escribe.
- [ ] Saca de bodega sin ver el saldo de bodega.
- [ ] Anota y guarda la existencia de cocina y de bodega, y termina cada planilla, con el mensaje correcto según RunFood.
- [ ] En la vista de la cocina no aparece ninguna cifra calculada por Ualdo, aunque el motor la envíe.
- [ ] Dueño y administración ven "Control" e "Historial" como hoy y pueden anular una llegada con motivo.
- [ ] Sin emojis y sin tildes perdidas en el diff; marca Ualdo aplicada.
- [ ] Lint sin errores, todos los tests pasan y el build funciona.
