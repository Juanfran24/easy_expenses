# Platario

![Platario: lo que entra, lo que sale y lo que viene](docs/tienda/graficos/destacado-1024x500.png)

**Platario es una app móvil para llevar las cuentas del día a día.** Responde tres preguntas: cuánto tienes, en qué se te va y qué te falta por pagar.

Registras tus ingresos, gastos y transferencias, y la app los convierte en saldos por cuenta, un resumen del mes y reportes por categoría. También te recuerda los pagos que se acercan, te avisa cuando un presupuesto está por agotarse y te muestra cuánto falta para una meta de ahorro.

- **Tus cuentas en un solo lugar:** banco, efectivo y ahorros, con el saldo de cada una.
- **Pagos programados:** una vez o cada semana, mes o año, con recordatorio.
- **Presupuestos y metas:** cuánto te queda en cada categoría y cuánto aportar al mes para llegar a tiempo.
- **Reportes y Excel:** en qué se fue el mes, comparado con los anteriores, y tus movimientos en un archivo.
- **Espacios compartidos:** cuentas de la casa, un viaje o un negocio, separadas de las personales y con permisos por persona.
- **Detección de movimientos (Android):** si la activas, propone registros a partir de los avisos de tu banco. Tú confirmas cada uno, y el texto del aviso no sale del teléfono.

<table>
  <tr>
    <td width="33%"><img src="docs/tienda/graficos/captura-1.png" alt="Inicio: saldo en cuentas, acciones rápidas y resumen del mes"></td>
    <td width="33%"><img src="docs/tienda/graficos/captura-2.png" alt="Plan: pagos vencidos y próximos"></td>
    <td width="33%"><img src="docs/tienda/graficos/captura-3.png" alt="Reportes: ingresos y gastos por mes y gasto por categoría"></td>
  </tr>
  <tr>
    <td width="33%"><img src="docs/tienda/graficos/captura-4.png" alt="Presupuestos: cuánto queda en cada categoría"></td>
    <td width="33%"><img src="docs/tienda/graficos/captura-5.png" alt="Metas: avance y aporte mensual de una meta de ahorro"></td>
    <td width="33%"><img src="docs/tienda/graficos/captura-6.png" alt="Espacio compartido: personas y permisos"></td>
  </tr>
</table>

*Las capturas usan datos inventados.*

Platario, antes Easy Expenses, es un **side project** desarrollado con apoyo de **agentes de IA**. La intención es llevar una app real desde la idea hasta la tienda: los agentes ayudan a diseñar, programar, probar y revisar, y una persona toma las decisiones y aprueba cada paso.

## Estado actual

*Actualizado el 26 de diciembre de 2026 · versión 2.0.0.*

**Platario todavía no está en Google Play.** La app funciona en Android y se prueba en emulador, en un teléfono físico y en un entorno de staging. El siguiente paso es la prueba interna y después una prueba cerrada en Google Play. iOS vendrá después: aún no se ha certificado.

Cada persona tiene un espacio **Personal** y, si los necesita, **otros espacios** para su casa, un viaje o un negocio.

### Qué incluye

**Finanzas**

- **Inicio:** saldo de las cuentas, resumen del mes, pagos próximos o vencidos, presupuestos en riesgo, últimos movimientos y meta prioritaria.
- **Cuentas y movimientos:** saldos por cuenta, transferencias propias, ingresos y gastos por categoría, búsqueda y filtros.
- **Plan:** pagos puntuales o recurrentes con recordatorios, presupuestos mensuales y metas de ahorro con sus aportes y el aporte mensual sugerido.
- **Reportes:** ingresos y gastos por mes, gasto por categoría y comparación con lo presupuestado.
- **Exportar a Excel:** movimientos de un mes, un año o un rango de fechas, con totales por categoría y el saldo de cada cuenta al cierre.

**Otros espacios**

- Finanzas separadas de las personales, para uso propio o compartido, con invitaciones por código y tres roles: el **propietario** administra a los integrantes y puede transferir la propiedad, el **editor** gestiona las finanzas y el **lector** solo consulta.

