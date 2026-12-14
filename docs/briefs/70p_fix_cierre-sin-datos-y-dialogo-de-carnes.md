# Brief 70p_fix: Cierre de caja sin datos de RunFood y diálogo de Carnes tapado

## Contexto

**Repo:** `C:\laragon\www\UALDO` (PWA: React + Vite, Vitest, Capacitor para el APK). Crea la rama `fix/cierre-sin-datos-y-dialogo-carnes` desde `main` (hoy en `0f32ee7` o posterior). No toques el motor (`UaldoBusiness`).

**Construye:** el usuario (Antigravity). **Audita:** Claude.

**Por qué.** El 2026-12-14, en el local, aparecieron dos fallos.

1. **"Mi cierre de caja" muestra un error 404 en el día de hoy.**
   - **Causa en el motor.** El cierre de un día existe solo cuando el agente del local envía la caja de ese día. El agente la envía cuando la caja ya está cerrada en RunFood (`UaldoBusiness/agent/cash/runner.js:76-91`). Hasta entonces, `GET /api/v1/restaurant/cash-close/{fecha}/declaracion` responde `404` (`CashCloseController::declaracion`, línea 143). Es un comportamiento correcto del motor.
   - **Fallo en la PWA.** `CashDeclarationView.jsx` (líneas 42 a 49) muestra el error genérico, y el jefe de salón no sabe qué hacer.
2. **En Carnes, el botón "Registrar" del diálogo "Sacar de bodega" queda tapado por la barra inferior.**
   - El diálogo usa `zIndex: 50` (`KitchenMeatWithdrawDialog.jsx:80`) y la barra `.bottom-nav` usa `z-index: 100` (`src/styles/main.css:297`).
   - Con el teclado abierto, el final del diálogo queda debajo de la barra y no se puede tocar.

**Lee primero:**
- `docs/ualdo-brand.md`
- `src/components/cashclose/declaration/CashDeclarationView.jsx`
- `src/services/cashCloseClient.js` (`getDeclaration`)
- `src/components/kitchenMeat/KitchenMeatWithdrawDialog.jsx`
- `src/components/sales/RunfoodStaffAliases.jsx` (ya usa `createPortal`)
- `src/styles/main.css` (`.bottom-nav`)

## Objetivo

1. Si el cierre del día todavía no existe, el jefe de salón ve un mensaje claro que le dice qué hacer, en lugar de un error.
2. El diálogo "Sacar de bodega" queda siempre por encima de la barra inferior, y su botón "Registrar" se puede tocar, también con el teclado abierto.

## Requerimientos

1. **Cierre sin datos.**
   - En `cashCloseClient.js`, `getDeclaration` devuelve `{ ok: false, status: 404, notReady: true }` cuando el motor responde `404`. Los demás errores no cambian.
   - En `CashDeclarationView.jsx`, si `notReady` es verdadero, no muestres la caja de error roja. Muestra una tarjeta informativa (estilo `glass-card`, ícono SVG de lucide `Clock`) con este texto:
     - Título: "La caja de este día todavía no llega de RunFood"
     - Cuerpo: "Primero cierra la caja en RunFood. Ualdo la recibe a los pocos minutos y aquí podrás declarar lo que contaste."
     - Un botón pastilla secundario "Revisar de nuevo", que vuelve a pedir la declaración.
   - El selector Hoy y Ayer sigue visible, para que pueda cambiar al día anterior.
2. **Diálogo de Carnes.**
   - Monta `KitchenMeatWithdrawDialog` con `createPortal(..., document.body)`, igual que `RunfoodStaffAliases.jsx`.
   - Usa un `zIndex` mayor que el de `.bottom-nav` (por ejemplo, 200).
   - El contenedor interno usa `maxHeight: 'calc(100dvh - 32px)'` y `paddingBottom: 'calc(var(--safe-bottom) + 20px)'`, para que el botón quede visible con el teclado abierto.
   - El botón "Registrar" queda fijo al final del diálogo (`position: sticky; bottom: 0`, con el fondo de la tarjeta), así se ve sin tener que desplazar toda la lista de cortes.
3. Revisa los demás diálogos de `src/components/kitchenMeat/`. Si alguno tiene el mismo `zIndex: 50` sin portal, aplícale el mismo arreglo.

## Restricciones técnicas

- CERO EMOJIS, sin excepción: ni en interfaz, textos, código, comentarios, logs, consola, commits, docs, tests, datos semilla o nombres de archivo. Iconos solo en SVG.
- No quites tildes de ningún texto existente.
- Marca: sigue `docs/ualdo-brand.md` (variables CSS, Poppins, botones pastilla, tono cercano en "tú").
- No muestres montos esperados ni diferencias: mantén el conteo a ciegas del Brief 70p.
- Funciones de menos de 50 líneas y componentes de menos de 200. No agregues dependencias. No toques archivos fuera del alcance.

## Tests

- `cashCloseClient.test.js`: un `404` devuelve `notReady: true`; un `500` no.
- `CashDeclarationView.test.jsx`:
  - con `notReady` se muestra el mensaje de RunFood y no la caja de error;
  - "Revisar de nuevo" vuelve a llamar a `getDeclaration`;
  - el selector Hoy y Ayer sigue visible.
- `KitchenMeatWithdrawDialog.test.jsx`:
  - el diálogo se monta en `document.body`;
  - su `zIndex` es mayor que 100;
  - el botón "Registrar" sigue en el documento y se puede tocar.

## Verificación final

```bash
npm run lint
npm test
npm run build
```

Pega la salida real en el resumen.

## Criterios de aceptación

- [ ] Con el cierre de hoy sin datos de RunFood, "Mi cierre de caja" muestra el mensaje para cerrar la caja en RunFood, sin error 404.
- [ ] El diálogo "Sacar de bodega" queda por encima de la barra inferior y "Registrar" se puede tocar con el teclado abierto.
- [ ] Sin emojis, sin tildes perdidas y con la marca aplicada.
- [ ] Lint sin errores, todos los tests pasan y el build funciona.
