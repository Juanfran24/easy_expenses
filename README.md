# Easy Expenses

Easy Expenses es una app móvil para organizar las finanzas del día a día: saber cuánto hay en cada cuenta, en qué se gasta y qué pagos están por vencer. El proyecto nació en el curso de **Computación Móvil** y forma parte de nuestro portafolio profesional.

## Próxima entrega: primera publicación pública de v2

El objetivo es publicar **v2 como única experiencia de la app**, con dos espacios separados: **Personal** y **Hogar**. Es una hoja de ruta, no un anuncio de disponibilidad. Esto no implica que los datos de versiones anteriores ya se hayan migrado o eliminado.

### Personal — implementado, en validación

- **Cuentas y transferencias:** organizar el dinero por cuenta, consultar saldos y transferir entre cuentas propias.
- **Movimientos y categorías:** registrar ingresos y gastos, clasificarlos por categoría y revisar el historial.
- **Plan:** gestionar obligaciones puntuales o recurrentes, consultar vencimientos y registrar pagos; seguir presupuestos y metas de ahorro con sus aportes.
- **Inicio:** ver el saldo de las cuentas, el flujo del periodo, los pagos próximos o vencidos, los presupuestos en riesgo, los últimos movimientos y la meta prioritaria.
- **Reportes:** comparar ingresos y gastos por periodo, explorar el gasto por categoría y contrastarlo con lo presupuestado.

### Hogar — pendiente de completar y obligatorio para publicar

