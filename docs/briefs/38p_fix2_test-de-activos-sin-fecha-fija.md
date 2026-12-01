# Brief 38p_fix2: el test del conteo de activos no depende del mes en curso

## Contexto

**Repo:** `C:\laragon\www\UALDO`. Es la PWA, hecha con React 18 y Vite; los tests usan Vitest y Testing Library.

**Rama:** `feat/pwa-carnes-de-cocina`, en un commit aparte del 67p. Antes, commitea por separado los cambios del 67p que siguen sin commit: `src/services/notificationRoutes.js` y su test. Usa este mensaje: `feat(pwa): aviso de Carnes de cocina abre la pestaña en su fecha (Brief 67p)`. No hagas push.

**Construye:** el usuario (Antigravity). **Audita:** Claude.

## Hallazgo

**MEDIUM 1. Test con fecha fija que caduca.** En `src/components/assets/__tests__/AssetCount.test.jsx`, el test "el 409 con data.id abre el conteo existente sin mostrar error" espera `createAssetCount('lounge', '2026-11')`. La pantalla usa el mes en curso, así que desde el 2026-12-01 el test falla en todas las ramas. Las líneas 44, 55 y 140 también tienen `'2026-11'` fijo.

## Requerimientos

1. En ese archivo, fija el reloj al principio de cada test o del `describe` con `vi.useFakeTimers({ toFake: ['Date'] })` y `vi.setSystemTime(new Date('2026-11-15T12:00:00'))`, y restáuralo en `afterEach` con `vi.useRealTimers()`. Así `'2026-11'` vuelve a ser el mes en curso.
   - Usa `toFake: ['Date']` para no congelar los `setTimeout` de `waitFor`.
2. Busca en `src` otros tests con un mes o una fecha fija comparados contra el día de hoy: `grep -rn "'2026-1[0-2]'" src --include=*.test.*`. Si alguno depende de la fecha actual, aplícale lo mismo. No toques los que pasan una fecha explícita a la función que prueban.
3. No cambies código de producción.

## Restricciones técnicas

- CERO EMOJIS, sin excepción: ni en interfaz, textos, código, comentarios, logs, consola, commits, docs, tests, datos semilla o nombres de archivo.
- Conserva las tildes.
- Sin dependencias nuevas. No toques archivos fuera del alcance.

## Verificación final

```bash
npx vitest run src/components/assets/__tests__/AssetCount.test.jsx
npm test
npm run lint
```

Pega la salida real en el resumen.

## Criterios de aceptación

- [ ] El 67p queda en su propio commit.
- [ ] `AssetCount.test.jsx` pasa en cualquier fecha.
- [ ] `npm test` sin fallas en `feat/pwa-carnes-de-cocina`.
