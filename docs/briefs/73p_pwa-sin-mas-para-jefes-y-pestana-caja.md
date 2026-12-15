# Brief 73p: Sin "Más" para jefes y empleados, pestaña Caja para el jefe de salón

## Contexto

**Repo:** `C:\laragon\www\UALDO` (PWA: React + Vite + Capacitor, Vitest). Se distribuye como APK. Rama nueva desde `main` (`b13f001`, versión 1.4.2): `feat/pwa-sin-mas-para-jefes`.

**Construye:** el usuario (Antigravity). **Audita:** Claude.

**Depende de:**
- Brief 76 del motor (planilla de carnes, permisos `meat.sheet.fill` y `meat.kitchen.expected`).
- Brief 78 del motor (`docs/briefs/78_inventario-de-carnes-por-persona.md` en UaldoBusiness): permiso `meat.inventory.view`, que se da por persona.

**Por qué.** El 2026-12-15 la dueña pidió:
1. Quitar la pestaña "Más" a todos menos a la dueña y la administración. Jefes y empleados trabajan con el chat de Ualdo.
2. Que el jefe de salón conserve solo su cierre de caja, en una pestaña propia.
3. Que cuatro personas vean el inventario de carnes además de la cocina. El motor se lo da con `meat.inventory.view` (Brief 78).

**Estado actual:**
- `src/components/BottomNav.jsx` (`buildTabs`): pestañas Ualdo, Carnes si tiene `meat.kitchen.view`, Más si `canOpenMoreMenu(user)` y Ajustes.
- `src/services/permissions.js`:
  - `canOpenMoreMenu` es `!isFrontlineEmployee(user)`, así que hoy jefes, dueño y administración ven Más.
  - Cargos en `ROLES`: `owner`, `admin`, `kitchen_head`, `lounge_head`, `kitchen_staff`, `lounge_staff`, `staff`.
- `src/App.jsx`:
  - `canViewMeat` y `canOpenMore` devuelven a Ualdo si se pierde el permiso con la pestaña abierta (líneas 119 a 152);
  - renderiza las pestañas desde la línea 221.
- `src/components/kitchenMeat/KitchenMeatView.jsx`:
  - pestañas internas Planilla (`meat.sheet.fill`), Control e Historial (`meat.kitchen.expected`);
  - sin ninguno de esos permisos dice "No tienes permiso para ver las carnes de cocina.".
  - Anular llegadas en la planilla depende de `meat.kitchen.expected` (`sheet/KitchenMeatSheet.jsx:29`).
- `src/services/notificationRoutes.js`:
  - `'cierre_caja'` lleva a Más, subvista `cash_declaration` para el jefe (`cash.register` sin `cash.review`) o `cashclose` para la dueña;
  - `resolveNotificationRoute` manda al chat solo al personal de base (`isFrontlineEmployee`).
- `src/components/cashclose/declaration/CashDeclarationView.jsx`: "Mi cierre de caja"; `onBack` es opcional.

**Lee primero:**
- `docs/briefs/69p_*.md` (empleados solo chat);
- `docs/briefs/71p_pwa-planilla-de-carnes.md`;
- `src/components/BottomNav.jsx`, `src/services/permissions.js`, `src/App.jsx`, `src/services/notificationRoutes.js`, `src/components/kitchenMeat/KitchenMeatView.jsx` y sus tests;
- `docs/ualdo-brand.md`.

## Objetivo

1. Solo la dueña y la administración ven "Más".
2. El jefe de salón ve una pestaña "Caja" con su cierre de caja.
3. Carnes aparece para la cocina por su cargo y para quien tenga `meat.inventory.view`. Esas personas ven Control e Historial en solo lectura.

## Requerimientos

1. **Permisos en `src/services/permissions.js`.**
   - Agrega `MEAT_INVENTORY_VIEW: 'meat.inventory.view'` a `ABILITIES`.
   - `canOpenMoreMenu(user)`: `true` solo si `capabilities.is_owner` o el cargo (`capabilities.role` o `role`) es `owner` o `admin`. Cualquier otro cargo, uno desconocido o `null` da `false`.
   - `canOpenCashTab(user)` (nueva): `true` solo si el cargo es `lounge_head`, tiene `cash.register` y no tiene `cash.review`.
   - `canOpenMeatTab(user)` (nueva): `true` si tiene alguno de `meat.sheet.fill`, `meat.kitchen.expected` o `meat.inventory.view`.
   - `canSeeMeatControl(user)` (nueva): `true` con `meat.kitchen.expected` o `meat.inventory.view`.
   - Las cuatro son funciones puras con JSDoc. `isFrontlineEmployee` queda como está.
2. **Barra inferior (`BottomNav.jsx`).** Orden: Ualdo, Carnes (si `canOpenMeatTab`), Caja (si `canOpenCashTab`), Más (si `canOpenMoreMenu`), Ajustes.
   - Caja: `{ id: 'caja', label: 'Caja', icon: Wallet }`, con el icono `Wallet` de `lucide-react` (ya es dependencia).
   - Actualiza el comentario de `buildTabs`.
