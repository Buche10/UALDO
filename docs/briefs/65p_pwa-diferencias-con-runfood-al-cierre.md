# Brief 65p: diferencias con RunFood al cierre, en la app

## Contexto

Repositorio: UALDO (PWA React 18 + Vite, Capacitor para el APK, tests con Vitest y Testing Library). Rama base: `main` local. Trabaja en una rama nueva `feat/pwa-diferencias-runfood`.

El motor (UaldoBusiness, Brief 65) agrega una comparación entre lo que contaron los trabajadores en el cierre del día y el stock de RunFood. Reglas del negocio (decisión del usuario del 2026-11-26):

- Los trabajadores cuentan **a ciegas**: la app nunca les muestra el número de RunFood.
- Cuando todas las áreas envían su cierre, a los dueños les llega un aviso con las diferencias.
- Los dueños revisan cada diferencia y deciden: **aceptar lo contado** o **pedir reconteo**. Pueden aceptar todas de una vez.
- El trabajador al que le piden reconteo ve "Vuelve a contar: {insumo}" en su cierre, sin cifras de RunFood, y corrige la cantidad.
- Mientras haya diferencias sin decidir o reconteos pendientes, el motor no deja validar el día (422 "Faltan discrepancias con RunFood por revisar.").

Contrato del motor (Brief 65):

- `GET /inventory/daily-close/runfood-comparison?date=YYYY-MM-DD` devuelve `{ success, data }`. `data` trae `estado` (`sin_foto`, `abierta`, `decidida`), `momento`, `foto_captured_at`, `discrepancias`, `lineas[]`, `no_contados[]`, `sin_mapeo[]`, `revisar_a_mano[]` y `hay_mesas_abiertas`. Cada línea tiene `id`, `nombre`, `unidad`, `descripcion`, `contado`, `contado_runfood`, `runfood`, `diferencia`, `sentido` (`sobra` o `falta`), `areas[]` (`location`, `counted_quantity`, `counted_by_name`), `decision` (`null`, `aceptada` o `reconteo`), `decided_by_name` y `nota`.
- `POST /inventory/daily-close/runfood-comparison/lines/{line}/decision` con `{ decision: 'aceptada' | 'reconteo', nota? }`.
- `POST /inventory/daily-close/runfood-comparison/{comparison}/accept-all`.
- Los tres responden 403 a quien no tiene `inventory.sheets.review`.

Piezas existentes que debes seguir como modelo (léelas primero):

- `src/services/runfoodAdjustmentsClient.js`: cliente con normalizadores puros, validación de fecha y mensaje de 403.
- `src/hooks/useRunfoodAdjustments.js` y `src/components/runfoodAdjustments/*`: vista, encabezado, estado, línea y diálogo. La vista nueva debe verse y comportarse igual.
- `src/components/ecosystem/EcosystemModules.jsx`: dónde se registran los módulos del menú "Más".
- `src/components/inventory/dailyClose/*`: el cierre diario (`DailyCloseView`, `DifferencesList`, `ValidateConfirmDialog`, `dailyClosePermissions.js`).
- `src/services/permissions.js`: `ABILITIES.INVENTORY_SHEETS_REVIEW`.
- `src/services/inventoryCountsClient.js`: `validateCount` y el manejo de errores 422.

Documentos a leer primero: `docs/ualdo-brand.md` y `docs/briefs/48p_pwa-planillas-y-hoja-de-ajustes.md`.

## Objetivo

1. Los dueños tienen una pantalla "Diferencias con RunFood" por fecha: ven cada diferencia (contado contra RunFood, quién contó y en qué área), aceptan o piden reconteo, y aceptan todas.
2. El aviso del motor abre esa pantalla en la fecha del cierre.
3. Los trabajadores nunca ven cifras de RunFood y ven claramente qué insumos deben volver a contar.

## Requerimientos

1. **Cliente** `src/services/runfoodComparisonClient.js`:
   - `getRunfoodComparison(date)`, `decideComparisonLine(lineId, decision, nota)` y `acceptAllComparison(comparisonId)`.
   - Valida la fecha con `^\d{4}-\d{2}-\d{2}$`, los ids como enteros positivos, `decision` en `aceptada|reconteo` y `nota` de hasta 255 caracteres sin espacios sobrantes. Si algo es inválido, lanza un error antes de llamar a la red.
   - Normalizador puro `normalizeComparison(data)`: no inventa cantidades ni nombres. Las cantidades quedan como string o null, y un `estado` o `sentido` desconocido queda como null. Devuelve objetos nuevos y no muta la respuesta.
   - Mensaje de 403: "No tienes permiso para ver las diferencias con RunFood."

2. **Hook** `src/hooks/useRunfoodComparison.js`: carga por fecha (por defecto hoy, en la zona del negocio, como `useRunfoodAdjustments`). Expone `data`, `loading`, `error`, `decide`, `acceptAll` y `reload`. Tras cada decisión recarga desde el servidor (sin actualización optimista) y evita doble envío mientras hay una acción en curso.

