# ADR-0001: Expo Router solo como entrada; React Navigation como única fuente de verdad de rutas

- **Estado**: aceptada
- **Fecha**: 2026-08-10
- **Sesión**: S-00.5

## Contexto

El plan técnico (`PLAN_POTENCIACION_EASY_EXPENSES_DEV.md` §5, tabla de deuda, fila
"Navegación") señala: *"Expo Router como entrada y React Navigation en la
aplicación. Funciona, pero conviene decidir una estrategia y evitar dos fuentes de
verdad de rutas."* El mismo documento (§11, esqueleto de arquitectura) deja la
decisión abierta: *"Elegir una sola fuente de verdad de navegación. Si Expo Router
solo sirve de entrada, documentarlo; si se migra, hacerlo en un PR aislado."*

Auditoría del código actual (2026-08-10), no de intención declarada:

- [`src/app/index.tsx`](../../src/app/index.tsx) importa `"expo-router/entry"` en la
  primera línea y nada más de Expo Router. No hay componente `<Slot />` ni
  `<Stack />` de `expo-router`.
- No existe una carpeta `app/` con rutas basadas en archivos (el único archivo bajo
  `src/app/` es `index.tsx`, el punto de entrada). `grep -rn "expo-router" src`
  arroja una sola coincidencia: esa línea de import.
- Ninguna pantalla usa `useRouter()`, `useLocalSearchParams()`, `<Link>` ni ningún
  otro API de `expo-router`.
- Toda la navegación real vive en [`src/navigation/index.tsx`](../../src/navigation/index.tsx)
  (`createNativeStackNavigator`) y
  [`src/navigation/bottomTab/index.tsx`](../../src/navigation/bottomTab/index.tsx)
  (`createBottomTabNavigator`), ambos de `@react-navigation/*`, con sus propios
  `ParamList` tipados (`RootStackParamList`, `BottomTabParamList`).
- `package.json` fija `"main": "expo-router/entry"` — es un requisito de Expo SDK
  52 para que el bundler registre el componente raíz de la app, no una elección de
  arquitectura de rutas.
- `app.config.ts` declara el plugin `"expo-router"` y `experiments.typedRoutes:
  true`, lo que genera `expo-env.d.ts` con tipos de rutas aunque no haya rutas de
  archivo que tipar todavía.

Es decir: hoy no hay dos fuentes de verdad compitiendo por las mismas rutas — hay
una fuente de verdad real (React Navigation) y un mecanismo de arranque obligatorio
del SDK (Expo Router) que no participa en el enrutamiento. El riesgo que señalaba
el plan es de percepción y de deuda futura (alguien podría empezar a añadir rutas
de archivo sin darse cuenta de que ya existe un `Stack` paralelo), no un conflicto
activo hoy.

## Decisión

**React Navigation queda como única fuente de verdad de navegación** para toda la
app: pantallas, parámetros tipados, headers y tabs se definen y se seguirán
definiendo en `src/navigation/`. **Expo Router se mantiene exclusivamente como
mecanismo de entrada** (`expo-router/entry` vía `main` en `package.json`) porque
Expo SDK 52 lo exige para el registro del componente raíz; no se le añade ninguna
ruta de archivo, ni se usa `<Slot>`, `<Link>`, `useRouter()` ni ningún otro API de
enrutamiento de Expo Router.

No se migra a Expo Router como sistema de rutas. Si SDK 53+ (PR-01) elimina la
dependencia de `expo-router/entry` para el registro de la app, evaluar en esa
sesión si se puede retirar el paquete por completo; hasta entonces permanece como
dependencia de arranque, no de arquitectura.

## Consecuencias

- Nadie debe crear archivos bajo `src/app/` esperando que se conviertan en rutas:
  hoy no hay ningún router de archivos activo consumiéndolos. Toda ruta nueva se
  registra en `src/navigation/index.tsx` o `src/navigation/bottomTab/index.tsx`
  con su tipo en el `ParamList` correspondiente.
- U-05.1 (reestructura de navegación de PR-05, cuatro tabs) construye sobre
  React Navigation sin reconsiderar esta decisión — la cita explícitamente como
  ya resuelta por esta ADR.
- `experiments.typedRoutes` en `app.config.ts` queda como configuración inerte
  (no genera tipos útiles porque no hay rutas de archivo). No se retira en esta
  sesión por ser un cambio de configuración fuera del alcance de una sesión de
  documentación; candidato de limpieza menor para cuando se toque `app.config.ts`
  por otro motivo (p. ej. PR-01).
- El hallazgo de `Constants.expoConfig?.extra?.EXPO_PUBLIC_*` como fallback muerto
  en [`src/config/config.ts`](../../src/config/config.ts) (`extra` no declara esas
  claves en `app.config.ts`) se documenta aquí porque apareció durante esta
  auditoría, pero es un hallazgo de variables de entorno, no de navegación — ver
  `docs/ENTORNOS.md`. No se corrige en esta sesión.

## Alternativas consideradas

- **Migrar todo a Expo Router (rutas de archivo).** Descartado por ahora: sería un
  rediseño de navegación completo, expresamente fuera de alcance de una sesión de
  documentación (§4 de las reglas de sesión: "no combinar actualización de Expo
  con rediseño funcional") y el plan ya lo condiciona a "hacerlo en un PR
  aislado" si se decide en el futuro.
