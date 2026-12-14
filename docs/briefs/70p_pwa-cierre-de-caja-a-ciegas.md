# Brief 70p: la pantalla "Mi cierre de caja" deja de mostrar lo esperado

## Contexto

**Repo:** `C:\laragon\www\UALDO`. La PWA usa React 18, Vite y Capacitor; los tests van con Vitest y Testing Library, y los iconos SVG salen de `lucide-react`.

**Rama:** crea `feat/pwa-cierre-a-ciegas` desde `main` (commit `fee7900` o posterior). No toques el motor (`C:\laragon\www\UaldoBusiness`). No hagas push.

**Construye:** el usuario (Antigravity). **Audita:** Claude.

**Por qué.**
- La regla de Doble Filo es que el jefe de salón cuenta la caja **a ciegas**: escribe lo que contó sin saber lo que RunFood vendió. Si ve lo esperado, puede copiarlo para que cuadre y el cierre deja de servir.
- Hoy la pantalla **Más > Mi cierre de caja** le muestra al jefe, mientras escribe:
  - "Esperado: USD X" debajo del nombre de cada medio (`src/components/cashclose/declaration/DeclarationMethodRow.jsx`, líneas 33-35);
  - "Dif: USD X" al lado de cada campo, recalculada en vivo (`DeclarationMethodRow.jsx`, líneas 56-66);
  - la tarjeta "Diferencia total calculada" (`CashDeclarationForm.jsx`, líneas 131-136).
- Con eso, el jefe puede ajustar los montos hasta que la diferencia sea 0 antes de enviar.
- El motor quita esos datos de su respuesta en el Brief 75 (rama `feat/cierre-a-ciegas`): en estado `borrador`, `esperado`, `diferencia` y `total_vendido` llegan en `null`, `medios[]` trae siempre los cuatro grupos (efectivo, tarjetas, transferencias, Pedidos Ya), hay una clave nueva `a_ciegas` (bool) y el 409 de recuento ya no trae `diferencia`. **Esta PWA no debe depender de ese cambio:** la pantalla tiene que ocultar lo esperado aunque el motor todavía lo envíe.

**Lee primero, completos:**
- `docs/ualdo-brand.md`.
- `src/components/cashclose/declaration/CashDeclarationView.jsx`, `CashDeclarationForm.jsx`, `DeclarationMethodRow.jsx` y `DeclarationCauseFields.jsx`.
- `src/components/cashclose/declaration/__tests__/CashDeclaration.test.jsx`.
- `src/services/cashCloseClient.js`, función `submitDeclaration` (líneas 355-375).

## Objetivo

Mientras el cierre no está enviado, la pantalla "Mi cierre de caja" solo muestra los campos para escribir lo contado: ningún monto esperado, ninguna diferencia y ningún total calculado. Cuando el cierre ya está `cerrado` o `en revisión`, el resumen sigue mostrando lo esperado frente a lo declarado, como hoy.

## Requerimientos

1. `DeclarationMethodRow.jsx`:
   - Quita las props `esperado` y `diff`, el texto "Esperado: ..." y el indicador "Dif: ...". La fila queda con la etiqueta y el campo.
   - Quita el import de `formatUsd` si deja de usarse.
2. `CashDeclarationForm.jsx`:
   - Quita `cashEsperado`, `cashDiff`, `totalDiff`, `nonCashDiffs` y la tarjeta "Diferencia total calculada".
   - Deja de pasar `esperado` y `diff` a `DeclarationMethodRow`.
   - Arriba del primer campo, agrega una línea de ayuda en `var(--text-muted)`, 12px: "Escribe lo que contaste. Ualdo lo compara con RunFood cuando envías. Si de un medio no hubo cobros, escribe 0."
   - Quita el import de `formatUsd` si deja de usarse.
   - El envío, la validación, el recuento y la causa no cambian.
3. `cashCloseClient.js`, `submitDeclaration`: deja de copiar `diferencia` al resultado del 409. El texto por defecto del recuento pasa a: "Lo que contaste no coincide con lo vendido en RunFood. Vuelve a contar todo (efectivo, vouchers y transferencias) y envía de nuevo." (es el mismo texto que usa el motor en el Brief 75).
4. `CashDeclarationView.jsx`, resumen de un cierre `cerrado` o `revision`:
   - Sigue mostrando "Esp" y "Decl" por medio.
   - Si `esperado` llega en `null`, no muestres "Esp" para ese medio (no escribas "USD 0,00" ni "null").
5. Revisa con grep que ningún otro componente que use el rol del jefe de salón muestre `esperado`, `diferencia` o `total_vendido` de `getDeclaration` antes del cierre. Si aparece alguno, aplícale la misma regla y nómbralo en el resumen final.

## Restricciones técnicas

- CERO EMOJIS, sin excepción: ni en interfaz, textos, código, comentarios, logs, commits, docs ni tests. Iconos solo en SVG (`lucide-react`).
- Marca: sigue `docs/ualdo-brand.md` (colores por variables CSS, Poppins, botones pastilla, tono cercano y claro).
- Conserva las tildes del español en todos los textos. No quites tildes de líneas que no tocas.
- Sigue las convenciones existentes del repo (estilos en línea con variables CSS, como el resto de la carpeta).
- Diseño: componentes de menos de 200 líneas, funciones de menos de 50, sin anidación de más de 4 niveles, sin mutar estado.
- Sin dependencias nuevas. No subas la versión de Android en este brief.
- No toques archivos fuera del alcance indicado.

## Tests

En `src/components/cashclose/declaration/__tests__/CashDeclaration.test.jsx`:

1. Sustituye el test "calcula la diferencia por medio y total en vivo" por uno que, con un borrador que **sí** trae `esperado` (el motor viejo), escriba montos en los campos y compruebe que no aparecen en pantalla "Esperado", "Dif:", "Diferencia total calculada" ni los montos esperados (185, 486.37 en cualquier formato).
2. Un test con el payload nuevo del motor (`a_ciegas: true`, cuatro grupos, `esperado: null`): se ven los cuatro campos y la línea de ayuda.
3. Un test del recuento: con un 409 sin `diferencia`, se muestra el mensaje del motor y el botón pasa a "Enviar recuento".
4. Un test del resumen `cerrado`: sigue mostrando "Esp" y "Decl" con sus montos.
5. Un test del resumen con `esperado: null` en un medio: no muestra "Esp" para ese medio.
6. Mantén en verde los tests existentes de permisos, flujo feliz, recuento, causa y claves sensibles.

Cobertura de 80% o más del código tocado.

## Verificación final

```bash
npm run lint
npm test
npm run build
```

Pega la salida real en el resumen.

## Criterios de aceptación

- [ ] En un cierre por declarar no se ve ningún monto esperado, diferencia por medio ni diferencia total, aunque el motor los envíe.
- [ ] La línea de ayuda aparece arriba de los campos.
- [ ] El recuento muestra el mensaje del motor y no depende de `diferencia`.
- [ ] El resumen de un cierre cerrado o en revisión sigue mostrando lo esperado frente a lo declarado, y omite "Esp" cuando llega `null`.
- [ ] El envío, la validación y el flujo de causa no cambian.
- [ ] Cero emojis y tildes intactas en el diff.
- [ ] Lint, tests y build en verde.
