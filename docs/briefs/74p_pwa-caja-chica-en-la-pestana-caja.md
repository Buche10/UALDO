# Brief 74p: Caja chica en la pestaña Caja, sin esperar a RunFood

## Contexto

**Repo:** `C:\laragon\www\UALDO` (PWA: React + Vite + Capacitor, Vitest). Se distribuye como APK.

**Construye:** el usuario (Antigravity). **Audita:** Claude.

**Depende de:**
- Brief 73p (`docs/briefs/73p_pwa-sin-mas-para-jefes-y-pestana-caja.md`): la pestaña Caja del jefe de salón. Construye este brief en la misma rama que el 73p (`feat/pwa-sin-mas-para-jefes`), después de él.
- Brief 79 del motor (`UaldoBusiness/docs/briefs/79_caja-chica-del-dia-para-el-jefe.md`): `GET /restaurant/petty-cash/day?date=`.

**Por qué.** El 2026-12-15 la dueña pidió que en Caja el jefe vea la caja chica aunque RunFood todavía no haya cerrado:
- lo que quedó del día anterior;
- lo que entró (reposición) y lo que salió (gastos) en el día;
- cuánto queda.

Hoy la app solo muestra las salidas de caja dentro del cierre, y el cierre aparece cuando RunFood manda la caja. Antes de eso la pantalla dice "La caja de este día todavía no llega de RunFood" y no deja hacer nada.

**Estado actual:**
- `src/components/cashclose/declaration/CashDeclarationView.jsx`:
  - selector Hoy y Ayer;
  - si el cierre no llega (`notReady`), muestra solo `CashCloseNotReady`;
  - `CashOutflowsSection` aparece solo cuando hay `declaration`.
- `CashOutflowDialog.jsx` registra salidas con `createCashOutflow` (`src/services/cashCloseClient.js`). Ya acepta `caja_chica` y `gasto_caja_chica` en `OUTFLOW_KINDS`; revísalo y confírmalo.
- `src/services/money.js` tiene `formatUsd`.

**Lee primero:**
- `docs/briefs/72p_pwa-cierre-de-caja-con-los-apartados-del-libro.md` y `docs/briefs/73p_pwa-sin-mas-para-jefes-y-pestana-caja.md`;
- `src/components/cashclose/declaration/*`, `src/services/cashCloseClient.js` y sus tests;
- `docs/ualdo-brand.md`.

## Objetivo

En la pestaña Caja, el jefe ve un recuadro "Caja chica" con cuatro cifras: lo que quedó ayer, lo que entró, lo que salió y lo que queda. Debajo ve sus movimientos del día, y puede anotar una reposición o un gasto aunque RunFood no haya cerrado.

## Requerimientos

1. **Cliente.** En `src/services/cashCloseClient.js` agrega `getPettyCashDay(fecha)`:
   - `fecha` acepta `'hoy'`, `'ayer'` o AAAA-MM-DD, igual que `getDeclaration`;
   - llama a `GET /restaurant/petty-cash/day?date=`;
   - normaliza a `{ fecha, configurado, saldoAnterior, ingresos, egresos, saldo, movimientos, mensaje }` con montos numéricos o `null`.
   - Si la respuesta no tiene la forma esperada, devuelve `ok: false` con "No se pudo leer la caja chica."
2. **Componente `PettyCashPanel.jsx`** (nuevo, en `src/components/cashclose/declaration/`, menos de 200 líneas). Recibe `fecha` y carga con `getPettyCashDay`. Muestra:
   - **Título:** "Caja chica".
   - **Cuatro cifras** en una cuadrícula de 2 x 2: "Quedó de ayer", "Entró", "Salió" y "Queda en caja chica" (esta última destacada), con `formatUsd`.
   - **Lista del día:** cada movimiento con "Entró" o "Salió", el detalle, quién lo registró, la hora y el monto. Si no hay movimientos: "Todavía no hay movimientos de caja chica hoy."
   - **Sin configurar:** si `configurado` es `false`, muestra el `mensaje` del motor en lugar de las cifras. La lista y el botón siguen disponibles.
   - **Botones:** "Anotar reposición" y "Anotar gasto". Abren `CashOutflowDialog` con el tipo fijado en `caja_chica` o `gasto_caja_chica`. Agrega a `CashOutflowDialog` una prop opcional `kindFijo` que oculta el selector de tipo. Al guardar, recarga el panel.
   - **Carga y errores:** "Cargando caja chica..." mientras carga; si falla, el error con un botón "Reintentar". Todo `async` con `try/catch/finally`.
3. **Vista (`CashDeclarationView.jsx`).** El panel va siempre, debajo del selector Hoy/Ayer:
   - también cuando el cierre no llegó (`notReady`), debajo de `CashCloseNotReady`;
   - también con el cierre cerrado o en revisión, y entonces sin los botones de anotar.

   Si la vista pasa de 200 líneas, saca el bloque de contenido a un componente nuevo.
4. **Sin duplicar.** Dentro de `CashOutflowsSection` no se repiten los movimientos de caja chica: filtra `caja_chica` y `gasto_caja_chica` de esa lista, porque ya están en el panel.
5. **El conteo sigue a ciegas.** El panel no muestra ninguna cifra del cierre de RunFood (esperado ni diferencias). Solo la caja chica.

## Restricciones técnicas

- CERO EMOJIS, sin excepción: ni en interfaz, textos, código, comentarios, logs, consola, commits, docs, tests, datos semilla o nombres de archivo. Iconos solo en SVG (`lucide-react`).
- No quites tildes de ningún texto existente.
- Marca: sigue `docs/ualdo-brand.md`: variables CSS, Poppins, botones pastilla y avisos como los de `DeclarationNotice`.
- Componentes de menos de 200 líneas, funciones de menos de 50 líneas.
- Sigue las convenciones del cliente: validar la fecha antes de llamar, normalizar la respuesta y nunca lanzar errores sin capturar.
- No agregues dependencias. No toques archivos fuera de `src/components/cashclose/declaration/`, `src/services/cashCloseClient.js` y sus tests.

## Tests

- **`cashCloseClient.test.js`:** `getPettyCashDay` valida la fecha, normaliza la respuesta, maneja `configurado: false` y una respuesta inválida.
- **`PettyCashPanel.test.jsx`:**
  - muestra las cuatro cifras y la lista;
  - el caso sin movimientos;
  - el caso sin configurar, con el mensaje y los botones;
  - "Anotar gasto" abre el diálogo con el tipo fijo y recarga al guardar;
  - un error se muestra y "Reintentar" vuelve a cargar.
- **`CashDeclaration.test.jsx`:**
  - con el cierre sin llegar (404), se ven el aviso de RunFood y el panel de caja chica con sus botones;
  - con el cierre cerrado, el panel se ve sin botones;
  - `CashOutflowsSection` ya no lista los movimientos de caja chica.

## Verificación final

```bash
npm run lint
npx vitest run src/services/__tests__/cashCloseClient.test.js src/components/cashclose
npm test
npm run build
```

Pega la salida real en el resumen.

## Criterios de aceptación

- [ ] En Caja se ve lo que quedó ayer, lo que entró, lo que salió y lo que queda en caja chica.
- [ ] El jefe anota reposiciones y gastos de caja chica aunque RunFood no haya cerrado.
- [ ] Sin saldo inicial configurado, se ve el mensaje del motor y se puede seguir anotando.
- [ ] Los movimientos de caja chica no se repiten en la lista de salidas.
- [ ] Sin emojis y sin tildes perdidas.
- [ ] Lint sin errores, todos los tests en verde y build bien.
