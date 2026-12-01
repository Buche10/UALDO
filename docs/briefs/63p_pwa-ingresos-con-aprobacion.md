# Brief 63p: ingresos del día y aprobación de la dueña en la app

## Contexto

**Repo:** `C:\laragon\www\UALDO`, la PWA. Stack:
- React 18, Vite y Capacitor 8;
- Vitest y Testing Library para los tests;
- iconos SVG de `lucide-react`.

Crea la rama `feat/pwa-ingresos` desde `main` (`29db3a9` o posterior, que ya trae el 69p). No toques el motor (`C:\laragon\www\UaldoBusiness`).

**Construye:** el usuario (Antigravity). **Audita:** Claude.

**Depende del motor.** Ya están unidos en su `main` (`e42cec1`):
- el Brief 63;
- el 63_fix;
- el 63_fix2;
- el 63_fix3.

Léelos en `C:\laragon\www\UaldoBusiness\docs\briefs\63_*.md`. Son la fuente de verdad de las rutas, los permisos y las respuestas.

El Brief 70 del motor (`70_chat-corregir-y-anular-ingresos.md`) agrega por chat `corregir_ingreso` y `anular_ingreso`. Puede construirse a la vez. Esta app no lo llama directo; solo sugiere frases en el chat.

**Por qué (decisiones del usuario del 2026-11-24 y del 2026-12-01):**
- Los empleados anotan en Ualdo los ingresos del día, y **lo hacen por el chat**. Desde el Brief 69p, los empleados (`kitchen_staff`, `lounge_staff` y `staff`) no tienen la pestaña "Más". El chat ya tiene `anotar_ingreso` y `mis_ingresos`, y con el Brief 70 tendrá `corregir_ingreso` y `anular_ingreso`.
- La dueña recibe un aviso por cada ingreso y otro al cierre con los pendientes. Los acepta o rechaza desde "Más > Ingresos" o por el chat (`ingresos_pendientes` y `decidir_ingreso`).
- Los jefes de cocina y de salón conservan "Más". Si tienen `inventory.ingresos.register`, también pueden anotar desde la pantalla.
- Cada ingreso muestra quién lo anotó, la fecha y la hora.
- Un rechazado vuelve a quien lo anotó para corregirlo o anularlo.
- Ualdo pasa a RunFood lo aceptado. Eso lo hará el agente del Brief 64; aquí solo se muestra el estado.

**Rutas del motor.** Todas cuelgan de `/api/v1/inventory/ingresos`:

| Método y ruta | Datos |
|---|---|
| `GET /` | filtros `status`, `fecha`, `mine=1`, `page` |
| `GET /{id}` | |
| `POST /` | `client_uuid` |
| `PUT /{id}` | `version` |
| `POST /{id}/annul` | |
| `POST /{id}/accept` | `{ version }` |
| `POST /{id}/reject` | `{ reason, version }` |
| `POST /decide` | `{ accept: [{ id, version }], reject: [{ id, reason, version }] }` |

`decide` responde 200 con un resultado por ingreso: `{ id, ok, error }`.

`version` es un entero que sube en cada cambio. Trátalo como un número opaco: no lo interpretes.

Permisos: `inventory.ingresos.register` e `inventory.ingresos.approve`.

**Estado actual de la PWA (léelo antes de empezar):**
- **Permisos:** `src/services/permissions.js` (`ABILITIES`, `can`, `isFrontlineEmployee` y `canOpenMoreMenu`, estos dos del 69p).
- **Menú de Más:** `src/components/modules/moduleRegistry.js`. Las subvistas se montan en `src/components/ecosystem/EcosystemModules.jsx`.
- **Avisos:** `src/services/notificationRoutes.js`. Para un empleado, cualquier destino en `mas` ya abre el chat (69p).
- **Sugerencias del chat:** `src/components/assistant/SuggestionChips.jsx` (`frontlineTaskSuggestions`, del 69p).
- **Peticiones:** `src/services/apiClient.js`.
- **Fechas y cantidades:** `src/services/dateStrings.js` y `src/services/quantityFormat.js`.
- **Patrones a imitar:** `src/components/controlSheets/` y `src/components/runfoodAdjustments/`.
- **Marca:** `docs/ualdo-brand.md`. Léelo primero.

## Objetivo

1. El empleado anota sus ingresos por el chat. La app le sugiere "Anotar lo que llegó" y "Mis ingresos", y un aviso de rechazo lo lleva al chat.
2. La dueña (y quien tenga `approve`) ve los pendientes en "Más > Ingresos", con nombre, fecha y hora. Los acepta o rechaza uno por uno o varios a la vez, y el aviso la lleva directo al ingreso.
3. Un jefe con `register` puede anotar y ver sus ingresos también desde "Más > Ingresos".

## Requerimientos

### 1. Permisos y cliente