3. **Vista** `src/components/runfoodComparison/` (archivos pequeños, cada uno de menos de 200 líneas):
   - `RunfoodComparisonView.jsx`: selector de fecha, estado y lista.
   - `RunfoodComparisonStatus.jsx`. Textos por estado:
     - `sin_foto`: "No hay lectura de RunFood del cierre. Revisa que el PC del local esté prendido."
     - `abierta`: "{n} diferencias por revisar."
     - `decidida`: "Todo revisado. Ya puedes validar el cierre."
     - Si `hay_mesas_abiertas`, avisa además: "Había mesas abiertas al cerrar: RunFood puede no haber descontado todo."
   - `RunfoodComparisonLine.jsx`. Por línea:
     - nombre, "Contado: {contado} {unidad}", "RunFood: {runfood}" y la diferencia con signo, rotulada "Sobra" o "Falta";
     - el desglose por área con quién contó (nombre de pila);
     - los botones "Aceptar lo contado" y "Pedir reconteo";
     - si ya hay decisión, quién decidió y la nota.
   - `RunfoodComparisonActions.jsx`: "Aceptar todas" con confirmación (diálogo como `RunfoodMarkDialog`), que solo aparece si hay líneas sin decidir.
   - Secciones plegables al final para `no_contados` ("No se contaron hoy"), `sin_mapeo` ("En RunFood sin insumo de Ualdo") y `revisar_a_mano`.
   - Colores, tipografía y botones pastilla según `docs/ualdo-brand.md`, vía variables CSS. Iconos solo SVG (`lucide-react`, que ya está en el proyecto).

4. **Menú y aviso:** registra el módulo en `EcosystemModules.jsx`, visible solo con `ABILITIES.INVENTORY_SHEETS_REVIEW`. El aviso "Cierre del {fecha}: ..." del centro de notificaciones abre la vista en esa fecha, con el mismo mecanismo que ya usa el aviso de la hoja de ajustes.

5. **Cierre diario para el trabajador** (`src/components/inventory/dailyClose/`): si el motor marca insumos con reconteo pendiente en su conteo, muestra arriba "Vuelve a contar:" con la lista de insumos, y deja editar solo esas líneas. Si el contrato del Brief 65 no expone este dato en `GET /inventory/counts/{id}`, detente y anótalo en el resumen final: no lo calcules en la app. Nunca muestres `runfood`, `contado_runfood` ni `diferencia` contra RunFood a quien no tiene `INVENTORY_SHEETS_REVIEW`, aunque vengan en la respuesta.

6. **Validar:** si `validateCount` responde 422 con "Faltan discrepancias con RunFood por revisar.", el diálogo muestra ese mensaje y un enlace "Revisar diferencias" que abre la vista nueva en la fecha del cierre.

7. **Chat:** la sugerencia de chat para dueños "Diferencias con RunFood de hoy" (en las sugerencias existentes del asistente) pregunta al chat; la herramienta del motor responde.

## Restricciones técnicas

- CERO EMOJIS, sin excepción: ni en interfaz, textos, código, comentarios, logs, consola, commits, docs, tests, datos semilla o nombres de archivo. Iconos solo en SVG.
- Marca: sigue estrictamente `docs/ualdo-brand.md` (paleta vía variables CSS, Poppins, botones pastilla, tono). Textos en español correcto **con tildes**: no las quites de textos existentes.
- Sigue las convenciones existentes del repo (nombres, estructura y el estilo de `runfoodAdjustments`).
- Seguridad: valida toda entrada antes de enviarla, sin `dangerouslySetInnerHTML`, sin datos sensibles en logs, sin `console.log`.
- Diseño: componentes y funciones pequeños (menos de 50 líneas por función), archivos de menos de 800 líneas, inmutabilidad.
- No añadas dependencias.
- No toques archivos fuera de lo indicado, salvo el registro del módulo, el aviso y el diálogo de validar.

## Tests

En `src/services/__tests__/runfoodComparisonClient.test.js`, `src/components/runfoodComparison/__tests__/RunfoodComparisonView.test.jsx` y en los tests del cierre diario:

1. El cliente rechaza una fecha, un id, una decisión o una nota inválidos sin llamar a la red.
2. `normalizeComparison` deja como null las cantidades y estados ausentes o desconocidos, y no muta la entrada.
3. La vista muestra contado, RunFood, "Sobra" o "Falta" y el desglose por área.
4. "Aceptar lo contado" y "Pedir reconteo" llaman al endpoint correcto y recargan; no hay doble envío con doble clic.
5. "Aceptar todas" pide confirmación y solo aparece con líneas sin decidir.
6. Se muestran los textos de los estados `sin_foto`, `abierta` y `decidida`, y el de mesas abiertas.
7. El 403 muestra el mensaje de permiso.
8. El módulo no aparece sin `INVENTORY_SHEETS_REVIEW`.
9. El cierre del trabajador no muestra cifras de RunFood aunque vengan en la respuesta, y sí muestra "Vuelve a contar:".
10. El 422 de validar muestra el mensaje y el enlace "Revisar diferencias".
11. No hay emojis en los archivos nuevos.

Cobertura de al menos el 80 % del código nuevo (`npm run test:coverage`).

## Verificación final

```
npm run lint
npm test
npm run test:coverage
npm run build
```

## Criterios de aceptación

- [ ] La pantalla "Diferencias con RunFood" existe, solo para dueños, y abre desde el aviso.
- [ ] Aceptar, pedir reconteo y aceptar todas funcionan contra el motor.
- [ ] El trabajador ve qué volver a contar y nunca ve cifras de RunFood.
- [ ] Validar con diferencias pendientes lleva a la pantalla nueva.
- [ ] Marca Ualdo aplicada, textos con tildes, cero emojis.
- [ ] Lint, tests y build en verde; cobertura de al menos el 80 % en lo nuevo.
