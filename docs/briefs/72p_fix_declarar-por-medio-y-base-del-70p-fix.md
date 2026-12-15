# Brief 72p_fix: El jefe declara cada medio y el 72p queda sobre el 70p_fix

## Contexto

**Repo:** `C:\laragon\www\UALDO` (PWA: React + Vite, Vitest). El 72p está sin commit en la carpeta `C:\laragon\www\UALDO-72p`, rama `feat/pwa-cierre-apartados-del-libro`, que sale de `main` (`0f32ee7`).

**Construye:** el usuario (Antigravity). **Audita:** Claude.

**Depende de:** Brief 77_fix del motor (`UaldoBusiness/docs/briefs/77_fix_medios-de-cada-grupo-en-la-declaracion.md`). Desde ese brief, cada grupo de `medios` trae su propia lista `medios`:

```json
{"medio": "tarjetas", "etiqueta": "tarjetas", "declarado": null,
 "medios": [{"medio": "credito", "etiqueta": "Crédito", "declarado": null}, {"medio": "debito", "etiqueta": "Débito", "declarado": null}, {"medio": "diners", "etiqueta": "Diners", "declarado": null}]}
```

**Por qué.** La auditoría del 72p del 2026-12-14 dio:
- lint sin errores, 1726 tests en verde y build bien;
- sin emojis y sin tildes perdidas.

Pero encontró lo siguiente.

**CRITICAL. El jefe no puede declarar.**
- `CashDeclarationForm` pinta un campo por grupo y manda `{"medio": "tarjetas" | "transferencias" | "decoracion", "monto": ...}`.
- El motor solo acepta medios individuales (`credito`, `debito`, `diners`, `pichincha`, `de_una`, `internacional`, `decoracion_efectivo`, `decoracion_tarjeta`, `decoracion_transferencia`) y responde **422**.
- Se reprodujo contra el motor con un test temporal.
- El fallo viene del 70p (la APK 1.4.1 ya manda grupos) y el 72p lo mantiene.

**MEDIUM. El 72p no salió del 70p_fix, como pedía su brief.**
- Rehízo dentro de `CashDeclarationView.jsx` el aviso "La caja de este día todavía no llega de RunFood", que el 70p_fix ya trae como componente (`CashCloseNotReady.jsx`, con la etiqueta "Esperando a RunFood").
- También rehízo el 404 de `getDeclaration`.
- Al fusionar las dos ramas chocan `CashDeclarationView.jsx`, `cashCloseClient.js` y sus tests.

**LOW.**
1. Anular una salida con el motivo vacío manda "Anulado por el jefe de salón" (`CashOutflowsSection.jsx`). Pide el motivo: al menos 3 caracteres.
2. `handleConfirmVoid` y `handleSubmit` de `CashOutflowDialog` no tienen `try/finally`. Si el cliente lanza un error, el botón queda trabado.

**Lee primero:**
- `docs/briefs/72p_pwa-cierre-de-caja-con-los-apartados-del-libro.md`;
- `docs/briefs/70p_fix_cierre-sin-datos-y-dialogo-de-carnes.md`;
- `src/components/cashclose/declaration/*`;
- `src/services/cashCloseClient.js`.

## Objetivo

1. El jefe anota un monto por cada medio, agrupado en Efectivo, Tarjetas, Transferencias y Decoración, más las propinas, y el motor acepta la declaración.
2. La rama del 72p queda encima del 70p_fix, sin código duplicado.

## Requerimientos

1. **Base.** Cuando la rama `fix/cierre-sin-datos-y-dialogo-carnes` (70p_fix) esté en `main`, lleva el 72p encima de `main`, haciendo `rebase` o un commit nuevo sobre `main`. En los conflictos:
   - Usa `CashCloseNotReady.jsx` y la etiqueta "Esperando a RunFood" del 70p_fix, y borra el bloque copiado en `CashDeclarationView.jsx`.
   - Deja una sola versión del 404 en `getDeclaration` y de sus tests.
