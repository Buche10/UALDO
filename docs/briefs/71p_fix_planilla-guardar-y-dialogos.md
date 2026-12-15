# Brief 71p_fix: La planilla de carnes no se traba al guardar y sus diálogos no quedan tapados

## Contexto

**Repo:** `C:\laragon\www\UALDO` (PWA: React + Vite, Vitest). Trabaja en la misma rama `feat/pwa-planilla-de-carnes`, en un commit nuevo encima de `b662246`. No toques el motor.

**Construye:** el usuario (Antigravity). **Audita:** Claude.

**Por qué.** La auditoría del Brief 71p del 2026-12-14 encontró lo siguiente.

**HIGH-1. Guardar o terminar con un campo vacío o mal escrito traba la planilla.**
- Pasos:
  1. Hay un corte con existencia guardada (por ejemplo, Lomo, cocina 20).
  2. La cocina borra el número, o escribe algo que no es número ("abc").
  3. Toca "Guardar existencia de cocina" o "Terminar planilla de cocina".
- Qué pasa:
  - `changedLines` (`kitchenSheetHelpers.js`) incluye el campo vacío como línea, aunque su comentario dice que no.
  - `handleSave` y `handleFinish` (`KitchenMeatSheet.jsx`) envían igual aunque `validateExistence` ya marcó el error.
  - `saveKitchenMeatCount` lanza un `Error` dentro de la función async ("Indica la cantidad contada de cada corte." o "Debe ser un número de hasta 3 decimales."). Nadie lo captura, y queda un rechazo sin manejar.
  - `saving` nunca vuelve a `null`: los cuatro botones de guardar y terminar quedan deshabilitados hasta recargar la pestaña.
- Se reprodujo en un test temporal: rechazo sin manejar y los cuatro botones con `disabled = true`.

**HIGH-2. Los diálogos de la planilla quedan detrás de la barra inferior.**
- `SheetDialog.jsx` usa `zIndex: 50` sin portal, y `.bottom-nav` usa `z-index: 100` (`src/styles/main.css:297`).
- Es el mismo fallo que la cocina reportó hoy en "Sacar de bodega": el botón "Registrar" de "Llegó carne" y el de "Anular llegada" quedan tapados en el teléfono.
- El arreglo de "Sacar de bodega" está en la rama `fix/cierre-sin-datos-y-dialogo-carnes` (Brief 70p_fix): `KitchenMeatWithdrawDialog` con `createPortal(..., document.body)` y `zIndex` 200 (exportado como `WITHDRAW_DIALOG_Z_INDEX`).

**MEDIUM-1. Los botones de guardar y terminar quedan arriba de la lista.** El brief pedía ponerlos al final. Con 19 cortes, la cocina llena la existencia abajo y tiene que volver a subir para guardar.

**LOW-1. Nunca se ve "Guardando..." ni "Enviando...".** `SheetActions` recibe `saving={busy}` (un booleano) y compara `saving === place`, así que la condición nunca se cumple.

**Lee primero:** `docs/briefs/71p_pwa-planilla-de-carnes.md`, `docs/briefs/70p_fix_cierre-sin-datos-y-dialogo-de-carnes.md`, `src/components/kitchenMeat/sheet/*` y `src/services/kitchenMeatSheetClient.js`.

## Objetivo

1. Guardar y terminar nunca dejan la planilla trabada: los errores se muestran y los botones vuelven a funcionar.
2. Los diálogos de la planilla quedan por encima de la barra inferior y su botón principal siempre se puede tocar.
3. Los botones de guardar y terminar quedan al final de la lista y muestran su estado.

## Requerimientos

1. **Campo vacío.** En `changedLines`, un campo vacío (después de `trim`) no es una línea, como dice su comentario.
   - Si la cocina borra una existencia ya guardada, esa línea no se envía y el motor conserva el valor anterior.
   - `hasPendingChanges` no cuenta los campos vacíos como cambios.