1. Agrega `INVENTORY_INGRESOS_REGISTER` e `INVENTORY_INGRESOS_APPROVE` a `ABILITIES` y actualiza la prueba que congela la lista.
2. Crea `src/services/ingresosClient.js`. Si pasa de 200 líneas, lleva los normalizadores a `ingresosNormalizers.js`.
   - **Funciones:**
     - `listIngresos({ status, fecha, mine, page })`
     - `getIngreso(id)`
     - `createIngreso(data)`
     - `correctIngreso(id, data, version)`
     - `annulIngreso(id)`
     - `acceptIngreso(id, version)`
     - `rejectIngreso(id, reason, version)`
     - `decideIngresos({ accept, reject })`
   - **Valida antes de llamar:**
     - ids y `version`: enteros positivos;
     - fechas: formato `YYYY-MM-DD`;
     - cantidades: texto decimal mayor que 0;
     - motivo del rechazo: de 3 a 255 caracteres.
   - **`client_uuid`:** `createIngreso` lo genera con `crypto.randomUUID()` y lo reutiliza si el usuario reintenta el mismo formulario.
   - **Errores:**
     - 403: mensaje claro;
     - 409: "Este ingreso cambió después de que lo viste. Revísalo de nuevo.";
     - 422: los errores del motor.
   - Los normalizadores no inventan datos.

### 2. Más > Ingresos (`src/components/ingresos/`, nueva)

1. **Entrada nueva en `moduleRegistry.js`:**
   - `id: 'ingresos'`, `label: 'Ingresos'`;
   - descripción "Lo que llegó y su aprobación", icono `PackagePlus`;
   - `permissions: [INVENTORY_INGRESOS_REGISTER, INVENTORY_INGRESOS_APPROVE]`.

   Móntala en `EcosystemModules.jsx`, con `params.id` y `params.fecha` opcionales. Un empleado nunca llega aquí, porque no tiene "Más" (69p). No agregues guardas propias de cargo; usa `canOpenMoreMenu` solo si hace falta para un test.

2. **`IngresosView.jsx` muestra pestañas según el permiso.**

   **"Por aprobar"** (`approve`). Es la pestaña inicial para quien tiene ese permiso.
   - Muestra los pendientes, los más antiguos primero, con:
     - insumo, cantidad y unidad;
     - área, origen, proveedor y nota;
     - "{Nombre} · {cargo} · {fecha} {hora}".
   - Cada pendiente tiene "Aceptar" y "Rechazar". "Rechazar" abre un diálogo con el motivo obligatorio.
   - Selección múltiple con "Aceptar seleccionados" (usa `decide`). Pide confirmación y dice cuántos son.
   - Con el resultado de `decide`, marca en la lista los que fallaron, con su error, y recarga.
   - Arriba, el número de pendientes.

   **"Historial"** (`approve`).
   - Selector de fecha, sin fechas futuras, con todos los ingresos de ese día y su estado.
   - Al tocar uno se abre su detalle con los eventos en orden. Por ejemplo: "Anotado", "Corregido (de 3 a 5)", "Aceptado por Ana a las 14:05", "Rechazado: no llegó".
   - Junto al detalle, el estado en RunFood: "Se pasará a RunFood", "Sin artículo en RunFood: revisa el mapeo" o "Traslado interno: no va a RunFood".

   **"Anotar"** (`register`, solo jefes; los empleados anotan por el chat).
   - Formulario con:
     - insumo, cantidad y área;
     - origen: "Compra", "Traslado desde bodega" u "Otro";
     - proveedor y nota, opcionales.
   - El insumo se busca con la búsqueda del motor, igual que en el conteo. Junto a la cantidad se ve la unidad del insumo.
   - El área se elige solo entre las que el usuario cuenta. Si tiene una sola, ya viene elegida.
   - Con cocina solo carne activa:
     - el área cocina no ofrece insumos con lote;
     - el origen "Traslado desde bodega" no aparece para cocina.

     La carne entra a cocina por la pestaña Carnes. Si el motor rechaza igual, muestra su mensaje junto al campo.
   - Botón "Anotar ingreso". Al terminar dice "Anotado. Queda pendiente de aprobación.", o "Anotado y aceptado." si quien anota tiene `approve`.

   **"Mis ingresos"** (`register`, solo jefes).
   - Lista lo que anotó, con el estado ("Pendiente", "Aceptado", "Rechazado" o "Anulado"), la fecha y la hora.
   - En un rechazado se ven el motivo y dos botones: "Corregir" (abre el formulario con los datos y envía la `version`) y "Anular" (pide confirmación).

3. **Si otro ya decidió el ingreso** (el motor responde 409, o 422 con ese mensaje), muestra el mensaje y recarga la lista.
4. **Estados:** de carga, de vacío ("No hay ingresos pendientes", "No anotaste ingresos hoy") y de error con reintento, como en las demás pantallas.
5. **Componentes de menos de 200 líneas:** separa el formulario, la fila, el detalle, el diálogo de rechazo y la barra de selección.

### 3. Inventario (`MovementModal`, solo quienes ven "Más")

