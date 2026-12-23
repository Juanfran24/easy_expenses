# ADR-0015 · Platario: nombre e identificador de la app

- **Estado:** aceptada
- **Fecha:** 2026-12-23

## Contexto

La v2 aún no está publicada y sus usuarios deben registrarse de nuevo (ADR-0012). «Easy Expenses» se confunde con otras apps de gastos, y el identificador de Google Play no se puede cambiar después de publicar.

## Decisión

- La app se llama **Platario**. El nombre visible sale de `src/config/brand.ts`; `app.config.ts` lo repite y una prueba comprueba que coincidan.
- Identificador de Android: `app.platario` (pruebas: `app.platario.alertsqa`). Esquema de enlaces: `platario`.
- Logo: una P que rodea una moneda de plata, en volumen. Las notificaciones y los iconos temáticos usan su silueta de un color.
- No cambian los proyectos de Firebase, el `slug` de EAS, las claves de almacenamiento ni el nombre del repositorio.

## Consecuencias

- Android trata a Platario como una app distinta de Easy Expenses: no hereda su sesión ni sus datos locales.
- Hay que registrar los identificadores nuevos, con su huella SHA-1, en Google y Firebase. Hasta entonces, el inicio de sesión con Google no funcionará en las compilaciones nuevas.
- Los documentos fechados conservan el nombre anterior.
