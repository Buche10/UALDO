# Brief 75p: en la pestaña Caja el jefe declara el cierre aunque RunFood no haya cerrado

## Contexto

PWA React/Vite/Capacitor (`UALDO`). Lee primero `docs/ualdo-brand.md` y estos archivos:

- `src/components/cashclose/declaration/CashDeclarationView.jsx`
- `src/components/cashclose/declaration/CashDeclarationForm.jsx`
- `src/components/cashclose/declaration/declarationHelpers.js`
- `src/services/cashCloseClient.js`

Hoy, si el motor responde 404 al pedir la declaración, `getDeclaration` devuelve `notReady: true`
(`cashCloseClient.js`, cerca de la línea 302). Entonces `CashDeclarationView` muestra `CashCloseNotReady`
("La caja de este día todavía no llega de RunFood") y no deja declarar.

El motor (Brief 80) cambia así:

- `GET /restaurant/cash-close/{fecha}/declaracion` responde 200 aunque RunFood no haya cerrado, con un
  campo nuevo `runfood_recibido` (booleano), `estado: 'borrador'`, `a_ciegas: true` y los cuatro grupos.
- `PUT` sin RunFood guarda y responde `status: 'esperando_runfood'` con el mensaje
  "Guardé tu conteo. Ualdo lo compara cuando llegue el cierre de RunFood."
- El jefe puede volver a declarar mientras siga esperando, y su conteo se reemplaza.
- Cuando RunFood llega y el conteo no cuadra, el jefe recibe un aviso `cierre_caja` que ya abre la pestaña Caja.

## Objetivo

El jefe ve el formulario y declara en cuanto termina de contar. Si RunFood no cerró, la app lo dice
claramente y deja corregir hasta que llegue.

## Requerimientos

1. `cashCloseClient.js`:
   - normaliza `runfood_recibido` (por defecto `true` si no viene, por compatibilidad con motores viejos);
   - en el resultado de declarar, reconoce `status: 'esperando_runfood'` y conserva su `message`.
   - Mantén el manejo actual del 404 como respaldo para un motor viejo.
2. `CashDeclarationView.jsx`, con la declaración cargada y `runfood_recibido === false`:
   - muestra el formulario normal (a ciegas) y "Lo que salió de la caja hoy";
   - encima del formulario, un aviso `DeclarationNotice` tono `warning`: "RunFood todavía no cierra la caja.
     Puedes declarar ahora: Ualdo compara tu conteo cuando llegue.";
   - la insignia de fecha sigue en "Esperando a RunFood" (`getDeclarationBadge('esperando_runfood')`).
3. Si el jefe ya declaró y sigue esperando a RunFood:
   - muestra lo que declaró, en los mismos campos;
   - botón "Corregir conteo" (pastilla secundaria) para editar y reenviar;
   - texto "Ya enviaste tu conteo. Ualdo lo compara cuando llegue el cierre de RunFood."
4. Al enviar con resultado `esperando_runfood`, muestra el mensaje del motor y recarga la declaración.
5. Con `runfood_recibido === true`, todo sigue como hoy.
6. El recuadro de caja chica (`PettyCashPanel`) no cambia y sigue arriba.

## Restricciones técnicas

- CERO EMOJIS, sin excepción: ni en interfaz, textos, código, comentarios, logs, consola, commits, docs,
  tests o nombres de archivo. Iconos solo con `lucide-react`.
- Marca: `docs/ualdo-brand.md`, con colores por variables CSS, Poppins, botones pastilla y tono cercano con tuteo.
- Respeta las tildes del español en todo texto nuevo o editado.
- Nunca muestres lo esperado ni totales mientras el cierre esté a ciegas.
- Sigue las convenciones del repo: estilos en línea con variables CSS y componentes pequeños.
  Si `CashDeclarationView.jsx` pasa de 250 líneas, extrae el bloque de espera a un componente propio.
- Funciones de menos de 50 líneas, inmutabilidad y errores capturados con mensaje claro.
- No añadas dependencias. No toques archivos fuera del alcance.

## Tests

- `src/services/__tests__/cashCloseClient.test.js`: `runfood_recibido` falso, verdadero y ausente;
  resultado `esperando_runfood`.
- `src/components/cashclose/declaration/__tests__/CashDeclaration.test.jsx`:
  1. sin RunFood se ve el formulario con el aviso y se puede enviar;
  2. tras enviar sale el mensaje de espera y "Corregir conteo";
  3. "Corregir conteo" vuelve a abrir el formulario con lo declarado;
  4. con un 404 (motor viejo) sigue saliendo "La caja de este día todavía no llega de RunFood";
  5. con RunFood recibido no cambia nada.

## Verificación final

```
npm run lint
npx vitest run src/services/__tests__/cashCloseClient.test.js src/components/cashclose
npm test
npm run build
```

## Criterios de aceptación

- [ ] El jefe declara hoy sin que RunFood haya cerrado y ve el mensaje de espera.
- [ ] Puede corregir el conteo mientras espera.
- [ ] Nada de lo esperado se muestra a ciegas.
- [ ] Con un motor viejo, el comportamiento es el de antes.
- [ ] Lint sin errores, todos los tests en verde y build bien. Sin emojis y sin tildes perdidas.
