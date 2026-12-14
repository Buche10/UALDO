# Brief 72p: Cierre de caja con los apartados del Libro (PWA)

## Contexto

**Repo:** `C:\laragon\www\UALDO` (PWA: React + Vite, Vitest, Capacitor para el APK). Crea la rama `feat/pwa-cierre-apartados-del-libro` desde `main`. Antes de empezar, `main` debe tener fusionada la rama `fix/cierre-sin-datos-y-dialogo-carnes` (Brief 70p_fix), porque toca los mismos archivos del cierre. No toques el motor (`UaldoBusiness`).

Este brief consume el **Brief 77 del motor**. Léelo antes de empezar: `C:\laragon\www\UaldoBusiness\docs\briefs\77_cierre-de-caja-con-los-apartados-del-libro.md`.

**Construye:** el usuario (Antigravity). **Audita:** Claude.

**Por qué.** El cierre del jefe de salón tiene que llenar las columnas del Libro diario de la dueña. La dueña decidió el 2026-12-14:
- Pedidos Ya se quita.
- El jefe anota también la decoración y las propinas.
- El jefe registra esa noche los gastos, la caja chica y el depósito.

**Cambios del motor (Brief 77):**
- **`GET /restaurant/cash-close/{fecha}/declaracion`:**
  - `medios` trae los grupos `efectivo`, `tarjetas`, `transferencias` y `decoracion`, sin `pedidos_ya`;
  - nuevo campo `propinas` (lo declarado o `null`);
  - nuevo campo `salidas`: `[{ id, tipo, etiqueta, a_quien, monto, nota, registrado_por, hora, es_mio }]`.
- **`PUT .../declaracion`** exige `propinas` (se acepta 0).
- **Movimientos del jefe** por `POST /restaurant/cash-movements`:
  - tipos permitidos: `pago_efectivo`, `caja_chica`, `gasto_caja_chica`, `a_justificar`, `adelanto_personal` y `deposito`;
  - solo para hoy o ayer;
  - un día cerrado responde `409`.
- **Anular** (`POST .../cash-movements/{id}/anular`): el jefe solo anula lo que registró él y solo con el cierre abierto.

**Lo que existe hoy:**
- La pantalla del cierre es `src/components/cashclose/declaration/`: `CashDeclarationView.jsx`, `CashDeclarationForm.jsx`, `DeclarationMethodRow.jsx`, `DeclarationCauseFields.jsx` y `CashCloseNotReady.jsx` (del 70p_fix).
- El cliente es `src/services/cashCloseClient.js`.
- El panel de movimientos del dueño es `src/components/cashclose/CashMovementsPanel.jsx`.
- Pedidos Ya aparece también en `CashCloseManualForm.jsx`, `CashCloseReviewForm.jsx`, `CashCloseDetail.jsx`, `CashCloseClosedActions.jsx` y `cashConfigClient.js`. Esas pantallas son del dueño y **no se cambian**.

**Lee primero:**
- `docs/ualdo-brand.md`
- `docs/briefs/70p_pwa-cierre-de-caja-a-ciegas.md` y `docs/briefs/70p_fix_cierre-sin-datos-y-dialogo-de-carnes.md`
- `src/components/cashclose/declaration/*`, `src/services/cashCloseClient.js` y `src/components/cashclose/CashMovementsPanel.jsx` (para reutilizar estilos y el cliente de movimientos, si existe)

## Objetivo

1. **Grupos.** "Mi cierre de caja" pide, en este orden:
   1. Efectivo contado
   2. Tarjetas
   3. Transferencias
   4. Decoración
   5. Propinas

   Pedidos Ya ya no aparece. Todo sigue a ciegas.
2. **Salidas de caja.** El jefe ve una sección "Lo que salió de la caja hoy". Desde ahí registra gastos, caja chica, adelantos y el depósito, y anula los suyos mientras el cierre está abierto.

## Requerimientos

