# Datos y privacidad Implementation Plan

> **For agentic workers:** Use `superpowers:executing-plans`. Track each step with the checkboxes below.

**Goal:** Permitir que una persona solicite la eliminación de su cuenta y datos desde la app o la web y compruebe el resultado.

**Architecture:** Firebase Functions calcula una vista previa autoritativa, congela escrituras al aceptar una confirmación vigente y procesa una solicitud persistida. La app y la web comparten el contrato y la consulta de un comprobante opaco.

**Tech Stack:** Firebase Auth, Firestore, Functions, React Native/Expo, React Query, Zod.

**Spec:** `docs/superpowers/specs/2026-12-05-datos-y-privacidad-design.md`

## Restricciones

- Solo cuentas sintéticas en emuladores durante implementación; no desplegar ni borrar datos reales.
- Validar UID con Firebase Auth; no usar correos para inferir identidad. Preservar relaciones y totales de Hogares activos.
- Mostrar bocetos con datos sintéticos antes de implementar cambios visuales significativos.
- Presentar cambios verificados para un commit local temático antes de publicación.

## 1. Vista previa autoritativa

- [x] Añadir pruebas al emulador en `functions/accountDeletion.emulator.test.js`: dos Personales del mismo UID, Hogar sin índice, índice ajeno obsoleto, empate de sucesor y legado atribuible por UID.
- [x] Implementar `previewAccountDeletion(db, uid)` en `functions/accountDeletionPreview.js`. Devuelve `{ personalCount, legacyCount, households, confirmation }`; cada Hogar tiene `spaceId`, `name` y `action: "leave" | "transfer" | "close"`, con un sucesor en `transfer`. Leer membresías aunque falte el índice. La confirmación encadena el efecto mostrado con la identidad y la instantánea vigente.
- [x] Verificar que la vista previa no altera nunca los documentos y falla si `ownerId` y `members` se contradicen.

Emulador `demo-easy-expenses-privacy`: 2 pruebas fallaron por ausencia del módulo y pasaron tras implementarlo. La vista previa usa una transacción de solo lectura; la aceptación debe volver a leer el inventario dentro de su transacción.

Ruling: los documentos históricos de membresía guardan el UID solo en el ID. Se consultan rutas de membresía proyectadas y se comprueba la raíz de las que corresponden al UID. Esto descubre membresías sin índice y huérfanas aun si falta la raíz. El coste crece con el número de membresías y debe medirse antes del lanzamiento.

## 2. Solicitud y procesamiento

- [x] Añadir casos de sesión antigua, nueva incorporación con cambio de acción, confirmaciones concurrentes, escritura durante borrado, fallo tras un paso y reintento en emuladores.
- [x] Implementar `manageAccountDeletion` en Functions: acciones `preview`, `request` y `status`. `request` requiere reautenticación y confirmación vigente. Aceptar de forma atómica con las transiciones de propiedad/membresía, cierre de Hogar y registro durable. Ejecutar borrado reanudable, limpiar datos propios e identificadores autorizados, preservar historial ajeno y borrar Auth al final. La consulta por comprobante informa exclusivamente estado.
- [x] Proteger `firestore.rules` y las Functions de Hogar contra escrituras del UID con una solicitud aceptada, incluidas escrituras del legado.

Ruling: el servidor entrega el comprobante aleatorio en `preview`. App y web lo guardan antes de enviar `request`, de modo que una respuesta perdida no genere una nueva solicitud ni deje a la persona sin comprobante.

## 3. App, web y tiendas

- [x] Mostrar bocetos de Configuración y web antes de cambiar pantallas. Desde Configuración y la entrada de legado, abrir la vista previa. Reautenticar a la misma cuenta con contraseña o Google, confirmar las acciones de Hogar, mostrar el comprobante y limpiar el dispositivo.
- [x] Añadir una página web con inicio de sesión, confirmación, solicitud y comprobante reutilizando el mismo backend. Probar que funciona sin la app y documentar el origen autorizado de Firebase Auth antes de publicarla.
- [x] Preparar inventario, borradores de política y términos, y matrices de Data Safety y App Privacy en `docs/qa/2026-12-05-privacidad-y-tiendas.md`. Dejar identificados el contacto operativo, respaldo y retención que requieren confirmación de publicación.
- [x] Ejecutar suites automatizadas, TypeScript, ESLint, revisión del diff y exportaciones de Metro.
- [x] Probar el borrado con contraseña en el S23 con una cuenta sintética y comprobar el resultado en Firebase local.
- [ ] Antes de publicar, completar la QA de Android e iOS por separado, validar OAuth de Google en los clientes habilitados y confirmar los requisitos operativos de la [preparación de tiendas](../../qa/2026-12-05-privacidad-y-tiendas.md).

Evidencia local: 1.409 pruebas de app en 184 suites, 38 de Functions en el proyecto de Hogar, 1 del callable de privacidad en su proyecto separado y 214 de reglas. TypeScript y ESLint sin errores. Bundles de Android e iOS exportados. El recorrido de contraseña en Edge a 375 px confirmó recuperación del comprobante tras recargar sin sesión y una cuenta nueva con el mismo correo sintético.

La revisión llevó a comprobar membresías huérfanas, revalidar el cierre en un reintento privilegiado, persistir la limpieza del dispositivo y conservar su comprobante antes de enviar. Solo se cancelan recordatorios atribuibles; los avisos históricos sin evidencia de propiedad quedan intactos.

QA física en Galaxy S23 (variante QA, `versionCode 6`): el comprobante quedó como completado. Se verificó en Firebase local que se eliminaron Auth, Personal, el registro legado y el Hogar individual. El Hogar compartido pasó a la sucesora y conservó el importe del gasto de prueba. La recreación con el mismo correo se verificó en la prueba web con emuladores; no se observó en el recorrido del S23.
