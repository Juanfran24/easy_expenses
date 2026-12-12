# Pagos de Hogar: una cuota por ciclo civil

## Objetivo

Habilitar la gestión de Pagos para Propietario y Editor cuando el emulador demuestre que dos clientes no pueden duplicar una cuota ni registrar dos gastos activos para la misma cuota. Lector conserva acceso de lectura. Personal sigue usando sus rutas actuales. Datos y privacidad se aborda después de cerrar esta entrega.

## Enfoques

- **Firebase Functions, aprobado.** Una función autenticada aplica las reglas de negocio y actualiza reservas, cuotas y gastos de forma transaccional. Firestore bloquea las escrituras directas equivalentes en Hogar, incluso desde versiones anteriores.
- **Transacciones en la app con reglas de Firestore.** Requeriría validar en reglas que cada reserva representa el día civil correcto en la zona IANA del espacio y que todas las escrituras antiguas se rechazan sin excepciones. No se elige porque esa garantía no está demostrada.

## Contrato de escritura

1. En cada transacción, verificar el tipo de espacio, la membresía activa y el rol desde `members`. La función deriva del espacio la moneda y la zona horaria y valida los montos, cuentas, categorías y transiciones del dominio antes de escribir.
2. La reserva identifica a una cuota por espacio, obligación y día civil del ciclo. Cambiar solo el vencimiento, o quitar la repetición al cambiarlo, conserva el ciclo: si del día 5 pasa al 8, el generador sigue considerando ocupado el día 5. Cambiar explícitamente el anclaje puede mover la reserva de una cuota programada al día 8 si está libre, conservando su ID. La edición respeta el alcance elegido para las demás cuotas; el alcance que excluye la próxima conserva esa cuota. Las cuotas pagadas u omitidas conservan su ciclo y su estado histórico. Si una serie vuelve a incluir el ciclo de una cuota omitida, la reserva existente impide crear o reactivar una cuota automáticamente.
3. Crear la obligación y la primera cuota en la misma transacción, con un identificador de solicitud estable para reintentos del mismo envío. La materialización lee la obligación vigente y comprueba su reserva antes de crear; si el ciclo ya existe, reutiliza el resultado sin sobrescribirlo. La reconciliación de una edición y la materialización no deben aplicar planes de una versión anterior de la serie.
4. Antes de permitir la primera escritura sobre una obligación existente, revisar todas sus cuotas, incluso si hay reservas parciales. Una fecha de ciclo explícita prevalece sobre el ID determinista reconocido de esa obligación; a falta de ambos, usar la fecha original o, si no está registrada, el vencimiento. Un ID que indica día 5 y un vencimiento en día 8 no son contradictorios por sí solos. Si dos cuotas reclaman el mismo ciclo, los metadatos contradicen una reserva o no se puede completar la auditoría con garantías, detener las escrituras sobre esa obligación y reportar el conflicto. Conservar documentos e IDs; solo registrar las reservas después de una revisión satisfactoria.
5. Pagar lee la cuota vigente y crea su gasto vinculado en la misma transacción. Deshacer recibe el ID del gasto esperado, comprueba que sigue vinculado, lo anula y reabre la cuota en una transacción. Cada orden de pagar o deshacer tiene su propio identificador: repetir una orden terminada devuelve su resultado original aun si la cuota cambió después, sin volver a aplicarla. Una orden nueva no puede revertir un gasto distinto al que se confirmó. Impedir que las rutas directas creen o alteren gastos vinculados en Hogar y que escriban obligaciones, cuotas o reservas al margen de la función. Permitir los movimientos ordinarios de Hogar según las reglas actuales.

## Integración

Conservar el acceso desde Plan, las confirmaciones y la actualización de React Query. Encauzar por la función todos los escritores de Hogar, incluida la materialización al entrar y después de una edición. Las alertas locales se programan después del commit; los identificadores de notificación del dispositivo no se escriben en la cuota compartida. Mantener el comportamiento de recordatorios de Personal.

Orden de publicación, cuando se autorice: primero las reglas que cierran la escritura directa, después la callable y al final el cliente que muestra los controles. La verificación usa un proyecto sintético.

La app guarda localmente solo el identificador de una creación pendiente, separado por usuario y espacio. Si el formulario se abre de nuevo tras una respuesta perdida, el backend devuelve el resultado anterior; si los campos son distintos, avisa y conserva la nueva captura en el formulario. Los recordatorios se reconcilian al volver a Pagos o después de guardar en el dispositivo; no son notificaciones remotas entre miembros.

## Cierre verificable

- En Firebase Emulator, dos clientes autenticados compiten por el mismo ciclo: primera cuota contra generador, dos generadores y reanclaje contra generador. Comprobar el estado final persistido, incluidos IDs, reservas y cuotas históricas.
- Dos pagos y la reversión concurrente no dejan dos gastos activos ni vínculos inconsistentes. Un reintento tras una respuesta perdida conserva la operación ya confirmada.
- Probar hora civil cerca de medianoche, un cambio de horario, edición con datos obsoletos y detección de duplicados preexistentes sin modificar sus documentos.
- Reglas: Lector y exmiembro no escriben; Propietario y Editor no pueden saltarse la función; los movimientos ordinarios de Hogar y las escrituras de Personal siguen pasando sus pruebas.
- Verificar la ruta normal en Plan y reportar la validación de dispositivo por plataforma.