2. **Un campo por medio.** En `CashDeclarationForm.jsx`, cada grupo que no es efectivo se muestra como un bloque:
   - un título con la etiqueta del grupo (`decoracion` dice "Decoración", con su ayuda actual);
   - un `DeclarationMethodRow` por cada medio de `grupo.medios`, con la etiqueta del motor.
   - Efectivo sigue siendo un solo campo (`efectivo_contado`) y Propinas sigue al final.
3. **Valores iniciales.** El valor inicial de cada campo sale de `medio.declarado`, solo si el jefe ya declaró (la regla `yaDeclaroElJefe` que ya existe).
4. **Envío.**
   - `medios` del envío lleva un elemento por cada medio de cada grupo, con `'0.00'` si está vacío.
   - Nunca mandes un nombre de grupo (`tarjetas`, `transferencias`, `decoracion`) como `medio`.
   - En `cashCloseClient.submitDeclaration`, rechaza antes de enviar cualquier `medio` que no sea uno de estos: `credito`, `debito`, `diners`, `pichincha`, `de_una`, `internacional`, `decoracion_efectivo`, `decoracion_tarjeta`, `decoracion_transferencia`. Usa el mensaje "Medio de pago no válido."
5. **Si el motor todavía no manda la lista** (`grupo.medios` ausente): no pintes campos para ese grupo. Muestra "Actualiza Ualdo para declarar este cierre." y deshabilita "Enviar". Nunca vuelvas a mandar grupos.
6. **Anular con motivo.** En `CashOutflowsSection`, el motivo es obligatorio: de 3 a 200 caracteres, con el error en pantalla. Borra el texto por defecto.
7. **Errores capturados.** `handleConfirmVoid` (`CashOutflowsSection`) y `handleSubmit` (`CashOutflowDialog`) usan `try/catch/finally`: el error se muestra y el estado de envío siempre se libera.

## Restricciones técnicas

- CERO EMOJIS, sin excepción: ni en interfaz, textos, código, comentarios, logs, consola, commits, docs, tests, datos semilla o nombres de archivo. Iconos solo en SVG.
- No quites tildes de ningún texto existente.
- Marca: sigue `docs/ualdo-brand.md`.
- El conteo sigue a ciegas: no muestres `esperado` ni `diferencia` en `borrador`.
- Componentes de menos de 200 líneas. Si `CashDeclarationForm` pasa de ahí, saca el bloque de grupo a `DeclarationGroupBlock.jsx`.
- No agregues dependencias. No toques archivos fuera de `src/components/cashclose/declaration/`, `src/services/cashCloseClient.js` y sus tests.

## Tests

- **`CashDeclaration.test.jsx`:**
  - con la respuesta nueva del motor, se ven los 9 campos de medios (3 de tarjetas, 3 de transferencias y 3 de decoración) más Efectivo y Propinas;
  - el envío manda exactamente los 9 medios individuales, con `'0.00'` en los vacíos, y ningún nombre de grupo;
  - sin `grupo.medios` aparece "Actualiza Ualdo para declarar este cierre." y "Enviar" queda deshabilitado;
  - el valor inicial viene de `medio.declarado` solo si el jefe ya declaró.
- **`cashCloseClient.test.js`:** `submitDeclaration` rechaza `{"medio": "tarjetas"}` sin llamar a `request`.
- **`CashOutflowsSection.test.jsx`:** anular con el motivo vacío o de 2 caracteres no llama a `voidCashOutflow`, y un error lanzado se muestra y libera el botón.
- **`CashOutflowDialog.test.jsx`:** un error lanzado por `createCashOutflow` se muestra y libera el botón.

## Verificación final

```bash
npm run lint
npx vitest run src/services/__tests__/cashCloseClient.test.js src/components/cashclose
npm test
npm run build
```

Pega la salida real en el resumen.

## Criterios de aceptación

- [ ] El jefe declara un monto por medio y el envío solo lleva medios individuales que el motor acepta.
- [ ] El 72p queda encima del 70p_fix, sin el aviso ni el 404 duplicados.
- [ ] Anular pide motivo, y los errores nunca dejan botones trabados.
- [ ] Sin emojis y sin tildes perdidas.
- [ ] Lint sin errores, todos los tests en verde y build bien.