- Si el motor responde 202 a una entrada, muestra "Lo anoté como ingreso; queda pendiente de aprobación de la dueña." en lugar de "Movimiento registrado".
- Si un conteo o un ajuste da 403, muestra el mensaje del motor.

### 4. Chat del empleado (`SuggestionChips.jsx`)

En `frontlineTaskSuggestions`, con `inventory.ingresos.register`, agrega:
- "Anotar lo que llegó", con el texto "Quiero anotar lo que llegó hoy";
- "Mis ingresos", con el texto "¿Cómo van mis ingresos?".

Respeta el máximo de 6 sugerencias visibles. Si sobran, prioriza las tareas del día del 69p y "Anotar lo que llegó".

### 5. Avisos (`notificationRoutes.js`)

1. Agrega la pantalla `ingresos` a `ALLOWED_SCREENS`:
   - con `params.id` (entero positivo), abre la subvista Ingresos con el detalle de ese ingreso;
   - con `params.fecha` (`YYYY-MM-DD`), abre "Por aprobar" filtrado por esa fecha;
   - cualquier otro parámetro se descarta.
2. Para un empleado, el destino es `mas`, así que la regla del 69p ya lo lleva al chat. No lo cambies, y cúbrelo con un test: el aviso de rechazo a un `kitchen_staff` abre el chat.

### 6. Textos y marca

- Todo en español con tildes, en el tono de `docs/ualdo-brand.md` y sin tecnicismos. Por ejemplo: "Lo que llegó", "Anotado por", "Por aprobar", "Aceptar", "Rechazar", "Motivo".
- Paleta con las variables CSS de la marca, Poppins, botones pastilla e iconos SVG de `lucide-react`. Nada de colores sueltos.

## Restricciones técnicas

- CERO EMOJIS, sin excepción: ni en interfaz, textos, código, comentarios, logs, consola, commits, docs, tests, datos semilla o nombres de archivo. Iconos solo en SVG.
- Marca: sigue estrictamente `docs/ualdo-brand.md`.
- Respeta las tildes del español y no las quites de textos existentes.
- Seguridad:
  - no muestres pestañas sin el permiso; el motor bloquea igual;
  - nunca uses `dangerouslySetInnerHTML`;
  - valida los parámetros de los avisos;
  - no guardes ingresos en `localStorage`.
- Diseño:
  - funciones de menos de 50 líneas y componentes de menos de 200;
  - sin anidación de más de 4 niveles;
  - inmutabilidad y manejo explícito de errores.
- No añadas dependencias. No toques archivos fuera de lo indicado.

## Tests

Usa Vitest y Testing Library.

- **`ingresosClient`:**
  - valida antes de llamar;
  - reutiliza el `client_uuid` en el reintento;
  - envía `version` en corregir, aceptar, rechazar y `decide`;
  - maneja 403, 409, 422 y los errores de red.
- **`IngresosView`:**
  - La dueña entra en "Por aprobar".
  - Un `kitchen_head` con `register` y sin `approve` ve "Anotar" y "Mis ingresos", y no "Por aprobar".
  - Anotar muestra el mensaje de pendiente.
  - Un rechazado muestra el motivo, "Corregir" y "Anular", y "Corregir" envía la versión.
  - Aceptar y rechazar llaman al cliente con la versión, y rechazar exige motivo.
  - "Aceptar seleccionados" confirma la cantidad y marca los que fallaron según el resultado por ingreso.
  - El detalle muestra los eventos y el estado en RunFood.
  - Ante un 409 se muestra el mensaje y se recarga la lista.
  - Con cocina solo carne, el área cocina no ofrece cortes ni "Traslado desde bodega".
- **`moduleRegistry`:** la entrada aparece con cualquiera de los dos permisos y no aparece para un mesero sin ellos.
- **`notificationRoutes`:**
  - `ingresos` con un `id` válido abre el detalle para la dueña, y con una `fecha` válida filtra;
  - con parámetros inválidos, los descarta;
  - para un `kitchen_staff`, abre el chat.
- **`SuggestionChips`:** un `kitchen_staff` con `register` ve "Anotar lo que llegó" y sigue viendo sus tareas del 69p.
- **`MovementModal`:** un 202 muestra el mensaje de ingreso pendiente.

Cobertura de 80 % o más del código nuevo.

## Verificación final

```
npm install
npm run lint
npm test
npm run build
```

## Criterios de aceptación

- [ ] El empleado anota por el chat y la app se lo sugiere. El aviso de rechazo lo lleva al chat.
- [ ] La dueña ve cada pendiente con nombre, fecha y hora, y lo acepta o rechaza, uno a uno o varios a la vez, con la versión.
- [ ] Un jefe con `register` anota, ve sus ingresos y corrige o anula los rechazados desde "Más > Ingresos".
- [ ] El aviso abre el ingreso o la lista del día para quien tiene "Más".
- [ ] El historial muestra los eventos y el estado en RunFood.
- [ ] Lint sin errores, tests en verde y build correcto. Cero emojis y tildes intactas.
