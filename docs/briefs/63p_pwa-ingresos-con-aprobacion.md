# Brief 63p: ingresos del día y aprobación de la dueña en la app

## Contexto

**Repo:** `C:\laragon\www\UALDO` (React 18, Vite, Capacitor 8, Vitest y Testing Library, iconos SVG de `lucide-react`). Crea la rama `feat/pwa-ingresos` desde `main` (`fb9d82d` o posterior). No toques el motor (`C:\laragon\www\UaldoBusiness`).

**Construye:** el usuario (Antigravity). Audita: Claude.

**Depende del Brief 63 del motor** (`C:\laragon\www\UaldoBusiness\docs\briefs\63_ingresos-del-dia-con-aprobacion.md`). Léelo completo: es la fuente de verdad de las rutas, los permisos y las respuestas. Empieza cuando el 63 esté fusionado en `main` del motor.

**Por qué (decisión del usuario, 2026-11-24).**
- Los empleados solo anotan en Ualdo los ingresos del día.
- A la dueña le llega un aviso por cada ingreso y otro al cierre con los pendientes. Acepta o rechaza desde la app.
- Cada ingreso muestra quién lo anotó, la fecha y la hora.
- Un rechazado vuelve al empleado para corregirlo o anularlo.
- Ualdo pasa a RunFood lo aceptado. Eso lo hace el agente en el Brief 64; aquí solo se muestra el estado.

**Rutas del motor (Brief 63):** todas bajo `/api/v1/inventory/ingresos`:
- `GET /` (`status`, `fecha`, `mine=1`, `page`) y `GET /{id}`;
- `POST /` (con `client_uuid`);
- `PUT /{id}`;
- `POST /{id}/annul`, `/accept` y `/reject` (`{ reason }`);
- `POST /decide`.

Permisos: `inventory.ingresos.register` y `inventory.ingresos.approve`.

**Estado actual de la PWA (léelo antes de empezar):**
- Permisos: `src/services/permissions.js` (`ABILITIES`, `can`).
- Menú de Más: `src/components/modules/moduleRegistry.js`; las subvistas se montan en `src/components/ecosystem/EcosystemModules.jsx`.
- Peticiones: `src/services/apiClient.js`, que ya envía `X-Ualdo-Client: pwa` (Brief 48p).
- Avisos: `src/services/notificationRoutes.js` (`ALLOWED_SCREENS`, `sanitizeActionParams`, `switch (screen)`).
- Fechas: `src/services/dateStrings.js`. Cantidades: `src/services/quantityFormat.js`.
- Patrones a imitar: `src/components/controlSheets/` y `src/components/runfoodAdjustments/` (Brief 48p).
- Marca: `docs/ualdo-brand.md`. Léelo primero.

## Objetivo

1. El empleado anota sus ingresos desde Más > Ingresos y ve su estado, y el motivo si se lo rechazaron.
2. La dueña ve los pendientes con nombre, fecha y hora, y los acepta o rechaza uno por uno o varios a la vez. El aviso la lleva directo al ingreso.

## Requerimientos

### 1. Permisos y cliente

1. Agrega `INVENTORY_INGRESOS_REGISTER` e `INVENTORY_INGRESOS_APPROVE` a `ABILITIES`. Actualiza la prueba que congela la lista.
2. Crea `src/services/ingresosClient.js`, con los normalizadores en `ingresosNormalizers.js` si pasa de 200 líneas:
   - `listIngresos({ status, fecha, mine, page })`, `getIngreso(id)`, `createIngreso(data)`, `correctIngreso(id, data)`, `annulIngreso(id)`, `acceptIngreso(id)`, `rejectIngreso(id, reason)` y `decideIngresos({ accept, reject })`.
   - Valida los ids (enteros positivos), las fechas (`YYYY-MM-DD`), las cantidades (texto decimal mayor que 0) y que el motivo del rechazo tenga de 3 a 255 caracteres antes de llamar.
   - `createIngreso` genera el `client_uuid` con `crypto.randomUUID()` y lo reutiliza si el usuario reintenta el mismo formulario.
   - Maneja el 403 con un mensaje claro y el 422 con los errores del motor.
   - Los normalizadores no inventan datos.

