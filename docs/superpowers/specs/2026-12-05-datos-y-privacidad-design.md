# Datos y privacidad: eliminación de cuenta

## Objetivo y alcance

Permitir que una persona autenticada solicite desde Easy Expenses, o desde una página web pública sin reinstalar la app, la eliminación de su cuenta y sus datos asociados. El flujo incluye reautenticación, vista previa, confirmación, seguimiento y tratamiento del historial de Hogar. La política de privacidad y las declaraciones de las tiendas se basarán en el inventario comprobado del cliente, Firebase y los entornos de publicación.

No se migra ni se fusiona información. Las pruebas solo usan cuentas sintéticas. Publicar la página o los cambios de Firebase, registrar URLs en las tiendas y probar en dispositivos físicos son pasos separados.

## Enfoque elegido

- **Una solicitud de servidor, dos entradas:** la app y la web usan Firebase Auth y el mismo backend. Una operación persistida permite reanudar un trabajo parcial y distingue «solicitud recibida» de «eliminación completada». El backend identifica al usuario por el token, nunca por un UID enviado por el cliente.
- **Borrado síncrono desde el cliente:** no cubre de forma fiable el legado, el árbol de Firestore ni la transferencia de un Hogar; además, perder el token después de eliminar Auth impediría reanudar una interrupción.
- **Correo o soporte como único flujo:** no es el enfoque elegido. La opción dentro de la app debe iniciar el borrado sin exigir una gestión manual al usuario. El enlace público también debe permitir iniciar una solicitud sin la app.

## Vista previa y confirmación

Desde **Configuración → Acceso y datos → Eliminar cuenta**, abrir una pantalla dedicada. La cuenta debe poder llegar al flujo aunque la preparación de Personal esté bloqueada por un marcador legado. La vista previa enumera lo que se elimina, cada Hogar afectado y el alcance del historial que se conserva. Solo después de confirmar se realiza la reautenticación con un proveedor vinculado: contraseña o Google cuando esté habilitado. El servidor valida que la autenticación sea reciente.

En la web, mostrar **Eliminar cuenta de Easy Expenses**, explicar los efectos y permitir iniciar sesión y confirmar con los proveedores de cuenta disponibles. Para quien perdió acceso a todos sus proveedores, publicar un contacto real para recuperación o revisión de identidad; esa vía no sustituye el flujo directo. Un enlace a la política de privacidad acompaña ambos flujos. Preparar un boceto navegable con datos sintéticos antes de implementar la interfaz.

## Qué ocurre con los datos

| Datos | Tratamiento |
| --- | --- |
| Cuenta Firebase Auth y datos locales de la sesión | Eliminar la identidad al completar el trabajo. En la app, cancelar recordatorios y limpiar la sesión, cachés, borradores y claves de solicitudes pendientes de esa cuenta. |
| Personal v2 | Identificar todos los espacios propios comprobando `type` y `ownerId`, incluidos IDs históricos; no confiar solo en `spaceRefs` ni asumir un único ID. Eliminar los datos personales y descendientes autorizados. Una propiedad o membresía incompatible se investiga antes de borrar. |
| Legado v1 | Incluir únicamente `transactions`, `categories` y `payments` raíz con `userId` igual al UID confirmado. No atribuir por correo, nombre ni coincidencia de documentos. Aislar inconsistencias de identidad y huérfanos para revisión sin borrar por inferencia. Incluir marcadores propios y revisar respaldos y registros de migración en el inventario. |
| Hogar con otros miembros activos | Mantener los registros compartidos y sus totales. Retirar a la persona de la membresía y de su índice y eliminar atributos de identidad ligados a la cuenta que ya no sean necesarios. Revisar los metadatos y distinguir referencias de autor de relaciones usadas para cálculos. Explicar que los textos libres pueden conservar referencias personales y ofrecer revisión de una referencia concreta por el canal de privacidad. |
| Hogar donde la persona es propietaria y hay otros miembros activos | Transferir al miembro activo más antiguo por `joinedAt`, con empate por ID como hoy. La confirmación identifica al sucesor. Si cambia desde la vista previa, detener y reconfirmar antes de aceptar el borrado. |
| Hogar donde la persona es la única integrante activa | **Aprobado:** pedir confirmación explícita de cierre y eliminación de ese Hogar, aunque anteriormente haya tenido miembros. Verificar de nuevo la membresía y cerrar invitaciones de forma transaccional; si alguien entra antes de confirmar, no eliminarlo y mostrar la nueva vista previa. |

## Coherencia y recuperación

- Resolver las membresías autoritativas con `members`; usar `spaceRefs` como índice contrastado. Nunca interpretar una referencia ausente como prueba suficiente de que no hay un Hogar ni borrar un espacio sin confirmar su propiedad y membresías.
- Antes de eliminar datos, asegurar que las acciones de propiedad confirmadas siguen vigentes y registrar la solicitud. Durante el trabajo, bloquear nuevas escrituras del UID y la entrada al Hogar en cierre, incluidos clientes antiguos y las Functions que escriben con Admin SDK.
- La eliminación se ejecuta por etapas reanudables e idempotentes. Una inconsistencia de propiedad o membresía detectada antes de aceptar detiene la operación antes de pasos irreversibles. Si aparece tras aceptar, la etapa afectada queda pendiente de revisión operativa sin mostrar el borrado como completado. La revisión privilegiada corrige la evidencia o devuelve una vista previa; no acepta atribuciones dudosas en nombre de la persona.
- Entregar un comprobante aleatorio que la persona pueda conservar y usar después de que desaparezca Firebase Auth. Guardar su hash y devolver solo estado, sin correo, UID ni detalles de espacios. No publicar tokens en URLs indexables ni en registros.
- Mantener solo los datos necesarios para procesar y verificar la solicitud. Los respaldos exportados identificables se incluyen en el inventario operativo; no afirmar que Firebase elimina archivos de respaldo externos. Los respaldos sujetos a retención aprobada se declaran por separado, con su vencimiento y sin volver a activar datos borrados al restaurar. Confirmar la política real, el contacto y el plazo antes de publicar.

## Criterios de aceptación

- La app y la web aceptan una solicitud real en el emulador tras reautenticación. Una sesión antigua, una identidad diferente o una reautenticación cancelada no inician el borrado.
- Confirmaciones concurrentes no duplican el trabajo; fallos y reintentos no borran otro UID ni recrean datos. Las pruebas comprueban remoción de datos propios y preservación de datos ajenos.
- Probar transferencia, cambio de sucesor, nueva incorporación durante el cierre, membresía sin índice, índice obsoleto, Personal con ID histórico y legado inequívoco o ambiguo.
- Preparar política de privacidad, términos, contacto y un inventario verificable para Data Safety y App Privacy. El sitio de eliminación debe identificar Easy Expenses y permitir solicitar el borrado sin la app.
- El emulador basta para continuar el desarrollo. Antes de publicación: recorrido físico de Android en el S23 con confirmación de instalación y datos sintéticos, y recorrido de iOS por separado.

Referencias: [Apple: eliminación dentro de la app](https://developer.apple.com/support/offering-account-deletion-in-your-app/) · [Google Play: eliminación de cuenta y enlace web](https://support.google.com/googleplay/android-developer/answer/13327111?hl=es).