**Detección de movimientos bancarios (Android, opcional)**

- Lee las notificaciones de los bancos que la persona elige y propone movimientos en **Por revisar**. Nada se registra sin su confirmación.
- El texto del aviso se procesa en el teléfono y no sale de él.
- Admite 10 bancos. Nequi y Nu se comprobaron con avisos reales; los otros ocho aparecen «En pruebas».
- Funciona en el espacio Personal en pesos colombianos. La lectura de SMS está implementada, pero desactivada en la versión pública hasta contar con la aprobación de Google Play.

**Privacidad**

- Botón para **ocultar todos los montos** de la app.
- Autorización de tratamiento de datos al registrarse y **eliminación de la cuenta** desde la app o desde la web.

### Qué falta antes de publicar

- **Google Play:** crear la cuenta de desarrollador, completar las declaraciones y la ficha, y hacer la prueba cerrada. Google exige a las cuentas personales nuevas al menos 12 testers durante 14 días seguidos.
- **Textos legales:** revisión de un abogado y datos definitivos de la política de privacidad.
- **Candidata de publicación:** compilación firmada con la configuración de producción, y Functions desplegadas antes que la app.
- **Bancos «En pruebas»:** confirmarlos con avisos reales durante la prueba cerrada.
- **iOS:** configurar el identificador de la app, compilar y probar en un dispositivo. La detección bancaria no estará disponible allí.

**Previsto para después:** recordar la cuenta y la categoría de cada comercio y registrar movimientos sin conexión. Los gastos divididos entre amigos y las funciones de IA quedan fuera de esta entrega.

La evidencia de cada avance está en [QA](docs/qa/).

## Desarrollo local

La app usa **Expo SDK 57**, **React Native** y **TypeScript**. La navegación usa **React Navigation** (pilas nativas y pestañas); **Firebase Authentication** y **Cloud Firestore** gestionan identidad y datos, **Cloud Functions** resuelve las operaciones de los espacios compartidos, la autorización de datos y la eliminación de cuentas, **TanStack Query** gestiona el estado remoto, **Zustand** el local y **Zod** valida datos en tiempo de ejecución. La lectura de avisos bancarios es un módulo nativo propio en **Kotlin**.

### Instalación y arranque

Usa Node.js 22 (22.13 o posterior dentro de esa rama) y npm.

```bash
git clone https://github.com/Juanfran24/easy_expenses.git
cd easy_expenses
```

El clon abre la rama por defecto. Sitúate en la revisión que quieras probar y ejecuta `npm ci` en la raíz y `npm ci --prefix functions` para las Functions.

#### Firebase local en un emulador Android (AVD)

En una copia de trabajo de pruebas, crea un `.env` no versionado con estos valores sintéticos. No uses credenciales reales ni dejes que otro archivo de entorno o variables exportadas sobrescriban el bloque:

```dotenv
EXPO_PUBLIC_API_KEY=demo-easy-expenses-key
EXPO_PUBLIC_AUTH_DOMAIN=demo-easy-expenses.invalid
EXPO_PUBLIC_PROJECT_ID=demo-easy-expenses
EXPO_PUBLIC_STORAGE_BUCKET=demo-easy-expenses.invalid
EXPO_PUBLIC_MESSAGING_SENDER_ID=000000000000
EXPO_PUBLIC_APP_ID=1:000000000000:web:0000000000000000000000
EXPO_PUBLIC_USE_FIREBASE_EMULATOR=true
EXPO_PUBLIC_FIREBASE_EMULATOR_HOST=10.0.2.2
```

Para registrar una cuenta desde la app hace falta además `EXPO_PUBLIC_PRIVACY_POLICY_URL`, con la dirección `https` de la política. La configuración de cada entorno se explica en [entornos](docs/ENTORNOS.md).

Con JDK 21 o superior en el `PATH`, ejecuta desde la raíz la CLI de Firebase instalada por `npm ci`, con el mismo proyecto demo que en la app:

