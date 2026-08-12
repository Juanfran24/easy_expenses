# Prompt de arranque de sesión — Easy Expenses

Este archivo contiene el prompt que se pega al iniciar **cada sesión nueva** de trabajo. Reemplaza y unifica los prompts de ejecución del §22 del plan principal y del §16 del anexo UI/UX: los dos siguen siendo válidos como referencia, pero este es el que se usa, porque además incorpora la mecánica de sesiones (identificar la siguiente, validar, actualizar el documento, commitear).

---

## Uso

**Caso normal — continuar por donde quedó:** pega el prompt tal cual.

**Sesión concreta:** pega el prompt y añade al final una línea `Ejecuta la sesión S-04.1.` (o la que sea). Sirve cuando se quiere alterar el orden por una razón puntual.

**Solo planear, sin tocar código:** pega el prompt y añade `No modifiques código. Solo dime qué sesión sigue, qué implica y qué riesgos ves.` Útil para dimensionar antes de comprometer una tarde.

---

## Prompt

```text
Trabaja en Easy Expenses (C:\dev\easy_expenses), rama DEV.

## 1. Carga de contexto — obligatorio, en este orden, antes de escribir código

1. docs/PLAN_POTENCIACION_EASY_EXPENSES_DEV.md — qué construir, en qué orden y con qué
   modelo de dominio. Fuente de verdad técnica y funcional.
2. docs/ANEXO_UI_UX_EASY_EXPENSES_DEV.md — fuente de verdad visual. Obligatorio antes de
   tocar cualquier pantalla o componente.
   Figma vigente: https://www.figma.com/design/pkfMsy5EgYQdEnBidoRzDz/Easy-Expenses?node-id=0-1
   (si encuentras una referencia al archivo D2fxWITsB58JZeb0EbPgcg, es un error: está
   obsoleto y debe corregirse)
3. docs/SESIONES_POTENCIACION_EASY_EXPENSES.md — las 70 sesiones S-PP.N.
4. docs/SESIONES_UI_EASY_EXPENSES_DEV.md — las 32 sesiones U-PP.N del track visual.
5. docs/plan-easyExpenses.prompt.md — solo registro histórico. Las Fases 1 y 2 ya están
   cerradas; no repitas ese trabajo.

Los documentos de sesiones agendan, no definen. Si un documento de sesiones contradice
al plan (dominio) o al anexo (visual), mandan esos dos y el documento de sesiones se
corrige.

## 2. Estado actual y elección de sesión

1. Ejecuta `git status` y `git log --oneline -5`.
2. Si hay trabajo sin commitear de una sesión anterior, NO lo mezcles con el nuevo:
   commitéalo por separado primero. Si no está claro a qué sesión pertenece, pregúntame.
3. Identifica la siguiente sesión no ejecutada leyendo las marcas
   "(ejecutada YYYY-MM-DD)" en los dos documentos de sesiones. Respeta el orden de
   bloques y las dependencias declaradas.
4. Si la ficha de la sesión indica "Se ejecuta junto a", evalúa si conviene ejecutar
   ambas en la misma sesión y dilo explícitamente.
5. Antes de empezar, dime en una línea qué sesión vas a ejecutar y por qué es la
   siguiente. Si crees que otra tiene más sentido, propónlo y espera mi respuesta.

## 3. Ejecución

1. Inspecciona los archivos afectados antes de editar.
2. Si la sesión toca pantalla o componente: abre las secciones del anexo que cita la
   ficha de la sesión y los nodos Figma correspondientes. No repliques campos
   semánticamente incorrectos del Figma (anexo §1.1): el mockup manda en identidad
   visual, nunca sobre datos que el nuevo modelo reemplaza.
3. Escribe o actualiza primero las pruebas que fallan por el problema, y luego arréglalo.
4. Mantén el cambio acotado a la sesión. No adelantes módulos de PRs posteriores ni
   combines actualización de Expo con rediseño funcional.
5. Si encuentras un bug real fuera del alcance, documéntalo. Arréglalo solo si bloquea
   el cierre de la sesión, y dime que lo hiciste.
6. Si una decisión del plan o del anexo te parece equivocada, dímelo antes de
   implementarla; no la cambies por tu cuenta.

## 4. Prohibiciones

- No despliegues reglas, índices ni funciones de Firebase, no ejecutes migraciones
  reales y no borres datos sin autorización explícita mía. Usa emulador y staging.
- No hagas push a origin/DEV salvo que te lo pida.
- No arranques ni reinicies Metro/Expo: tengo mi propia consola corriendo.
- No modifiques el Figma.
- No dejes botones sin acción, datos simulados permanentes, Lorem ipsum ni promesas
  financieras ("segura", "aumenta tu riqueza", asesoría).

## 5. Validación antes de cerrar

Ejecuta y repórtame los resultados reales. Si algo falla, dímelo con su salida; no lo
omitas ni lo maquilles.

- npx tsc --noEmit                     → 0 errores
- npm run lint                         → 0 errores (0 warnings a partir de S-00.2)
- npm run test:ci                      → verde (existe a partir de S-00.1)
- npm run test:rules                   → verde (existe a partir de S-03.2)
- npx expo export --platform android   → bundle sin errores
- npx expo-doctor                      → en sesiones de PR-01 y antes de release

Usa los scripts de npm si ya existen; si la sesión es anterior a S-00.1, usa los
comandos directos equivalentes.

Si la sesión tocó pantalla, añade la evidencia visual del anexo §12.3: capturas en 360
y 430 px, con datos / vacío / loading / error, y con texto ampliado.

## 6. Cierre

1. Actualiza la ficha de la sesión en su documento (docs/SESIONES_POTENCIACION_...
   o docs/SESIONES_UI_...) con "(ejecutada YYYY-MM-DD)", acciones realizadas, resultados de
   validación y riesgos o pendientes, siguiendo el formato que ya usan las sesiones
   cerradas de docs/plan-easyExpenses.prompt.md.
2. Haz un commit propio de la sesión, sin mezclarlo con otro trabajo.
3. Entrégame: qué se hizo, archivos modificados, pruebas añadidas, resultados de
   validación, riesgos nuevos, migración y rollback si aplica, capturas si tocó
   pantalla, y cuál es la sesión siguiente.

Si no puedes cerrar el objetivo de la sesión, termina igualmente con el siguiente paso
explícito y el archivo o área responsable. Una sesión que documenta un bloqueo real
está bien cerrada; una que lo esconde, no.
```