Hogar será el espacio para gestionar finanzas compartidas sin mezclar sus datos con los de Personal. Ya existe la base de espacios y su selector, pero falta implementar la colaboración: invitaciones, membresías y permisos. El **propietario** administrará integrantes y podrá transferir la propiedad, el **editor** gestionará las finanzas del espacio y el **lector** solo podrá consultar. Véanse el [plan de Hogar (PR-11)](docs/PLAN_POTENCIACION_EASY_EXPENSES_DEV.md#pr-11-espacios-familiares) y la [decisión sobre espacios y roles](docs/adr/0005-space-tipos-roles-y-moneda-base.md).

**Fuera de esta entrega:** gastos divididos, liquidaciones entre amigos y funciones de IA.

### Qué falta antes de publicar

- **Integridad de Personal:** evitar cuotas duplicadas al reprogramar o restaurar una recurrencia y garantizar que la obligación y su primera cuota se guarden juntas o no se guarde ninguna. Después de una denegación, reconfirmar el acceso a Reportes con el servidor antes de volver a mostrar datos; la caché no basta. Verificar que el espacio Personal se inicialice correctamente sin duplicados cuando haya arranques concurrentes y cerrar la política de datos legados.
- **Hogar y permisos:** cerrar invitaciones, membresías y roles; definir y probar la transferencia de propiedad, la retención del historial y el borrado. Validar las reglas de Firestore en un entorno de prueba, incluida la separación de datos entre espacios y los permisos por rol.
- **Privacidad y tiendas:** publicar la política de privacidad, implementar la eliminación de cuenta y datos desde la app con reautenticación, ofrecer la URL web de solicitud de eliminación requerida por Google Play y preparar las declaraciones de datos (Data Safety y App Privacy). Véase el [plan de preparación de tiendas (PR-13)](docs/PLAN_POTENCIACION_EASY_EXPENSES_DEV.md#pr-13-preparación-de-tiendas).
- **Android:** completar la certificación interna y hacer una prueba de humo en dispositivo con una compilación firmada, usando una cuenta nueva y otra que ya tenga datos en v2.
- **iOS:** todavía no certificado. Falta configurar la identidad de la app (`ios.bundleIdentifier`) y pasar una prueba de humo en dispositivo físico con una compilación firmada, independiente de la validación de Android.

## Desarrollo local

La app usa **Expo SDK 57**, **React Native** y **TypeScript**. La navegación usa **React Navigation** (pilas nativas y pestañas); **Firebase Authentication** y **Cloud Firestore** gestionan identidad y datos, **TanStack Query** gestiona el estado remoto y **Zod** valida datos en tiempo de ejecución.

### Instalación y arranque

Usa Node.js 22 (22.13 o posterior dentro de esa rama) y npm.

```bash
git clone https://github.com/Juanfran24/easy_expenses.git
cd easy_expenses
```

El clon abre la rama por defecto. Sitúate en la revisión que quieras probar y ejecuta `npm ci`.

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

Con JDK 21 o superior en el `PATH`, ejecuta desde la raíz la CLI de Firebase instalada por `npm ci`, con el mismo proyecto demo que en la app:

```bash
node ./node_modules/firebase-tools/lib/bin/firebase.js emulators:start --project demo-easy-expenses --only auth,firestore
```

En otra terminal, arranca Metro con `npm run start -- --dev-client --clear`. Abre en el AVD un build local de desarrollo compatible, sin sesiones guardadas; no uses Expo Go. Para probar autenticación, usa solo correo y contraseña de prueba, no Google.

**Antes de autenticar o escribir**, comprueba que la CLI detectó `demo-easy-expenses` y que Auth y Firestore están listos en los puertos locales `9099` y `8080`. En el depurador de la app, confirma el mismo `projectId` y que se ejecutan **ambas** conexiones de [`src/database/index.ts`](src/database/index.ts): Auth a `http://10.0.2.2:9099` y Firestore a `10.0.2.2:8080`. Arrancar la CLI no confirma que la app use los emuladores. Si no puedes verificar ambos destinos, detente.

Para compilar localmente, `npm run android` requiere el SDK de Android y un AVD o dispositivo; `npm run ios` requiere macOS con Xcode. El arranque de arriba está acotado al AVD: Firebase Emulator Suite escucha en loopback por defecto y cambiar solo a una IP de la LAN no habilita un teléfono físico.

### Verificación

| Comando | Qué comprueba |
| --- | --- |
| `npm run typecheck` | Tipos de TypeScript. |
| `npm run lint:ci` | Reglas de ESLint, sin advertencias permitidas. |
| `npm run test:ci` | Pruebas JS/TS con Jest. |
| `npm run test:rules` | Levanta su propio emulador de Firestore (JDK 21 o superior), prueba las reglas y lo detiene. Antes de correrlo, detén la sesión local anterior y deja libre el puerto `8080`. |

Las verificaciones automatizadas no sustituyen las pruebas en dispositivo; registra los resultados de Android e iOS por separado. Los guiones y notas de prueba están en [QA](docs/qa/).

### Dónde empezar en el código

- [`index.js`](index.js) registra la app; [`src/app/index.tsx`](src/app/index.tsx) monta los proveedores y el contenedor de navegación.
- [`src/navigation/`](src/navigation/) define las rutas y [`src/screens/`](src/screens/) contiene las pantallas.
- [`src/features/`](src/features/) organiza los módulos funcionales, [`src/domain/`](src/domain/) contiene la lógica de dominio y [`src/data/`](src/data/) contiene los repositorios y la capa de consultas.

## Documentación del proyecto

- [Plan técnico](docs/PLAN_POTENCIACION_EASY_EXPENSES_DEV.md) y [anexo UI/UX](docs/ANEXO_UI_UX_EASY_EXPENSES_DEV.md).
- [Sesiones técnicas](docs/SESIONES_POTENCIACION_EASY_EXPENSES.md) y [sesiones de UI](docs/SESIONES_UI_EASY_EXPENSES_DEV.md): desglose y evidencia de avances.
- [Decisiones de arquitectura (ADR)](docs/adr/).
- [Publicaciones del repositorio](https://github.com/Juanfran24/easy_expenses/releases).

## Autores

- Juan Esteban Franco Estacio — [LinkedIn](https://www.linkedin.com/in/juanfran24)
- Arnol Meneses — [LinkedIn](https://www.linkedin.com/in/arnol-meneses-782374197)