3. **`App.jsx`.**
   - `canViewMeat` usa `canOpenMeatTab`.
   - Nueva pestaña `activeTab === 'caja' && canOpenCash`: renderiza `<CashDeclarationView />` sin `onBack`.
   - Si el usuario pierde `canOpenCashTab` con Caja abierta, vuelve a Ualdo, como ya pasa con Carnes y Más.
   - La lógica de Más no cambia: ahora `canOpenMoreMenu` ya deja fuera a jefes y empleados.
4. **Carnes (`KitchenMeatView.jsx`).**
   - `canExpect` pasa a ser `canSeeMeatControl(user)` para mostrar Control e Historial y para la pestaña inicial.
   - Anular llegadas sigue exigiendo `meat.kitchen.expected` (`KitchenMeatSheet.jsx`, sin cambios). Quien solo tiene `meat.inventory.view` ve Control e Historial y no ve Planilla, salvo que su cargo le dé `meat.sheet.fill`.
5. **Avisos (`notificationRoutes.js`).**
   - En `resolveNotificationRoute`, si el destino es `'mas'` y el usuario no puede abrir Más (`!canOpenMoreMenu`), entonces:
     - `'cierre_caja'` abre la pestaña `'caja'` cuando `canOpenCashTab` es `true`;
     - todo lo demás abre el chat (`{ tab: 'ualdo', params: {} }`).
   - `'carnes_cocina'` abre Carnes solo si `canOpenMeatTab`; si no, abre el chat.
   - Actualiza el comentario de la lista blanca.
6. **Textos.** La pestaña se llama "Caja". No cambies textos existentes.

## Restricciones técnicas

- CERO EMOJIS, sin excepción: ni en interfaz, textos, código, comentarios, logs, consola, commits, docs, tests, datos semilla o nombres de archivo. Iconos solo en SVG (`lucide-react`).
- No quites tildes de ningún texto existente.
- Marca: sigue `docs/ualdo-brand.md`.
- La barra solo ordena la pantalla: los permisos los decide el motor. No muestres en la app nada que el motor no permita.
- Funciones puras para las reglas de permisos, sin leer almacenamiento.
- Componentes de menos de 200 líneas. `App.jsx` no debe crecer más de lo necesario.
- No agregues dependencias. No toques archivos fuera de `src/components/BottomNav.jsx`, `src/App.jsx`, `src/services/permissions.js`, `src/services/notificationRoutes.js`, `src/components/kitchenMeat/KitchenMeatView.jsx` y sus tests.
- No subas la versión de la APK en este brief.

## Tests

- **`permissions` (tests existentes de `src/services/__tests__/`):**
  - `canOpenMoreMenu`: `true` para dueño (`is_owner`) y administración; `false` para `kitchen_head`, `lounge_head`, `kitchen_staff`, `lounge_staff`, `staff`, un cargo desconocido y `null`.
  - `canOpenCashTab`: `true` solo para `lounge_head` con `cash.register` y sin `cash.review`. `false` para la dueña, el jefe de cocina y `lounge_staff`.
  - `canOpenMeatTab` y `canSeeMeatControl`, con cada permiso.
- **`BottomNav`:**
  - jefe de salón: Ualdo, Caja, Ajustes;
  - jefe de cocina: Ualdo, Carnes, Ajustes;
  - personal de salón con `meat.inventory.view`: Ualdo, Carnes, Ajustes;
  - dueña: Ualdo, Carnes, Más, Ajustes.
- **`App`:** la pestaña Caja muestra "Mi cierre de caja"; si se pierde el permiso con Caja abierta, vuelve a Ualdo.
- **`KitchenMeatView`:** con solo `meat.inventory.view` se ven Control e Historial, no Planilla, y no aparece el botón de anular.
- **`notificationRoutes`:**
  - `'cierre_caja'` para el jefe de salón abre `'caja'`;
  - para la dueña abre Más (`cashclose`);
  - `'inventario'` para el jefe de cocina abre el chat;
  - `'carnes_cocina'` sin permiso de Carnes abre el chat.

## Verificación final

```bash
npm run lint
npx vitest run src/components/__tests__ src/services/__tests__ src/components/kitchenMeat
npm test
npm run build
```

Pega la salida real en el resumen.

## Criterios de aceptación

- [ ] Solo la dueña y la administración ven "Más".
- [ ] El jefe de salón ve "Caja" con su cierre de caja, y los avisos del cierre lo llevan ahí.
- [ ] Carnes aparece para la cocina y para quien tenga `meat.inventory.view`; este último ve Control e Historial sin anular.
- [ ] Los avisos que iban a Más llevan al chat a quien ya no tiene Más.
- [ ] Sin emojis y sin tildes perdidas.
- [ ] Lint sin errores, todos los tests en verde y build bien.
