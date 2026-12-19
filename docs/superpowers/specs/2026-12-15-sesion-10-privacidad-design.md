# Sesión 10 · Eliminación de cuenta y privacidad

## Objetivo

Permitir que el titular solicite y consulte la eliminación desde Android o desde la web, incluso si dejó de usar la app o quedó en recuperación de consentimiento. Mantener la identidad original, el alcance confirmado y el historial financiero que corresponde a otros integrantes. La sesión se desarrolla con datos ficticios; el despliegue, la publicación y el acceso a producción requieren autorización específica.

## Enfoque acordado

En la web se conserva el **autoservicio con Google para cuentas existentes**. La opción de solicitud asistida por correo reduce el desarrollo, pero obliga al titular a esperar atención y no sustituye el autoservicio elegido. Mantener `signInWithPopup` y filtrar después tampoco cumple el objetivo: Firebase podría haber creado el UID antes de que la página responda. Se mantiene un contacto de soporte como alternativa si la persona perdió el acceso.

### Web: Google sin altas nuevas

1. La página obtiene una credencial de Google mediante Google Identity Services. Una función verifica la firma, la audiencia configurada del cliente web, el emisor, la vigencia y un desafío de un solo uso y corta duración. El servidor busca la vinculación `google.com` por el identificador estable `sub`, nunca por el correo. Una cuenta ausente, no vinculada o deshabilitada no recibe vista previa, sesión ni alta. La respuesta pública no expone UID ni detalles internos.
2. Si existe la cuenta, se usa el inventario de borrado actual y se muestra la vista previa. Ejemplo: **Continuar con Google → Revisa qué se eliminará → Confirma con la misma cuenta de Google → Guarda tu comprobante**. El enlace al estado y el recorrido por contraseña conservan su comportamiento.
3. Al confirmar, se exige una credencial de Google fresca con otro desafío ligado en el servidor al titular, al propósito y a la confirmación. Se comprueba de nuevo que la vinculación corresponde al mismo UID. Después se reutiliza la aceptación transaccional existente, incluyendo la comprobación del alcance y la recuperación por comprobante tras una respuesta perdida. Si el alcance cambió, se vuelve a mostrar antes de aceptar otra confirmación.

La prueba de Google sirve solo a este flujo. No se emite un token de sesión general de Firebase ni se enlazan proveedores. Las credenciales no se escriben en registros ni en almacenamiento del navegador. Los desafíos y la vinculación temporal de la vista previa son privados, de uso acotado y con caducidad comprobada en el servidor. Deben probarse una identidad conocida, otra desconocida, el cambio de cuenta en la confirmación, desafío vencido o reutilizado, cancelación y una respuesta perdida. El emulador y las credenciales simuladas sirven para probar la lógica; el navegador con un origen HTTPS y un cliente de Google de un entorno de prueba autorizado certifica el OAuth real. La UI reutiliza la estructura y los estilos de la página vigente; si requiere un cambio visual significativo se muestra antes en Chrome con datos ficticios.

### Android: salida desde recuperación de consentimiento

Añadir **Eliminar cuenta** a la pantalla de recuperación, disponible para la identidad autenticada aunque todavía no esté habilitada para abrir Personal. La acción abre el diálogo existente con el usuario pendiente que corresponda al UID actual; no desbloquea datos antes del consentimiento. El registro de consentimiento y la apertura del borrado no se ejecutan a la vez. Volver del diálogo conserva la recuperación; aceptar el borrado conserva el comprobante y limpia el estado local atribuible a esa cuenta. Validar cancelación, cambio de sesión, ausencia de autorización completada y el caso de alta por correo aún sin verificación, con los controles de identidad vigentes.

### Hogares: reanudación con avance persistido

Procesar Hogares en páginas ordenadas por ID y guardar el último Hogar finalizado en el trabajo de borrado, bajo el mismo control de ejecución que protege el trabajo. Incluir Hogares de antiguas membresías; `spaceRefs` no cubre ese historial. Avanzar solo después de desidentificar un Hogar por completo. Un reinicio puede repetir el Hogar en curso sin alterar importes, saldos ni alias, y no vuelve a recorrer los Hogares ya completados. Mantener la compatibilidad con trabajos previos sin avance guardado. Revisar las escrituras de cliente y de servidor durante una eliminación para que la identidad congelada no vuelva a aparecer detrás del avance.

La prueba con volumen debe superar el tamaño de página de Hogares y de documentos, interrumpir el trabajo después de un avance guardado y comprobar la reanudación, el estado final del comprobante, los saldos y la autoría desidentificada. Medir el tiempo y explicitar qué cubre el tamaño de la prueba; no inferir capacidad de producción a partir del emulador.

### Operación y preparación para Play

Actualizar el borrador de privacidad y retención con el comportamiento verificado, incluido el tratamiento del historial de Hogar y los límites frente a notas libres. Dejar documentados el contacto, la atención de solicitudes sin acceso, la caducidad del comprobante y el procedimiento de reanudación y restauración sin reactivar cuentas borradas. Confirmar domicilio, plazos de retención, disponibilidad del buzón y origen público antes de publicar. Contrastar la URL de eliminación, Data Safety y la declaración financiera con las políticas oficiales; la verificación del AAB y la ficha definitiva corresponden a la siguiente sesión.

- **OAuth real:** ejecutar primero las pruebas locales. La certificación en un navegador requiere un origen HTTPS, un cliente OAuth web y un Firebase de pruebas autorizados. No se usará producción ni se dará OAuth por certificado si esos recursos aún no están disponibles.
- **Retención:** el bloqueo de 24 horas para tokens anteriores ya existe. La caducidad del comprobante opaco de seguimiento es una decisión aparte. Una restauración debe reaplicar las eliminaciones desde la fecha de la copia antes de reabrir el acceso; los registros operativos de restauración deben cubrir la vigencia de las copias. Fijar los plazos efectivos antes de habilitar la limpieza en producción y publicar la política.
- **Soporte:** recibir una solicitud cuando se perdió el acceso no equivale a verificar la titularidad. Sin un procedimiento de verificación aprobado, soporte puede orientar la recuperación pero no solicitar un borrado en nombre de la persona.