### 2. Más > Ingresos (`src/components/ingresos/`, nueva)

1. Entrada nueva en `moduleRegistry.js`:
   - `id: 'ingresos'`, `label: 'Ingresos'`, descripción "Lo que llegó hoy y su aprobación", icono `PackagePlus`;
   - `permissions: [INVENTORY_INGRESOS_REGISTER, INVENTORY_INGRESOS_APPROVE]`.

   Móntala en `EcosystemModules.jsx`, con `params.id` y `params.fecha` opcionales.
2. `IngresosView.jsx` muestra pestañas según el permiso:
   - **"Anotar"** (`register`): formulario con insumo, cantidad, área y origen ("Compra", "Traslado desde bodega", "Otro"), más proveedor y nota opcionales.
     - El insumo se busca con la búsqueda del motor, igual que en el conteo. Muestra la unidad del insumo junto a la cantidad.
     - El área se elige solo entre las que el usuario cuenta. Si tiene una sola, ya viene elegida.
     - Botón "Anotar ingreso". Al terminar: "Anotado. Queda pendiente de aprobación." Si quien anota es la dueña, "Anotado y aceptado."
   - **"Mis ingresos"** (`register`): lista de lo que anotó, con el estado ("Pendiente", "Aceptado", "Rechazado" o "Anulado"), fecha y hora.
     - En un rechazado se ven el motivo y dos botones: "Corregir" (abre el formulario con los datos) y "Anular" (pide confirmación).
   - **"Por aprobar"** (`approve`), la pestaña inicial para la dueña. Muestra los pendientes, los más antiguos primero, con insumo, cantidad y unidad, área, origen y proveedor, nota, y "{Nombre} · {cargo} · {fecha} {hora}".
     - Cada uno tiene "Aceptar" y "Rechazar". "Rechazar" abre un diálogo con el motivo obligatorio.
     - Selección múltiple con "Aceptar seleccionados" (usa `decide`), con confirmación que dice cuántos son.
     - Arriba, el número de pendientes.
   - **"Historial"** (`approve`): selector de fecha (sin fechas futuras) con todos los ingresos de ese día y su estado.
     - Al tocar uno se abre su detalle con los eventos en orden: "Anotado", "Corregido (de 3 a 5)", "Aceptado por Ana a las 14:05", "Rechazado: no llegó".
     - Junto al detalle, el estado en RunFood: "Se pasará a RunFood", "Sin artículo en RunFood: revisa el mapeo" o "Traslado interno: no va a RunFood".
3. Si un ingreso ya fue decidido por otra persona (el motor responde 422 con ese mensaje), muestra el mensaje y recarga la lista.
4. Estados de carga, vacío ("No hay ingresos pendientes", "No anotaste ingresos hoy") y error con reintento, como en las demás pantallas.
5. Componentes de menos de 200 líneas: separa formulario, fila, detalle, diálogo de rechazo y barra de selección.

### 2b. Cambios del Brief 63_fix del motor (2026-11-30)

1. **Versión del ingreso.** Cada ingreso trae `version`, un entero desde el Brief 63_fix2 del motor. Trátalo como un número opaco, sin interpretarlo. "Aceptar", "Rechazar" y "Aceptar seleccionados" la envían: `acceptIngreso(id, version)`, `rejectIngreso(id, reason, version)` y `decideIngresos({ accept: [{ id, version }], reject: [{ id, reason, version }] })`.
   - Si el motor responde 409 ("Este ingreso cambió después de que lo viste. Revísalo de nuevo."), muestra el mensaje y recarga la lista.
