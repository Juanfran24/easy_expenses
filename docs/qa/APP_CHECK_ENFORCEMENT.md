# Plan de enforcement de App Check

Documento operativo de **S-03.3**. App Check protege contra tráfico que no
viene de la app real (bots, clientes falsificados, llamadas directas a la API
con la `apiKey` pública) — complementa a Firestore Security Rules, no las
reemplaza (una petición puede tener un token de App Check válido y aun así
violar las reglas si no es el dueño del documento, y viceversa).

## 1. Estado actual verificado (2026-08-12)

| Entorno | App Check para Firestore | Cómo se verificó |
| --- | --- | --- |
| **Local (emulador)** | No aplica | El Firestore Emulator Suite no aplica App Check; las pruebas de `test:rules` (S-03.2) no lo necesitan. |
| **Staging** (`easy-expenses-staging`) | **Unenforced (modo monitor)** desde 2026-08-12T00:52:14Z | `firebase appcheck:services:set firestore unenforced --project easy-expenses-staging`, confirmado con `firebase appcheck:services:list` (columna Enforcement = `Unenforced`). |
| **Producción** (`easy-expenses-api`) | `Off` — sin tocar | No se modificó nada en el proyecto real en esta sesión, por la prohibición permanente del §4 de las instrucciones de sesión. |

**Lo que "modo monitor" significa hoy en la práctica**: el backend de
Firestore en staging ya está configurado para contar peticiones sin token de
App Check en vez de ignorarlas, pero **la app todavía no envía ningún token**
— no hay SDK de App Check integrado en el cliente (ver §2). Hasta que eso
exista, el panel de métricas de App Check en la consola de staging mostrará
0% de tráfico verificado, que es el estado esperado, no un error.

## 2. Lo que falta a propósito (fuera de alcance de S-03.3)

Integrar el SDK de App Check en el cliente es un trabajo aparte, con peso
propio, que no se hizo en esta sesión:

- Esta app es Expo/React Native con **New Architecture**, no Firebase Web. El
  paquete `firebase/app-check` (JS puro, pensado para web con reCAPTCHA) no
  sirve tal cual para builds nativos de Android/iOS — hace falta un proveedor
  nativo: **Play Integrity API** en Android, **DeviceCheck/App Attest** en
  iOS. Esto normalmente implica adoptar `@react-native-firebase/app-check` (o
  equivalente), que es un módulo nativo: requiere rebuild, vinculación con
  Play Console (Android) y probablemente App Store Connect (iOS), y prueba en
  dispositivo real — no se puede hacer a ciegas sin un dispositivo/build
  delante.
- Por eso esta sesión se limita al lado del **backend** (activar App Check
  para el servicio en modo monitor, versionar el plan) y dejar la integración
  de cliente como un ítem de trabajo futuro explícito, candidato natural para
  una sesión propia antes de **PR-13 (preparación Play Store)**, cuando de
  todas formas hay que tocar builds nativos de release.

## 3. Plan de enforcement por entorno

1. **Staging, ahora**: modo monitor activo (§1). Próximo paso, cuando exista
   integración de cliente: dejarlo correr unos días/semanas viendo el panel
   de métricas de App Check en la consola (`Verified` vs. `Unverified`
   requests) para confirmar que el tráfico legítimo de la app de staging se
   marca `Verified` de forma consistente, antes de pasar a enforcement real.
2. **Staging, enforcement**: una vez el panel confirme tráfico verificado
   estable (sin falsos negativos que bloquearían la propia app), cambiar
   Firestore a `Enforced` en staging con
   `firebase appcheck:services:set firestore enforced --project easy-expenses-staging`
   y volver a correr el guion de smoke test manual de la app contra staging
   para confirmar que sigue funcionando con enforcement real activado.
3. **Producción**: **no se toca sin aprobación explícita** (prohibición
   permanente, no específica de App Check). Cuando llegue el momento, el
   mismo camino que staging: modo monitor primero, ventana de observación,
   enforcement después — nunca enforcement directo en el primer paso, porque
   cualquier build de la app ya instalada en un dispositivo de un usuario
   real que no tenga el SDK de App Check integrado dejaría de poder leer o
   escribir datos en cuanto se active.
4. **Servicios distintos de Firestore** (`auth`, `database`, `storage`,
   `dataconnect`, `ailogic`): quedan en `Off`, sin tocar — fuera del alcance
   de PR-03, que es específicamente sobre Firestore. Si una sesión futura
   activa Cloud Storage o Functions, debe decidir su propio plan de App Check
   en ese momento, no heredar este documento sin revisarlo.

## 4. Riesgo activo documentado

Mientras el SDK de cliente no exista, App Check en modo monitor es
puramente informativo — no reduce ningún riesgo real todavía, solo dejó la
infraestructura de backend lista para cuando sí exista. El riesgo que
Firestore Security Rules (S-03.2) sí cubre — que un usuario autenticado
manipule el cliente para leer/escribir datos de otro — es independiente de
App Check y ya está mitigado y probado (ver `test/firestore-rules/`).
