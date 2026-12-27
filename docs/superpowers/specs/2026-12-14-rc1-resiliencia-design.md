# Ajustes de resiliencia para RC1

La revisión en Chrome aprobó dos cambios para 320 dp con texto al 150 %. Historial reserva espacio para **Registrar** entre la lista y las pestañas, reutilizando el menú actual; con espacio suficiente mantiene su botón flotante. Reducir el ancho del botón solamente seguiría permitiendo que intercepte toques. Los lectores de Hogar no ven la acción ni su espacio reservado.

En el aviso de arranque con error, **Reintentar** va primero en el pie, con **Eliminar cuenta** y **Cerrar sesión** debajo; el mensaje y el logo siguen siendo desplazables. Ajustar solo el logo no garantiza que quepa un mensaje largo. No cambia la recuperación de sesión ni el flujo de eliminación.

Detalle presenta la fecha y hora en español y con la zona del espacio, igual que Historial; si aún no está disponible la zona, usa la del dispositivo. No modifica el instante guardado, los cálculos ni las reglas de acceso. La certificación Android se registra por artefacto y entorno; cualquier instalación en el S23 requiere autorización para esa variante.