2. **`decide` responde 200 con un resultado por ingreso** (`{ id, ok, error }`). Marca en la lista los que fallaron, con su error, y recarga.
3. **Entradas de inventario de un empleado.** En `MovementModal` (Inventario), si el motor responde 202 a una entrada, muestra "Lo anoté como ingreso; queda pendiente de aprobación de la dueña." en lugar de "Movimiento registrado". Si un conteo o un ajuste da 403, muestra el mensaje del motor.
4. **Cocina solo carne.** En "Anotar", con la opción activa, el área cocina solo ofrece insumos con lote, y el origen "Traslado desde bodega" no aparece para cocina. Si el motor rechaza igual, muestra su mensaje junto al campo.

### 3. Avisos

En `notificationRoutes.js`, agrega la pantalla `ingresos` a `ALLOWED_SCREENS`:
- con `params.id` (entero positivo), abre la subvista Ingresos con el detalle de ese ingreso;
- con `params.fecha` (`YYYY-MM-DD`), abre "Por aprobar" filtrado por esa fecha;
- descarta cualquier otro parámetro.

### 4. Textos y marca

- Todo en español con tildes, en el tono de `docs/ualdo-brand.md`, sin tecnicismos. Por ejemplo: "Lo que llegó", "Anotado por", "Por aprobar", "Aceptar", "Rechazar" y "Motivo".
- Paleta con las variables CSS de la marca, Poppins, botones pastilla e iconos SVG de `lucide-react`. Nada de colores sueltos.

## Restricciones técnicas

- CERO EMOJIS, sin excepción: ni en interfaz, textos, código, comentarios, logs, consola, commits, docs, tests, datos semilla o nombres de archivo. Iconos solo en SVG.
- Marca: sigue estrictamente `docs/ualdo-brand.md`.
- Respeta las tildes del español. No quites tildes de textos existentes.
- Seguridad:
  - no muestres pestañas sin el permiso (además del bloqueo del motor);
  - nunca uses `dangerouslySetInnerHTML`;
  - valida los parámetros de los avisos;
  - no guardes ingresos en `localStorage`.
- Diseño: menos de 50 líneas por función y de 200 por componente, sin anidación de más de 4 niveles, inmutabilidad y manejo de errores explícito.
- No añadas dependencias.
- No toques archivos fuera de lo indicado.

## Tests

Vitest y Testing Library:
- `ingresosClient`: valida antes de llamar, reutiliza el `client_uuid` en el reintento y maneja 403, 422 y errores de red.
- `IngresosView`:
  - Un `kitchen_staff` ve "Anotar" y "Mis ingresos", no "Por aprobar".
  - La dueña entra en "Por aprobar".
  - Anotar muestra el mensaje de pendiente.
  - Un rechazado muestra el motivo, "Corregir" y "Anular".
  - Aceptar y rechazar (motivo obligatorio) llaman al cliente.
  - "Aceptar seleccionados" confirma la cantidad.
  - El detalle muestra los eventos y el estado en RunFood.
  - Si otro ya decidió, se muestra el mensaje y se recarga la lista.
- `moduleRegistry`: la entrada aparece con cualquiera de los dos permisos y no para un mesero sin ellos.
- `notificationRoutes`: `ingresos` con `id` válido abre el detalle; con `fecha` válida filtra; con parámetros inválidos los descarta.

Cobertura de 80% o más del código nuevo.

## Verificación final

```
npm install
npm run lint
npm test
npm run build
```

## Criterios de aceptación

- [ ] El empleado anota un ingreso y lo ve pendiente. Si se lo rechazan, ve el motivo y lo corrige o lo anula.
- [ ] La dueña ve cada pendiente con nombre, fecha y hora, y lo acepta o rechaza, uno a uno o varios a la vez.
- [ ] El aviso abre el ingreso o la lista del día.
- [ ] El historial muestra los eventos y el estado en RunFood.
- [ ] Lint sin errores, tests en verde y build correcto; cero emojis; tildes intactas.
