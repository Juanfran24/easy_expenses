# Invitaciones y miembros de Hogar

## Alcance

Completar la incorporación y la gestión de miembros para el primer lanzamiento de Personal y Hogar. El propietario invita como Editor o Lector, consulta y revoca invitaciones pendientes, cambia roles y retira miembros. El invitado inicia sesión y pega un código en Configuración, incluso si todavía solo tiene Personal. Los miembros de un Hogar pueden ver su lista de miembros y roles.

Esta entrega no incluye enlaces que abren la app, búsqueda por correo, cierre del Hogar, eliminación de cuentas ni habilitación del piloto de pagos. La transferencia confirmada al miembro activo más antiguo y la salida voluntaria mantienen su contrato.

## Enfoques

- **Código compartible (elegido):** el propietario usa la hoja de compartir y el invitado conserva el mensaje hasta poder entrar a Configuración. Requiere pegar el código, pero sirve antes de instalar la app y reutiliza el callable existente.
- **Enlace que abre la app:** ahorra el pegado. Requiere definir el recorrido sin la app instalada y validar la apertura con sesión y sin sesión en Android e iOS.

## Invitaciones

En Configuración, el propietario de un Hogar elige Editor o Lector y crea una invitación. La app muestra el código devuelto y permite compartirlo. La lista del propietario muestra las invitaciones pendientes por rol y vencimiento, con opción de revocarlas. No vuelve a mostrar códigos anteriores: si se pierde un código o su respuesta de creación, el propietario puede revocar esa invitación y crear otra.

El código funciona como una credencial al portador: cualquier usuario autenticado que lo reciba puede canjearlo. La invitación vence a los siete días según el reloj del servidor. El servidor genera un valor aleatorio de alta entropía y devuelve el código solo al crearlo. Firestore guarda su hash como identificador en `spaceInvites`, con espacio, rol, emisor, fechas y estado; el código no se guarda, registra ni incluye en claves o datos de React Query. La lista de invitaciones no contiene códigos. Tras una transferencia, las pendientes pertenecen al Hogar y el nuevo propietario puede revocarlas.

La aceptación verifica que el destino sea un Hogar con propietario activo. Una transacción consume la invitación, crea `members/{uid}` y `spaceRefs/{spaceId}` y registra la auditoría. Dos usuarios que intentan canjear el mismo código no pueden obtener acceso ambos. El mismo usuario puede repetir la solicitud tras perder la respuesta si sigue siendo miembro: recibe el resultado sin alterar su rol ni su antigüedad. Si salió o lo retiraron, necesita un código nuevo. Un miembro que intenta canjear una invitación pendiente recibe «Ya perteneces a este Hogar» sin consumirla ni cambiar su rol.

## Miembros y control de acceso

`members` sigue siendo la fuente de autorización y `spaceRefs` el índice. Las reglas niegan acceso directo a invitaciones y auditoría y mantienen bloqueadas las escrituras de membresía desde el cliente, salvo la creación inicial ya permitida. El callable verifica sesión, tipo de espacio y rol del actor; no confía en un UID ni en un rol del actor enviado por la app. Las transacciones comprueban el propietario actual, los documentos de membresía y sus índices antes de mutar. Si detectan inconsistencias, no escriben cambios parciales. La auditoría guarda actor, acción, sujeto y resultado efectivo, sin datos financieros ni códigos.

Solo el propietario puede cambiar Editor ↔ Lector o retirar a otra persona. La app pide confirmación mostrando el nombre y el cambio. El servidor coteja la membresía que vio el propietario, incluida su antigüedad y rol; si el miembro salió, volvió a entrar o cambió de rol mientras la pantalla estaba abierta, el propietario actualiza la lista antes de confirmar otra vez. La baja elimina la membresía y el índice en la misma transacción. Los movimientos y su autoría permanecen en el Hogar. Estas acciones no permiten retirar al propietario ni asignar su rol.

## Configuración y estado local

```text
Configuración
  Unirme a un Hogar › Pegar código · Aceptar
  Hogar activo › Miembros y roles
    Propietario: Invitar · Invitaciones pendientes · Cambiar rol · Retirar
    Acciones existentes: Transferir propiedad / Salir del Hogar
```

El cliente reutiliza el callable, React Query, los modelos de espacio y la validación Zod. Tras una aceptación confirmada, limpia el marcador de salida para esa sesión y refresca la lista de espacios; conserva la selección actual.

Mientras el usuario esté en un Hogar, la app observa su membresía desde un punto común de la sesión. Aplica un cambio de rol cuando lo confirma el servidor, sin esperar a que el usuario navegue. Si el servidor deniega el acceso a la membresía, la app oculta el Hogar activo de inmediato; al confirmar la baja, vuelve a Personal y retira los datos de ese Hogar del caché de React Query. Una copia local o un error de conexión no confirma ni una baja ni una recuperación de acceso. Sin una denegación observada, la app conserva su comportamiento offline. Firestore autoriza las lecturas y escrituras con la membresía vigente. Los demás espacios siguen disponibles.

## Verificación y entrega

Con datos sintéticos, probar creación, expiración, revocación, aceptación concurrente, reintentos tras respuesta perdida, aceptación contra revocación, cambios de rol y retiro frente a transferencia o reingreso. Verificar que solo el propietario gestiona, que el propietario no puede quedar retirado, que el historial se conserva y que Personal sigue aislado. Probar la aceptación y reaparición en el selector, los permisos de cada rol y, con dos sesiones, el cambio de rol y la vuelta a Personal tras una baja mientras el invitado sigue en el Hogar. Ejecutar las verificaciones del repositorio sobre un candidato aislado que incorpore la corrección de CI de `DEV`; reportar por separado comprobaciones automatizadas, emuladores Firebase y pruebas en Android e iOS.

La auditoría de posibles membresías huérfanas anteriores y la validación de dispositivos firmados preceden a la habilitación con datos reales. Esta entrega no autoriza desplegar ni publicar ramas.