```bash
node ./node_modules/firebase-tools/lib/bin/firebase.js emulators:start --project demo-easy-expenses --only auth,firestore,functions
```

En otra terminal, arranca Metro con `npm run start -- --dev-client --clear`. Abre en el AVD un build local de desarrollo compatible, sin sesiones guardadas; no uses Expo Go. Para probar autenticación, usa solo correo y contraseña de prueba, no Google.

**Antes de autenticar o escribir**, comprueba que la CLI detectó `demo-easy-expenses` y que Auth, Firestore y Functions están listos en los puertos locales `9099`, `8080` y `5001`. Si Functions no llega a cargar («Timeout after 10000»), arranca la CLI con `FUNCTIONS_DISCOVERY_TIMEOUT=60`. En el depurador de la app, confirma el mismo `projectId` y que se ejecutan **ambas** conexiones de [`src/database/index.ts`](src/database/index.ts): Auth a `http://10.0.2.2:9099` y Firestore a `10.0.2.2:8080`. Arrancar la CLI no confirma que la app use los emuladores. Si no puedes verificar ambos destinos, detente.

Para compilar localmente, `npm run android` requiere el SDK de Android y un AVD o dispositivo; `npm run ios` requiere macOS con Xcode. El arranque de arriba está acotado al AVD: Firebase Emulator Suite escucha en loopback por defecto y cambiar solo a una IP de la LAN no habilita un teléfono físico.

### Verificación

| Comando | Qué comprueba |
| --- | --- |
| `npm run typecheck` | Tipos de TypeScript. |
| `npm run lint:ci` | Reglas de ESLint, sin advertencias permitidas. |
| `npm run test:ci` | Pruebas JS/TS con Jest. |
| `npm run test:web` | La página web de eliminación de cuenta. |
| `npm run test:rules` | Levanta su propio emulador de Firestore (JDK 21 o superior), prueba las reglas y lo detiene. Antes de correrlo, detén la sesión local anterior y deja libre el puerto `8080`. |

Las verificaciones automatizadas no sustituyen las pruebas en dispositivo; registra los resultados de Android e iOS por separado. Los guiones y notas de prueba están en [QA](docs/qa/).

### Dónde empezar en el código

- [`index.js`](index.js) registra la app; [`src/app/index.tsx`](src/app/index.tsx) monta los proveedores y el contenedor de navegación.
- [`src/navigation/`](src/navigation/) define las rutas y [`src/screens/`](src/screens/) contiene las pantallas.
- [`src/features/`](src/features/) organiza los módulos funcionales, [`src/domain/`](src/domain/) contiene la lógica de dominio y [`src/data/`](src/data/) contiene los repositorios y la capa de consultas.
- [`modules/bank-alerts/`](modules/bank-alerts/) es el módulo nativo de Android, [`functions/`](functions/) contiene las Cloud Functions y [`web/`](web/), la página de eliminación de cuenta.

## Documentación del proyecto

- [Plan técnico](docs/PLAN_POTENCIACION_EASY_EXPENSES_DEV.md) y [anexo UI/UX](docs/ANEXO_UI_UX_EASY_EXPENSES_DEV.md).
- [Sesiones técnicas](docs/SESIONES_POTENCIACION_EASY_EXPENSES.md) y [sesiones de UI](docs/SESIONES_UI_EASY_EXPENSES_DEV.md): desglose y evidencia de avances.
- [Diseños y planes por función](docs/superpowers/).
- [Privacidad y tiendas](docs/qa/2026-12-05-privacidad-y-tiendas.md) y [lanzamiento en Android](docs/qa/2026-12-12-road-to-prod-android.md).
- [Decisiones de arquitectura (ADR)](docs/adr/).
- [Publicaciones del repositorio](https://github.com/Juanfran24/easy_expenses/releases).

## Autoría

Creado y desarrollado por **Juan Esteban Franco Estacio** — [LinkedIn](https://www.linkedin.com/in/juanfran24).

Arnol Meneses colaboró en la v1 (2025) — [LinkedIn](https://www.linkedin.com/in/arnol-meneses-782374197).