2. **Validar antes de enviar.** En `handleSave` y `handleFinish`, valida con `validateExistence` todas las líneas de esa ubicación antes de enviar.
   - Si alguna tiene error, no envíes nada, deja los errores en sus campos y muestra "Revisa los cortes marcados antes de guardar."
3. **Errores capturados.**
   - Envuelve `sendChanges` y `finishKitchenMeatSheet` en `try/catch/finally`.
   - Un `Error` lanzado por el cliente se muestra en `failure` con su mensaje.
   - `setSaving(null)` va siempre en `finally`.
   - Haz lo mismo en `ArrivalDialog` y `VoidArrivalDialog` alrededor de sus llamadas al cliente, con `setBusy(false)` en `finally`.
4. **Diálogos.** Monta `SheetDialog` con `createPortal(..., document.body)` y un `zIndex` mayor que 100.
   - Cuando la rama del 70p_fix esté en `main`, reutiliza `WITHDRAW_DIALOG_Z_INDEX`. Si todavía no está, define la misma constante (200) en `kitchenMeatStyles.js` y úsala en los dos diálogos.
   - Aplica también `maxHeight: 'calc(100dvh - 32px)'`, el margen inferior con `var(--safe-bottom)` y el botón principal fijo al final del panel (`position: sticky; bottom: 0`, con el fondo `var(--bg-card)`), igual que en el 70p_fix.
5. **Botones al final.** Mueve los dos bloques de `SheetActions` debajo de la lista de cortes y deja arriba solo "Llegó carne" y "Sacar de bodega".
   - Pasa `saving` (la ubicación, o `null`) en lugar de `busy`, para que el botón de la ubicación que se está enviando muestre "Guardando..." o "Enviando...".
   - Los dos bloques siguen deshabilitados mientras haya un envío en curso.

## Restricciones técnicas

- CERO EMOJIS, sin excepción: ni en interfaz, textos, código, comentarios, logs, consola, commits, docs, tests, datos semilla o nombres de archivo. Iconos solo en SVG.
- No quites tildes de ningún texto existente.
- Marca: sigue `docs/ualdo-brand.md`.
- Mantén la planilla a ciegas.
- Componentes de menos de 200 líneas y funciones de menos de 50. No agregues dependencias. No toques archivos fuera de `src/components/kitchenMeat/` y sus tests.

## Tests

- **`KitchenMeatSheet.test.jsx`:**
  - borrar una existencia guardada y tocar "Guardar" no envía esa línea, no deja rechazos sin manejar y los botones siguen habilitados;
  - con "abc" no se llama al motor, se marca el campo y se muestra el aviso;
  - un error del cliente al terminar se muestra y los botones se recuperan;
  - durante el envío, el botón muestra "Guardando...";
  - los botones de guardar y terminar quedan después del último corte en el DOM.
- **`kitchenSheetHelpers.test.js`:** `changedLines` y `hasPendingChanges` ignoran los campos vacíos.
- **`SheetDialog`** (archivo de test nuevo o dentro de los de `ArrivalDialog` y `VoidArrivalDialog`): el diálogo se monta en `document.body` y su `zIndex` es mayor que 100.
- **`ArrivalDialog` y `VoidArrivalDialog`:** un `Error` lanzado por el cliente se muestra y `busy` vuelve a `false`.

## Verificación final

```bash
npm run lint
npx vitest run src/components/kitchenMeat src/services/__tests__/kitchenMeatSheetClient.test.js
npm test
npm run build
```

Pega la salida real en el resumen.

## Criterios de aceptación

- [ ] Guardar o terminar con campos vacíos o mal escritos nunca deja la planilla trabada ni rechazos sin manejar.
- [ ] Los diálogos "Llegó carne" y "Anular llegada" quedan por encima de la barra inferior y su botón se puede tocar.
- [ ] Los botones de guardar y terminar están al final de la lista y muestran "Guardando..." y "Enviando...".
- [ ] Sin emojis y sin tildes perdidas.
- [ ] Lint sin errores, todos los tests pasan y el build funciona.