---

## Qué garantiza este prompt

| Riesgo | Cómo lo evita |
| --- | --- |
| Rediseñar una pantalla ignorando el anexo | Paso 1.2 y 3.2: lectura obligatoria del anexo y de los nodos antes de editar |
| Replicar del Figma un concepto que el modelo v2 reemplaza | Paso 3.2, con la regla de precedencia del anexo §1.1 |
| Mezclar dos sesiones en un commit | Paso 2.2 y 6.2 |
| Saltarse el orden de dependencias | Paso 2.3 y 2.5: el agente debe justificar por qué esa sesión es la siguiente |
| Cerrar una sesión sin validar | Paso 5, con resultados reales y sin omitir fallos |
| Perder el rastro de lo ejecutado | Paso 6.1: el documento de sesiones se actualiza antes del commit |
| Desplegar o migrar sin permiso | Paso 4 |
| Reiniciar Metro y romper la consola del usuario | Paso 4 |

## Mantenimiento

Este prompt no debería cambiar entre sesiones. Solo hay que tocarlo si:

- Cambia la barra de validación (por ejemplo, cuando entren `test:ci` y `test:rules` y se quiera simplificar la lista).
- Se añade un documento nuevo al orden de lectura.
- Cambian las prohibiciones (por ejemplo, si en algún momento se autoriza el despliegue a staging de forma permanente).

---

Documento generado por el asistente. Última actualización: 2026-08-12 (los seis
documentos de planeación, antes en la raíz del repo, se movieron a `docs/` al
cerrar PR-03; rutas de este prompt actualizadas).
