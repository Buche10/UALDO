# Brief 65p_fix: suite en verde, ramas separadas y "Falta la revisión del día"

## Contexto

**Repo:** `C:\laragon\www\UALDO` (PWA React 18 + Vite, Vitest y Testing Library).

**Construye:** el usuario (Antigravity). Audita: Claude.

La auditoría del 65p (2026-11-30) lo aprobó con observaciones. Revisé:
- **Cliente:** normalizadores puros que no inventan datos, y validación antes de llamar a la red.
- **Vista "Diferencias con RunFood":** solo con `inventory.sheets.review`.
- **Reconteo:** "Vuelve a contar" en el cierre del trabajador, que deja editar solo esas líneas, y el autoguardado envía solo las líneas modificadas.
- **Validación bloqueada:** el 422 se muestra con el enlace "Revisar diferencias".
- **Chat:** la sugerencia para la dueña.

Sin emojis ni tildes quitadas; todos los colores van por variables de la marca. Lint sin errores, build bien y 51 tests propios en verde.

Lee primero:
- `docs/briefs/65p_pwa-diferencias-con-runfood-al-cierre.md`
- `C:\laragon\www\UaldoBusiness\docs\briefs\65_fix2_validacion-espera-a-runfood.md`

## Hallazgos

**MEDIUM 1. El 65p deja un test en rojo.** En `src/services/__tests__/notificationRoutes.test.js:34`, el test espera 17 pantallas, pero el 65p agregó `diferencias_runfood` y ahora hay 18. Es una falla del propio brief, no de otros briefs.

**MEDIUM 2. El 65p está mezclado con el 67p sin commitear.** En la rama `feat/pwa-diferencias-runfood` también están los archivos del 67p:
- `App.jsx`, `BottomNav.jsx`, `permissions.js` y su test;
- `src/components/kitchenMeat/`;
- `kitchenMeatClient.js` y su test, `useKitchenMeatBoard.js`, `useOnlineStatus.js`;
- `src/components/__tests__/BottomNav.test.jsx`.

Así no se pueden revisar ni unir por separado.

**MEDIUM 3. Falta el estado nuevo del motor.** Con el Brief 65_fix2, un cierre sin diferencias contra Ualdo no se valida solo mientras haya lectura de RunFood: queda enviado y espera la revisión del día. Hoy la tarjeta del área solo dice "Enviado", y el trabajador no sabe por qué no se validó.

## Requerimientos

1. **Separar las ramas** antes de tocar el código:
   - En `feat/pwa-diferencias-runfood`, commitea solo el 65p:
     - `src/components/runfoodComparison/`, `src/hooks/useRunfoodComparison.js` y `src/services/runfoodComparisonClient.js`, con sus tests;
     - los cambios en `CountSheet.jsx`, `CountSheetList.jsx`, `DailyCloseView.jsx`, `DifferencesList.jsx`, `ValidateConfirmDialog.jsx`, `SuggestionChips.jsx`, `EcosystemModules.jsx`, `moduleRegistry.js` y `notificationRoutes.js`;
     - `DailyCloseRunfoodComparison.test.jsx` y `docs/briefs/65p_*.md`.

     Commit: `feat(pwa): diferencias con RunFood al cierre (Brief 65p)`.
   - Después, crea `feat/pwa-carnes-de-cocina` desde ese commit y commitea ahí el 67p: los archivos listados en el MEDIUM 2 y `docs/briefs/67p_*.md`. Commit: `feat(pwa): pestaña Carnes de cocina (Brief 67p, sin la ruta del aviso)`.
   - Usa `git add -p` si un archivo tiene cambios de los dos. Si no sabes a cuál pertenece una parte, detente y pregunta.
   - No hagas push.
   - El 63p no está construido: no crees nada de él aquí.

2. **Arreglar el MEDIUM 1**, en `feat/pwa-diferencias-runfood`: el test pasa a esperar 18 pantallas y comprueba que `diferencias_runfood` está en la lista.

3. **Arreglar el MEDIUM 3**, en `feat/pwa-diferencias-runfood`. Requiere el Brief 65_fix2 del motor, que agrega `awaiting_runfood_comparison`.
   - En `DailyCloseCard.jsx` (`getStatusBadge`), si el área está `submitted`, `awaiting_runfood_comparison` es true y no tiene diferencias por explicar, el rótulo dice "Enviado. Falta la revisión del día." Si hay diferencias por explicar, se mantiene el texto de siempre.
   - En `CountSheet.jsx`, con el conteo enviado y esperando, sin reconteos pendientes, muestra arriba un aviso informativo con el mismo texto. No le muestres al trabajador ningún dato de RunFood.
   - Normaliza el campo como booleano estricto: solo `true` cuenta como verdadero.

## Restricciones técnicas

- CERO EMOJIS, sin excepción: ni en interfaz, textos, código, comentarios, logs, consola, commits, docs, tests, datos semilla o nombres de archivo. Iconos solo en SVG.
- Marca: sigue `docs/ualdo-brand.md` (colores por variables CSS, Poppins, botones pastilla, tono). Conserva las tildes.
- Conteo a ciegas: quien no tiene `inventory.sheets.review` nunca ve `runfood`, `contado_runfood` ni `diferencia` contra RunFood.
- Componentes <200 líneas, funciones <50 líneas, sin mutar estado. Sin dependencias nuevas. No toques archivos fuera del alcance.

## Tests

1. `notificationRoutes.test.js` espera 18 pantallas e incluye `diferencias_runfood`.
2. `DailyCloseCard`:
   - con `status: 'submitted'`, `awaiting_runfood_comparison: true` y 0 por explicar, el rótulo es "Enviado. Falta la revisión del día.";
   - con diferencias por explicar, se mantiene el rótulo de siempre;
   - si el campo falta o no es `true`, el rótulo es "Enviado".
3. `CountSheet`: el aviso de espera aparece con el conteo enviado y esperando, y no aparece si hay reconteos pendientes (manda "Vuelve a contar").

## Verificación final

En `feat/pwa-diferencias-runfood`:

```bash
git log --oneline main..HEAD
npm run lint
npm test
npm run build
```

En `feat/pwa-carnes-de-cocina`:

```bash
git log --oneline main..HEAD
npm test
```

Pega en el resumen la salida real. `npm test` debe quedar sin fallas en las dos ramas.

## Criterios de aceptación

- [ ] El 65p y el 67p quedan en ramas y commits separados.
- [ ] La suite queda en verde en las dos ramas.
- [ ] El trabajador ve "Enviado. Falta la revisión del día." cuando su cierre espera la comparación con RunFood.
- [ ] Ningún dato de RunFood llega a quien cuenta.
- [ ] Lint sin errores y build sin fallas.