1. **Formulario.**
   - `CashDeclarationForm` muestra los grupos tal como vienen en `medios`, con su etiqueta. El grupo `decoracion` se etiqueta "Decoración", con la ayuda "Lo cobrado por decoración (efectivo, tarjeta y transferencia)".
   - No hay ningún texto fijo con Pedidos Ya.
   - Agrega el campo **Propinas**, obligatorio y con 0 permitido, con la ayuda "El total de propinas del día, en efectivo y en vouchers". Va en el payload como `propinas`, con el mismo formato que `efectivo_contado`.
   - Mantén la línea de ayuda del 70p y el recuento a ciegas.
2. **Salidas de caja.** Crea el componente nuevo `CashOutflowsSection.jsx`, de menos de 200 líneas, en la misma carpeta:
   - **Lista.** Muestra cada salida con hora, tipo, a quién, monto y quién la registró. Si no hay salidas: "No registraste salidas de caja hoy."
   - **Agregar.** El botón pastilla secundario "Agregar salida" abre `CashOutflowDialog.jsx` (con portal y `zIndex` mayor que 100, como el diálogo de Carnes del 70p_fix). Campos:

     | Campo | Regla |
     |---|---|
     | Tipo | Gasto en efectivo, Reposición de caja chica, Gasto de caja chica, A justificar en compras, Adelanto de personal, Depósito |
     | A quién | Obligatorio según el tipo (`requiresCounterparty` del motor); el error 422 se muestra en su campo |
     | Monto | Obligatorio, mayor que 0 |
     | Nota | Opcional, hasta 200 caracteres |

     Envía un `client_uuid` que se reutiliza si se reintenta el mismo envío.
   - **Anular.** Las salidas con `es_mio` y el cierre abierto tienen el botón "Anular", con confirmación.
   - **Día cerrado.** Con el cierre `cerrado` o `revision`, la sección es solo de lectura.
   - **Al registrar o anular,** se recarga la declaración.
3. **Cliente.** En `cashCloseClient.js`, `submitDeclaration` valida `propinas` igual que `efectivo_contado`. Usa las funciones de movimientos que ya existan. Si no existen, agrega `createCashOutflow` y `voidCashOutflow` con normalizadores puros.
4. **Resumen.** En el resumen del cierre enviado (`CashDeclarationView`), muestra también las propinas declaradas y el total de salidas registradas.
5. **Chat.** No hace falta tocar la pantalla del chat: los cambios del chat están en el motor.

## Restricciones técnicas

- CERO EMOJIS, sin excepción: ni en interfaz, textos, código, comentarios, logs, consola, commits, docs, tests, datos semilla o nombres de archivo. Iconos solo en SVG (lucide-react).
- No quites tildes de ningún texto existente.
- Marca: sigue estrictamente `docs/ualdo-brand.md` (variables CSS, Poppins, botones pastilla, tono cercano en "tú").
- A ciegas: no muestres esperado, diferencias ni propinas de RunFood, aunque el motor las envíe.
- Componentes de menos de 200 líneas, funciones de menos de 50, estado inmutable. No agregues dependencias. No toques las pantallas del dueño.

## Tests

- `cashCloseClient.test.js`:
  - `submitDeclaration` exige `propinas` y acepta 0;
  - normalización de `salidas`;
  - crear y anular salidas.
- `CashDeclaration.test.jsx`:
  - no aparece "Pedidos Ya";
  - aparecen Decoración y Propinas;
  - el payload lleva `propinas`;
  - el resumen muestra propinas y salidas.
- `CashOutflowsSection.test.jsx`:
  - lista y lista vacía;
  - "Anular" solo en las salidas propias con el cierre abierto;
  - solo lectura con el cierre cerrado.
- `CashOutflowDialog.test.jsx`:
  - se monta en `document.body`;
  - errores 422 en su campo;
  - el mismo uuid en un reintento.

## Verificación final

```bash
npm run lint
npm test
npm run build
```

Pega la salida real en el resumen.

## Criterios de aceptación

- [ ] "Mi cierre de caja" pide efectivo, tarjetas, transferencias, decoración y propinas, sin Pedidos Ya.
- [ ] El jefe registra y anula sus salidas de caja del día, y ve la lista.
- [ ] Todo sigue a ciegas.
- [ ] Sin emojis, sin tildes perdidas y con la marca aplicada.
- [ ] Lint sin errores, todos los tests pasan y el build funciona.
