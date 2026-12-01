# Brief 63p_fix: el aviso de "Anotar" y el área al corregir un ingreso

## Contexto

**Repo:** `C:\laragon\www\UALDO`. La PWA usa React 18, Vite y Capacitor, con tests en Vitest y Testing Library.

**Rama:** sigue en `feat/pwa-ingresos`, sobre el trabajo del 63p, que todavía no tiene commits. No toques el motor (`C:\laragon\www\UaldoBusiness`). No hagas commit ni push.

**Construye:** el usuario (Antigravity). **Audita:** Claude.

La auditoría del 63p encontró dos fallos HIGH y uno MEDIUM. En los tres, la app supone una respuesta del motor que el motor no da. Los tests pasaban porque sus datos simulados tenían esa misma forma inventada.

**Cómo responde el motor** (`app/Http/Controllers/Api/InventoryIngresoController.php`):
- `POST /inventory/ingresos` devuelve siempre **HTTP 200**, tanto si el ingreso queda pendiente como si queda aceptado. El estado va en `data.status` (`pendiente`, `aceptado`, `rechazado` o `anulado`) y también en `meta.status`.
- Cada ingreso (`payload`) trae estas claves: `id`, `status`, `version`, `insumo {id, nombre, unidad}`, `quantity`, `area`, `origen`, `proveedor` (solo el nombre), `note`, `motivo_rechazo`, `anotado_por`, `anotado_el`, `decidido_por`, `decidido_el` y `runfood`. **El área viene en `area`; no existe `location`.**
- Solo el `202` de `POST /inventory/movements` (MovementModal) indica pendiente; ese caso ya está bien.

## Objetivo

1. "Anotar" dice "aceptado" solo si el motor lo aceptó.
2. Corregir un ingreso rechazado conserva su área.
3. Tras corregir bien, el formulario se cierra.

## Requerimientos

1. **HIGH: el aviso de "Anotar"** (`src/components/ingresos/IngresosView.jsx`, `AnnotateTab.handleDone`, línea 17).
   - Decide el texto por el estado del ingreso, no por el código HTTP. Usa `res.data?.data?.status`, y si falta, `res.data?.meta?.status`.
   - `aceptado` da "Anotado y aceptado.". Cualquier otro estado da "Anotado. Queda pendiente de aprobación.".
   - Hoy un jefe que anota ve "Anotado y aceptado." aunque el ingreso quedó pendiente.

2. **HIGH: el área al corregir** (`src/hooks/useIngresoForm.js`, línea 42).
   - El estado inicial del área debe salir de `ingreso.area`. Hoy sale de `ingreso.location`, que no existe, así que cae en el área por defecto, y `submit` la envía. Corregir solo la cantidad puede mover el ingreso de cocina a bodega sin que nadie lo note.
   - Si `ingreso.area` no está entre las áreas que el usuario puede elegir (`annotatableAreas`), muestra igual esa área como opción elegida y deja que el motor valide. No la cambies en silencio.
   - Revisa el resto del archivo y de `src/components/ingresos/` por la misma confusión entre `area` y `location`. Para leer la respuesta usa los nombres del motor (`area`, `insumo`, `quantity`, `note`, `origen`); para enviar, los del request (`location`, `inventory_item_id`, `quantity`, `note`, `origen`, `supplier_id`).

3. **MEDIUM: el formulario abierto tras corregir** (`src/hooks/useMyIngresos.js`, `handleCorrected`, líneas 41 a 45).
   - Si la corrección sale bien, cierra el formulario (`setCorrecting(null)`) antes de recargar.
   - Hoy queda abierto con la versión vieja, y un segundo envío corrige de nuevo un ingreso que ya está pendiente.

4. **LOW: la selección tras aceptar varios** (`src/hooks/useIngresoDecisions.js`, `acceptSelected`).
   - Si `decide` sale bien, vacía la selección, salvo la de los que fallaron, que siguen marcados con su error.

5. **Datos de prueba fieles al motor.** En `src/components/ingresos/__tests__/IngresosView.test.jsx` y en las demás pruebas de ingresos:
   - `createIngreso` responde `status: 200` también en el caso pendiente. Hoy la prueba de la línea 254 simula un 202 que el motor no envía.
   - Los ingresos simulados usan `area` y nunca `location` en la respuesta.

## Restricciones técnicas

- CERO EMOJIS, sin excepción: ni en interfaz, textos, código, comentarios, logs, consola, commits, docs, tests, datos semilla o nombres de archivo. Iconos solo en SVG.
- Marca: sigue `docs/ualdo-brand.md`. Conserva las tildes y no reescribas textos que no cambian.
- Funciones de menos de 50 líneas, componentes de menos de 200, sin anidar más de 4 niveles y con estado inmutable.
- Sin dependencias nuevas. Toca solo los archivos nombrados y sus tests.

## Tests

1. **Anotar:** con `createIngreso` respondiendo `status: 200` y `data.status: 'pendiente'` se ve el texto de pendiente; con `'aceptado'`, "Anotado y aceptado.".
2. **Corregir:** un ingreso rechazado con `area: 'kitchen'` abre el formulario con Cocina elegida. Al cambiar solo la cantidad, `correctIngreso` recibe `location: 'kitchen'`.
3. **Área fuera de las permitidas:** un ingreso con un área que el usuario no tiene muestra esa área elegida y la envía sin cambiarla.
4. **Formulario cerrado:** tras corregir bien, el formulario desaparece y la lista se recarga.
5. **Aceptar varios:** tras `decide` correcto se vacía la selección; los que fallaron siguen marcados.

## Verificación final

```bash
npm run lint
npm test
npm run build
```

Pega la salida real en el resumen.

## Criterios de aceptación

- [ ] "Anotar" dice "aceptado" solo cuando el motor lo aceptó.
- [ ] Corregir conserva el área del ingreso.
- [ ] El formulario se cierra tras corregir bien.
- [ ] Las pruebas simulan las respuestas reales del motor.
- [ ] Lint sin errores, tests en verde y build correcto. Cero emojis y tildes intactas.
